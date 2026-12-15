import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  dayKey,
  emptyRankedSkillCounts,
  rankForElo,
  rankedAudioMs,
  rankedDurationMs,
  rankedIntroMs,
  rankedDailyRewardWins,
  rankedWinReward,
  rankedLeaderboardPageSize,
  rankedProgressLimit,
  rankedListeningMs,
  rankedReadingMs,
  rankedSectionBreakMs,
  rankedSkipDelayMs,
  rankedSpeedMs,
  startingElo,
  type JlptLevel,
  type RankedAnswer,
  type RankedLeaderboard,
  type RankedHistoryEntry,
  type RankedResult,
  type RankedMatchView,
  type RankedPhase,
  type RankedProgressMatch,
  type RankedReviewItem,
  type RankedScore,
  type RankedSection,
  type RankedSectionScores,
  type RankedStatus,
} from '@learnjp/shared';
import type { ClientSession } from 'mongoose';
import { Subject, filter, interval, map, merge, takeUntil, timer } from 'rxjs';
import { Database } from '../database';
import {
  rankedQuestions,
  rankedSkillForQuestion,
  type GradedRankedQuestion,
} from './question-bank';

const heartbeatMs = 15_000;

interface Player {
  _id: string;
  elo: number;
  activeMatch: string | null;
  lastMatch: string | null;
  queuedAt: number | null;
  heartbeatAt: number | null;
  rewardDay?: string;
  rewardWins?: number;
}

interface Competitor extends RankedScore {
  userId: string;
  nextQuestion?: number;
  blockedUntil?: number;
  scoreReachedAt?: number;
  responses?: { index: number; submitted: RankedAnswer; correct: boolean }[];
}

interface Match {
  _id: string;
  level: JlptLevel;
  phased?: boolean;
  sectionBreakMs?: number;
  questionKey?: string;
  startsAt: number;
  endsAt: number;
  players: [Competitor, Competitor];
  questions: GradedRankedQuestion[];
  result: {
    winner: string | null;
    changes: [number, number];
    reward?: typeof rankedWinReward;
  } | null;
}

function questionToken(key: string, userId: string, index: number): string {
  return createHmac('sha256', key)
    .update(userId + ':' + index)
    .digest('hex');
}

type PhaseWindow = { first: number; limit: number } & (
  | { phase: Exclude<RankedPhase, { kind: 'break' }> }
  | { phase: Omit<Extract<RankedPhase, { kind: 'break' }>, 'youPoints' | 'opponentPoints'> }
);

function phaseAt(match: Match, now: number): PhaseWindow | null {
  if (now < match.startsAt || now >= match.endsAt) return null;
  const breakMs = match.sectionBreakMs ?? 0;
  const speedEndsAt = match.startsAt + rankedSpeedMs;
  const readingAt = speedEndsAt + breakMs;
  const readingEndsAt = readingAt + rankedReadingMs;
  const listeningAt = readingEndsAt + breakMs;
  const listeningEndsAt = listeningAt + 2 * rankedListeningMs;
  const firstReading = match.questions.length - 4;
  const firstListening = firstReading + 2;

  function sectionBreak(
    section: RankedSection,
    startsAt: number,
    first: number,
    limit: number,
  ): PhaseWindow {
    return {
      first,
      limit,
      phase: { kind: 'break', section, startsAt, endsAt: startsAt + breakMs },
    };
  }

  if (now < speedEndsAt) {
    return {
      first: 0,
      limit: firstReading,
      phase: { kind: 'speed', startsAt: match.startsAt, endsAt: speedEndsAt },
    };
  }
  if (now < readingAt) return sectionBreak('speed', speedEndsAt, 0, firstReading);
  if (now < readingEndsAt) {
    return {
      first: firstReading,
      limit: firstListening,
      phase: { kind: 'reading', startsAt: readingAt, endsAt: readingEndsAt },
    };
  }
  if (now < listeningAt)
    return sectionBreak('reading', readingEndsAt, firstReading, firstListening);
  if (now >= listeningEndsAt)
    return sectionBreak('listening', listeningEndsAt, firstListening, match.questions.length);
  const number = now < listeningAt + rankedListeningMs ? 1 : 2;
  const first = firstListening + number - 1;
  const startsAt = listeningAt + (number - 1) * rankedListeningMs;
  const question = match.questions[first]?.question;
  if (question?.kind !== 'listening') return null;
  return {
    first,
    limit: first + 1,
    phase: {
      kind: 'listening',
      number,
      startsAt,
      endsAt: startsAt + rankedListeningMs,
      answerOpensAt: startsAt + rankedAudioMs,
      audioUrl: question.audioUrl,
      prompt: question.prompt,
    },
  };
}

function sectionPoints(match: Match, player: Competitor, first: number, limit: number): number {
  return (player.responses ?? []).reduce(
    (points, response) =>
      response.correct && response.index >= first && response.index < limit
        ? points + (match.questions[response.index]?.points ?? 1)
        : points,
    0,
  );
}

function historySections(match: Match, player: Competitor): RankedSectionScores | null {
  const speed = match.questions.length - 4;
  const reading = speed + 2;
  const sections = {
    speed: sectionPoints(match, player, 0, speed),
    reading: sectionPoints(match, player, speed, reading),
    listening: sectionPoints(match, player, reading, match.questions.length),
  };
  return match.phased && sections.speed + sections.reading + sections.listening === player.score
    ? sections
    : null;
}

function resultFor(match: Match, index: number): RankedResult | null {
  const result = match.result;
  if (!result) return null;
  const outcome =
    result.winner === null
      ? 'draw'
      : result.winner === match.players[index].userId
        ? 'win'
        : 'loss';
  return {
    outcome,
    eloChange: result.changes[index],
    ...(outcome === 'win' && result.reward ? { reward: result.reward } : {}),
  };
}

function scoreView({
  name,
  elo,
  score,
  answered,
  elapsedMs,
  schoolLevel,
}: Competitor): RankedScore {
  return { name, elo, score, answered, elapsedMs, schoolLevel };
}

function winnerOf([a, b]: Match['players']): string | null {
  if (a.score !== b.score) return a.score > b.score ? a.userId : b.userId;
  if (a.elapsedMs !== b.elapsedMs)
    return (a.elapsedMs ?? Infinity) < (b.elapsedMs ?? Infinity) ? a.userId : b.userId;
  if (a.elapsedMs !== null || !a.score || a.scoreReachedAt == null || b.scoreReachedAt == null)
    return null;
  if (a.scoreReachedAt === b.scoreReachedAt) return null;
  return a.scoreReachedAt < b.scoreReachedAt ? a.userId : b.userId;
}

function readyToSettle(match: Match, now: number): boolean {
  return (
    now >= match.endsAt ||
    (!match.phased &&
      match.players.every(
        (player) => player.elapsedMs !== null && match.startsAt + player.elapsedMs <= now,
      ))
  );
}

function eloChanges([a, b]: Match['players'], winner: string | null): [number, number] {
  if (!a.answered && !b.answered) return [0, 0];
  const actual = winner === null ? 0.5 : Number(winner === a.userId);
  const expected = 1 / (1 + 10 ** ((b.elo - a.elo) / 400));
  const change = Math.max(-a.elo, Math.min(b.elo, Math.round(32 * (actual - expected))));
  return [change, -change];
}

function normalizeKana(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0x60));
}

function isCorrect(submitted: RankedAnswer, expected: RankedAnswer): boolean {
  if (typeof expected === 'string')
    return typeof submitted === 'string' && normalizeKana(submitted) === expected;
  if (typeof expected === 'number') return submitted === expected;
  return (
    Array.isArray(submitted) &&
    expected.length === submitted.length &&
    expected.every((token, index) => submitted[index] === token)
  );
}

@Injectable()
export class RankedService {
  constructor(@Inject(Database) private readonly db: Database) {}
  private readonly updates = new Subject<string>();

  // Only signal a change. The guarded status endpoint supplies each player's own view.
  events(userId: string) {
    return merge(
      this.updates.pipe(
        filter((id) => id === userId),
        map(() => ({ data: 'refresh' })),
      ),
      interval(15000).pipe(map(() => ({ data: 'keepalive' }))),
    ).pipe(takeUntil(timer(5 * 60000)));
  }

  async progress(userId: string): Promise<RankedProgressMatch[]> {
    await this.status(userId);
    const matches: Match[] = await this.db.rankedMatches
      .find({ 'players.userId': userId, 'result.changes': { $exists: true } })
      .select('_id endsAt level players questions result.changes')
      .sort({ endsAt: -1, _id: -1 })
      .limit(rankedProgressLimit)
      .lean();
    return matches.reverse().map((match) => {
      const index = match.players.findIndex((player) => player.userId === userId);
      const player = match.players[index];
      const skills = emptyRankedSkillCounts();
      for (const response of player.responses ?? []) {
        const item = match.questions[response.index];
        const skill = item ? rankedSkillForQuestion(match.level, item.question) : null;
        if (!skill) continue;
        skills[skill].answered++;
        if (response.correct) skills[skill].correct++;
      }
      return {
        id: match._id,
        endedAt: match.endsAt,
        level: match.level,
        eloBefore: player.elo,
        eloAfter: player.elo + (match.result?.changes[index] ?? 0),
        skills,
      };
    });
  }

  async history(userId: string): Promise<RankedHistoryEntry[]> {
    await this.status(userId);
    const matches: Match[] = await this.db.rankedMatches
      .find({ 'players.userId': userId, 'result.changes': { $exists: true } })
      .sort({ endsAt: -1, _id: -1 })
      .limit(10)
      .lean();
    return matches.map((match) => {
      const index = match.players.findIndex((entry) => entry.userId === userId);
      const player = match.players[index];
      const opponent = match.players[1 - index];
      return {
        id: match._id,
        endedAt: match.endsAt,
        level: match.level,
        opponent: opponent.name,
        score: player.score,
        opponentScore: opponent.score,
        sections: historySections(match, player),
        opponentSections: historySections(match, opponent),
        eloBefore: player.elo,
        result: resultFor(match, index)!,
      };
    });
  }

  async leaderboard(userId: string, page: number): Promise<RankedLeaderboard> {
    const isYou = { $eq: ['$ownerId', userId] };
    const anonymous = 'Trường ẩn danh';
    const [result]: {
      entries: RankedLeaderboard['entries'];
      you: NonNullable<RankedLeaderboard['you']>[];
      total: { count: number }[];
    }[] = await this.db.schools
      .aggregate([
        {
          $project: {
            _id: 0,
            ownerId: 1,
            visitsEnabled: 1,
            schoolName: '$state.profile.schoolName',
          },
        },
        {
          $lookup: {
            from: this.db.rankedPlayers.collection.name,
            localField: 'ownerId',
            foreignField: '_id',
            pipeline: [{ $project: { _id: 0, elo: 1, lastMatch: 1 } }],
            as: 'ranked',
          },
        },
        { $set: { ranked: { $first: '$ranked' } } },
        {
          $project: {
            ownerId: 1,
            visitsEnabled: 1,
            schoolName: 1,
            elo: { $ifNull: ['$ranked.elo', startingElo] },
            played: { $eq: [{ $type: '$ranked.lastMatch' }, 'string'] },
          },
        },
        // Rank Elo ties globally before slicing each page in a stable order.
        { $setWindowFields: { sortBy: { elo: -1 }, output: { position: { $rank: {} } } } },
        { $sort: { elo: -1, played: -1, ownerId: 1 } },
        {
          $facet: {
            entries: [
              { $skip: (page - 1) * rankedLeaderboardPageSize },
              { $limit: rankedLeaderboardPageSize },
              {
                $project: {
                  position: 1,
                  elo: 1,
                  played: 1,
                  isYou,
                  name: {
                    $cond: [
                      { $or: [{ $ifNull: ['$visitsEnabled', true] }, isYou] },
                      { $ifNull: ['$schoolName', anonymous] },
                      anonymous,
                    ],
                  },
                },
              },
            ],
            you: [{ $match: { ownerId: userId } }, { $project: { position: 1, elo: 1 } }],
            total: [{ $count: 'count' }],
          },
        },
      ])
      .allowDiskUse(true);
    const totalPlayers = result?.total[0]?.count ?? 0;
    return {
      page,
      totalPages: Math.max(1, Math.ceil(totalPlayers / rankedLeaderboardPageSize)),
      totalPlayers,
      entries: result?.entries ?? [],
      you: result?.you[0] ?? null,
    };
  }

  async status(userId: string): Promise<RankedStatus> {
    const player: Player | null = await this.db.rankedPlayers.findById(userId).lean();
    const now = Date.now();
    const searching = Boolean(
      player &&
      !player.activeMatch &&
      player.heartbeatAt != null &&
      now - player.heartbeatAt < heartbeatMs,
    );
    const id = player?.activeMatch ?? (searching ? null : player?.lastMatch);
    const match: Match | null = id ? await this.db.rankedMatches.findById(id).lean() : null;
    // A result can commit between the player and match reads.
    if (match?.result && player?.activeMatch === id) return this.status(userId);
    if (match && !match.result && readyToSettle(match, now)) {
      await this.db.connection.transaction(async (tx) => {
        const current: Match | null = await this.db.rankedMatches
          .findById(match._id)
          .session(tx)
          .lean();
        if (current && !current.result && readyToSettle(current, Date.now()))
          await this.settle(current, tx);
      });
      return this.status(userId);
    }
    return {
      elo: player?.elo ?? startingElo,
      serverTime: now,
      searching,
      match: match ? this.view(match, userId, now) : null,
    };
  }

  async join(userId: string, heartbeat = false): Promise<RankedStatus> {
    if (!heartbeat)
      await this.db.rankedPlayers.updateOne(
        { _id: userId },
        {
          $setOnInsert: {
            elo: startingElo,
            activeMatch: null,
            lastMatch: null,
            queuedAt: null,
            heartbeatAt: null,
          },
        },
        { upsert: true },
      );
    const current = await this.status(userId);
    if ((current.match && !current.match.result) || (heartbeat && !current.searching))
      return current;

    const now = Date.now();
    // Keep the queue position while heartbeats arrive and reset it after a disconnect.
    const queued = await this.db.rankedPlayers.updateOne(
      {
        _id: userId,
        activeMatch: null,
        ...(heartbeat ? { heartbeatAt: { $gt: now - heartbeatMs } } : {}),
      },
      [
        {
          $set: {
            queuedAt: { $cond: [{ $gte: ['$heartbeatAt', now - heartbeatMs] }, '$queuedAt', now] },
            heartbeatAt: now,
          },
        },
      ],
    );
    if (!queued.matchedCount) return this.status(userId);
    const paired = await this.db.connection.transaction(async (tx) => {
      const a: Player | null = await this.db.rankedPlayers.findById(userId).session(tx).lean();
      const matchedAt = Date.now();
      if (
        !a ||
        a.activeMatch ||
        a.queuedAt === null ||
        a.heartbeatAt === null ||
        matchedAt - a.heartbeatAt >= heartbeatMs
      )
        return;
      const range = Math.min(350, 120 + 40 * Math.floor((matchedAt - a.queuedAt) / 10_000));
      const b: Player | null = await this.db.rankedPlayers
        .findOne({
          _id: { $ne: userId },
          activeMatch: null,
          heartbeatAt: { $gt: matchedAt - heartbeatMs },
          elo: { $gte: a.elo - range, $lte: a.elo + range },
        })
        .sort({ queuedAt: 1, _id: 1 })
        .session(tx)
        .lean();
      if (!b) return;

      const schools: {
        ownerId: string;
        state: { profile: { schoolName: string }; xp?: number };
      }[] = await this.db.schools
        .find({ ownerId: { $in: [a._id, b._id] } })
        .select('ownerId state.profile.schoolName state.xp')
        .session(tx)
        .lean();
      const competitor = (player: Player): Competitor => {
        const school = schools.find((entry) => entry.ownerId === player._id)?.state;
        return {
          userId: player._id,
          name: school?.profile.schoolName ?? 'Trường khách',
          schoolLevel: 1 + Math.floor((school?.xp ?? 0) / 120),
          elo: player.elo,
          score: 0,
          answered: 0,
          elapsedMs: null,
        };
      };
      const elo = Math.min(a.elo, b.elo);
      const level = rankForElo(elo).level;
      const questions = rankedQuestions(level, elo);
      const startsAt = Date.now() + rankedIntroMs;
      const id = randomUUID();
      const updated = await this.db.rankedPlayers.updateMany(
        { _id: { $in: [a._id, b._id] }, activeMatch: null },
        { $set: { activeMatch: id, queuedAt: null, heartbeatAt: null } },
        { session: tx },
      );
      if (updated.matchedCount !== 2) throw new ConflictException('Hàng chờ vừa thay đổi.');
      await this.db.rankedMatches.create(
        [
          {
            _id: id,
            level,
            phased: true,
            sectionBreakMs: rankedSectionBreakMs,
            questionKey: randomBytes(32).toString('hex'),
            startsAt,
            endsAt: startsAt + rankedDurationMs,
            questions,
            players: [competitor(a), competitor(b)],
            result: null,
          },
        ],
        { session: tx },
      );
      return b._id;
    });
    if (paired) this.updates.next(paired);
    return this.status(userId);
  }

  async leaveQueue(userId: string): Promise<RankedStatus> {
    await this.db.rankedPlayers.updateOne(
      { _id: userId, activeMatch: null },
      { $set: { queuedAt: null, heartbeatAt: null } },
    );
    return this.status(userId);
  }

  async answer(
    userId: string,
    id: string,
    index: number,
    answer: RankedAnswer | null,
    token?: string,
  ): Promise<RankedStatus> {
    const receivedAt = Date.now();
    let opponent: string | undefined;
    await this.db.connection.transaction(async (tx) => {
      const match: Match | null = await this.db.rankedMatches.findById(id).session(tx).lean();
      const player = match?.players.find((entry) => entry.userId === userId);
      if (!match || !player) throw new NotFoundException('Không tìm thấy trận đấu.');
      opponent = match.players.find((entry) => entry.userId !== userId)?.userId;
      if (match.result) return;
      if (receivedAt >= match.endsAt) {
        await this.settle(match, tx);
        return;
      }
      if (receivedAt < match.startsAt) throw new ConflictException('Trận chưa bắt đầu.');
      const next = match.phased ? (player.nextQuestion ?? 0) : player.answered;
      if (index < next) return;
      const window = match.phased ? phaseAt(match, receivedAt) : null;
      if (
        match.phased &&
        (!window ||
          window.phase.kind === 'break' ||
          index !== Math.max(next, window.first) ||
          index >= window.limit)
      )
        throw new ConflictException('Câu hỏi đã hết giờ hoặc đã chuyển phần.');
      const question = match.questions[index];
      if ((!match.phased && index !== next) || !question)
        throw new ConflictException('Câu hỏi đã thay đổi. Hãy đồng bộ lại.');
      if (
        window?.phase.kind === 'listening' &&
        (answer === null || receivedAt < window.phase.answerOpensAt)
      )
        throw new ConflictException('Chỉ được chọn đáp án trong 5 giây cuối của câu nghe.');
      if ((player.blockedUntil ?? 0) > receivedAt)
        throw new ConflictException('Hãy đợi hết 3 giây phạt trước khi tiếp tục.');
      if (match.questionKey) {
        const expected = Buffer.from(questionToken(match.questionKey, userId, index), 'hex');
        const supplied = Buffer.from(token ?? '', 'hex');
        if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
          throw new ConflictException('Hãy tải câu hỏi hiện tại trước khi trả lời.');
      }
      let completedAt = receivedAt;
      if (answer === null) {
        completedAt += rankedSkipDelayMs;
        player.blockedUntil = completedAt;
      } else {
        const correct = isCorrect(answer, question.answer);
        (player.responses ??= []).push({ index, submitted: answer, correct });
        if (correct) {
          player.score += question.points ?? 1;
          player.scoreReachedAt = receivedAt;
        }
      }
      player.answered++;
      if (match.phased) player.nextQuestion = index + 1;
      else if (player.answered === match.questions.length && completedAt <= match.endsAt)
        player.elapsedMs = completedAt - match.startsAt;
      if (readyToSettle(match, receivedAt)) {
        await this.settle(match, tx);
      } else {
        await this.db.rankedMatches.updateOne(
          { _id: id },
          { $set: { players: match.players } },
          { session: tx },
        );
      }
    });
    if (opponent) this.updates.next(opponent);
    return this.status(userId);
  }

  async review(userId: string, id: string): Promise<RankedReviewItem[]> {
    const match: Match | null = await this.db.rankedMatches
      .findOne({ _id: id, 'players.userId': userId })
      .lean();
    const player = match?.players.find((entry) => entry.userId === userId);
    if (!match || !player) throw new NotFoundException('Không tìm thấy trận đấu.');
    if (!match.result) throw new ConflictException('Có thể xem lại sau khi trận kết thúc.');
    const responses = new Map(player.responses?.map((response) => [response.index, response]));
    return match.questions.map((item, index) => {
      const number =
        match.phased && item.question.kind === 'reading'
          ? index - (match.questions.length - 4) + 1
          : match.phased && item.question.kind === 'listening'
            ? index - (match.questions.length - 2) + 1
            : index + 1;
      const response = responses.get(index);
      return {
        index,
        number,
        question: item.question,
        submitted: response?.submitted ?? null,
        expected: item.answer,
        correct: response?.correct ?? null,
        points: item.points ?? 1,
      };
    });
  }

  private async settle(match: Match, tx: ClientSession) {
    const winner = winnerOf(match.players);
    const changes = eloChanges(match.players, winner);
    const settled = await this.db.rankedMatches.updateOne(
      { _id: match._id, result: null },
      { $set: { players: match.players, result: { winner, changes } } },
      { session: tx },
    );
    if (!settled.modifiedCount) return;
    if (winner && match.players.every((player) => player.responses?.length)) {
      const day = dayKey(new Date(match.endsAt));
      const account: Player | null = await this.db.rankedPlayers
        .findById(winner)
        .session(tx)
        .lean();
      const count = account?.rewardDay === day ? (account.rewardWins ?? 0) : 0;
      if (count < rankedDailyRewardWins) {
        const school = await this.db.schools.updateOne(
          { ownerId: winner },
          {
            $inc: {
              'state.gold': rankedWinReward.gold,
              'state.wood': rankedWinReward.wood,
              'state.knowledge': rankedWinReward.knowledge,
              'state.version': 1,
              version: 1,
            },
          },
          { session: tx },
        );
        if (school.modifiedCount) {
          await this.db.rankedPlayers.updateOne(
            { _id: winner },
            { $set: { rewardDay: day, rewardWins: count + 1 } },
            { session: tx },
          );
          await this.db.rankedMatches.updateOne(
            { _id: match._id },
            { $set: { 'result.reward': rankedWinReward } },
            { session: tx },
          );
        }
      }
    }
    for (const [index, player] of match.players.entries()) {
      await this.db.rankedPlayers.updateOne(
        { _id: player.userId, activeMatch: match._id },
        { $inc: { elo: changes[index] }, $set: { activeMatch: null, lastMatch: match._id } },
        { session: tx },
      );
    }
  }

  private view(match: Match, userId: string, now: number): RankedMatchView | null {
    const index = match.players.findIndex((entry) => entry.userId === userId);
    if (index < 0) return null;
    const player = match.players[index];
    const blockedUntil =
      !match.result && (player.blockedUntil ?? 0) > now ? player.blockedUntil! : null;
    const window = match.phased && !match.result ? phaseAt(match, now) : null;
    const phase = window?.phase ?? null;
    const opponent = match.players[1 - index];
    const questionIndex = window
      ? Math.max(window.first, player.nextQuestion ?? 0)
      : player.answered;
    const canAnswer =
      !match.result &&
      !blockedUntil &&
      now >= match.startsAt &&
      (!match.phased ||
        (window &&
          phase?.kind !== 'break' &&
          questionIndex < window.limit &&
          (phase?.kind !== 'listening' || now >= phase.answerOpensAt)));
    const current = canAnswer ? match.questions[questionIndex] : undefined;
    const last = player.responses?.at(-1);
    return {
      id: match._id,
      level: match.level,
      startsAt: match.startsAt,
      endsAt: match.endsAt,
      total: match.questions.length,
      you: scoreView(player),
      opponent: scoreView(opponent),
      blockedUntil,
      ...(match.phased
        ? {
            phase:
              window?.phase.kind === 'break'
                ? {
                    ...window.phase,
                    youPoints: sectionPoints(match, player, window.first, window.limit),
                    opponentPoints: sectionPoints(match, opponent, window.first, window.limit),
                  }
                : (window?.phase ?? null),
            phaseComplete: Boolean(
              window && phase?.kind !== 'break' && questionIndex >= window.limit,
            ),
            ...(current ? { questionIndex } : {}),
          }
        : {}),
      question: current ? { ...current.question, points: current.points ?? 1 } : null,
      ...(current && match.questionKey
        ? { questionToken: questionToken(match.questionKey, userId, questionIndex) }
        : {}),
      ...(!match.result && last
        ? {
            lastAnswer: {
              index: last.index,
              correct: last.correct,
              points: last.correct ? (match.questions[last.index]?.points ?? 1) : 0,
            },
          }
        : {}),
      result: resultFor(match, index),
    };
  }
}
