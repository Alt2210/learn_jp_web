import 'reflect-metadata';
import { beforeAll, beforeEach, afterAll, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { readdir, readFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { projectRoot } from '../apps/api/src/paths';
import { randomUUID } from 'node:crypto';
import { createApp } from '../apps/api/src/app';
import { Database } from '../apps/api/src/database';
import { AuthService } from '../apps/api/src/auth';
import { GameService } from '../apps/api/src/game';
import { ExplainService } from '../apps/api/src/explain';
import type { INestApplication } from '@nestjs/common';
import { dayKey, rankedDailyRewardWins } from '@learnjp/shared';
let app: INestApplication,
  db: Database,
  agent: ReturnType<typeof request.agent>,
  other: ReturnType<typeof request.agent>,
  csrf = '',
  userId = '';
const profile = {
  principalName: 'Trinh',
  schoolName: 'Sakura test',
  entryLevel: 'new',
  dailyGoal: 10,
};
const write = (url: string, body: any) =>
  agent
    .post('/api' + url)
    .set('x-csrf-token', csrf)
    .send(body);
beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  app = await createApp('mongodb://127.0.0.1:27017/learnjp_test_' + Date.now() + '?replicaSet=rs0');
  db = app.get(Database);
  agent = request.agent(app.getHttpServer());
  other = request.agent(app.getHttpServer());
  const a = await agent
    .post('/api/auth/register')
    .send({ ...profile, email: 'a@example.test', password: 'secure-password-123' });
  expect(a.status).toBe(201);
  csrf = a.body.csrf;
  userId = a.body.user.id;
  const b = await other
    .post('/api/auth/register')
    .send({ ...profile, email: 'b@example.test', password: 'secure-password-123' });
  expect(b.status).toBe(201);
});
// These cases reuse the same account and run several minutes of play in seconds.
beforeEach(async () => {
  await app.get(AuthService).accountLimit.resetKey(userId);
});
afterAll(async () => {
  if (db) await db.connection.dropDatabase();
  await app?.close();
});
describe('NestJS với MongoDB replica set thực', () => {
  it('health và 35 câu, 10 bài được seed không lộ đáp án', async () => {
    expect((await request(app.getHttpServer()).get('/api/health')).body.database).toBe('mongodb');
    const cat = await agent.get('/api/catalog');
    expect(cat.body.flatMap((u: any) => u.lessons)).toHaveLength(10);
    expect(cat.body[0].lessons[0].questions[0]).not.toHaveProperty('correctIndex');
    expect(await db.questions.countDocuments()).toBe(35);
  });
  it('cookie HttpOnly và API riêng tư từ chối truy cập ẩn danh/CSRF', async () => {
    expect((await request(app.getHttpServer()).get('/api/school')).status).toBe(401);
    expect((await agent.post('/api/school/action').send({})).status).toBe(403);
    const me = await agent.get('/api/auth/me');
    expect(me.body.user.id).toBe(userId);
  });
  it('opens campuses by default and checks access again after the owner closes them', async () => {
    const path = '/api/school-visits';
    const school = await db.schools.findOne({ ownerId: userId }).lean();
    const visitPath = path + '/' + school._id;
    const settingsPath = path + '/settings';
    const anonymous = request(app.getHttpServer());

    expect((await anonymous.get(path)).status).toBe(401);
    expect((await anonymous.get(visitPath)).status).toBe(401);
    expect(school.visitsEnabled).toBe(true);
    expect((await agent.get(settingsPath)).body).toEqual({ enabled: true });
    expect((await other.get(visitPath)).status).toBe(200);
    expect((await agent.put(settingsPath).send({ enabled: true })).status).toBe(403);

    const ownerSettings = (enabled: boolean) =>
      agent.put(settingsPath).set('x-csrf-token', csrf).send({ enabled });
    await db.schools.updateOne({ _id: school._id }, { $unset: { visitsEnabled: 1 } });
    expect((await agent.get(settingsPath)).body).toEqual({ enabled: true });
    try {
      const summary = { id: String(school._id), name: profile.schoolName, level: 1 };
      expect((await other.get(path).query({ q: 'sakura' })).body).toEqual({
        schools: [summary],
        nextCursor: null,
      });
      expect((await other.get(path).query({ q: '.*' })).body.schools).toEqual([]);
      expect((await agent.get(path)).body.schools).not.toContainEqual(summary);
      const visit = await other.get(visitPath);
      expect(visit.status).toBe(200);
      expect(visit.headers['cache-control']).toBe('private, no-store');
      const snapshot = school.state;
      expect(visit.body).toEqual({
        ...summary,
        campus: {
          plots: snapshot.plots,
          placements: snapshot.placements,
          facilities: { fac_1: { level: 1 }, fac_2: { level: 1 }, fac_3: { level: 1 } },
          residents: snapshot.residents,
        },
      });

      const visitorSession = await other.get('/api/auth/me');
      const forge = await other
        .put(settingsPath)
        .set('x-csrf-token', visitorSession.body.csrf)
        .send({ enabled: false, ownerId: userId });
      expect(forge.status).toBe(200);
      expect((await other.get(visitPath)).status).toBe(200);
    } finally {
      expect((await ownerSettings(false)).body).toEqual({ enabled: false });
    }
    expect((await agent.get(settingsPath)).body).toEqual({ enabled: false });
    expect((await other.get(visitPath)).status).toBe(404);
    expect((await other.get(path)).body.schools).toEqual([]);
    expect((await agent.get('/api/school')).body).toEqual(school.state);
  });
  it('không cấp admin từ payload đăng ký và từ chối API admin', async () => {
    expect((await agent.get('/api/admin/stats')).status).toBe(403);
    expect((await db.users.findById(userId)).role).toBe('player');
  });
  it('pairs two users with the same timed JLPT round and settles Elo exactly once', async () => {
    const ranked = '/api/ranked';
    const otherSession = await other.get('/api/auth/me');
    const otherCsrf = otherSession.body.csrf;
    const otherId = otherSession.body.user.id;
    const ownSchool = await db.school(userId);
    const rivalSchool = await db.school(otherId);
    expect((await request(app.getHttpServer()).get(ranked)).status).toBe(401);
    const boardPath = ranked + '/leaderboard';
    expect((await request(app.getHttpServer()).get(boardPath)).status).toBe(401);
    const initialBoard = await agent.get(boardPath);
    expect(initialBoard.body).toMatchObject({
      page: 1,
      totalPages: 1,
      totalPlayers: 2,
      you: { position: 1, elo: 1000 },
    });
    expect(initialBoard.body.entries).toHaveLength(2);
    expect(initialBoard.body.entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ isYou: true, position: 1, elo: 1000, played: false }),
        expect.objectContaining({ isYou: false, position: 1, elo: 1000, played: false }),
      ]),
    );
    expect((await agent.post(ranked + '/queue')).status).toBe(403);
    expect((await agent.get(ranked)).body.elo).toBe(1000);
    const joined = await agent.post(ranked + '/queue').set('x-csrf-token', csrf);
    expect(joined.body).toMatchObject({ searching: true, match: null });
    const paired = await other.post(ranked + '/queue').set('x-csrf-token', otherCsrf);
    expect(paired.status, paired.text).toBe(201);
    const match = paired.body.match;
    expect(match.level).toBe('N5');
    expect(match.endsAt - match.startsAt).toBe(130_000);
    expect(match.question).toBeNull();
    expect(match.startsAt - paired.body.serverTime).toBeGreaterThan(4000);
    expect(match.you.schoolLevel).toBe(1);
    expect(match.total).toBe(60);
    const endpoint = ranked + '/matches/' + match.id + '/answers';
    const reviewPath = ranked + '/matches/' + match.id + '/review';
    const explainRanked = (index: number, client = agent, token = csrf) =>
      client
        .post(ranked + '/matches/' + match.id + '/explain')
        .set('x-csrf-token', token)
        .send({ index });
    const submit = (
      client: typeof agent,
      token: string,
      index: number,
      answer: unknown,
      questionToken?: string,
    ) => client.post(endpoint).set('x-csrf-token', token).send({ index, answer, questionToken });
    async function answerDisplayed(
      client: typeof agent,
      token: string,
      index: number,
      answer: unknown,
    ) {
      const { body } = await client.get(ranked);
      expect(body.match.questionIndex).toBe(index);
      expect(body.match.questionToken).toMatch(/^[0-9a-f]{64}$/);
      return submit(client, token, index, answer, body.match.questionToken);
    }
    expect((await submit(agent, csrf, 0, 'かな')).status).toBe(409);
    const round = await db.rankedMatches.findById(match.id).lean();
    async function setElapsed(elapsed: number) {
      const startsAt = Date.now() - elapsed;
      await db.rankedMatches.updateOne(
        { _id: match.id },
        { $set: { startsAt, endsAt: startsAt + 130_000 } },
      );
    }
    await setElapsed(100);
    const [left, right] = await Promise.all([agent.get(ranked), other.get(ranked)]);
    expect(left.body.match.id).toBe(right.body.match.id);
    expect(left.body.match.question).toEqual({ ...round.questions[0].question, points: 10 });
    expect(right.body.match.question).toEqual(left.body.match.question);
    expect(left.body.match).not.toHaveProperty('questions');
    expect(left.body.match.question).not.toHaveProperty('answer');
    expect(left.body.match.questionToken).not.toBe(right.body.match.questionToken);
    expect(left.body.match.you).not.toHaveProperty('responses');
    expect((await agent.get(reviewPath)).status).toBe(409);
    expect((await explainRanked(0)).status).toBe(409);
    expect((await submit(agent, csrf, 0, round.questions[0].answer)).status).toBe(409);
    expect(
      (await submit(agent, csrf, 0, round.questions[0].answer, right.body.match.questionToken))
        .status,
    ).toBe(409);
    expect((await submit(agent, csrf, 1, round.questions[1].answer)).status).toBe(409);

    const skippedAt = Date.now();
    const skip = await answerDisplayed(agent, csrf, 0, null);
    expect(skip.status, skip.text).toBe(201);
    expect(skip.body.match).toMatchObject({ you: { score: 0, answered: 1 }, question: null });
    expect(skip.body.match.blockedUntil).toBeGreaterThanOrEqual(skippedAt + 3000);
    const replay = await submit(agent, csrf, 0, null);
    expect(replay.body.match.blockedUntil).toBe(skip.body.match.blockedUntil);
    expect((await agent.get(ranked)).body.match.question).toBeNull();
    expect((await submit(agent, csrf, 1, round.questions[1].answer)).status).toBe(409);
    const otherAnswer = await answerDisplayed(other, otherCsrf, 0, round.questions[0].answer);
    expect(otherAnswer.body.match.you).toMatchObject({ score: 10, answered: 1 });
    expect(otherAnswer.body.match.question).not.toBeNull();

    await db.rankedMatches.updateOne(
      { _id: match.id, 'players.userId': userId },
      { $set: { 'players.$.blockedUntil': Date.now() - 1 } },
    );
    const speed = await answerDisplayed(agent, csrf, 1, round.questions[1].answer);
    expect(speed.body.match).toMatchObject({
      phase: { kind: 'speed' },
      you: { score: 10 },
      lastAnswer: { index: 1, correct: true, points: 10 },
    });
    expect((await submit(agent, csrf, 56, round.questions[56].answer)).status).toBe(409);

    await setElapsed(30_100);
    async function expectBreak(section: string, youPoints: number, opponentPoints: number) {
      const [left, right] = await Promise.all([agent.get(ranked), other.get(ranked)]);
      expect(left.body.match).toMatchObject({
        phase: { kind: 'break', section, youPoints, opponentPoints },
        question: null,
        result: null,
      });
      expect(right.body.match).toMatchObject({
        phase: { kind: 'break', section, youPoints: opponentPoints, opponentPoints: youPoints },
        question: null,
      });
      expect(left.body.match.phase.endsAt - left.body.match.phase.startsAt).toBe(5000);
      expect(left.body.match.phase.endsAt).toBe(right.body.match.phase.endsAt);
      expect(left.body.match).not.toHaveProperty('questionToken');
    }
    await expectBreak('speed', 10, 10);
    expect((await submit(agent, csrf, 56, round.questions[56].answer)).status).toBe(409);
    await setElapsed(35_100);
    const reading = await agent.get(ranked);
    expect(reading.body.match).toMatchObject({
      phase: { kind: 'reading' },
      questionIndex: 56,
      question: { kind: 'reading', points: 50 },
    });
    expect(reading.body.match.phase.endsAt - reading.body.match.phase.startsAt).toBe(45_000);
    expect((await submit(agent, csrf, 2, round.questions[2].answer)).status).toBe(409);
    const firstRead = await answerDisplayed(agent, csrf, 56, round.questions[56].answer);
    expect(firstRead.body.match).toMatchObject({ questionIndex: 57, you: { score: 60 } });
    const wrongChoice = (round.questions[57].answer + 1) % 4;
    const secondRead = await answerDisplayed(agent, csrf, 57, wrongChoice);
    expect(secondRead.body.match).toMatchObject({
      question: null,
      phaseComplete: true,
      you: { score: 60 },
      lastAnswer: { index: 57, correct: false, points: 0 },
    });

    await setElapsed(80_100);
    await expectBreak('reading', 50, 0);
    expect((await submit(agent, csrf, 58, round.questions[58].answer)).status).toBe(409);

    await setElapsed(85_100);
    const hearing = await agent.get(ranked);
    expect(hearing.body.match).toMatchObject({
      phase: { kind: 'listening', number: 1 },
      question: null,
      phaseComplete: false,
    });
    expect(hearing.body.match.phase).not.toHaveProperty('options');
    expect(hearing.body.match.phase.answerOpensAt - hearing.body.match.phase.startsAt).toBe(15_000);
    expect(hearing.body.match.phase.endsAt - hearing.body.match.phase.answerOpensAt).toBe(5_000);
    expect((await submit(agent, csrf, 58, round.questions[58].answer)).status).toBe(409);
    await setElapsed(100_100);
    const audioAnswer = await agent.get(ranked);
    expect(audioAnswer.body.match).toMatchObject({
      questionIndex: 58,
      question: { kind: 'listening', points: 20 },
    });
    expect((await submit(agent, csrf, 58, null)).status).toBe(409);
    const heard = await answerDisplayed(agent, csrf, 58, round.questions[58].answer);
    expect(heard.body.match).toMatchObject({
      question: null,
      phaseComplete: true,
      you: { score: 80 },
    });

    await setElapsed(105_100);
    expect((await other.get(ranked)).body.match).toMatchObject({
      phase: { kind: 'listening', number: 2 },
      question: null,
    });
    await setElapsed(120_100);
    expect((await submit(other, otherCsrf, 58, round.questions[58].answer)).status).toBe(409);
    const last = await answerDisplayed(other, otherCsrf, 59, round.questions[59].answer);
    expect(last.body.match).toMatchObject({ you: { score: 30 }, result: null });
    await setElapsed(125_100);
    await expectBreak('listening', 20, 20);
    await setElapsed(130_100);
    const winner = await agent.get(ranked);
    const loser = await other.get(ranked);
    expect(winner.body).toMatchObject({
      elo: 1016,
      match: {
        result: { outcome: 'win', eloChange: 16, reward: { gold: 30, wood: 15, knowledge: 5 } },
      },
    });
    expect(loser.body).toMatchObject({
      elo: 984,
      match: { result: { outcome: 'loss', eloChange: -16 } },
    });
    expect((await submit(agent, csrf, 59, 0)).body.elo).toBe(1016);
    expect(await db.school(userId)).toMatchObject({
      gold: ownSchool.gold + 30,
      wood: ownSchool.wood + 15,
      knowledge: ownSchool.knowledge + 5,
      version: ownSchool.version + 1,
    });
    expect(await db.school(otherId)).toEqual(rivalSchool);
    const history = await agent.get(ranked + '/history');
    expect(history.status, history.text).toBe(200);
    expect(history.body).toHaveLength(1);
    expect(history.body[0]).toMatchObject({
      id: match.id,
      eloBefore: 1000,
      score: 80,
      opponentScore: 30,
      sections: { speed: 10, reading: 50, listening: 20 },
      opponentSections: { speed: 10, reading: 0, listening: 20 },
    });
    expect(history.body[0]).not.toHaveProperty('questions');
    expect((await request(app.getHttpServer()).get(reviewPath)).status).toBe(401);
    const review = await agent.get(reviewPath);
    expect(review.status, review.text).toBe(200);
    const explainer = app.get(ExplainService);
    const original = explainer.generate;
    const generate = vi.fn(async (prompt: string) => 'Giải thích ' + prompt.length);
    explainer.generate = generate;
    try {
      expect((await explainRanked(1)).status).toBe(400);
      expect((await explainRanked(60)).status).toBe(400);
      const first = await explainRanked(57);
      expect(first.status, first.text).toBe(201);
      expect(generate.mock.calls[0][0]).toContain(round.questions[57].question.passage);
      expect(generate.mock.calls[0][0]).toContain(
        round.questions[57].question.options[wrongChoice],
      );
      expect((await explainRanked(57)).body).toEqual(first.body);
      expect(generate).toHaveBeenCalledTimes(1);
      expect((await explainRanked(58, other, otherCsrf)).status).toBe(201);
      expect(generate.mock.calls[1][0]).toContain('Nội dung bài nghe:');
      expect(generate.mock.calls[1][0]).toContain('(bỏ qua, không trả lời)');
      expect((await explainRanked(8, other, otherCsrf)).status).toBe(201);
      const arrange = round.questions[8];
      const sentence = arrange.answer.map((i: number) => arrange.question.tokens[i]).join(' ');
      expect(generate.mock.calls[2][0]).toContain('<dap_an_dung>' + sentence + '</dap_an_dung>');
    } finally {
      explainer.generate = original;
    }
    expect(review.body.map((item: { index: number }) => item.index)).toEqual(
      Array.from({ length: 60 }, (_, index) => index),
    );
    expect(review.body[0]).toMatchObject({
      submitted: null,
      expected: round.questions[0].answer,
      correct: null,
    });
    expect(review.body[57]).toMatchObject({
      number: 2,
      question: { kind: 'reading' },
      submitted: wrongChoice,
      expected: round.questions[57].answer,
      correct: false,
      points: 50,
    });
    expect(review.body[58]).toMatchObject({ number: 1, correct: true, points: 20 });
    expect(review.body[59]).toMatchObject({
      number: 2,
      submitted: null,
      expected: round.questions[59].answer,
      correct: null,
    });
    const otherReview = await other.get(reviewPath);
    expect(otherReview.body).toHaveLength(60);
    expect(otherReview.body[57]).toMatchObject({ submitted: null, correct: null });
    expect(otherReview.body[59]).toMatchObject({
      submitted: round.questions[59].answer,
      correct: true,
    });

    const privateSchool = await db.schools
      .findOneAndUpdate({ ownerId: otherId }, { $set: { visitsEnabled: false } })
      .lean();
    try {
      const board = await agent.get(boardPath);
      expect(board.body).toEqual({
        entries: [
          { position: 1, name: profile.schoolName, elo: 1016, isYou: true, played: true },
          { position: 2, name: 'Trường ẩn danh', elo: 984, isYou: false, played: true },
        ],
        you: { position: 1, elo: 1016 },
        page: 1,
        totalPages: 1,
        totalPlayers: 2,
      });
      expect((await other.get(boardPath)).body.you).toEqual({ position: 2, elo: 984 });
    } finally {
      await db.schools.updateOne(
        { ownerId: otherId },
        { $set: { visitsEnabled: privateSchool.visitsEnabled !== false } },
      );
    }

    await agent.post(ranked + '/queue').set('x-csrf-token', csrf);
    const second = await other.post(ranked + '/queue').set('x-csrf-token', otherCsrf);
    const secondId = second.body.match.id;
    expect(secondId).not.toBe(match.id);
    const secondRound = await db.rankedMatches.findById(secondId).lean();
    const waitingPlayer = secondRound.players.find(
      (player: { userId: string }) => player.userId === otherId,
    );
    waitingPlayer.score = 30;
    waitingPlayer.answered = 3;
    waitingPlayer.responses = [{ index: 0, submitted: 0, correct: true }];
    const fastPlayer = secondRound.players.find(
      (player: { userId: string }) => player.userId === userId,
    );
    fastPlayer.score = 20;
    fastPlayer.answered = 60;
    fastPlayer.elapsedMs = 10_000;
    fastPlayer.responses = [{ index: 0, submitted: 0, correct: false }];
    const endsAt = Date.now() - 1;
    await db.rankedPlayers.updateOne(
      { _id: otherId },
      {
        $set: { rewardDay: dayKey(new Date(endsAt)), rewardWins: rankedDailyRewardWins },
      },
    );
    await db.rankedMatches.updateOne(
      { _id: secondId },
      { $set: { endsAt, players: secondRound.players } },
    );
    const [timedOut, timeoutWinner] = await Promise.all([agent.get(ranked), other.get(ranked)]);
    expect(timedOut.body.match.result.outcome).toBe('loss');
    expect(timeoutWinner.body.match.result.outcome).toBe('win');
    expect(timeoutWinner.body.match.result).not.toHaveProperty('reward');
    expect(await db.school(otherId)).toEqual(rivalSchool);
    expect(timedOut.body.elo + timeoutWinner.body.elo).toBe(2000);
    expect(
      (await agent.get(ranked + '/history')).body.map((entry: { id: string }) => entry.id),
    ).toEqual([secondId, match.id]);
    await db.schools.updateOne(
      { ownerId: userId },
      {
        $set: {
          'state.gold': ownSchool.gold,
          'state.wood': ownSchool.wood,
          'state.knowledge': ownSchool.knowledge,
        },
      },
    );
  });
  it('paginates all schools, preserving ties across pages and including unplayed accounts', async () => {
    const players = Array.from({ length: 26 }, (_, index) => ({
      _id: 'leaderboard-fixture-' + index,
      elo: index === 25 ? 1300 : 1200,
      lastMatch: 'leaderboard-fixture-round',
    }));
    const unplayedOwner = 'leaderboard-fixture-unplayed';
    const ids = players.map(({ _id }) => _id);
    const owners = [...ids, unplayedOwner];
    try {
      await db.rankedPlayers.insertMany(players);
      await db.schools.insertMany(
        owners.map((ownerId) => ({
          ownerId,
          version: 0,
          state: { profile: { schoolName: ownerId === unplayedOwner ? 'New school' : ownerId } },
        })),
      );
      const endpoint = '/api/ranked/leaderboard';
      const first = await agent.get(endpoint);
      expect(first.status, first.text).toBe(200);
      expect(first.body).toMatchObject({ page: 1, totalPages: 2, totalPlayers: 29 });
      expect(first.body.entries).toHaveLength(25);
      expect(first.body.entries[0]).toMatchObject({ position: 1, elo: 1300 });
      expect(first.body.entries[24]).toMatchObject({ position: 2, elo: 1200 });
      expect(first.body.entries.every((entry: { isYou: boolean }) => !entry.isYou)).toBe(true);

      const next = await agent.get(endpoint).query({ page: 2 });
      expect(next.status, next.text).toBe(200);
      expect(next.body).toMatchObject({ page: 2, totalPages: 2, totalPlayers: 29 });
      expect(next.body.entries).toHaveLength(4);
      expect(next.body.entries[0]).toMatchObject({ position: 2, elo: 1200 });
      expect(next.body.entries[0].name).not.toBe(first.body.entries[24].name);
      expect(next.body.entries[2]).toEqual({
        position: 28,
        name: 'New school',
        elo: 1000,
        isYou: false,
        played: false,
      });
      const status = await agent.get('/api/ranked');
      expect(first.body.you).toEqual({ position: 29, elo: status.body.elo });
      expect(next.body.you).toEqual(first.body.you);
      expect((await agent.get(endpoint).query({ page: 3 })).body.entries).toEqual([]);
      expect((await agent.get(endpoint).query({ page: 0 })).status).toBe(400);
    } finally {
      await db.schools.deleteMany({ ownerId: { $in: owners } });
      await db.rankedPlayers.deleteMany({ _id: { $in: ids } });
    }
  });
  it('reading the current session repeatedly does not consume authentication write limits', async () => {
    for (let i = 0; i < 55; i++) expect((await agent.get('/api/auth/me')).status).toBe(200);
  });
  it('shares the quota across sessions of one account but not other students on the same IP', async () => {
    const same = request.agent(app.getHttpServer());
    await same
      .post('/api/auth/login')
      .send({ email: 'a@example.test', password: 'secure-password-123' })
      .expect(201);
    for (let i = 0; i < 120; i++) await agent.get('/api/school').expect(200);
    await same.get('/api/auth/me').expect(429);
    await other.get('/api/school').expect(200);
  });
  it('shares a bank load and reloads after both admin writes, without a stale role', async () => {
    const path = '/api/admin/questions/test-cache';
    const item = {
      id: 'test-cache',
      type: 'multipleChoice',
      text: 'Test',
      options: ['a', 'b'],
      correctOptionIndex: 0,
      version: 1,
      skillCategory: 'goi',
      difficultyLevel: 1,
    };
    const start = () => write('/sessions', { activity: 'quiz' }).expect(201);
    app.get(GameService).invalidateBank();
    const spy = vi.spyOn(db.questions, 'find');
    try {
      await Promise.all([start(), start()]);
      expect(spy).toHaveBeenCalledTimes(1);
      await db.users.updateOne({ _id: userId }, { $set: { role: 'admin' } });
      await agent.put(path).set('x-csrf-token', csrf).send(item).expect(200);
      await start();
      expect(spy).toHaveBeenCalledTimes(2);
      await agent.delete(path).set('x-csrf-token', csrf).expect(200);
      await start();
      expect(spy).toHaveBeenCalledTimes(3);
    } finally {
      spy.mockRestore();
      await db.users.updateOne({ _id: userId }, { $set: { role: 'player' } });
      await db.questions.deleteOne({ _id: item.id });
      app.get(GameService).invalidateBank();
    }
    await agent.get('/api/admin/stats').expect(403);
  });
  it('học bài, thưởng một lần và không thưởng lại khi học lại', async () => {
    const cat = await db.catalogs.findById('n5').lean();
    const lesson = cat.units[0].lessons[0];
    for (let repeat = 0; repeat < 2; repeat++) {
      let s = (await write('/sessions', { activity: 'lesson', level: 1, lessonId: lesson.id }))
        .body;
      for (let i = 0; i < lesson.questions.length; i++) {
        const r = await write('/sessions/' + s.id + '/answer', {
          index: i,
          answer: lesson.questions[i].correctIndex,
        });
        expect(r.status, r.text).toBe(201);
      }
      const op = randomUUID(),
        r = await write('/sessions/' + s.id + '/finish', { operationId: op });
      expect(r.status, r.text).toBe(201);
      expect(r.body.extra.reward.gold).toBe(repeat === 0 ? 50 : 0);
      const retry = await write('/sessions/' + s.id + '/finish', { operationId: op });
      expect(retry.body).toEqual(r.body);
    }
    const school = await db.school(userId);
    expect(school.gold).toBe(150);
    expect(school.lessons).toHaveLength(1);
  });
  it('mở đất đúng một lần, xung đột version không ghi đè', async () => {
    const s = await db.school(userId),
      op = randomUUID();
    const payload = { version: s.version, operationId: op, action: { kind: 'plot', plot: 5 } };
    const r = await write('/school/action', payload);
    expect(r.status, r.text).toBe(201);
    const retry = await write('/school/action', payload);
    expect(retry.body).toEqual(r.body);
    expect(
      (
        await write('/school/action', {
          ...payload,
          operationId: randomUUID(),
          action: {
            kind: 'place',
            placement: { id: 'flowers1', kind: 'flowers', x: 8, y: 8, rotated: false },
          },
        })
      ).status,
    ).toBe(409);
    expect((await db.school(userId)).gold).toBe(100);
  });
  it('hai thao tác cùng version chỉ một thao tác được ghi', async () => {
    const s = await db.school(userId);
    const payload = (x: number) => ({
      version: s.version,
      operationId: randomUUID(),
      action: {
        kind: 'place',
        placement: { id: randomUUID(), kind: 'flowers', x, y: 8, rotated: false },
      },
    });
    const rs = await Promise.all([
      write('/school/action', payload(8)),
      write('/school/action', payload(9)),
    ]);
    expect(rs.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await db.school(userId)).gold).toBe(90);
  });
  it('server chấm vượt rào, khóa câu, thưởng và trả lại kết quả khi gửi trùng', async () => {
    const s = (await write('/sessions', { activity: 'runner', level: 1 })).body;
    expect(s.question).not.toHaveProperty('answer');
    const doc = await db.games.findById(s.id).lean();
    for (let i = 0; i < 8; i++) {
      const r = await write('/sessions/' + s.id + '/answer', {
        index: i,
        answer: doc.questions[i].answer,
      });
      expect(r.status, r.text).toBe(201);
    }
    const op = randomUUID();
    const r = await write('/sessions/' + s.id + '/finish', { operationId: op });
    expect(r.body.extra.reward).toEqual({ gold: 72, wood: 36, knowledge: 8, xp: 30 });
    const repeat = await write('/sessions/' + s.id + '/finish', { operationId: randomUUID() });
    expect(repeat.body.extra).toEqual(r.body.extra);
    expect((await db.school(userId)).history.filter((h) => h.sessionId === s.id)).toHaveLength(1);
    expect((await write('/sessions/' + s.id + '/answer', { index: 0, answer: 0 })).status).toBe(
      409,
    );
  });
  it('không truy cập phiên của người dùng khác', async () => {
    const session = (await write('/sessions', { activity: 'quiz', level: 1 })).body;
    expect((await other.get('/api/sessions/' + session.id)).status).toBe(404);
    const s = await other.get('/api/school');
    expect(s.body.gold).toBe(100);
    expect(s.body.ownerId).not.toBe(userId);
  });
  it('tất cả hoạt động tạo được phiên đúng loại nội dung', async () => {
    for (const activity of [
      'catch',
      'arrange',
      'verb',
      'locker',
      'drawing',
      'listening',
      'dialogue',
      'reading',
      'quiz',
    ]) {
      const r = await write('/sessions', { activity, level: 1 });
      expect(r.status, activity + ': ' + r.text).toBe(201);
      expect(r.body.total).toBeGreaterThan(0);
      expect(r.body.question.id).toBeTruthy();
    }
  });
  it('thi thử đúng 25 câu và deadline không thay đổi khi reload', async () => {
    const r = await write('/sessions', { activity: 'exam', level: 1 });
    expect(r.status, r.text).toBe(201);
    expect(r.body.total).toBe(25);
    expect(r.body.questions).toHaveLength(25);
    const restore = await agent.get('/api/sessions/' + r.body.id);
    expect(restore.body.expiresAt).toBe(r.body.expiresAt);
    expect(
      (await write('/sessions/' + r.body.id + '/finish', { operationId: randomUUID() })).status,
    ).toBe(201);
  });
  it('tệp riêng tư kiểm tra ownership, admin phản hồi có version', async () => {
    const r = await agent
      .post('/api/support')
      .set('x-csrf-token', csrf)
      .field('operationId', randomUUID())
      .field('title', 'Lỗi hiển thị')
      .field('body', 'Tôi muốn hỏi về bản đồ trường học.')
      .attach('files', Buffer.from('diagnostic text'), 'notes.txt');
    expect(r.status, r.text).toBe(201);
    const list = await agent.get('/api/support');
    const ticket = list.body[0];
    expect(ticket.attachments[0]).not.toHaveProperty('key');
    expect(
      (await other.get('/api/support/' + ticket._id + '/files/' + ticket.attachments[0].id)).status,
    ).toBe(404);
    expect(
      (await agent.get('/api/support/' + ticket._id + '/files/' + ticket.attachments[0].id)).text,
    ).toBe('diagnostic text');
    await db.users.updateOne({ _id: userId }, { $set: { role: 'admin' } });
    const reply = await agent
      .put('/api/admin/tickets/' + ticket._id)
      .set('x-csrf-token', csrf)
      .send({ response: 'Chúng tôi đã nhận và kiểm tra.', version: 0 });
    expect(reply.status, reply.text).toBe(200);
    const read = await write('/support/' + ticket._id + '/read', {});
    expect(read.status).toBe(201);
    const record = await db.tickets.findById(ticket._id);
    expect(record.readVersion).toBe(record.responseVersion);
    await db.users.updateOne({ _id: userId }, { $set: { role: 'player' } });
  });
  it('Game rules: lesson unlock and the 75% completion threshold', async () => {
    const catalog = await db.catalogs.findById('n5').lean(),
      lessons = catalog.units.flatMap((u: any) => u.lessons);
    expect(
      (await write('/sessions', { activity: 'lesson', level: 1, lessonId: lessons.at(-1).id }))
        .status,
    ).toBe(400);
    const game = (
      await write('/sessions', { activity: 'lesson', level: 1, lessonId: lessons[1].id })
    ).body;
    for (let i = 0; i < lessons[1].questions.length; i++)
      expect(
        (
          await write('/sessions/' + game.id + '/answer', {
            index: i,
            answer:
              (lessons[1].questions[i].correctIndex + 1) % lessons[1].questions[i].options.length,
          })
        ).status,
      ).toBe(201);
    expect(
      (await write('/sessions/' + game.id + '/finish', { operationId: randomUUID() })).status,
    ).toBe(400);
    expect((await db.school(userId)).lessons).not.toContain(lessons[1].id);
  });
  it('Game rules: choice verbs, six Kanji lockers, and no repeated arrange question before exhaustion', async () => {
    const verb = (await write('/sessions', { activity: 'verb', level: 1 })).body;
    expect(verb.question.type).toBe('choice');
    expect(verb.question.options).toHaveLength(4);
    const locker = (await write('/sessions', { activity: 'locker', level: 1 })).body;
    expect(locker.question.options).toHaveLength(6);
    expect(new Set(locker.question.options).size).toBe(6);
    expect(locker.question.options).not.toContain('?');
    const arrange = (await write('/sessions', { activity: 'arrange', level: 1 })).body,
      doc = await db.games.findById(arrange.id).lean();
    const unique = await db.questions.countDocuments({
      'data.type': 'grammarArrange',
      'data.difficultyLevel': { $lte: 1 },
    });
    expect(new Set(doc.questions.slice(0, unique).map((q: any) => q.public.text)).size).toBe(
      Math.min(unique, 8),
    );
  });
  it('Game rules: dictation allows one Unicode edit; mistakes are due immediately and reading costs 15 HP', async () => {
    let game = (await write('/sessions', { activity: 'dictation', level: 1 })).body;
    const doc = await db.games.findById(game.id).lean(),
      expected = String(doc.questions[0].answer);
    const before = await db.school(userId),
      r = await write('/sessions/' + game.id + '/answer', {
        index: 0,
        answer: Array.from(expected).slice(0, -1).join(''),
      });
    expect(r.status, r.text).toBe(201);
    expect(r.body.feedback.correct).toBe(true);
    expect(r.body.hp).toBe(100);
    expect(r.body.school.study.todayCount).toBe(before.study!.todayCount + 1);
    const failed = await write('/sessions/' + game.id + '/answer', {
      index: 1,
      answer: 'definitely wrong answer',
    });
    expect(failed.body.hp).toBe(80);
    const cards = Object.values(failed.body.school.review) as any[];
    const card = cards.find((c) => c.play?.sourceId === doc.questions[1].sourceId)!;
    expect(card.lapses).toBeGreaterThan(0);
    expect(Date.parse(card.due)).toBeLessThanOrEqual(Date.now());
    expect(card.easeFactor).toBeLessThanOrEqual(2.3);
    game = (await write('/sessions', { activity: 'reading', level: 1 })).body;
    expect(
      (await write('/sessions/' + game.id + '/answer', { index: 0, answer: -1 })).body.hp,
    ).toBe(85);
  });
  it('Game rules: exams allow revisions, skipping and early submission, then record all 25 cards only once', async () => {
    const game = (await write('/sessions', { activity: 'exam', level: 1 })).body;
    await write('/sessions/' + game.id + '/answer', { index: 0, answer: 1 });
    const revision = await write('/sessions/' + game.id + '/answer', { index: 0, answer: 0 });
    expect(revision.status, revision.text).toBe(201);
    expect(revision.body.answers).toHaveLength(1);
    expect(revision.body.feedback).toBeUndefined();
    const skip = await write('/sessions/' + game.id + '/answer', { index: 1, answer: null });
    expect(skip.status, skip.text).toBe(201);
    const before = await db.school(userId),
      finished = await write('/sessions/' + game.id + '/finish', { operationId: randomUUID() });
    expect(finished.status, finished.text).toBe(201);
    expect(finished.body.extra.correct).toBe(1);
    expect(finished.body.extra.review).toHaveLength(25);
    expect(finished.body.school.study.todayCount).toBe(before.study!.todayCount + 25);
    expect(finished.body.school.gold).toBe(before.gold);
    expect(finished.body.school.answerStats).toEqual((before as any).answerStats);
    await write('/sessions/' + game.id + '/finish', { operationId: randomUUID() });
    expect((await db.school(userId)).study!.todayCount).toBe(before.study!.todayCount + 25);
  });
  it('explains a wrong answer with AI once, then serves every repeat from the shared cache', async () => {
    const explainer = app.get(ExplainService);
    const generate = vi.fn(async (prompt: string) => 'Giải thích: ' + prompt.length);
    explainer.generate = generate;
    const s = (await write('/sessions', { activity: 'quiz', level: 1 })).body;
    const doc = await db.games.findById(s.id).lean();
    const q = doc.questions[0];
    expect(typeof q.answer).toBe('number');
    const wrong = (q.answer + 1) % q.public.options.length;
    const otherCsrf = (await other.get('/api/auth/me')).body.csrf;
    const explain = (index: number, as = agent, token = csrf) =>
      as
        .post('/api/sessions/' + s.id + '/explain')
        .set('x-csrf-token', token)
        .send({ index });

    expect((await explain(0)).status).toBe(400);
    await write('/sessions/' + s.id + '/answer', { index: 0, answer: wrong });
    const first = await explain(0);
    expect(first.status, first.text).toBe(201);
    expect(first.body.text).toMatch(/^Giải thích/);
    const prompt = generate.mock.calls[0][0];
    expect(prompt).toContain('<dap_an_dung>' + q.public.options[q.answer] + '</dap_an_dung>');
    expect(prompt).toContain(
      '<nguoi_hoc_tra_loi>' + q.public.options[wrong] + '</nguoi_hoc_tra_loi>',
    );
    expect((await explain(0)).body).toEqual(first.body);
    expect(generate).toHaveBeenCalledTimes(1);
    expect((await explain(0, other, otherCsrf)).status).toBe(404);

    await write('/sessions/' + s.id + '/answer', { index: 1, answer: doc.questions[1].answer });
    expect((await explain(1)).status).toBe(400);

    explainer.generate = null;
    await db.explanations.deleteMany({});
    expect((await explain(0)).status).toBe(503);
  });
  it('gives each account 2 fresh AI explanations in total, then asks for an upgrade', async () => {
    const explainer = app.get(ExplainService);
    explainer.generate = vi.fn(async (prompt: string) => 'ok ' + prompt.length);
    const game = (await write('/sessions', { activity: 'exam', level: 1 })).body;
    const explain = (index: number) => write('/sessions/' + game.id + '/explain', { index });
    expect((await explain(0)).status).toBe(409);
    await write('/sessions/' + game.id + '/finish', { operationId: randomUUID() });
    await db.aiUsage.deleteMany({});
    await db.explanations.deleteMany({});

    expect(explainer.freeLimit).toBe(2);
    expect((await explain(0)).status).toBe(201);
    expect((await explain(1)).status).toBe(201);
    const blocked = await explain(2);
    expect(blocked.status).toBe(402);
    expect(blocked.body.message).toContain('nâng cấp gói');
    expect((await explain(0)).status, 'cached explanations stay free').toBe(201);
    expect((await db.aiUsage.findById(userId + ':free').lean()).count).toBe(2);
    explainer.generate = null;
  });
  it('đổi mật khẩu thu hồi phiên và đăng nhập lại giữ trường', async () => {
    const r = await write('/auth/password', {
      current: 'secure-password-123',
      password: 'new-secure-password-456',
    });
    expect(r.status, r.text).toBe(201);
    expect((await agent.get('/api/school')).status).toBe(401);
    const login = await agent
      .post('/api/auth/login')
      .send({ email: 'a@example.test', password: 'new-secure-password-456' });
    expect(login.status).toBe(201);
    csrf = login.body.csrf;
    expect((await agent.get('/api/school')).body.lessons).toHaveLength(1);
  });
  it('gửi lại ticket cùng mã không tạo thêm thư', async () => {
    const operationId = randomUUID();
    const send = () =>
      agent
        .post('/api/support')
        .set('x-csrf-token', csrf)
        .field('operationId', operationId)
        .field('title', 'Retry một lá thư')
        .field('body', 'Nội dung đủ dài cho việc thử lại.');
    const first = await send(),
      second = await send();
    expect(first.status, first.text).toBe(201);
    expect(second.body.id).toBe(first.body.id);
    expect(await db.tickets.countDocuments({ ownerId: userId, operationId })).toBe(1);
  });
  it('khôi phục mật khẩu bằng token một lần và thu hồi phiên cũ', async ({ onTestFinished }) => {
    vi.stubEnv('WEB_ORIGIN', 'https://school.example.test, http://localhost:5173');
    onTestFinished(() => {
      vi.unstubAllEnvs();
    });
    const forgot = await request(app.getHttpServer())
      .post('/api/auth/forgot')
      .send({ email: 'b@example.test' });
    expect(forgot.status, forgot.text).toBe(201);
    const dir = path.join(projectRoot, '.local/mail');
    const names = (await readdir(dir)).sort().reverse();
    let mail: any,
      file = '';
    for (const name of names) {
      const data = JSON.parse(await readFile(path.join(dir, name), 'utf8'));
      if (data.to === 'b@example.test') {
        mail = data;
        file = path.join(dir, name);
        break;
      }
    }
    expect(mail).toBeTruthy();
    expect(new URL(mail.url).origin).toBe('https://school.example.test');
    const token = new URL(mail.url).searchParams.get('reset');
    const reset = await request(app.getHttpServer())
      .post('/api/auth/reset')
      .send({ token, password: 'reset-password-12345' });
    expect(reset.status, reset.text).toBe(201);
    expect((await other.get('/api/school')).status).toBe(401);
    expect(
      (
        await request(app.getHttpServer())
          .post('/api/auth/reset')
          .send({ token, password: 'reset-password-12345' })
      ).status,
    ).toBe(400);
    const login = await other
      .post('/api/auth/login')
      .send({ email: 'b@example.test', password: 'reset-password-12345' });
    expect(login.status, login.text).toBe(201);
    await unlink(file);
  });
});
