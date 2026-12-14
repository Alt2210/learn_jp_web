import { useEffect, useRef, useState } from 'react';
import {
  campusDimensions,
  project,
  unproject,
  focusCamera,
  clampCameraOffset,
  objectRect,
  footprint,
  CampusWalkGrid,
  SeededRandom,
  residentSpots,
  placementError,
  PLOTS,
  type SchoolVisit,
  type Placement,
} from '@learnjp/shared';
import { terrain, decoration } from './terrain';
import { drawStudent } from '../../components/student';
import { GameButton } from '../../components/ui';
export interface WorldControl {
  zoom: (factor: number) => void;
  home: () => void;
  focus: (x: number, y: number, scale?: number) => void;
  center: () => { x: number; y: number };
}
type Props = {
  school: SchoolVisit['campus'] & { version?: number };
  objective: string;
  reset: number;
  control: { current: WorldControl | null };
  paused: boolean;
  hidden?: boolean;
} & (
  | {
      readOnly?: false;
      ready: boolean;
      draft: Placement | null;
      movingId?: string;
      onObject: (p: Placement) => void;
      onMove: (p: Placement) => void;
      onPlot: (id: number) => void;
      onCell: (x: number, y: number) => void;
      onResident: (id: string) => void;
    }
  | { readOnly: true; draft: null; movingId?: never }
);
function overviewScale(
  viewport: { width: number; height: number },
  world: { width: number; height: number },
) {
  return Math.min((viewport.width * 0.92) / world.width, (viewport.height * 0.8) / world.height);
}

export default function World(props: Props) {
  const host = useRef<HTMLDivElement>(null),
    latest = useRef(props);
  latest.current = props;
  const [geometry, setGeometry] = useState({
    width: innerWidth,
    height: innerHeight,
    world: campusDimensions(innerWidth, innerHeight),
    camera: { x: 0, y: 0, scale: 1 },
  });
  useEffect(() => {
    let disposed = false,
      game: import('phaser').Game | undefined;
    void import('phaser').then(({ default: P }) => {
      if (disposed || !host.current) return;
      class Scene extends P.Scene {
        surface!: import('phaser').Textures.CanvasTexture;
        image!: import('phaser').GameObjects.Image;
        world = campusDimensions(1, 1);
        camera = { x: 0, y: 0, scale: 1 };
        ground?: HTMLCanvasElement;
        version = -1;
        editing = false;
        lastReset = -1;
        objective = '';
        start = { x: 0, y: 0 };
        dragged = false;
        touches = new Map<number, { x: number; y: number }>();
        pinch?: { distance: number; scale: number; x: number; y: number };
        long?: ReturnType<typeof setTimeout>;
        people: {
          id: string;
          cell: [number, number];
          path: [number, number][];
          index: number;
          elapsed: number;
          wait: number;
        }[] = [];
        signature = '';
        rng = new SeededRandom(73);
        grid?: CampusWalkGrid;
        preload() {
          for (const [key, file] of [
            ['fac_1', 'classroom'],
            ['fac_2', 'library'],
            ['fac_3', 'playground'],
          ])
            this.load.image(key, '/assets/art/' + file + '-cartoon-v2.png');
        }
        create() {
          this.surface = this.textures.createCanvas(
            'campus-world',
            this.scale.width,
            this.scale.height,
          )!;
          this.image = this.add.image(0, 0, 'campus-world').setOrigin(0);
          this.resize();
          this.input.addPointer(1);
          this.input.on('pointerdown', (p: any) => {
            this.touches.set(p.id, { x: p.x, y: p.y });
            if (this.touches.size === 2) {
              clearTimeout(this.long);
              this.dragged = true;
              const [a, b] = [...this.touches.values()],
                x = (a.x + b.x) / 2,
                y = (a.y + b.y) / 2;
              this.pinch = {
                distance: Math.hypot(a.x - b.x, a.y - b.y),
                scale: this.camera.scale,
                x: (x - this.camera.x) / this.camera.scale,
                y: (y - this.camera.y) / this.camera.scale,
              };
              return;
            }
            this.start = { x: p.x, y: p.y };
            this.dragged = false;
            if (latest.current.readOnly) return;
            const hit = this.hitObject(p.x, p.y);
            if (hit && !latest.current.draft)
              this.long = setTimeout(() => {
                if (!this.dragged && !latest.current.readOnly) {
                  this.dragged = true;
                  latest.current.onMove(hit);
                }
              }, 500);
          });
          this.input.on('pointermove', (p: any) => {
            if (!p.isDown) return;
            this.touches.set(p.id, { x: p.x, y: p.y });
            if (this.pinch && this.touches.size === 2) {
              const [a, b] = [...this.touches.values()],
                x = (a.x + b.x) / 2,
                y = (a.y + b.y) / 2;
              this.camera.scale = this.clampScale(
                (this.pinch.scale * Math.hypot(a.x - b.x, a.y - b.y)) /
                  Math.max(1, this.pinch.distance),
              );
              this.camera.x = x - this.pinch.x * this.camera.scale;
              this.camera.y = y - this.pinch.y * this.camera.scale;
              this.clamp();
              this.sync();
              return;
            }
            const dx = p.x - p.prevPosition.x,
              dy = p.y - p.prevPosition.y;
            if (Math.abs(p.x - this.start.x) + Math.abs(p.y - this.start.y) > 8) {
              this.dragged = true;
              clearTimeout(this.long);
            }
            if (this.dragged) {
              this.camera.x += dx;
              this.camera.y += dy;
              this.clamp();
              this.sync();
            }
          });
          this.input.on('pointerup', (p: any) => {
            clearTimeout(this.long);
            this.touches.delete(p.id);
            if (this.pinch) {
              if (!this.touches.size) this.pinch = undefined;
              this.dragged = true;
              return;
            }
            if (this.dragged || latest.current.readOnly) return;
            const pr = latest.current,
              pt = unproject(
                (p.x - this.camera.x) / this.camera.scale,
                (p.y - this.camera.y) / this.camera.scale,
                this.world.width,
                this.world.height,
              );
            if (pr.draft) {
              pr.onCell(Math.floor(pt.x), Math.floor(pt.y));
              return;
            }
            const resident = this.people.find((n) => {
              const to = n.path[n.index + 1] || n.cell,
                f = Math.min(1, n.elapsed / 0.85);
              const xy = project(
                n.cell[0] + (to[0] - n.cell[0]) * f + 0.5,
                n.cell[1] + (to[1] - n.cell[1]) * f + 0.5,
                this.world.width,
                this.world.height,
              );
              return (
                Math.hypot(
                  p.x - (xy.x * this.camera.scale + this.camera.x),
                  p.y - (xy.y * this.camera.scale + this.camera.y - 20),
                ) < 30
              );
            });
            if (resident) {
              pr.onResident(resident.id);
              return;
            }
            const obj = this.hitObject(p.x, p.y);
            if (obj) pr.onObject(obj);
            else if (pt.x >= 0 && pt.y >= 0 && pt.x < 24 && pt.y < 24) {
              const id = Math.floor(pt.y / 8) * 3 + Math.floor(pt.x / 8);
              if (!pr.school.plots.includes(id)) pr.onPlot(id);
            }
          });
          this.input.on('wheel', (_p: any, _o: any, _dx: number, dy: number) =>
            this.zoom(dy < 0 ? 1.1 : 1 / 1.1),
          );
          this.scale.on('resize', () => this.resize());
          props.control.current = {
            zoom: (n) => this.zoom(n),
            home: () => this.home(),
            focus: (x, y, scale = 1) => {
              this.camera = focusCamera(this.scale, this.world, x, y, scale);
              this.sync();
            },
            center: () =>
              unproject(
                (this.scale.width / 2 - this.camera.x) / this.camera.scale,
                (this.scale.height * 0.46 - this.camera.y) / this.camera.scale,
                this.world.width,
                this.world.height,
              ),
          };
          this.home();
        }
        resize() {
          this.world = campusDimensions(this.scale.width, this.scale.height);
          this.surface?.setSize(this.scale.width, this.scale.height);
          this.image?.setDisplaySize(this.scale.width, this.scale.height);
          this.version = -1;
          const draft = latest.current.draft;
          if (draft) {
            const size = footprint(draft);
            this.camera = focusCamera(
              this.scale,
              this.world,
              draft.x + size.width / 2,
              draft.y + size.height / 2,
            );
            this.sync();
          } else this.home();
        }
        home() {
          const pr = latest.current,
            p = pr.school.placements.find((p) => p.kind === pr.objective);
          const f = p ? footprint(p) : null;
          const id = pr.objective === 'fac_2' ? 5 : pr.objective === 'fac_3' ? 7 : 4;
          this.camera = focusCamera(
            this.scale,
            this.world,
            p ? p.x + f!.width / 2 : (id % 3) * 8 + 4,
            p ? p.y + f!.height / 2 : Math.floor(id / 3) * 8 + 4,
            this.scale.width < 768 || this.scale.height < 500
              ? Math.min(1, overviewScale(this.scale, this.world) * 1.25)
              : 1,
          );
          this.sync();
        }
        sync() {
          setGeometry({
            width: this.scale.width,
            height: this.scale.height,
            world: this.world,
            camera: { ...this.camera },
          });
        }
        clampScale(scale: number) {
          return Math.max(overviewScale(this.scale, this.world), Math.min(3, scale));
        }
        clamp() {
          this.camera.x = clampCameraOffset(
            this.camera.x,
            this.scale.width,
            this.world.width * this.camera.scale,
          );
          this.camera.y = clampCameraOffset(
            this.camera.y,
            this.scale.height,
            this.world.height * this.camera.scale,
          );
        }
        zoom(factor: number) {
          const { width: w, height: h } = this.scale,
            p = {
              x: (w / 2 - this.camera.x) / this.camera.scale,
              y: (h / 2 - this.camera.y) / this.camera.scale,
            };
          this.camera.scale = this.clampScale(this.camera.scale * factor);
          this.camera.x = w / 2 - p.x * this.camera.scale;
          this.camera.y = h / 2 - p.y * this.camera.scale;
          this.clamp();
          this.sync();
        }
        hitObject(x: number, y: number) {
          const px = (x - this.camera.x) / this.camera.scale,
            py = (y - this.camera.y) / this.camera.scale;
          return [...latest.current.school.placements]
            .sort((a, b) => {
              const af = footprint(a),
                bf = footprint(b);
              return b.x + b.y + bf.width + bf.height - a.x - a.y - af.width - af.height;
            })
            .find((p) => {
              const r = objectRect(p, this.world.width, this.world.height);
              return px >= r.x && py >= r.y && px <= r.x + r.width && py <= r.y + r.height;
            });
        }
        update(_t: number, ms: number) {
          const pr = latest.current;
          if (pr.hidden) return;
          const version = pr.school.version ?? 0;
          if (this.version !== version || this.editing !== !!pr.draft) {
            this.ground = terrain(this.world.width, this.world.height, pr.school, !!pr.draft);
            this.version = version;
            this.editing = !!pr.draft;
            this.grid = new CampusWalkGrid(pr.school);
            const signature = JSON.stringify([
              pr.school.plots,
              pr.school.placements,
              pr.school.residents,
            ]);
            if (this.signature !== signature) {
              this.signature = signature;
              this.people = residentSpots(pr.school).map(({ id, cell }) => ({
                id,
                cell,
                path: [],
                index: 0,
                elapsed: 0,
                wait: 1600 + this.rng.nextInt(2400),
              }));
            }
          }
          if (this.lastReset !== pr.reset || this.objective !== pr.objective) {
            this.lastReset = pr.reset;
            this.objective = pr.objective;
            this.home();
          }
          const c = this.surface.context;
          c.clearRect(0, 0, this.scale.width, this.scale.height);
          c.save();
          c.translate(this.camera.x, this.camera.y);
          c.scale(this.camera.scale, this.camera.scale);
          if (this.ground) c.drawImage(this.ground, 0, 0);
          const objects = [...pr.school.placements].sort((a, b) => {
            const af = footprint(a),
              bf = footprint(b);
            return a.x + a.y + af.width + af.height - b.x - b.y - bf.width - bf.height;
          });
          const layers: { depth: number; id: string; draw: () => void }[] = objects.map((p) => {
            const f = footprint(p);
            return {
              depth: p.kind === 'path' ? -Infinity : p.x + p.y + f.width + f.height,
              id: p.id,
              draw: () => {
                c.save();
                if (p.id === pr.movingId) c.globalAlpha = 0.18;
                this.drawObject(c, p, objectRect(p, this.world.width, this.world.height));
                c.restore();
              },
            };
          });
          if (!pr.draft)
            for (const person of this.people) {
              if (!pr.paused && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
                person.wait -= ms;
                if (person.wait <= 0) {
                  if (!person.path.length) {
                    person.path = this.grid!.patrol(
                      person.cell,
                      (max) => this.rng.nextInt(max),
                      new Set(
                        this.people
                          .filter((n) => n !== person)
                          .map((n) => (n.path.at(-1) || n.cell).join(',')),
                      ),
                    );
                    person.index = 0;
                    person.elapsed = 0;
                  }
                  if (person.path.length > 1) {
                    person.elapsed += ms / 1000;
                    const duration = 0.85;
                    while (person.elapsed >= duration && person.index < person.path.length - 1) {
                      person.elapsed -= duration;
                      person.index++;
                      person.cell = person.path[person.index];
                    }
                    if (person.index === person.path.length - 1) {
                      person.path = [];
                      person.wait = 1600 + this.rng.nextInt(2400);
                    }
                  }
                }
              }
              const from = person.cell,
                to = person.path[person.index + 1] || from,
                f = Math.min(1, person.elapsed / 0.85),
                pt = project(
                  from[0] + (to[0] - from[0]) * f + 0.5,
                  from[1] + (to[1] - from[1]) * f + 0.5,
                  this.world.width,
                  this.world.height,
                );
              const gx = from[0] + (to[0] - from[0]) * f + 0.5,
                gy = from[1] + (to[1] - from[1]) * f + 0.5;
              layers.push({
                depth: gx + gy,
                id: person.id,
                draw: () => {
                  const size = Math.max(40, Math.min(72, (this.world.width / 24) * 1.05));
                  drawStudent(
                    c,
                    person.id,
                    pt.x - size / 2,
                    pt.y - size,
                    size,
                    person.path.length ? (person.index + f) * Math.PI * 4 : 0,
                    to[0] - from[0] - (to[1] - from[1]) < 0,
                  );
                  c.font = 'bold 10px NotoSans';
                  c.textAlign = 'center';
                  c.fillStyle = '#fff6de';
                  const name = person.id[0].toUpperCase() + person.id.slice(1);
                  c.fillRect(pt.x - 20, pt.y, 40, 18);
                  c.fillStyle = '#493d32';
                  c.fillText(name, pt.x, pt.y + 12);
                },
              });
            }
          layers.sort((a, b) => a.depth - b.depth || a.id.localeCompare(b.id));
          for (const layer of layers) layer.draw();
          if (pr.draft) {
            const p = pr.draft,
              f = footprint(p),
              points = [
                [p.x, p.y],
                [p.x + f.width, p.y],
                [p.x + f.width, p.y + f.height],
                [p.x, p.y + f.height],
              ].map(([x, y]) => project(x, y, this.world.width, this.world.height));
            c.beginPath();
            points.forEach((pt, i) => (i ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y)));
            c.closePath();
            const valid = !placementError(pr.school, pr.draft, pr.movingId);
            c.fillStyle = valid ? '#59b77877' : '#db786999';
            c.fill();
            c.strokeStyle = valid ? '#34794b' : '#aa3f36';
            c.lineWidth = 3;
            c.stroke();
            c.globalAlpha = 0.75;
            this.drawObject(c, p, objectRect(p, this.world.width, this.world.height));
            c.globalAlpha = 1;
          }
          c.restore();
          this.surface.refresh();
        }
        drawObject(
          c: CanvasRenderingContext2D,
          p: Placement,
          r: { x: number; y: number; width: number; height: number },
        ) {
          if (p.kind.startsWith('fac_')) {
            const image = this.textures.get(p.kind).getSourceImage() as HTMLImageElement;
            const ratio = Math.min(r.width / image.width, r.height / image.height),
              w = image.width * ratio,
              h = image.height * ratio;
            c.save();
            if (p.rotated) {
              c.translate(r.x + r.width, r.y);
              c.scale(-1, 1);
              c.drawImage(image, (r.width - w) / 2, (r.height - h) / 2, w, h);
            } else c.drawImage(image, r.x + (r.width - w) / 2, r.y + (r.height - h) / 2, w, h);
            c.restore();
          } else decoration(c, p.kind, r.x, r.y, r.width, r.height, p.rotated);
        }
      }
      game = new P.Game({
        type: P.CANVAS,
        parent: host.current,
        backgroundColor: '#739980',
        scale: {
          mode: P.Scale.RESIZE,
          width: host.current.clientWidth,
          height: host.current.clientHeight,
        },
        scene: Scene,
        audio: { noAudio: true },
      });
    });
    return () => {
      disposed = true;
      game?.destroy(true);
      props.control.current = null;
    };
  }, []);
  const { camera, world } = geometry;
  const compactOverview =
    (geometry.width < 768 || geometry.height < 500) &&
    camera.scale <= overviewScale(geometry, world);
  const xy = (x: number, y: number) => ({
    left: x * camera.scale + camera.x,
    top: y * camera.scale + camera.y,
  });
  return (
    <div className={compactOverview ? 'f-world f-world-overview' : 'f-world'}>
      <div className="f-world-canvas" ref={host} />
      {geometry.width >= 1000 && geometry.height >= 500 && (
        <MiniMap
          school={props.school}
          camera={camera}
          world={world}
          viewport={geometry}
          focus={(x, y) => props.control.current?.focus(x, y, camera.scale)}
        />
      )}
      {!props.readOnly &&
        !props.draft &&
        PLOTS.filter((p) => !props.school.plots.includes(p.id)).map((p) => {
          const pt = project(
            (p.id % 3) * 8 + 4,
            Math.floor(p.id / 3) * 8 + 4,
            world.width,
            world.height,
          );
          return (
            <div className="f-plot-label" style={xy(pt.x, pt.y - 34)} key={p.id}>
              <GameButton
                color="#d8e0c8"
                icon="lock_rounded"
                compact
                onClick={() => props.onPlot(p.id)}
              >
                {p.name}
              </GameButton>
            </div>
          );
        })}
      {!props.draft &&
        props.school.placements
          .filter((p) => p.kind.startsWith('fac_'))
          .map((p) => {
            const r = objectRect(p, world.width, world.height);
            const name =
              p.kind === 'fac_1' ? 'Phòng học' : p.kind === 'fac_2' ? 'Thư viện' : 'Sân chơi';
            const label = name + ' · ' + (props.school.facilities[p.kind]?.level ?? 1);
            return (
              <div
                className="f-facility-label"
                style={xy(r.x + r.width / 2, r.y + r.height + 2)}
                key={p.id}
              >
                {!props.readOnly && p.kind === props.objective && (
                  <button className="f-objective-tag" onClick={() => props.onObject(p)}>
                    {props.ready ? '✓ NHẬN THƯỞNG' : '! NHIỆM VỤ'}
                  </button>
                )}
                {props.readOnly ? (
                  <span className="f-visit-facility">{label}</span>
                ) : (
                  <GameButton compact color="#ffe6ae" onClick={() => props.onObject(p)}>
                    {label}
                  </GameButton>
                )}
              </div>
            );
          })}
    </div>
  );
}
function MiniMap({
  school,
  camera,
  world,
  viewport,
  focus,
}: {
  school: Pick<SchoolVisit['campus'], 'plots' | 'placements'>;
  camera: { x: number; y: number; scale: number };
  world: { width: number; height: number };
  viewport: { width: number; height: number };
  focus: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    c.clearRect(0, 0, 140, 92);
    c.drawImage(terrain(140, 92, school, false), 0, 0);
    for (const p of school.placements) {
      const r = objectRect(p, world.width, world.height);
      c.fillStyle = p.kind.startsWith('fac_') ? '#eabf76' : '#cd86a0';
      c.fillRect(
        (r.x / world.width) * 140,
        (r.y / world.height) * 92,
        (r.width / world.width) * 140,
        (r.height / world.height) * 92,
      );
    }
    const x = (-camera.x / camera.scale / world.width) * 140,
      y = (-camera.y / camera.scale / world.height) * 92,
      w = (viewport.width / camera.scale / world.width) * 140,
      h = (viewport.height / camera.scale / world.height) * 92;
    const left = Math.max(1, x),
      top = Math.max(1, y),
      right = Math.min(139, x + w),
      bottom = Math.min(91, y + h);
    c.fillStyle = '#427b6122';
    c.fillRect(left, top, right - left, bottom - top);
    c.strokeStyle = '#fff8d9';
    c.lineWidth = 2;
    c.strokeRect(left, top, right - left, bottom - top);
  }, [school, camera, world, viewport]);
  return (
    <canvas
      className="f-minimap"
      width={140}
      height={92}
      ref={ref}
      aria-label="Bản đồ nhỏ"
      title="Chạm bản đồ nhỏ để di chuyển"
      onPointerDown={(e) => {
        const r = e.currentTarget.getBoundingClientRect(),
          p = unproject(
            ((e.clientX - r.left) / r.width) * world.width,
            ((e.clientY - r.top) / r.height) * world.height,
            world.width,
            world.height,
          );
        focus(p.x, p.y);
      }}
    />
  );
}
