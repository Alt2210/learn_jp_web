import type { Placement, School } from './models';
import { footprint } from './school';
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
export function clampCameraOffset(offset: number, viewportSize: number, mapSize: number) {
  const space = viewportSize - mapSize;
  return space >= 0 ? space / 2 : Math.max(space, Math.min(0, offset));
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
    x: clampCameraOffset(viewport.width / 2 - p.x * scale, viewport.width, world.width * scale),
    y: clampCameraOffset(
      viewport.height * 0.46 - p.y * scale,
      viewport.height,
      world.height * scale,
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
