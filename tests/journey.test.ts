import 'reflect-metadata';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../apps/api/src/app';
import { Database } from '../apps/api/src/database';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { openingIndex } from '@learnjp/shared';
let app: any, db: Database, agent: any, csrf: string, user: string;
beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  app = await createApp(
    'mongodb://127.0.0.1:27017/learnjp_journey_' + Date.now() + '?replicaSet=rs0',
  );
  db = app.get(Database);
  agent = request.agent(app.getHttpServer());
  const r = await agent
    .post('/api/auth/register')
    .send({
      email: 'journey@example.test',
      password: 'journey-password-123',
      principalName: 'Hiệu trưởng',
      schoolName: 'Sakura',
      entryLevel: 'new',
      dailyGoal: 10,
    });
  expect(r.status, r.text).toBe(201);
  csrf = r.body.csrf;
  user = r.body.user.id;
});
afterAll(async () => {
  await db?.connection.dropDatabase();
  await app?.close();
});
const post = (url: string, body: any) =>
  agent
    .post('/api' + url)
    .set('x-csrf-token', csrf)
    .send(body);
async function action(action: any) {
  const s = await db.school(user),
    r = await post('/school/action', { operationId: randomUUID(), version: s.version, action });
  expect(r.status, r.text).toBe(201);
  return r.body.school;
}
async function play(activity: string, extra: any = {}) {
  const r = await post('/sessions', { activity, level: 1, ...extra });
  expect(r.status, r.text).toBe(201);
  const session = await db.games.findById(r.body.id).lean();
  for (let i = 0; i < session.questions.length; i++) {
    const a = await post('/sessions/' + r.body.id + '/answer', {
      index: i,
      answer: session.questions[i].answer,
    });
    expect(a.status, a.text).toBe(201);
  }
  const result = await post('/sessions/' + r.body.id + '/finish', { operationId: randomUUID() });
  expect(result.status, result.text).toBe(201);
  return result.body;
}
describe('Hành trình nguyên vẹn từ dữ liệu khởi đầu', () => {
  it('đón đủ Aki, Ren, Hana bằng học/xây thật và không cấp tiền thử nghiệm', async () => {
    await play('lesson', { lessonId: 'n5_kana_1' });
    await action({ kind: 'opening', index: 0 });
    await action({ kind: 'upgrade', facility: 'fac_1' });
    await action({
      kind: 'place',
      placement: { id: 'flowers', kind: 'flowers', x: 8, y: 8, rotated: false },
    });
    await action({ kind: 'opening', index: 1 });
    await action({ kind: 'level' });
    await play('arrange');
    await action({ kind: 'opening', index: 2 });
    await action({ kind: 'plot', plot: 5 });
    await action({
      kind: 'place',
      placement: { id: 'library', kind: 'fac_2', x: 18, y: 10, rotated: false },
    });
    await action({
      kind: 'place',
      placement: { id: 'bench', kind: 'bench', x: 8, y: 9, rotated: false },
    });
    await action({ kind: 'opening', index: 3 });
    await play('reading');
    const school = await action({ kind: 'opening', index: 4 });
    expect(school.residents).toEqual(['aki', 'ren', 'hana']);
    expect(openingIndex(school)).toBe(5);
    expect(school.gold).toBeGreaterThanOrEqual(0);
    const read = await agent.get('/api/school');
    expect(read.body.placements).toEqual(school.placements);
    expect(read.body.claimed).toContain('opening.4');
  });
  it('luyện tự do không trừ HP, không có sao hoặc phát thưởng thử thách', async () => {
    const before = await db.school(user);
    const r = await post('/sessions', { activity: 'runner', level: 1, practice: true });
    const game = await db.games.findById(r.body.id).lean();
    for (let i = 0; i < game.questions.length; i++)
      expect(
        (
          await post('/sessions/' + r.body.id + '/answer', {
            index: i,
            answer: (game.questions[i].answer + 1) % 4,
          })
        ).body.hp,
      ).toBe(100);
    const finish = await post('/sessions/' + r.body.id + '/finish', { operationId: randomUUID() });
    expect(finish.body.extra.reward.gold).toBe(0);
    expect(finish.body.extra.stars).toBe(0);
    expect((await db.school(user)).gold).toBe(before.gold);
  });
});
