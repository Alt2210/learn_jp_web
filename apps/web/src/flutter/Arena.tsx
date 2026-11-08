import { useEffect, useRef } from 'react';
import { RUNNER_PHYSICS as R, CATCH_PHYSICS as F } from '@learnjp/shared';
import { Icon } from './ui';
type Props = {
  mode: 'runner' | 'catch';
  level: number;
  options: string[];
  correctIndex?: number;
  round: number;
  paused: boolean;
  jumpSignal: number;
  onGate: () => void;
  onChoose: (i: number) => void;
  onScore: (n: number) => void;
  onPause: () => void;
};
export default function Arena(props: Props) {
  const host = useRef<HTMLDivElement>(null),
    latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    let disposed = false,
      game: import('phaser').Game | undefined;
    void import('phaser').then(({ default: P }) => {
      if (disposed || !host.current) return;
      class Scene extends P.Scene {
        surface!: import('phaser').Textures.CanvasTexture;
        bg?: HTMLImageElement;
        playerY = 0;
        vy = 0;
        basket = 0;
        elapsed = 0;
        bonus = 0;
        playfield?: HTMLCanvasElement;
        timer = 0;
        obstacles: { x: number; height: number }[] = [];
        hitObstacle?: { x: number; height: number };
        items: { x: number; y: number; index: number }[] = [];
        round = -1;
        jumped = 0;
        resolved = false;
        preload() {
          this.load.image('field', '/assets/art/rooms/sports-v1.png');
        }
        create() {
          this.surface = this.textures.createCanvas('arena', this.scale.width, this.scale.height)!;
          this.add.image(0, 0, 'arena').setOrigin(0);
          this.playerY = this.scale.height - 50;
          this.basket = this.scale.width / 2 - 50;
          this.input.on('pointermove', (p: any) => {
            if (p.isDown && !latest.current.paused)
              this.basket = Math.max(
                0,
                Math.min(this.scale.width - 100, this.basket + p.x - p.prevPosition.x),
              );
          });
          this.scale.on('resize', () => {
            this.surface.setSize(this.scale.width, this.scale.height);
            this.basket = Math.min(this.basket, this.scale.width - 100);
            this.playerY = this.scale.height - 50;
            this.playfield = undefined;
          });
        }
        update(_time: number, ms: number) {
          const p = latest.current,
            w = this.scale.width,
            h = this.scale.height,
            dt = ms / 1000;
          if (this.round !== p.round) {
            this.round = p.round;
            this.resolved = false;
            this.items = [];
            this.obstacles = this.obstacles.filter((o) => o !== this.hitObstacle);
            this.hitObstacle = undefined;
            this.timer = 0;
          }
          if (this.jumped !== p.jumpSignal) {
            this.jumped = p.jumpSignal;
            if (p.jumpSignal) {
              if (p.mode === 'runner') {
                if (this.playerY >= h - 50) this.vy = R.jumpForce;
              } else this.bonus += 100;
            }
          }
          if (!p.paused && !this.resolved) {
            this.elapsed += dt;
            this.timer += dt;
            p.onScore(Math.floor(this.elapsed * (p.mode === 'runner' ? 10 : 5)) + this.bonus);
            if (p.mode === 'runner') {
              this.vy += R.gravity * dt;
              this.playerY = Math.min(h - 50, this.playerY + this.vy * dt);
              if (this.playerY === h - 50) this.vy = 0;
              if (this.timer > R.spawn[p.level - 1] + Math.random() * 0.5) {
                this.timer = 0;
                this.obstacles.push({ x: w, height: 40 + Math.random() * 40 });
              }
              for (const o of this.obstacles) {
                o.x -= R.obstacleSpeed * dt;
                if (
                  o.x < 125 &&
                  o.x + 30 > 75 &&
                  this.playerY > h - 50 - o.height &&
                  this.playerY - 50 < h - 50
                ) {
                  this.resolved = true;
                  this.hitObstacle = o;
                  p.onGate();
                  break;
                }
              }
              this.obstacles = this.obstacles.filter((o) => o.x + 30 >= 0);
            } else {
              if (this.timer > F.spawn[p.level - 1] + Math.random() * 0.5) {
                this.timer = 0;
                this.items.push({
                  x: 60 + Math.random() * Math.max(0, w - 120),
                  y: -50,
                  index: Math.floor(Math.random() * p.options.length),
                });
              }
              for (const item of this.items) {
                item.y += (100 + p.level * 50) * dt;
                if (
                  item.x + 60 > this.basket &&
                  item.x - 60 < this.basket + 100 &&
                  item.y + 30 > h - 100 &&
                  item.y - 30 < h - 50
                ) {
                  this.resolved = true;
                  p.onChoose(item.index);
                  this.items = [];
                  break;
                }
                if (item.y > h + 50 && item.index === p.correctIndex) {
                  this.resolved = true;
                  p.onChoose(-1);
                  this.items = [];
                  break;
                }
              }
              this.items = this.items.filter((i) => i.y <= h + 50);
            }
          }
          const c = this.surface.context;
          c.clearRect(0, 0, w, h);
          if (!this.playfield)
            this.playfield = makePlayfield(
              this.textures.get('field').getSourceImage() as HTMLImageElement,
              w,
              h,
              p.mode === 'catch',
            );
          c.drawImage(this.playfield, 0, 0);
          if (p.mode === 'runner') {
            for (const o of this.obstacles) {
              c.save();
              c.translate(o.x, h - 50 - o.height);
              c.lineJoin = 'round';
              c.strokeStyle = '#fffcee';
              c.lineWidth = 5;
              c.strokeRect(0, 3, 30, 19);
              c.strokeRect(2, 0, 7, o.height);
              c.strokeRect(21, 0, 7, o.height);
              c.fillStyle = '#9c7950';
              c.fillRect(2, 0, 7, o.height);
              c.fillRect(21, 0, 7, o.height);
              c.fillStyle = '#f1cf83';
              c.fillRect(0, 3, 30, 13);
              c.fillStyle = '#c76b58';
              c.fillRect(0, 17, 30, 5);
              c.restore();
            }
            drawPlayer(c, 75, this.playerY - 50);
          } else {
            drawBasket(c, this.basket, h - 100);
            for (const item of this.items) {
              const x = item.x - 60,
                y = item.y - 30;
              c.fillStyle = '#45352860';
              c.beginPath();
              c.roundRect(x, y + 5, 120, 60, 12);
              c.fill();
              c.fillStyle = '#fff6d5';
              c.strokeStyle = '#735134';
              c.lineWidth = 2.5;
              c.beginPath();
              c.roundRect(x, y, 120, 60, 12);
              c.fill();
              c.stroke();
              c.fillStyle = '#493d32';
              c.font = 'bold 16px NotoSansJP,NotoSans';
              c.textAlign = 'center';
              c.textBaseline = 'middle';
              c.fillText(p.options[item.index] || '', item.x, item.y, 100);
            }
          }
          const score = Math.floor(this.elapsed * (p.mode === 'runner' ? 10 : 5)) + this.bonus;
          c.font = 'bold 16px NotoSans';
          const label = 'Điểm: ' + score,
            plateWidth = c.measureText(label).width + 24;
          c.fillStyle = '#50443240';
          c.beginPath();
          c.roundRect(68, 15, plateWidth, 40, 13);
          c.fill();
          c.fillStyle = '#fff9e7';
          c.strokeStyle = '#8e795b';
          c.lineWidth = 1.5;
          c.beginPath();
          c.roundRect(68, 12, plateWidth, 40, 13);
          c.fill();
          c.stroke();
          c.fillStyle = '#000';
          c.textAlign = 'left';
          c.textBaseline = 'middle';
          c.fillText(label, 80, 32);
          this.surface.refresh();
        }
      }
      game = new P.Game({
        type: P.CANVAS,
        parent: host.current,
        transparent: true,
        scene: Scene,
        scale: {
          mode: P.Scale.RESIZE,
          width: host.current.clientWidth,
          height: host.current.clientHeight,
        },
        audio: { noAudio: true },
        banner: false,
      });
    });
    return () => {
      disposed = true;
      game?.destroy(true);
    };
  }, []);
  return (
    <div
      className="f-arena"
      ref={host}
      aria-label={props.mode === 'runner' ? 'Sân vượt rào' : 'Sân hứng từ'}
    >
      <button className="f-engine-pause" title="Tạm dừng" onClick={props.onPause}>
        <Icon name="pause" size={32} />
      </button>
    </div>
  );
}
function makePlayfield(img: HTMLImageElement, w: number, h: number, festival: boolean) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!,
    ratio = Math.max(w / img.width, h / img.height);
  c.drawImage(
    img,
    (w - img.width * ratio) / 2,
    (h - img.height * ratio) / 2,
    img.width * ratio,
    img.height * ratio,
  );
  const pixels = c.getImageData(0, 0, w, h),
    d = pixels.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2];
    d[i] = 0.49 * r + 0.46 * g + 0.05 * b;
    d[i + 1] = 0.14 * r + 0.81 * g + 0.05 * b;
    d[i + 2] = 0.14 * r + 0.46 * g + 0.4 * b;
  }
  c.putImageData(pixels, 0, 0);
  c.fillStyle = '#fff8e670';
  c.fillRect(0, 0, w, h);
  const gradient = c.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, '#edf3e810');
  gradient.addColorStop(1, '#e5efdfd6');
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  const ground = h - (festival ? 55 : 50);
  c.fillStyle = '#e1e8cf';
  c.fillRect(0, ground, w, h - ground);
  c.fillStyle = '#8ea38b';
  c.fillRect(0, ground, w, 3);
  if (festival) {
    c.strokeStyle = '#9c7e53';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 25);
    c.lineTo(w, 25);
    c.stroke();
    for (let i = 1; i <= 5; i++) {
      c.fillStyle = i % 2 === 0 ? '#f0ca7a' : '#e5a081';
      c.beginPath();
      c.roundRect((w * i) / 6 - 12, 25, 24, 30, 10);
      c.fill();
    }
  }
  return cv;
}
function drawPlayer(c: CanvasRenderingContext2D, x: number, y: number) {
  c.save();
  c.translate(x, y);
  const oval = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    c.fill();
  };
  const round = (x: number, y: number, w: number, h: number, r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  c.strokeStyle = '#fffcee';
  c.lineWidth = 5;
  c.beginPath();
  c.ellipse(26.5, 16, 15.5, 16, 0, 0, Math.PI * 2);
  c.stroke();
  c.beginPath();
  c.roundRect(8, 25, 32, 23, 7);
  c.stroke();
  oval(8, 44, 36, 6, '#5c713f30');
  round(15, 25, 23, 18, 6, '#75966a');
  round(16, 40, 8, 8, 3, '#705948');
  round(30, 40, 8, 8, 3, '#705948');
  oval(11, 0, 30, 30, '#876243');
  oval(14, 8, 25, 23, '#ffdfb2');
  oval(11, 1, 29, 12, '#876243');
  oval(20.5, 16.5, 3, 3, '#493d32');
  oval(30.5, 16.5, 3, 3, '#493d32');
  round(8, 27, 10, 15, 4, '#c59d62');
  c.restore();
}
function drawBasket(c: CanvasRenderingContext2D, x: number, y: number) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.moveTo(2, 6);
  c.lineTo(98, 6);
  c.lineTo(86, 48);
  c.lineTo(14, 48);
  c.closePath();
  c.strokeStyle = '#fffced';
  c.lineJoin = 'round';
  c.lineWidth = 9;
  c.stroke();
  c.fillStyle = '#4b8d91';
  c.fill();
  c.strokeStyle = '#304f58';
  c.lineWidth = 3;
  c.stroke();
  c.strokeStyle = '#80b9b4';
  c.lineWidth = 2;
  for (let y = 17; y < 46; y += 10) {
    c.beginPath();
    c.moveTo(10, y);
    c.lineTo(90, y);
    c.stroke();
  }
  c.fillStyle = '#edc778';
  c.beginPath();
  c.roundRect(0, 2, 100, 10, 5);
  c.fill();
  c.restore();
}
