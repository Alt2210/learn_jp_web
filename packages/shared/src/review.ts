import type { Question } from './models';
export function levenshteinDistance(first: string, second: string): number {
  const a = Array.from(first),
    b = Array.from(second);
  if (a.length > b.length) return levenshteinDistance(second, first);
  let prev = Array.from({ length: a.length + 1 }, (_, i) => i);
  for (let row = 1; row <= b.length; row++) {
    const next = new Array(a.length + 1).fill(0);
    next[0] = row;
    for (let col = 1; col <= a.length; col++)
      next[col] = Math.min(
        next[col - 1] + 1,
        prev[col] + 1,
        prev[col - 1] + (a[col - 1] === b[row - 1] ? 0 : 1),
      );
    prev = next;
  }
  return prev[a.length];
}
export function dictationCorrect(given: string, expected: string) {
  const a = given.trim().toLowerCase(),
    b = expected.trim().toLowerCase();
  return a === b || levenshteinDistance(a, b) <= 1;
}
export interface ReviewCard {
  wrong: number;
  due: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  lapses: number;
  question?: Question;
}
export function recordAnswerAt(
  card: Partial<ReviewCard> | undefined,
  correct: boolean,
  now: Date,
): ReviewCard {
  const c: ReviewCard = {
    wrong: 0,
    due: now.toISOString(),
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    lapses: 0,
    ...card,
  };
  if (correct) {
    c.repetitions++;
    c.intervalDays =
      c.repetitions === 1
        ? 1
        : c.repetitions === 2
          ? 3
          : Math.max(1, Math.min(365, Math.round(c.intervalDays * c.easeFactor)));
    c.due = new Date(now.getTime() + c.intervalDays * 86400000).toISOString();
  } else {
    c.repetitions = 0;
    c.intervalDays = 0;
    c.easeFactor = Math.max(1.3, Math.min(3, c.easeFactor - 0.2));
    c.lapses++;
    c.due = now.toISOString();
  }
  c.wrong = c.lapses;
  return c;
}
export function rateReview(
  card: ReviewCard,
  rating: 'again' | 'hard' | 'good' | 'easy',
  now: Date,
): ReviewCard {
  const c = { ...card };
  let delay = 0;
  switch (rating) {
    case 'again':
      c.repetitions = 0;
      c.intervalDays = 0;
      c.lapses++;
      delay = 3600000;
      break;
    case 'hard':
      c.repetitions = 0;
      c.intervalDays = Math.max(1, c.intervalDays);
      c.easeFactor = Math.max(1.3, Math.min(3, c.easeFactor - 0.15));
      delay = c.intervalDays * 86400000;
      break;
    case 'good':
      c.repetitions++;
      c.intervalDays =
        c.repetitions === 1
          ? 1
          : c.repetitions === 2
            ? 3
            : Math.max(1, Math.min(365, Math.round(c.intervalDays * c.easeFactor)));
      delay = c.intervalDays * 86400000;
      break;
    case 'easy':
      c.repetitions++;
      c.easeFactor = Math.max(1.3, Math.min(3, c.easeFactor + 0.15));
      c.intervalDays =
        c.repetitions === 1
          ? 2
          : Math.max(2, Math.min(365, Math.round(c.intervalDays * (c.easeFactor + 0.3))));
      delay = c.intervalDays * 86400000;
      break;
  }
  c.due = new Date(now.getTime() + delay).toISOString();
  c.wrong = c.lapses;
  return c;
}
