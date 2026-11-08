import { useEffect, useRef } from 'react';
import type { School, Placement } from '@learnjp/shared';
import { ITEMS, PLOTS, footprint, placementError, RESIDENTS } from '@learnjp/shared';
export interface CampusProps {
  school: School;
  placing: { kind: string; id?: string; rotated: boolean } | null;
  onCell: (x: number, y: number) => void;
  onObject: (p: Placement) => void;
  onPlot: (id: number) => void;
  onResident: (id: string) => void;
  reduced: boolean;
}
export default function Campus(props: CampusProps) {
  const el = useRef<HTMLDivElement>(null),
    latest = useRef(props),
    command = useRef<(kind: string, value: number) => void>(() => {});
  latest.current = props;
  useEffect(() => {
    let game: import('phaser').Game | undefined,
      disposed = false;
    void import('phaser').then(({ default: P }) => {
      if (disposed || !el.current) return;
      class World extends P.Scene {
        root!: import('phaser').GameObjects.Container;
        last = '';
        drag = false;
        start = { x: 0, y: 0 };
        selected?: import('phaser').GameObjects.Graphics;
        people: import('phaser').GameObjects.Container[] = [];
        project(x: number, y: number) {
          return { x: 768 + (x - y) * 25, y: 50 + (x + y) * 12.5 };
        }
        cell(x: number, y: number) {
          const dx = (x - 768) / 25,
            dy = (y - 50) / 12.5;
          return { x: Math.floor((dx + dy) / 2), y: Math.floor((dy - dx) / 2) };
        }
        preload() {
          for (const [key, file] of [
            ['fac_1', 'classroom'],
            ['fac_2', 'library'],
            ['fac_3', 'playground'],
          ])
            this.load.image(key, '/assets/art/' + file + '-cartoon-v2.png');
        }
        create() {
          this.cameras.main.setBackgroundColor('#dce5d2');
          this.cameras.main.setBounds(-30, -100, 1600, 950);
          this.cameras.main.setZoom(Math.min(1.1, Math.max(0.8, this.scale.width / 1000)));
          this.cameras.main.centerOn(768, 350);
          this.root = this.add.container();
          this.selected = this.add.graphics().setDepth(1000);
          this.input.on('pointerdown', (pointer: any) => {
            this.start = { x: pointer.x, y: pointer.y };
            this.drag = false;
          });
          this.input.on('pointermove', (pointer: any) => {
            if (pointer.isDown) {
              const dx = pointer.x - this.start.x,
                dy = pointer.y - this.start.y;
              if (Math.abs(dx) + Math.abs(dy) > 6) this.drag = true;
              if (this.drag) {
                this.cameras.main.scrollX -= pointer.x - pointer.prevPosition.x;
                this.cameras.main.scrollY -= pointer.y - pointer.prevPosition.y;
              }
            }
            this.preview(pointer.worldX, pointer.worldY);
          });
          this.input.on('wheel', (_p: any, _o: any, _dx: number, dy: number) => {
            const c = this.cameras.main;
            c.setZoom(P.Math.Clamp(c.zoom - dy * 0.001, 0.35, 1.6));
          });
          this.input.on('pointerup', (pointer: any, over: any[]) => {
            if (this.drag) return;
            const c = this.cell(pointer.worldX, pointer.worldY),
              pr = latest.current;
            if (!pr.placing) {
              const hit = over.find((o) => o.getData('placement'));
              if (hit) {
                pr.onObject(hit.getData('placement'));
                return;
              }
              const person = over.find((o) => o.getData('resident'));
              if (person) {
                pr.onResident(person.getData('resident'));
                return;
              }
            }
            if (c.x < 0 || c.y < 0 || c.x >= 24 || c.y >= 24) return;
            if (pr.placing) {
              pr.onCell(c.x, c.y);
              return;
            }
            const placement = [...pr.school.placements].reverse().find((p) => {
              const f = footprint(p);
              return c.x >= p.x && c.x < p.x + f.width && c.y >= p.y && c.y < p.y + f.height;
            });
            if (placement) pr.onObject(placement);
            else {
              const id = Math.floor(c.y / 8) * 3 + Math.floor(c.x / 8);
              if (!pr.school.plots.includes(id)) pr.onPlot(id);
            }
          });
          this.scale.on('resize', () => {
            this.cameras.main.setZoom(Math.min(1.1, Math.max(0.8, this.scale.width / 1000)));
            this.cameras.main.centerOn(768, 350);
          });
          this.events.on('zoom-map', (n: number) =>
            this.cameras.main.setZoom(P.Math.Clamp(this.cameras.main.zoom + n, 0.4, 1.8)),
          );
          this.events.on('center-plot', (id: number) => {
            const pt = this.project((id % 3) * 8 + 4, Math.floor(id / 3) * 8 + 4);
            this.cameras.main.centerOn(pt.x, pt.y);
          });
          this.draw();
        }
        preview(wx: number, wy: number) {
          this.selected!.clear();
          const pr = latest.current;
          if (!pr.placing) return;
          const c = this.cell(wx, wy),
            p = {
              ...c,
              id: pr.placing.id || 'preview',
              kind: pr.placing.kind,
              rotated: pr.placing.rotated,
            };
          const f = footprint(p),
            err = placementError(pr.school, p, pr.placing.id);
          this.diamond(
            this.selected!,
            p.x,
            p.y,
            f.width,
            f.height,
            err ? 0xc86b57 : 0x4b9465,
            0.55,
          );
        }
        diamond(
          g: import('phaser').GameObjects.Graphics,
          x: number,
          y: number,
          w: number,
          h: number,
          color: number,
          alpha = 1,
        ) {
          const pts = [
            this.project(x, y),
            this.project(x + w, y),
            this.project(x + w, y + h),
            this.project(x, y + h),
          ];
          g.fillStyle(color, alpha);
          g.fillPoints(pts, true);
          g.lineStyle(0.7, 0x78966b, 0.25);
          g.strokePoints(pts, true);
        }
        draw() {
          this.root.removeAll(true);
          this.people = [];
          const s = latest.current.school,
            g = this.add.graphics();
          this.root.add(g);
          for (let y = 0; y < 24; y++)
            for (let x = 0; x < 24; x++) {
              const open = s.plots.includes(Math.floor(y / 8) * 3 + Math.floor(x / 8));
              this.diamond(
                g,
                x,
                y,
                1,
                1,
                open ? ((x + y) % 2 ? 0xb5cc96 : 0xbcd3a0) : (x + y) % 2 ? 0x94ac83 : 0x9cb48b,
              );
            }
          for (const plot of PLOTS) {
            const x = (plot.id % 3) * 8,
              y = Math.floor(plot.id / 3) * 8;
            if (!s.plots.includes(plot.id)) {
              const pt = this.project(x + 4, y + 4);
              const label = this.add
                .text(pt.x, pt.y, '🔒 ' + plot.name, {
                  fontFamily: 'NotoSans',
                  fontSize: '13px',
                  color: '#435c43',
                  backgroundColor: '#d8e4cc',
                  padding: { x: 10, y: 6 },
                })
                .setOrigin(0.5);
              this.root.add(label);
            }
          }
          for (const p of [...s.placements].sort((a, b) => a.x + a.y - (b.x + b.y))) {
            const f = footprint(p),
              pt = this.project(p.x + f.width / 2, p.y + f.height / 2),
              obj = this.add.container(pt.x, pt.y);
            this.root.add(obj);
            const a = this.add.graphics();
            obj.add(a);
            const item = ITEMS.find((i) => i.kind === p.kind)!;
            if (item.facility) {
              const w = f.width * 25;
              const art = this.add
                .image(0, 9, p.kind)
                .setOrigin(0.5, 0.85)
                .setDisplaySize(w * 2.3, w * 1.54);
              art.setFlipX(p.rotated);
              art.setInteractive({ useHandCursor: true }).setData('placement', p);
              obj.add(art);
              const label = this.add
                .text(0, 26, item.name + ' · ' + (s.facilities[p.kind]?.level || 1), {
                  fontFamily: 'NotoSans',
                  fontSize: '12px',
                  color: '#304a38',
                  backgroundColor: '#fff9e9',
                  padding: { x: 7, y: 4 },
                })
                .setOrigin(0.5);
              obj.add(label);
            } else if (p.kind === 'path') {
              a.fillStyle(0xd8c7a3);
              a.fillEllipse(0, 0, 35, 17);
            } else if (p.kind === 'flowers') {
              a.fillStyle(0x7f9867);
              a.fillEllipse(0, 0, 37, 18);
              for (let j = 0; j < 5; j++) {
                a.fillStyle(j % 2 ? 0xe99c9b : 0xf4d58c);
                a.fillCircle(-12 + j * 6, -6 - (j % 2) * 5, 4);
              }
            } else if (p.kind === 'sakura') {
              a.fillStyle(0x906d4e);
              a.fillRect(-4, -48, 8, 50);
              for (let j = 0; j < 5; j++) {
                a.fillStyle(j % 2 ? 0xe8a8ad : 0xf1bdc0);
                a.fillCircle((j - 2) * 12, -48 - (j % 2) * 15, 24);
              }
            } else if (p.kind === 'bench') {
              a.fillStyle(0x976e4e);
              a.fillRoundedRect(-24, -16, 48, 13, 3);
              a.fillRect(-20, -3, 5, 12);
              a.fillRect(15, -3, 5, 12);
            } else if (p.kind === 'lantern') {
              a.fillStyle(0x7b7761);
              a.fillRect(-3, -46, 6, 48);
              a.fillStyle(0xf1cf84);
              a.fillRoundedRect(-10, -54, 20, 19, 4);
            } else {
              a.fillStyle(0x9cbaa7);
              a.fillEllipse(0, 0, 65, 30);
              a.fillStyle(0x78acbb);
              a.fillEllipse(0, -3, 52, 21);
              a.fillStyle(0xd8e0ca);
              a.fillRect(-5, -30, 10, 30);
              a.fillEllipse(0, -28, 35, 13);
            }
          }
          if (!latest.current.placing)
            for (const [i, id] of s.residents.entries()) {
              const resident = RESIDENTS.find((r) => r.id === id);
              if (!resident) continue;
              const cells = [];
              for (let y = 8; y < 16; y++)
                for (let x = 8; x < 16; x++)
                  if (
                    !s.placements.some((p) => {
                      const f = footprint(p);
                      return x >= p.x && y >= p.y && x < p.x + f.width && y < p.y + f.height;
                    })
                  )
                    cells.push({ x, y });
              if (!cells.length) continue;
              const cell = cells[(i * 13) % cells.length],
                pt = this.project(cell.x + 0.5, cell.y + 0.5),
                npc = this.add.container(pt.x, pt.y);
              const body = this.add.graphics();
              body.fillStyle(P.Display.Color.HexStringToColor(resident.color).color);
              body.fillRoundedRect(-7, -16, 14, 18, 4);
              body.fillStyle(0xf2ceaa);
              body.fillCircle(0, -22, 8);
              body.fillStyle(0x625143);
              body.fillEllipse(0, -27, 16, 8);
              npc.add(body);
              npc.setSize(25, 45).setInteractive().setData('resident', id);
              npc.add(
                this.add
                  .text(0, 12, resident.name, {
                    fontFamily: 'NotoSans',
                    fontSize: '10px',
                    color: '#40583d',
                  })
                  .setOrigin(0.5),
              );
              this.root.add(npc);
              this.people.push(npc);
              if (!latest.current.reduced) {
                const target =
                    cells.find((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) === 1) ||
                    cell,
                  end = this.project(target.x + 0.5, target.y + 0.5);
                this.tweens.add({
                  targets: npc,
                  x: end.x,
                  y: end.y,
                  duration: 1600 + i * 500,
                  yoyo: true,
                  repeat: -1,
                  hold: 1800,
                  ease: 'Sine.easeInOut',
                });
              }
            }
        }
        update() {
          const pr = latest.current,
            key = pr.school.version + ':' + JSON.stringify(pr.placing) + ':' + pr.reduced;
          if (key !== this.last) {
            this.tweens.killAll();
            this.draw();
            this.last = key;
          }
        }
      }
      game = new P.Game({
        type: P.AUTO,
        parent: el.current,
        backgroundColor: '#dce5d2',
        scale: {
          mode: P.Scale.RESIZE,
          width: el.current.clientWidth,
          height: el.current.clientHeight,
        },
        scene: World,
        render: { antialias: true },
        audio: { noAudio: true },
      });
      command.current = (kind, value) => game?.scene.getAt(0)?.events.emit(kind, value);
    });
    return () => {
      disposed = true;
      game?.destroy(true);
    };
  }, []);
  return (
    <>
      <div
        className="campus-canvas"
        ref={el}
        aria-label="Bản đồ trường học, kéo để di chuyển, cuộn để phóng to"
      />
      <div className="campus-tools">
        <button aria-label="Phóng to bản đồ" onClick={() => command.current('zoom-map', 0.15)}>
          +
        </button>
        <button aria-label="Thu nhỏ bản đồ" onClick={() => command.current('zoom-map', -0.15)}>
          −
        </button>
        <details className="minimap">
          <summary aria-label="Bản đồ nhỏ">⌖</summary>
          <div>
            {PLOTS.map((p) => (
              <button
                key={p.id}
                className={props.school.plots.includes(p.id) ? 'owned' : ''}
                title={p.name}
                aria-label={'Đến ' + p.name}
                onClick={() =>
                  props.school.plots.includes(p.id)
                    ? command.current('center-plot', p.id)
                    : props.onPlot(p.id)
                }
              >
                {props.school.plots.includes(p.id) ? '🌱' : '🔒'}
              </button>
            ))}
          </div>
        </details>
      </div>
    </>
  );
}
