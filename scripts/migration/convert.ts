import {
  initialSchool,
  profileSchema,
  placementError,
  type School,
  type Question,
  answerForQuestion,
} from '@learnjp/shared';
import { createHash } from 'node:crypto';
export const parseSlot = (value: any) => (typeof value === 'string' ? JSON.parse(value) : value);
const TYPES = [
  'multipleChoice',
  'listening',
  'grammarArrange',
  'fillInBlank',
  'kanjiWriting',
  'verbConjugation',
  'readingPassage',
];
const SKILLS = ['goi', 'bunpou', 'kanji', 'choukai', 'dokkai', 'general'];
export function legacyReview(record: any) {
  const study = parseSlot(record.progressV1?.study);
  return (study?.cards || []).map((card: any) => {
    const id =
      'legacy_review_' +
      createHash('sha256').update(JSON.stringify(card.question)).digest('hex').slice(0, 24);
    const question = convertQuestion(card.question, id),
      answer = answerForQuestion(question),
      correct =
        question.type === 'multipleChoice' || question.type === 'fillInBlank'
          ? question.correctOptionIndex!
          : question.type === 'grammarArrange'
            ? question.correctOrder!.join(' ')
            : question.type === 'listening'
              ? question.expectedText!
              : question.kanji || answer.correct;
    const publicQuestion = {
      id: question.id,
      type:
        question.type === 'grammarArrange'
          ? 'arrange'
          : question.type === 'listening'
            ? 'text'
            : question.type === 'kanjiWriting'
              ? 'drawing'
              : 'choice',
      text: question.sentenceWithBlank || question.text,
      skillCategory: question.skillCategory,
      options: question.options,
      words: question.jumbledWords,
      kanji: question.kanji,
      audioText: question.expectedText,
    };
    return {
      id:
        card.id ||
        Buffer.from(JSON.stringify(card.question))
          .toString('base64')
          .replace(/\+/g, '-')
          .replace(/\//g, '_'),
      question,
      state: {
        wrong: card.lapses || 0,
        due: card.dueAt,
        repetitions: card.repetitions || 0,
        intervalDays: card.intervalDays || 0,
        easeFactor: card.easeFactor || 2.5,
        lapses: card.lapses || 0,
        question: { ...publicQuestion, text: question.text },
        answer: answer.correct,
        explanation: answer.explanation,
        play: {
          public: publicQuestion,
          answer: correct,
          explanation: answer.explanation,
          sourceId: question.id,
          kind: question.type,
          raw: question,
        },
      },
    };
  });
}
export function convertQuestion(raw: any, id: string): Question {
  const q = { ...raw, id, version: raw.version || 1 };
  if (typeof q.type === 'number') q.type = TYPES[q.type];
  if (typeof q.skillCategory === 'number') q.skillCategory = SKILLS[q.skillCategory];
  if (!TYPES.includes(q.type) || !SKILLS.includes(q.skillCategory))
    throw Error('Loại câu hỏi hoặc kỹ năng không hợp lệ: ' + id);
  if (q.questions)
    q.questions = q.questions.map((x: any, i: number) => convertQuestion(x, id + '.' + i));
  return q;
}
export function convertSchool(record: any, ownerId: string, id: string): School {
  const profile = profileSchema.parse(record.profile),
    s = initialSchool(id, ownerId, profile),
    slots = record.progressV1 || {};
  if (!slots.school)
    throw Error(
      'Không có bản lưu school cho ' + record.uid + '. Không tự tạo trường mới thay tiến độ thiếu.',
    );
  const data = parseSlot(slots.school),
    player = data.player,
    progress = parseSlot(player.schoolProgress);
  for (const key of ['gold', 'wood', 'knowledge'] as const) {
    if (!Number.isInteger(player[key]) || player[key] < 0)
      throw Error('Tài nguyên không hợp lệ: ' + record.uid);
    s[key] = player[key];
  }
  s.xp = progress.schoolXp ?? 0;
  s.storyIntroduced = progress.storyIntroduced ?? false;
  s.seenLevel = progress.seenSchoolLevel ?? 1;
  s.lessons = [
    ...new Set<string>([...(progress.lessons || []), ...(parseSlot(slots.lessonsN5) || [])]),
  ];
  s.bestStars = progress.bestStars || {};
  s.claimed = progress.claimed || [];
  s.residents = progress.enrolledStudents || [];
  const canonicalDay = (key: string) => {
    const [year, month, day] = key.split('-');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  };
  s.attempts = Object.fromEntries(
    Object.entries(progress.dailyAttempts || {}).map(([key, value]) => {
      const [day, activity] = key.split(':');
      return [canonicalDay(day) + ':' + activity, value as number];
    }),
  );
  s.reviewDays = (progress.reviewDays || []).map(canonicalDay);
  if (progress.campus) {
    s.plots = progress.campus.unlocked;
    s.placements = progress.campus.placements;
  } else throw Error('Save chưa có campus, cần cập nhật bản Flutter cũ để migrate layout trước.');
  for (const f of data.facilities || []) {
    if (!s.facilities[f.id] || !Number.isInteger(f.level) || f.level < 1)
      throw Error('Công trình không hợp lệ.');
    s.facilities[f.id] = { level: f.level, gold: f.upgradeCostGold, wood: f.upgradeCostWood };
  }
  s.upgrades = Object.values(s.facilities).reduce((sum, f) => sum + f.level - 1, 0);
  s.decorated = [
    ...new Set(s.placements.filter((p) => !p.kind.startsWith('fac_')).map((p) => p.kind)),
  ];
  if (
    !Number.isInteger(s.xp) ||
    s.xp < 0 ||
    s.plots.some((id) => !Number.isInteger(id) || id < 0 || id > 8)
  )
    throw Error('XP hoặc đất không hợp lệ.');
  for (const p of s.placements) {
    const error = placementError(s, p, p.id);
    if (error) throw Error(record.uid + ': ' + error);
  }
  const quests = parseSlot(slots.quests);
  if (quests) {
    const qp = parseSlot(quests.progress);
    const entries = Array.isArray(qp)
      ? qp.map((q: any) => [q.id, { claimed: q.isClaimed, progress: q.currentProgress }])
      : Object.entries(qp || {});
    for (const [id, q] of entries) {
      if (id.startsWith('sq_')) s.questProgress![id] = q?.progress || 0;
      if (id === 'bq_1') s.upgrades = q?.progress || 0;
      if (id.startsWith('lq_') && quests.date) {
        const day = canonicalDay(quests.date);
        s.daily[day] ??= { correct: 0, sessions: 0 };
        if (id === 'lq_1') s.daily[day].correct = q?.progress || 0;
        else s.daily[day].sessions = q?.progress || 0;
      }
      if (q?.claimed) {
        const key = id.startsWith('lq_') ? canonicalDay(quests.date) + ':' + id : id;
        if (!s.claimed.includes(key)) s.claimed.push(key);
      }
    }
  }
  for (const card of legacyReview(record)) s.review[card.id] = card.state;
  const study = parseSlot(slots.study);
  if (study) {
    s.study = {
      todayKey: study.todayKey || '',
      todayCount: study.todayCount || 0,
      activityDays: study.activityDays || [],
    };
    (s as any).legacyExamSession = study.examSession || null;
  }
  const stats = record.stats;
  if (stats) {
    (s as any).answerStats = Object.fromEntries(
      [
        ['goi', 'vocabulary'],
        ['bunpou', 'grammar'],
        ['kanji', 'kanji'],
        ['choukai', 'listening'],
        ['dokkai', 'reading'],
      ].map(([key, prefix]) => [
        key,
        { correct: stats[prefix + 'Correct'] || 0, total: stats[prefix + 'Total'] || 0 },
      ]),
    );
    (s as any).recentAnswers = (stats.recentAnswers || [])
      .slice(0, 50)
      .map((a: any) => ({
        text: a.questionText,
        skill: typeof a.skillCategory === 'number' ? SKILLS[a.skillCategory] : a.skillCategory,
        correct: a.correct,
        time: a.time,
      }));
  }
  s.history = (progress.history || []).slice(0, 100).map((h: any, i: number) => ({
    sessionId: 'legacy:' + record.uid + ':' + i,
    activity: h.activity,
    level: h.level,
    answered: h.answered,
    correct: h.correct,
    stars: h.stars,
    time: h.time,
    reward: { gold: 0, wood: 0, knowledge: 0, xp: 0 },
  }));
  return s;
}
