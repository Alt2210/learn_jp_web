import { randomUUID } from 'node:crypto';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  rankForElo,
  rankedDurationMs,
  rankedLeaderboardPageSize,
  rankedSkipDelayMs,
  startingElo,
  type JlptLevel,
  type RankedAnswer,
  type RankedLeaderboard,
  type RankedMatchView,
  type RankedScore,
  type RankedStatus,
} from '@learnjp/shared';
import type { ClientSession } from 'mongoose';
import { Database } from '../database';
import { rankedQuestions, type GradedRankedQuestion } from './question-bank';

const heartbeatMs = 15_000;
const countdownMs = 4_000;

interface Player {
  _id: string;
  elo: number;
  activeMatch: string | null;
  lastMatch: string | null;
  queuedAt: number | null;
  heartbeatAt: number | null;
}

interface Competitor extends RankedScore {
  userId: string;
  blockedUntil?: number;
  scoreReachedAt?: number;
}

interface Match {
  _id: string;
  level: JlptLevel;
  startsAt: number;
  endsAt: number;
  players: [Competitor, Competitor];
  questions: GradedRankedQuestion[];
  result: { winner: string | null; changes: [number, number] } | null;
}

function scoreView({ name, elo, score, answered, elapsedMs }: Competitor): RankedScore {
  return { name, elo, score, answered, elapsedMs };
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
    match.players.every(
      (player) => player.elapsedMs !== null && match.startsAt + player.elapsedMs <= now,
    )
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
    await this.db.connection.transaction(async (tx) => {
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

      const names: { ownerId: string; state: { profile: { schoolName: string } } }[] =
        await this.db.schools
          .find({ ownerId: { $in: [a._id, b._id] } })
          .select('ownerId state.profile.schoolName')
          .session(tx)
          .lean();
      const competitor = (player: Player): Competitor => ({
        userId: player._id,
        name:
          names.find((school) => school.ownerId === player._id)?.state.profile.schoolName ??
          'Trường khách',
        elo: player.elo,
        score: 0,
        answered: 0,
        elapsedMs: null,
      });
      const level = rankForElo(Math.min(a.elo, b.elo)).level;
      const startsAt = Date.now() + countdownMs;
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
            startsAt,
            endsAt: startsAt + rankedDurationMs,
            questions: rankedQuestions(level),
            players: [competitor(a), competitor(b)],
            result: null,
          },
        ],
        { session: tx },
      );
    });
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
  ): Promise<RankedStatus> {
    const receivedAt = Date.now();
    await this.db.connection.transaction(async (tx) => {
      const match: Match | null = await this.db.rankedMatches.findById(id).session(tx).lean();
      const player = match?.players.find((entry) => entry.userId === userId);
      if (!match || !player) throw new NotFoundException('Không tìm thấy trận đấu.');
      if (match.result) return;
      if (receivedAt >= match.endsAt) {
        await this.settle(match, tx);
        return;
      }
      if (receivedAt < match.startsAt) throw new ConflictException('Trận chưa bắt đầu.');
      if (index < player.answered) return;
      const question = match.questions[index];
      if (index !== player.answered || !question)
        throw new ConflictException('Câu hỏi đã thay đổi. Hãy đồng bộ lại.');
      if ((player.blockedUntil ?? 0) > receivedAt)
        throw new ConflictException('Hãy đợi hết 3 giây phạt trước khi tiếp tục.');
      let completedAt = receivedAt;
      if (answer === null) {
        completedAt += rankedSkipDelayMs;
        player.blockedUntil = completedAt;
      } else if (isCorrect(answer, question.answer)) {
        player.score += question.points ?? 1;
        player.scoreReachedAt = receivedAt;
      }
      player.answered++;
      if (player.answered === match.questions.length && completedAt <= match.endsAt)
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
    return this.status(userId);
  }

  private async settle(match: Match, tx: ClientSession) {
    const winner = winnerOf(match.players);
    const changes = eloChanges(match.players, winner);
    await this.db.rankedMatches.updateOne(
      { _id: match._id, result: null },
      { $set: { players: match.players, result: { winner, changes } } },
      { session: tx },
    );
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
    const current = match.questions[player.answered];
    return {
      id: match._id,
      level: match.level,
      startsAt: match.startsAt,
      endsAt: match.endsAt,
      total: match.questions.length,
      you: scoreView(player),
      opponent: scoreView(match.players[1 - index]),
      blockedUntil,
      question:
        !match.result && now >= match.startsAt && !blockedUntil && current
          ? { ...current.question, points: current.points ?? 1 }
          : null,
      result: match.result && {
        outcome:
          match.result.winner === null ? 'draw' : match.result.winner === userId ? 'win' : 'loss',
        eloChange: match.result.changes[index],
      },
    };
  }
}
