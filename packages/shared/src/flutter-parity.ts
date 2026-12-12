import type { Placement, Question, School } from './models';
import { footprint } from './school';
export { default as FLUTTER_VERBS } from './data/flutter-verbs.json';
export { default as FLUTTER_KANJI_MASKS } from './data/flutter-kanji-masks.json';
export const OPENING_STORIES = [
  'Ba lá thư xin nhập học đang chờ. Hãy chuẩn bị một buổi học tiếng Nhật để mở cửa trường.',
  'Aki hơi rụt rè. Một phòng học được sửa sang và bồn hoa trước cửa sẽ giúp em thấy an tâm.',
  'Ren muốn giúp lớp trực nhật nhưng lời nhắn bị xáo trộn. Cùng em xếp lại câu nhé.',
  'Hana thích sách. Mở khu thư viện, xây thư viện và đặt một chiếc ghế trong khuôn viên.',
  'Góc đọc đã sẵn sàng. Hoàn thành thử thách đọc hiểu để chào đón thành viên cuối cùng của lớp.',
];
export function profileRecommendation(level: string) {
  return level === 'new'
    ? 'Làm quen bảng chữ cái rồi bắt đầu bài N5 đầu tiên.'
    : level === 'kana'
      ? 'Bắt đầu lộ trình N5 để xây nền từ vựng và ngữ pháp.'
      : 'Ôn nền tảng N5 và luyện câu sai; lộ trình hiện tại của trường là N5.';
}
export function answerForQuestion(q: Question): { correct: string; explanation: string } {
  let correct = '',
    fallback = '';
  switch (q.type) {
    case 'multipleChoice':
      correct = q.options![q.correctOptionIndex!];
      fallback = `Đáp án đúng là “${correct}”. Đọc lại câu hỏi và chú ý từ khóa tiếng Nhật.`;
      break;
    case 'fillInBlank':
      correct = q.options![q.correctOptionIndex!];
      fallback = `Điền “${correct}” vào chỗ trống để hoàn thành cấu trúc câu.`;
      break;
    case 'grammarArrange':
      correct = q.correctOrder!.join(' ');
      fallback = `Trong tiếng Nhật, động từ thường đứng cuối câu. Thứ tự đúng là: ${correct}.`;
      break;
    case 'listening':
      correct = q.expectedText!;
      fallback = 'Nghe từng âm tiết và chú ý trường âm, âm ngắt trước khi nhập lại.';
      break;
    case 'kanjiWriting':
      correct = q.kanji!;
      fallback = `Đáp án là chữ ${correct}. Hãy quan sát cấu tạo và thứ tự nét.`;
      break;
    case 'verbConjugation':
      correct = q.baseForm + ' → ' + Object.values(q.forms!).join(' · ');
      fallback = `Ôn lại các dạng chia của động từ ${q.baseForm}.`;
      break;
    case 'readingPassage':
      correct = q.content!;
      fallback = 'Đọc lại đoạn văn và tìm câu chứa thông tin làm căn cứ cho đáp án.';
      break;
  }
  return { correct, explanation: q.explanation?.trim() || fallback };
}
export function learningSummary(stats: Record<string, { correct: number; total: number }>) {
  const names: Record<string, string> = {
      choukai: 'Nghe hiểu',
      goi: 'Từ vựng',
      dokkai: 'Đọc hiểu',
      bunpou: 'Ngữ pháp',
      kanji: 'Kanji',
    },
    practiced = Object.keys(names)
      .map((k) => ({ name: names[k], ...(stats[k] || { correct: 0, total: 0 }) }))
      .filter((s) => s.total > 0)
      .sort((a, b) => b.correct / b.total - a.correct / a.total);
  if (!practiced.length)
    return 'Chưa có câu trả lời để đánh giá. Hãy thử một minigame hoặc bài học đầu tiên nhé!';
  const best = practiced[0],
    result = `${best.name}: đúng ${best.correct}/${best.total} câu (${Math.round((best.correct * 100) / best.total)}%).`;
  if (practiced.length === 1)
    return (
      result +
      '\n\nCác kỹ năng chưa luyện chưa được đánh giá. Thử thêm một hoạt động để khám phá thế mạnh của bạn nhé.'
    );
  const worst = practiced.at(-1)!;
  if (worst.correct / worst.total < 0.5 && worst !== best)
    return `Nhóm có tỷ lệ đúng cao nhất hiện tại là ${result}\n\nBạn có thể ôn thêm ${worst.name}: đúng ${worst.correct}/${worst.total} câu. Các kỹ năng chưa luyện chưa được đánh giá.`;
  return (
    result +
    '\n\nTiếp tục luyện các kỹ năng đã học và thử thêm nhóm mới. Tỷ lệ này phản ánh những câu bạn đã làm, chưa phải kết luận về toàn bộ năng lực.'
  );
}
export function residentSpots(s: Pick<School, 'plots' | 'placements' | 'residents'>) {
  const grid = new CampusWalkGrid(s),
    spots: { id: string; cell: [number, number] }[] = [];
  for (const id of ['aki', 'ren', 'hana'].filter((id) => s.residents.includes(id))) {
    const p =
      s.placements.find((p) => p.kind === (id === 'hana' ? 'fac_2' : 'fac_1')) || s.placements[0];
    if (!p) continue;
    const f = footprint(p),
      distance = (c: [number, number]) =>
        Math.abs(c[0] - p.x - f.width) + Math.abs(c[1] - p.y - f.height - 1),
      cells = [...grid.cells]
        .map((k) => k.split(',').map(Number) as [number, number])
        .filter(
          (c) => !spots.some((s) => Math.abs(s.cell[0] - c[0]) + Math.abs(s.cell[1] - c[1]) < 3),
        );
    cells.sort((a, b) => distance(a) - distance(b) || a[0] * 24 + a[1] - b[0] * 24 - b[1]);
    if (cells.length) spots.push({ id, cell: cells[0] });
  }
  return spots;
}
export function learningStreak(days: string[], now = new Date()) {
  const dates = new Set(days),
    date = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const key = () =>
    new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(
      date,
    );
  if (!dates.has(key())) date.setDate(date.getDate() - 1);
  let streak = 0;
  while (dates.has(key())) {
    streak++;
    date.setDate(date.getDate() - 1);
  }
  return streak;
}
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
export function campusDimensions(width: number, height: number) {
  const w = Math.max(width, height * 1.5) * 1.75;
  return { width: w, height: w / 1.5 };
}
export function project(x: number, y: number, width: number, height: number) {
  return { x: width / 2 + ((x - y) * width) / 48, y: height * 0.08 + ((x + y) * height) / 60 };
}
export function unproject(x: number, y: number, width: number, height: number) {
  const diff = (x - width / 2) / (width / 48),
    sum = (y - height * 0.08) / (height / 60);
  return { x: (sum + diff) / 2, y: (sum - diff) / 2 };
}
export function objectRect(p: Placement, width: number, height: number) {
  const f = footprint(p),
    center = project(p.x + f.width / 2, p.y + f.height / 2, width, height);
  if (p.kind === 'path') {
    const points = [
      project(p.x, p.y, width, height),
      project(p.x + f.width, p.y, width, height),
      project(p.x, p.y + f.height, width, height),
      project(p.x + f.width, p.y + f.height, width, height),
    ];
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    return {
      x: Math.min(...xs),
      y: Math.min(...ys),
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys),
    };
  }
  const w = ((((f.width + f.height) / 2) * width) / 24) * 0.95,
    h =
      w *
      (p.kind.startsWith('fac_')
        ? 0.85
        : p.kind === 'sakura'
          ? 1.15
          : p.kind === 'lantern'
            ? 1.4
            : 0.65);
  return {
    x: center.x - w / 2,
    y: center.y + (((f.width + f.height) * height) / 30) * 0.12 - h,
    width: w,
    height: h,
  };
}
export function focusCamera(
  viewport: { width: number; height: number },
  world: { width: number; height: number },
  x: number,
  y: number,
  scale = 1,
) {
  const p = project(x, y, world.width, world.height);
  return {
    x: Math.max(
      viewport.width - world.width * scale,
      Math.min(0, viewport.width / 2 - p.x * scale),
    ),
    y: Math.max(
      viewport.height - world.height * scale,
      Math.min(0, viewport.height * 0.46 - p.y * scale),
    ),
    scale,
  };
}
type Cell = [number, number];
const key = (p: Cell) => p.join(',');
export class CampusWalkGrid {
  cells = new Set<string>();
  paths = new Set<string>();
  constructor(s: Pick<School, 'plots' | 'placements'>) {
    for (let x = 0; x < 24; x++)
      for (let y = 0; y < 24; y++) {
        if (!s.plots.includes(Math.floor(y / 8) * 3 + Math.floor(x / 8))) continue;
        if (
          s.placements.some((p) => {
            const f = footprint(p);
            return (
              p.kind !== 'path' && x >= p.x && x < p.x + f.width && y >= p.y && y < p.y + f.height
            );
          })
        )
          continue;
        this.cells.add(key([x, y]));
      }
    for (const p of s.placements.filter((p) => p.kind === 'path'))
      if (this.cells.has(key([p.x, p.y]))) this.paths.add(key([p.x, p.y]));
  }
  neighbors(p: Cell): Cell[] {
    return [
      [p[0] + 1, p[1]],
      [p[0] - 1, p[1]],
      [p[0], p[1] + 1],
      [p[0], p[1] - 1],
    ].filter((c) => this.cells.has(key(c as Cell))) as Cell[];
  }
  route(start: Cell, goal: Cell) {
    if (!this.cells.has(key(start)) || !this.cells.has(key(goal))) return [];
    const prev = new Map<string, Cell | null>([[key(start), null]]),
      queue = [start];
    while (queue.length) {
      const cell = queue.shift()!;
      if (key(cell) === key(goal)) return this.retrace(prev, goal);
      for (const next of this.neighbors(cell))
        if (!prev.has(key(next))) {
          prev.set(key(next), cell);
          queue.push(next);
        }
    }
    return [];
  }
  patrol(start: Cell, nextInt: (max: number) => number, reserved = new Set<string>()) {
    if (!this.cells.has(key(start))) return [];
    const prev = new Map<string, Cell | null>([[key(start), null]]),
      dist = new Map([[key(start), 0]]),
      queue = [start];
    while (queue.length) {
      const cell = queue.shift()!;
      if (dist.get(key(cell))! >= 5) continue;
      for (const next of this.neighbors(cell))
        if (!prev.has(key(next)) && !reserved.has(key(next))) {
          prev.set(key(next), cell);
          dist.set(key(next), dist.get(key(cell))! + 1);
          queue.push(next);
        }
    }
    const candidates = [...prev.keys()].filter((k) => k !== key(start));
    if (!candidates.length) return [start];
    const paths = candidates.filter((k) => this.paths.has(k)),
      pool = paths.length && nextInt(3) !== 0 ? paths : candidates;
    return this.retrace(prev, pool[nextInt(pool.length)].split(',').map(Number) as Cell);
  }
  private retrace(prev: Map<string, Cell | null>, goal: Cell) {
    const result: Cell[] = [];
    let cell: Cell | null = goal;
    while (cell) {
      result.push(cell);
      cell = prev.get(key(cell)) || null;
    }
    return result.reverse();
  }
}
export const FLUTTER_TIMING = {
  arrange: 1500,
  verb: 1600,
  locker: 1800,
  drawing: 1800,
  dictation: 2000,
  dialogue: 2000,
  reading: 1500,
  catch: 1000,
  runner: 0,
};
export const RUNNER_PHYSICS = {
  gravity: 1500,
  jumpForce: -600,
  obstacleSpeed: 300,
  playerSize: 50,
  playerX: 100,
  spawn: [1.2, 0.8, 0.6],
};
export const CATCH_PHYSICS = {
  basketWidth: 100,
  basketHeight: 50,
  itemWidth: 120,
  itemHeight: 60,
  spawn: [2, 1.5, 1],
  fallBase: 100,
  fallPerLevel: 50,
};
export function buildMockExam(bank: Question[]) {
  const groups: Record<
    string,
    { question: Question; prompt: string; options: string[]; correctIndex: number; skill: string }[]
  > = Object.fromEntries(['goi', 'bunpou', 'kanji', 'choukai', 'dokkai'].map((k) => [k, []]));
  const add = (
    question: Question,
    skill: string,
    options: string[],
    correctIndex: number,
    prompt = question.text,
  ) => {
    if (correctIndex < 0 || correctIndex >= options.length || !options[correctIndex]) return;
    const choices = [
      ...new Set([
        options[correctIndex],
        ...options.filter((o) => o !== options[correctIndex] && o !== ''),
      ]),
    ];
    if (choices.length < 4) return;
    groups[skill].push({ question, skill, prompt, options: choices.slice(0, 4), correctIndex: 0 });
  };
  for (const q of bank) {
    switch (q.type) {
      case 'multipleChoice':
        if (['goi', 'dokkai'].includes(q.skillCategory))
          add(q, q.skillCategory, q.options!, q.correctOptionIndex!);
        break;
      case 'listening':
        add(
          q,
          'choukai',
          [
            q.expectedText!,
            ...bank.filter((x) => x.type === 'listening').map((x) => x.expectedText!),
          ],
          0,
        );
        break;
      case 'fillInBlank':
        add(q, 'bunpou', q.options!, q.correctOptionIndex!, q.sentenceWithBlank);
        break;
      case 'grammarArrange':
        add(
          q,
          'bunpou',
          [
            q.correctOrder!.join(' '),
            ...bank
              .filter((x) => x !== q && x.type === 'grammarArrange')
              .map((x) => x.correctOrder!.join(' ')),
          ],
          0,
        );
        break;
      case 'kanjiWriting':
        add(
          q,
          'kanji',
          [q.kanji!, ...bank.filter((x) => x.type === 'kanjiWriting').map((x) => x.kanji!)],
          0,
        );
        break;
      case 'verbConjugation':
        for (const [form, correct] of Object.entries(q.forms!)) {
          const wrongs = Object.entries(q.forms!)
            .filter(([key, value]) => key !== form && value !== correct)
            .map(([, v]) => v);
          if (wrongs.length >= 3)
            add(
              q,
              'bunpou',
              [correct, ...wrongs],
              0,
              'Chọn dạng ' + form + ' của ' + q.baseForm + '.',
            );
        }
        break;
      case 'readingPassage':
        for (const sub of q.questions!) add(sub, 'dokkai', sub.options!, sub.correctOptionIndex!);
        break;
    }
  }
  if (Object.values(groups).some((g) => g.length < 5))
    throw Error('Cần ít nhất 5 câu hợp lệ cho mỗi kỹ năng để tạo đề thi thử.');
  return Object.values(groups).flatMap((g) => g.slice(0, 5));
}
