import type { School, Reward } from './models';
import { dayKey, grant } from './school';
export function stars(correct: number, target: number, completed: boolean) {
  return !completed || !target || correct / target < 0.75
    ? 0
    : correct === target
      ? 3
      : correct / target >= 0.875
        ? 2
        : 1;
}
export function finishReward(
  s: School,
  activity: string,
  level: number,
  correct: number,
  target: number,
  completed: boolean,
  now = new Date(),
): { stars: number; reward: Reward } {
  const star = stars(correct, target, completed),
    key = activity + '.' + level,
    day = dayKey(now),
    first = star > 0 && !(s.bestStars[key] > 0);
  const reward: Reward = { gold: 0, wood: 0, knowledge: 0, xp: 0 };
  if (completed) {
    s.questProgress ??= { sq_1: 0, sq_3: 0 };
    if (star > 0 && activity === 'runner' && level === 1) s.questProgress.sq_1 = 1;
    if (star > 0 && activity === 'listening' && level >= 2 && s.claimed.includes('sq_2'))
      s.questProgress.sq_3 = 1;
    const dk = day + ':' + key,
      n = s.attempts[dk] || 0,
      f = n === 0 ? 1 : n === 1 ? 0.5 : 0;
    s.attempts = Object.fromEntries(
      Object.entries(s.attempts).filter(([k]) => k.startsWith(day + ':')),
    );
    s.attempts[dk] = n + 1;
    reward.gold = Math.round(correct * 4 * Math.min(3, Math.max(1, level)) * f) + (first ? 40 : 0);
    reward.wood = Math.round(correct * 2 * f) + (first ? 20 : 0);
    reward.knowledge = Math.round(correct * f);
    reward.xp = first ? 30 : 0;
    s.bestStars[key] = Math.max(s.bestStars[key] || 0, star);
    if (activity === 'review' && star && !s.reviewDays.includes(day)) s.reviewDays.push(day);
    grant(s, reward);
  }
  return { stars: star, reward };
}
export const normalizeAnswer = (v: string) =>
  v
    .normalize('NFKC')
    .trim()
    .replace(/[\s。！？!?、,.]/g, '')
    .toLowerCase();
