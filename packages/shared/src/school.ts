import type { Placement, Profile, Reward, School } from './models';
import { ITEMS, PLOTS, OPENING, CHAPTER } from './school-catalog';
export function dayKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
export const schoolLevel = (s: Pick<School, 'xp'>) => 1 + Math.floor(s.xp / 120);
export function initialSchool(id: string, ownerId: string, profile: Profile): School {
  return {
    id,
    ownerId,
    profile,
    version: 0,
    gold: 100,
    wood: 100,
    knowledge: 0,
    xp: 0,
    seenLevel: 1,
    plots: [4],
    placements: [{ id: 'fac_1', kind: 'fac_1', x: 10, y: 9, rotated: false }],
    facilities: {
      fac_1: { level: 1, gold: 100, wood: 50 },
      fac_2: { level: 1, gold: 150, wood: 80 },
      fac_3: { level: 1, gold: 80, wood: 120 },
    },
    lessons: [],
    bestStars: {},
    claimed: [],
    residents: [],
    decorated: [],
    attempts: {},
    reviewDays: [],
    daily: {},
    upgrades: 0,
    review: {},
    history: [],
    questProgress: { sq_1: 0, sq_3: 0 },
  };
}
export function footprint(p: Placement) {
  const i = ITEMS.find((i) => i.kind === p.kind);
  if (!i) throw Error('Vật thể không tồn tại.');
  return { width: p.rotated ? i.height : i.width, height: p.rotated ? i.width : i.height };
}
export function placementError(
  s: Pick<School, 'plots' | 'placements'>,
  p: Placement,
  ignore?: string,
) {
  if (!Number.isInteger(p.x) || !Number.isInteger(p.y)) return 'Tọa độ không hợp lệ.';
  const { width: w, height: h } = footprint(p);
  if (p.x < 0 || p.y < 0 || p.x + w > 24 || p.y + h > 24)
    return 'Vật thể phải nằm trong khuôn viên.';
  for (let y = p.y; y < p.y + h; y++)
    for (let x = p.x; x < p.x + w; x++)
      if (!s.plots.includes(Math.floor(y / 8) * 3 + Math.floor(x / 8)))
        return 'Hãy mở lô đất này trước.';
  for (const other of s.placements) {
    if (other.id === ignore) continue;
    const f = footprint(other);
    if (
      p.x < other.x + f.width &&
      p.x + w > other.x &&
      p.y < other.y + f.height &&
      p.y + h > other.y
    )
      return 'Vị trí đã có công trình hoặc đồ trang trí.';
  }
  return null;
}
export const openingIndex = (s: School) => {
  const n = OPENING.findIndex((_, i) => !s.claimed.includes('opening.' + i));
  return n < 0 ? 5 : n;
};
export const openingReady = (s: School, i: number) =>
  [
    s.lessons.length > 0,
    s.facilities.fac_1.level >= 2 && s.placements.some((p) => p.kind === 'flowers'),
    (s.bestStars['arrange.1'] || 0) > 0,
    s.placements.some((p) => p.kind === 'fac_2') && s.placements.some((p) => p.kind === 'bench'),
    (s.bestStars['reading.1'] || 0) > 0,
  ][i] || false;
export const chapterReady = (s: School, i: number) =>
  [
    s.lessons.length > 0,
    (s.bestStars['runner.1'] || 0) > 0,
    s.facilities.fac_1.level >= 2,
    (s.bestStars['arrange.1'] || 0) > 0,
    s.facilities.fac_2.level >= 2,
    s.reviewDays.length > 0,
  ][i] || false;
export function plotReady(s: School, id: number) {
  return (
    [
      s.reviewDays.length > 0,
      s.lessons.length >= 2,
      s.lessons.length >= 3,
      s.claimed.includes('chapter.2'),
      true,
      s.lessons.length >= 1,
      s.lessons.length >= 5,
      (s.bestStars['runner.1'] || 0) > 0,
      s.claimed.includes('chapter.4'),
    ][id] || false
  );
}
export function itemError(s: School, kind: string) {
  const i = ITEMS.find((x) => x.kind === kind);
  if (!i) return 'Không có vật thể.';
  if (i.facility && s.placements.some((p) => p.kind === kind)) return 'Công trình này đã được xây.';
  if (i.plot !== undefined && !s.plots.includes(i.plot))
    return 'Cần mở ' + PLOTS[i.plot].name + '.';
  if ((i.lessons || 0) > s.lessons.length) return 'Chưa đủ bài học.';
  if ((i.schoolLevel || 1) > schoolLevel(s)) return 'Chưa đủ cấp trường.';
  return null;
}
export function spend(s: School, gold: number, wood: number) {
  if (s.gold < gold || s.wood < wood) throw Error('Không đủ vàng hoặc gỗ.');
  s.gold -= gold;
  s.wood -= wood;
}
export function grant(s: School, r: Partial<Reward>) {
  s.gold += r.gold || 0;
  s.wood += r.wood || 0;
  s.knowledge += r.knowledge || 0;
  s.xp += r.xp || 0;
}
export type SchoolAction =
  | { kind: 'plot'; plot: number }
  | { kind: 'place'; placement: Placement }
  | { kind: 'move'; placement: Placement }
  | { kind: 'upgrade'; facility: string }
  | { kind: 'opening'; index: number }
  | { kind: 'chapter'; index: number }
  | { kind: 'level' }
  | { kind: 'quest'; quest: string }
  | { kind: 'profile'; profile: Profile };
export function applyAction(s: School, a: SchoolAction, now = new Date()) {
  switch (a.kind) {
    case 'profile':
      s.profile = profileSchema.parse(a.profile);
      break;
    case 'plot': {
      const p = PLOTS[a.plot];
      if (!p || s.plots.includes(p.id)) throw Error('Lô đất không hợp lệ hoặc đã mở.');
      if (
        !s.plots.some(
          (id) =>
            Math.abs((id % 3) - (p.id % 3)) +
              Math.abs(Math.floor(id / 3) - Math.floor(p.id / 3)) ===
            1,
        )
      )
        throw Error('Chỉ mở được đất liền kề.');
      if (!plotReady(s, p.id)) throw Error(p.requirement);
      spend(s, p.gold, p.wood);
      s.plots.push(p.id);
      s.xp += 25;
      break;
    }
    case 'place': {
      const err = itemError(s, a.placement.kind) || placementError(s, a.placement);
      if (err) throw Error(err);
      if (s.placements.some((p) => p.id === a.placement.id)) throw Error('Mã vật thể đã tồn tại.');
      const i = ITEMS.find((i) => i.kind === a.placement.kind)!;
      spend(s, i.gold, i.wood);
      s.placements.push(a.placement);
      if (i.facility) s.xp += 25;
      else if (!s.decorated.includes(i.kind)) {
        s.decorated.push(i.kind);
        s.xp += 10;
      }
      break;
    }
    case 'move': {
      const old = s.placements.find((p) => p.id === a.placement.id);
      if (!old || old.kind !== a.placement.kind) throw Error('Không có vật thể.');
      const err = placementError(s, a.placement, old.id);
      if (err) throw Error(err);
      Object.assign(old, a.placement);
      break;
    }
    case 'upgrade': {
      if (!s.placements.some((p) => p.kind === a.facility))
        throw Error('Công trình chưa được xây.');
      const f = s.facilities[a.facility];
      if (!f) throw Error('Không có công trình.');
      spend(s, f.gold, f.wood);
      f.level++;
      f.gold = Math.round(f.gold * 1.5);
      f.wood = Math.round(f.wood * 1.5);
      s.xp += 30;
      s.upgrades++;
      break;
    }
    case 'opening': {
      if (a.index !== openingIndex(s) || !openingReady(s, a.index))
        throw Error('Chưa đủ điều kiện nhận mốc.');
      const m = OPENING[a.index];
      s.claimed.push('opening.' + a.index);
      if (m.resident) s.residents.push(m.resident);
      grant(s, { gold: m.gold, wood: m.wood, xp: 30 });
      break;
    }
    case 'chapter': {
      if (
        !CHAPTER[a.index] ||
        !chapterReady(s, a.index) ||
        (a.index > 0 && !s.claimed.includes('chapter.' + (a.index - 1))) ||
        s.claimed.includes('chapter.' + a.index)
      )
        throw Error('Mốc đã nhận hoặc chưa đủ điều kiện.');
      s.claimed.push('chapter.' + a.index);
      grant(s, { gold: 60, wood: 40, xp: 60 });
      break;
    }
    case 'level': {
      const n = schoolLevel(s) - s.seenLevel;
      if (n <= 0) throw Error('Không có quà cấp mới.');
      grant(s, { gold: n * 30, wood: n * 20 });
      s.seenLevel = schoolLevel(s);
      break;
    }
    case 'quest': {
      const q = questList(s, now).find((q) => q.id === a.quest);
      if (!q || !q.ready || q.claimed) throw Error('Nhiệm vụ chưa đủ điều kiện hoặc đã nhận.');
      s.claimed.push(q.key);
      grant(s, { gold: q.gold, wood: q.wood });
      break;
    }
  }
}
export function questList(s: School, now = new Date()) {
  const day = dayKey(now),
    d = s.daily[day] || { correct: 0, sessions: 0 };
  return [
    {
      id: 'lq_1',
      title: 'Học tập chăm chỉ',
      detail: 'Đúng 3 câu hôm nay',
      ready: d.correct >= 3,
      gold: 50,
      wood: 50,
      key: day + ':lq_1',
    },
    {
      id: 'lq_2',
      title: 'Vượt thử thách',
      detail: 'Hoàn thành 1 minigame hôm nay',
      ready: d.sessions >= 1,
      gold: 30,
      wood: 30,
      key: day + ':lq_2',
    },
    {
      id: 'bq_1',
      title: 'Người xây dựng',
      detail: 'Nâng cấp 2 công trình',
      ready: s.upgrades >= 2,
      gold: 100,
      wood: 100,
      key: 'bq_1',
    },
    {
      id: 'sq_1',
      title: 'Hiệu trưởng đón học sinh',
      detail: 'Vượt rào cấp 1 đạt sao',
      ready: (s.questProgress?.sq_1 ?? s.bestStars['runner.1'] ?? 0) > 0,
      gold: 200,
      wood: 200,
      key: 'sq_1',
    },
    {
      id: 'sq_2',
      title: 'Mở rộng trường học',
      detail: 'Nhận nhiệm vụ trước và đạt cấp 2',
      ready: s.claimed.includes('sq_1') && schoolLevel(s) >= 2,
      gold: 300,
      wood: 300,
      key: 'sq_2',
    },
    {
      id: 'sq_3',
      title: 'Buổi phát thanh',
      detail: 'Nhận nhiệm vụ trước và nghe cấp 2 đạt sao',
      ready:
        s.claimed.includes('sq_2') &&
        (s.questProgress?.sq_3 ?? s.bestStars['listening.2'] ?? 0) > 0,
      gold: 500,
      wood: 500,
      key: 'sq_3',
    },
  ].map((q) => ({ ...q, claimed: s.claimed.includes(q.key) }));
}
import { profileSchema } from './validation';
