import { useEffect, useRef } from 'react';
export function drawStudent(
  c: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
  size: number,
  phase = 0,
  left = false,
) {
  c.save();
  c.translate(x, y);
  c.scale(size / 64, size / 64);
  const oval = (x: number, y: number, w: number, h: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      c.fill();
    },
    box = (x: number, y: number, w: number, h: number, color: string, r: number) => {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    };
  oval(13, 56, 39, 7, '#5d624440');
  if (left) {
    c.translate(64, 0);
    c.scale(-1, 1);
  }
  const stride = Math.sin(phase) * 2.5;
  c.translate(0, -Math.abs(stride) * 0.35);
  box(20, 34, 29, 21, '#b68752', 6);
  box(21, 47 + stride, 9, 12, '#685645', 3);
  box(34, 47 - stride, 9, 12, '#685645', 3);
  box(18, 33, 29, 19, id === 'aki' ? '#b8d19b' : id === 'ren' ? '#a8ccd1' : '#dba080', 7);
  oval(10, 4, 44, 38, '#694939');
  if (id === 'hana') {
    oval(6, 20, 13, 26, '#694939');
    oval(46, 20, 13, 26, '#694939');
  }
  oval(15, 12, 35, 29, '#ffd8ae');
  oval(13, 5, 39, 18, '#694939');
  oval(22, 25, 3, 5, '#493d32');
  oval(39, 25, 3, 5, '#493d32');
  oval(17, 31, 7, 3, '#eaa28e');
  oval(41, 31, 7, 3, '#eaa28e');
  c.strokeStyle = '#493d32';
  c.lineWidth = 1.3;
  c.beginPath();
  c.ellipse(33, 32.5, 4, 3.5, 0, 0, 3.14);
  c.stroke();
  if (id === 'aki') box(12, 13, 11, 5, '#f0cc7b', 2);
  if (id === 'hana') {
    box(23, 41, 20, 12, '#fff6de', 2);
    c.strokeStyle = '#a18151';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(33, 42);
    c.lineTo(33, 52);
    c.stroke();
  }
  c.restore();
}
export function StudentAvatar({ id, size = 104 }: { id: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (c) {
      c.clearRect(0, 0, size, size);
      drawStudent(c, id, 0, 0, size);
    }
  }, [id, size]);
  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      style={{ display: 'block', margin: '0 auto 12px' }}
    />
  );
}
