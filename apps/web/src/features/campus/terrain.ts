import { SeededRandom } from '@learnjp/shared';
import { project, type School, PLOTS } from '@learnjp/shared';
export function terrain(
  width: number,
  height: number,
  school: Pick<School, 'plots'>,
  editing: boolean,
) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d')!;
  const rng = new SeededRandom(12),
    random = () => rng.nextDouble();
  const tw = width / 24,
    th = height / 30;
  const oval = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
    c.fill();
  };
  const path = (x: number, y: number, w: number, h: number) => {
    const pts = [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ].map(([a, b]) => project(a, b, width, height));
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
    c.closePath();
  };
  c.fillStyle = '#739980';
  c.fillRect(0, 0, width, height);
  for (const plot of PLOTS) {
    const x = (plot.id % 3) * 8,
      y = Math.floor(plot.id / 3) * 8,
      open = school.plots.includes(plot.id);
    c.save();
    c.translate(0, 7);
    path(x, y, 8, 8);
    c.fillStyle = '#54775c';
    c.fill();
    c.restore();
    path(x, y, 8, 8);
    c.fillStyle = open ? '#bedc91' : '#7ea88a';
    c.fill();
    if (open)
      for (let row = y; row < y + 8; row++)
        for (let col = x; col < x + 8; col++) {
          path(col, row, 1, 1);
          if ((col + row) % 2 === 0) {
            c.fillStyle = '#ffffff0e';
            c.fill();
          }
          const pt = project(col + 0.2 + random() * 0.6, row + 0.2 + random() * 0.6, width, height);
          oval(pt.x, pt.y, tw * 0.055, th * 0.09, '#82aa5b55');
          if (editing) {
            path(col, row, 1, 1);
            c.strokeStyle = '#809d5b66';
            c.lineWidth = 1;
            c.stroke();
          }
        }
    path(x, y, 8, 8);
    c.strokeStyle = open ? '#9abd75' : '#668c72';
    c.lineWidth = 2;
    c.stroke();
  }
  for (const plot of PLOTS.filter((p) => !school.plots.includes(p.id))) {
    const trees = Array.from({ length: 10 }, () => ({
      x: (plot.id % 3) * 8 + 0.6 + random() * 6.8,
      y: Math.floor(plot.id / 3) * 8 + 0.6 + random() * 6.8,
    })).sort((a, b) => a.x + a.y - b.x - b.y);
    for (const tree of trees) {
      const pt = project(tree.x, tree.y, width, height);
      oval(pt.x, pt.y, tw * 0.9, th * 0.45, '#506e5430');
      c.fillStyle = '#827453';
      c.beginPath();
      c.roundRect(pt.x - tw * 0.06, pt.y - tw * 0.3, tw * 0.12, tw * 0.35, 3);
      c.fill();
      oval(pt.x, pt.y - tw * 0.45, tw * 0.95, tw * 0.8, '#537e65');
      oval(pt.x - tw * 0.1, pt.y - tw * 0.55, tw * 0.72, tw * 0.6, '#6d9971');
    }
  }
  return canvas;
}
export function decoration(
  c: CanvasRenderingContext2D,
  kind: string,
  x: number,
  y: number,
  width: number,
  height: number,
  rotated = false,
) {
  c.save();
  c.translate(x, y);
  c.scale(width / 100, height / 100);
  if (rotated && kind === 'bench') {
    c.translate(100, 0);
    c.rotate(Math.PI / 2);
  } else if (rotated) {
    c.translate(100, 0);
    c.scale(-1, 1);
  }
  const oval = (x: number, y: number, w: number, h: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      c.fill();
    },
    box = (x: number, y: number, w: number, h: number, col: string, r = 5) => {
      c.fillStyle = col;
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    };
  oval(8, 68, 84, 24, '#506b3530');
  switch (kind) {
    case 'fountain':
      oval(3, 39, 94, 53, '#8d9c96');
      oval(9, 40, 82, 40, '#7bcad7');
      box(44, 20, 12, 48, '#b7c8bf');
      oval(23, 17, 54, 22, '#9adbe4');
      oval(43, 3, 14, 23, '#baeef2');
      break;
    case 'path':
      for (const [inset, col] of [
        [0, '#c7aa7d'],
        [6, '#edd7ac'],
      ] as const) {
        c.beginPath();
        c.moveTo(50, inset);
        c.lineTo(100 - inset, 50);
        c.lineTo(50, 100 - inset);
        c.lineTo(inset, 50);
        c.closePath();
        c.fillStyle = col;
        c.fill();
      }
      break;
    case 'bench':
      box(19, 47, 9, 45, '#805b38');
      box(73, 47, 9, 45, '#805b38');
      box(7, 18, 86, 45, '#94683e');
      box(10, 20, 80, 14, '#eac27b');
      box(10, 38, 80, 14, '#eac27b');
      box(4, 59, 92, 18, '#b68448');
      box(6, 56, 88, 13, '#f2cc86');
      break;
    case 'lantern':
      box(45, 25, 10, 61, '#70664c');
      box(32, 80, 36, 9, '#94896b');
      box(26, 17, 48, 36, '#746647');
      box(33, 22, 34, 24, '#ffdc7d');
      c.beginPath();
      c.moveTo(20, 18);
      c.lineTo(50, 3);
      c.lineTo(80, 18);
      c.fillStyle = '#797653';
      c.fill();
      break;
    case 'sakura':
      box(43, 39, 14, 47, '#926442');
      for (const [x, y] of [
        [30, 40],
        [66, 38],
        [49, 20],
        [49, 46],
      ]) {
        oval(x - 23.5, y - 19, 47, 38, '#cb7c91');
        oval(x - 1 - 21.5, y - 4 - 16.5, 43, 33, '#f5aebd');
        oval(x - 6 - 8.5, y - 7 - 6, 17, 12, '#ffd6df');
      }
      break;
    default:
      box(7, 33, 86, 53, '#b28d5d', 16);
      box(10, 29, 80, 49, '#769952', 14);
      for (let n = 0; n < 5; n++) {
        const x = 22 + (n % 3) * 27,
          y = 40 + Math.floor(n / 3) * 24;
        oval(x - 11.5, y - 11, 23, 22, n % 2 === 0 ? '#ffc576' : '#f5a5ae');
        oval(x - 3.5, y - 3.5, 7, 7, '#fff4cc');
      }
  }
  c.restore();
}
