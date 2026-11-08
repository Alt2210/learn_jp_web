import { describe, it, expect } from 'vitest';
import { convertSchool, convertQuestion, legacyReview } from '../scripts/migration/convert';
describe('Chuyển định dạng Dart/Firebase', () => {
  it('giữ tiền, XP, tọa độ, sao, bài học và cờ đã nhận', () => {
    const record = {
      uid: 'old-user',
      profile: { principalName: 'An', schoolName: 'Sakura', entryLevel: 'new', dailyGoal: 10 },
      progressV1: {
        lessonsN5: JSON.stringify(['n5_kana_1']),
        school: JSON.stringify({
          player: {
            gold: 321,
            wood: 123,
            knowledge: 8,
            schoolProgress: JSON.stringify({
              schoolXp: 150,
              seenSchoolLevel: 2,
              lessons: ['n5_kana_1'],
              bestStars: { 'runner.1': 3 },
              claimed: ['opening.0'],
              enrolledStudents: [],
              campus: {
                unlocked: [4],
                placements: [{ id: 'fac_1', kind: 'fac_1', x: 10, y: 9, rotated: false }],
              },
            }),
          },
          facilities: [{ id: 'fac_1', level: 2, upgradeCostGold: 150, upgradeCostWood: 75 }],
        }),
      },
    };
    const result = convertSchool(record, 'new-user', 'school');
    expect(result.gold).toBe(321);
    expect(result.lessons).toEqual(['n5_kana_1']);
    expect(result.bestStars['runner.1']).toBe(3);
    expect(result.facilities.fac_1.level).toBe(2);
    expect(result.placements[0].x).toBe(10);
    expect(result.claimed).toContain('opening.0');
  });
  it('không biến bản lưu thiếu thành trường trắng', () => {
    expect(() =>
      convertSchool(
        {
          uid: 'old',
          profile: { principalName: 'An', schoolName: 'School', entryLevel: 'new', dailyGoal: 10 },
          progressV1: {},
        },
        'user',
        'school',
      ),
    ).toThrow('Không có bản lưu');
  });
  it('preserves study scheduling, quest progress, date keys and answer statistics', () => {
    const card = {
      id: 'dart-card-id',
      question: {
        type: 0,
        skillCategory: 0,
        text: 'Choose',
        options: ['a', 'b'],
        correctOptionIndex: 1,
        difficultyLevel: 1,
      },
      dueAt: '2026-11-09T00:00:00.000Z',
      repetitions: 3,
      intervalDays: 8,
      easeFactor: 2.3,
      lapses: 2,
    };
    const record = {
      uid: 'old',
      profile: { principalName: 'An', schoolName: 'Sakura', entryLevel: 'new', dailyGoal: 10 },
      stats: {
        vocabularyCorrect: 7,
        vocabularyTotal: 9,
        recentAnswers: [
          {
            questionText: 'Choose',
            skillCategory: 0,
            correct: false,
            time: '2026-11-08T01:00:00.000Z',
          },
        ],
      },
      progressV1: {
        school: {
          player: {
            gold: 100,
            wood: 100,
            knowledge: 0,
            schoolProgress: {
              storyIntroduced: true,
              dailyAttempts: { '2026-11-8:runner.1': 2 },
              reviewDays: ['2026-11-8'],
              campus: {
                unlocked: [4],
                placements: [{ id: 'fac_1', kind: 'fac_1', x: 10, y: 9, rotated: false }],
              },
            },
          },
          facilities: [],
        },
        study: {
          todayKey: '2026-11-08',
          todayCount: 9,
          activityDays: ['2026-11-08'],
          cards: [card],
        },
        quests: {
          date: '2026-11-8',
          progress: JSON.stringify({
            sq_1: { progress: 1, claimed: true },
            sq_3: { progress: 0, claimed: false },
            lq_1: { progress: 7, claimed: false },
            lq_2: { progress: 3, claimed: true },
          }),
        },
      },
    };
    const result = convertSchool(record, 'new', 's') as any;
    expect(result.storyIntroduced).toBe(true);
    expect(result.attempts['2026-11-08:runner.1']).toBe(2);
    expect(result.reviewDays).toEqual(['2026-11-08']);
    expect(result.questProgress).toMatchObject({ sq_1: 1, sq_3: 0 });
    expect(result.daily['2026-11-08']).toEqual({ correct: 7, sessions: 3 });
    expect(result.claimed).toEqual(expect.arrayContaining(['sq_1', '2026-11-08:lq_2']));
    expect(result.study.todayCount).toBe(9);
    expect(result.review['dart-card-id']).toMatchObject({
      lapses: 2,
      repetitions: 3,
      intervalDays: 8,
      easeFactor: 2.3,
      answer: 'b',
      play: { answer: 1, raw: { type: 'multipleChoice' } },
    });
    expect(result.answerStats.goi).toEqual({ correct: 7, total: 9 });
    expect(result.recentAnswers[0]).toMatchObject({ text: 'Choose', skill: 'goi', correct: false });
    expect(legacyReview(record)[0].id).toBe('dart-card-id');
  });
  it('ánh xạ enum số và không phụ thuộc thứ tự enum TypeScript', () => {
    expect(
      convertQuestion(
        { type: 1, skillCategory: 3, text: 'Nghe', difficultyLevel: 1, expectedText: 'ありがとう' },
        'q',
      ),
    ).toMatchObject({ type: 'listening', skillCategory: 'choukai', id: 'q' });
  });
});
