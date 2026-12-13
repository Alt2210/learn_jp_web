import { describe, it, expect } from 'vitest';
import fixtures from './fixtures/game-rules.json';
import bank from '../packages/shared/src/data/questions.json';
import randomTape from './fixtures/seeded-random.json';
import { SeededRandom } from '@learnjp/shared';
import {
  initialSchool,
  finishReward,
  levenshteinDistance,
  dictationCorrect,
  recordAnswerAt,
  rateReview,
  buildMockExam,
  campusDimensions,
  project,
  unproject,
  CampusWalkGrid,
} from '@learnjp/shared';
describe('Deterministic game rules', () => {
  it('preserves the seeded random sequence across 4096 samples', () => {
    const random = new SeededRandom(12);
    for (const expected of randomTape) expect(random.nextDouble()).toBe(expected);
  });
  it('applies reward, star and repeat multipliers', () => {
    for (const fixture of fixtures.rewards) {
      const s = initialSchool('s', 'u', {
        principalName: 'Test',
        schoolName: 'Test',
        entryLevel: 'new',
        dailyGoal: 10,
      });
      for (const reward of fixture.rewards) {
        const r = finishReward(
          s,
          'runner',
          1,
          fixture.correct,
          fixture.target,
          true,
          new Date('2026-11-08T02:00:00Z'),
        );
        expect(r.stars).toBe(fixture.stars);
        expect({ gold: r.reward.gold, wood: r.reward.wood, knowledge: r.reward.knowledge }).toEqual(
          reward,
        );
      }
    }
  });
  it('compares Unicode codepoints for dictation', () => {
    for (const f of fixtures.distance) expect(levenshteinDistance(f.a, f.b)).toBe(f.value);
    expect(dictationCorrect('ありがと', 'ありがとう')).toBe(true);
    expect(dictationCorrect('xxx', 'ありがとう')).toBe(false);
  });
  it('preserves the failed answer and four SM2 transitions', () => {
    const now = new Date('2026-11-08T02:00:00Z'),
      failed = recordAnswerAt(undefined, false, now);
    expect(failed).toMatchObject({
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.3,
      lapses: 1,
      due: now.toISOString(),
    });
    const good = rateReview(failed, 'good', now);
    expect(good.intervalDays).toBe(1);
    expect(rateReview(good, 'good', now).intervalDays).toBe(3);
    expect(rateReview(failed, 'again', now).due).toBe('2026-11-08T03:00:00.000Z');
    expect(rateReview(failed, 'hard', now).intervalDays).toBe(1);
    expect(rateReview(failed, 'easy', now).intervalDays).toBe(2);
  });
  it('builds a deterministic 5-skill, 25-question exam', () => {
    const a = buildMockExam(bank as any),
      b = buildMockExam(bank as any);
    expect(a).toEqual(b);
    expect(a).toHaveLength(25);
    for (const skill of ['goi', 'bunpou', 'kanji', 'choukai', 'dokkai'])
      expect(a.filter((q) => q.skill === skill)).toHaveLength(5);
    expect(a.every((q) => q.options.length === 4 && q.correctIndex === 0)).toBe(true);
  });
  it('uses the isometric transform and cardinal walk grid', () => {
    const w = campusDimensions(390, 844),
      p = project(12, 13, w.width, w.height);
    expect(w).toEqual({ width: 2215.5, height: 1477 });
    expect(unproject(p.x, p.y, w.width, w.height).x).toBeCloseTo(12);
    const s = initialSchool('s', 'u', {
        principalName: 'Test',
        schoolName: 'Test',
        entryLevel: 'new',
        dailyGoal: 10,
      }),
      grid = new CampusWalkGrid(s);
    expect(grid.cells.has('10,9')).toBe(false);
    const route = grid.route([8, 8], [15, 15]);
    expect(route.length).toBeGreaterThan(0);
    for (let i = 1; i < route.length; i++)
      expect(
        Math.abs(route[i][0] - route[i - 1][0]) + Math.abs(route[i][1] - route[i - 1][1]),
      ).toBe(1);
  });
});
