import { z } from 'zod';
export interface Profile {
  principalName: string;
  schoolName: string;
  entryLevel: string;
  dailyGoal: number;
}
export const profileSchema = z.object({
  principalName: z.string().trim().min(2).max(30),
  schoolName: z.string().trim().min(2).max(40),
  entryLevel: z.enum(['new', 'kana', 'n5', 'n4plus']),
  dailyGoal: z.union([
    z.literal(5),
    z.literal(10),
    z.literal(15),
    z.literal(20),
    z.literal(30),
    z.literal(50),
  ]),
});
export const registerSchema = profileSchema.extend({
  email: z
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password: z.string().min(6).max(128),
});
export interface Placement {
  id: string;
  kind: string;
  x: number;
  y: number;
  rotated: boolean;
}
export interface Reward {
  gold: number;
  wood: number;
  knowledge: number;
  xp: number;
}
export interface School {
  questProgress?: Record<string, number>;
  study?: { todayKey: string; todayCount: number; activityDays: string[] };
  storyIntroduced?: boolean;
  id: string;
  ownerId: string;
  profile: Profile;
  version: number;
  gold: number;
  wood: number;
  knowledge: number;
  xp: number;
  seenLevel: number;
  plots: number[];
  placements: Placement[];
  facilities: Record<string, { level: number; gold: number; wood: number }>;
  lessons: string[];
  bestStars: Record<string, number>;
  claimed: string[];
  residents: string[];
  decorated: string[];
  attempts: Record<string, number>;
  reviewDays: string[];
  daily: Record<string, { correct: number; sessions: number }>;
  upgrades: number;
  review: Record<
    string,
    {
      wrong: number;
      due: string;
      repetitions?: number;
      intervalDays?: number;
      easeFactor?: number;
      lapses?: number;
    }
  >;
  history: HistoryEntry[];
}
export interface HistoryEntry {
  sessionId: string;
  activity: string;
  level: number;
  answered: number;
  correct: number;
  stars: number;
  time: string;
  reward: Reward;
}
export interface Question {
  id: string;
  type: string;
  skillCategory: string;
  difficultyLevel: number;
  version: number;
  text: string;
  options?: string[];
  correctOptionIndex?: number;
  explanation?: string;
  expectedText?: string;
  audioUrl?: string;
  jumbledWords?: string[];
  correctOrder?: string[];
  sentenceWithBlank?: string;
  kanji?: string;
  stem?: string;
  baseForm?: string;
  forms?: Record<string, string>;
  content?: string;
  questions?: Question[];
}
export interface PublicQuestion {
  baseForm?: string;
  meaning?: string;
  passageTitle?: string;
  id: string;
  type: string;
  skillCategory: string;
  text: string;
  options?: string[];
  words?: string[];
  kanji?: string;
  content?: string;
  audioText?: string;
  audioUrl?: string;
  form?: string;
}
export interface Lesson {
  id: string;
  title: string;
  goal: string;
  note: string;
  passage?: string;
  isListening?: boolean;
  examples: {
    japanese: string;
    reading: string;
    meaning: string;
    characters?: { glyph: string; reading: string }[];
  }[];
  questions: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    audioText?: string;
  }[];
}
export interface Unit {
  title: string;
  lessons: Lesson[];
}
export interface Item {
  kind: string;
  name: string;
  width: number;
  height: number;
  gold: number;
  wood: number;
  plot?: number;
  lessons?: number;
  schoolLevel?: number;
  facility?: boolean;
}
export const ITEMS: Item[] = [
  { kind: 'fac_1', name: 'Phòng học chính', width: 4, height: 4, gold: 0, wood: 0, facility: true },
  {
    kind: 'fac_2',
    name: 'Thư viện',
    width: 4,
    height: 3,
    gold: 80,
    wood: 40,
    plot: 5,
    facility: true,
  },
  {
    kind: 'fac_3',
    name: 'Sân chơi',
    width: 4,
    height: 3,
    gold: 60,
    wood: 40,
    plot: 7,
    facility: true,
  },
  { kind: 'flowers', name: 'Bồn hoa', width: 1, height: 1, gold: 10, wood: 0 },
  { kind: 'path', name: 'Lối đi', width: 1, height: 1, gold: 2, wood: 0 },
  { kind: 'bench', name: 'Ghế gỗ', width: 2, height: 1, gold: 15, wood: 10, lessons: 1 },
  {
    kind: 'sakura',
    name: 'Cây anh đào',
    width: 2,
    height: 2,
    gold: 25,
    wood: 10,
    lessons: 2,
    schoolLevel: 2,
  },
  {
    kind: 'lantern',
    name: 'Đèn sân vườn',
    width: 1,
    height: 1,
    gold: 15,
    wood: 10,
    plot: 7,
    schoolLevel: 2,
  },
  {
    kind: 'fountain',
    name: 'Đài phun nước',
    width: 2,
    height: 2,
    gold: 60,
    wood: 40,
    plot: 3,
    schoolLevel: 3,
  },
];
export const PLOTS = [
  { id: 0, name: 'Rừng anh đào', gold: 160, wood: 100, requirement: 'Ôn bài đạt ít nhất 1 ngày' },
  { id: 1, name: 'Vườn hoa', gold: 90, wood: 60, requirement: 'Hoàn thành 2 bài học' },
  { id: 2, name: 'Đồi ngắm cảnh', gold: 140, wood: 90, requirement: 'Hoàn thành 3 bài học' },
  { id: 3, name: 'Góc nghỉ chân', gold: 110, wood: 70, requirement: 'Nhận mốc khai giảng 3' },
  { id: 4, name: 'Sân trường đầu tiên', gold: 0, wood: 0, requirement: '' },
  { id: 5, name: 'Khu thư viện', gold: 50, wood: 30, requirement: 'Hoàn thành 1 bài học' },
  { id: 6, name: 'Vườn khám phá', gold: 200, wood: 140, requirement: 'Hoàn thành 5 bài học' },
  { id: 7, name: 'Khu thể thao', gold: 60, wood: 40, requirement: 'Vượt rào cấp 1 đạt sao' },
  { id: 8, name: 'Khu sinh hoạt', gold: 180, wood: 120, requirement: 'Nhận mốc khai giảng 5' },
];
export const ACTIVITIES = [
  {
    id: 'runner',
    name: 'Đại hội thể thao',
    subtitle: 'Vượt rào từ vựng',
    skill: 'goi',
    icon: '🏃',
    room: 'sports',
  },
  {
    id: 'catch',
    name: 'Lễ hội văn hóa',
    subtitle: 'Hứng từ rơi',
    skill: 'goi',
    icon: '🎏',
    room: 'sports',
  },
  {
    id: 'arrange',
    name: 'Giờ trực nhật',
    subtitle: 'Sắp xếp câu',
    skill: 'bunpou',
    icon: '🧹',
    room: 'classroom',
  },
  {
    id: 'verb',
    name: 'Bữa trưa vui vẻ',
    subtitle: 'Chia động từ',
    skill: 'bunpou',
    icon: '🍱',
    room: 'cafeteria',
  },
  {
    id: 'locker',
    name: 'Tủ giày bí mật',
    subtitle: 'Tìm chữ Kanji',
    skill: 'kanji',
    icon: '🗝️',
    room: 'hallway',
  },
  {
    id: 'drawing',
    name: 'Xưởng thư pháp',
    subtitle: 'Luyện viết Kanji',
    skill: 'kanji',
    icon: '🖌️',
    room: 'studio',
  },
  {
    id: 'listening',
    name: 'Radio học đường',
    subtitle: 'Nghe và chép lại',
    skill: 'choukai',
    icon: '📻',
    room: 'radio',
  },
  {
    id: 'dialogue',
    name: 'Trò chuyện hành lang',
    subtitle: 'Nghe và chọn đáp án',
    skill: 'choukai',
    icon: '💬',
    room: 'hallway',
  },
  {
    id: 'reading',
    name: 'Góc đọc của Hana',
    subtitle: 'Đọc hiểu đoạn văn',
    skill: 'dokkai',
    icon: '📖',
    room: 'library',
  },
  {
    id: 'quiz',
    name: 'Đố vui lớp học',
    subtitle: 'Trắc nghiệm và điền từ',
    skill: 'general',
    icon: '✏️',
    room: 'classroom',
  },
  {
    id: 'review',
    name: 'Chiếc hộp ghi nhớ',
    subtitle: 'Ôn câu sai, đến hạn',
    skill: 'general',
    icon: '🧠',
    room: 'library',
  },
  {
    id: 'exam',
    name: 'Thi thử N5',
    subtitle: '25 câu · 25 phút',
    skill: 'general',
    icon: '📝',
    room: 'classroom',
  },
];
export const OPENING = [
  {
    title: 'Soạn lời chào đầu tiên',
    description: 'Hoàn thành một bài học để mở cửa ngôi trường.',
    gold: 40,
    wood: 30,
    resident: '',
  },
  {
    title: 'Một lớp học dành cho Aki',
    description: 'Nâng lớp học lên cấp 2 và đặt một bồn hoa.',
    gold: 50,
    wood: 30,
    resident: 'aki',
  },
  {
    title: 'Ren và lời nhắn của lớp',
    description: 'Xếp câu cấp 1 đạt ít nhất một sao.',
    gold: 50,
    wood: 40,
    resident: 'ren',
  },
  {
    title: 'Chuẩn bị góc đọc cho Hana',
    description: 'Xây thư viện và đặt một chiếc ghế.',
    gold: 30,
    wood: 20,
    resident: '',
  },
  {
    title: 'Cùng Hana đọc câu chuyện đầu',
    description: 'Đọc hiểu cấp 1 đạt ít nhất một sao.',
    gold: 80,
    wood: 50,
    resident: 'hana',
  },
];
export const CHAPTER = [
  'Hoàn thành một bài học',
  'Vượt rào cấp 1 đạt sao',
  'Nâng lớp học lên cấp 2',
  'Xếp câu cấp 1 đạt sao',
  'Nâng thư viện lên cấp 2',
  'Ôn tập đạt ít nhất một ngày',
];
export const RESIDENTS = [
  {
    id: 'aki',
    name: 'Aki',
    color: '#edaa80',
    dialogue: 'Ohayou! Bồn hoa trước lớp đẹp quá. Hôm nay mình cùng học nhé!',
  },
  {
    id: 'ren',
    name: 'Ren',
    color: '#8eaec3',
    dialogue: 'Em đã sắp xếp xong lời nhắn rồi! Mình cùng chuẩn bị lớp học nào.',
  },
  {
    id: 'hana',
    name: 'Hana',
    color: '#b798c5',
    dialogue: 'Góc đọc sách thật ấm áp. Mai mình cùng đọc tiếp nhé!',
  },
];
export function dayKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
export const schoolLevel = (s: School) => 1 + Math.floor(s.xp / 120);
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
export function placementError(s: School, p: Placement, ignore?: string) {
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
export const ACTION_SCHEMA = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('plot'), plot: z.number().int().min(0).max(8) }),
  ...(['place', 'move'] as const).map((kind) =>
    z.object({
      kind: z.literal(kind),
      placement: z.object({
        id: z.string().min(1).max(100),
        kind: z.enum(ITEMS.map((i) => i.kind) as [string, ...string[]]),
        x: z.number().int(),
        y: z.number().int(),
        rotated: z.boolean(),
      }),
    }),
  ),
  z.object({ kind: z.literal('upgrade'), facility: z.enum(['fac_1', 'fac_2', 'fac_3']) }),
  ...(['opening', 'chapter'] as const).map((kind) =>
    z.object({ kind: z.literal(kind), index: z.number().int().min(0).max(5) }),
  ),
  z.object({ kind: z.literal('level') }),
  z.object({ kind: z.literal('quest'), quest: z.string().max(40) }),
  z.object({ kind: z.literal('profile'), profile: profileSchema }),
]);
export * from './flutter-parity';
export * from './dart-random';
