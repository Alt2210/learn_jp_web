import { useEffect, useRef } from 'react';
export default function ActivityStage({
  mode,
  options,
  onGate,
  onChoose,
  paused,
}: {
  mode: string;
  options?: string[];
  onGate: () => void;
  onChoose: (i: number) => void;
  paused: boolean;
}) {
  const el = useRef<HTMLDivElement>(null),
    data = useRef({ onGate, onChoose, options, paused });
  data.current = { onGate, onChoose, options, paused };
  useEffect(() => {
    let game: import('phaser').Game | undefined,
      disposed = false;
    void import('phaser').then(({ default: P }) => {
      if (disposed || !el.current) return;
      class Stage extends P.Scene {
        character!: import('phaser').GameObjects.Container;
        obstacle!: import('phaser').GameObjects.Graphics;
        elapsed = 0;
        gate = false;
        wasPaused = false;
        choices: import('phaser').GameObjects.Container[] = [];
        create() {
          const w = this.scale.width,
            h = this.scale.height;
          this.add.rectangle(w / 2, h - 20, w, 40, 0xb6c798, 0.9);
          this.character = this.add.container(w * 0.17, h - 50);
          const g = this.add.graphics();
          g.fillStyle(0xf7e5ba);
          g.fillCircle(0, -25, 13);
          g.fillStyle(0x4e7e6e);
          g.fillRoundedRect(-12, -13, 24, 29, 5);
          g.fillStyle(0x5b5245);
          g.fillRect(-10, 15, 7, 15);
          g.fillRect(4, 15, 7, 15);
          g.fillStyle(0x5b5245);
          g.fillEllipse(0, -34, 28, 13);
          this.character.add(g);
          this.obstacle = this.add.graphics();
          this.obstacle.fillStyle(0xc9a070);
          this.obstacle.fillRect(-5, -40, 10, 50);
          this.obstacle.fillStyle(0xede1bc);
          this.obstacle.fillRect(-23, -37, 46, 10);
          this.obstacle.setPosition(w, h - 40);
          if (mode === 'catch') {
            this.character.setVisible(false);
            this.obstacle.setVisible(false);
          }
        }
        update(_time: number, delta: number) {
          const d = data.current,
            w = this.scale.width,
            h = this.scale.height;
          if (d.paused) {
            this.wasPaused = true;
            return;
          }
          if (this.wasPaused) {
            this.elapsed = 0;
            this.gate = false;
            this.wasPaused = false;
            this.obstacle.x = w;
            this.choices.forEach((c) => c.destroy());
            this.choices = [];
            if (mode === 'runner')
              this.tweens.add({ targets: this.character, y: h - 100, duration: 250, yoyo: true });
          }
          if (mode === 'catch') {
            if (!this.choices.length)
              (d.options || []).forEach((text, i) => {
                const c = this.add.container(
                  55 + (i * (w - 110)) / Math.max(1, d.options!.length - 1),
                  -i * 30,
                );
                c.add(this.add.rectangle(0, 0, 110, 42, 0xfff8e4).setStrokeStyle(1, 0xbcae8f));
                c.add(
                  this.add
                    .text(0, 0, text, {
                      fontFamily: 'NotoSansJP',
                      fontSize: '14px',
                      color: '#334e40',
                      wordWrap: { width: 100 },
                    })
                    .setOrigin(0.5),
                );
                c.setSize(110, 42)
                  .setInteractive({ useHandCursor: true })
                  .on('pointerup', () => {
                    if (!data.current.paused) data.current.onChoose(i);
                  });
                this.choices.push(c);
              });
            for (const [i, c] of this.choices.entries()) {
              c.y += delta * 0.025;
              if (c.y > h - 30) c.y = -30 - i * 10;
            }
            return;
          }
          this.elapsed += delta;
          this.obstacle.x -= delta * 0.13;
          if (this.obstacle.x < w * 0.17 + 55 && !this.gate) {
            this.gate = true;
            d.onGate();
          }
        }
      }
      game = new P.Game({
        type: P.AUTO,
        parent: el.current,
        transparent: true,
        width: el.current.clientWidth,
        height: 190,
        scene: Stage,
        audio: { noAudio: true },
        scale: { mode: P.Scale.FIT },
      });
    });
    return () => {
      disposed = true;
      game?.destroy(true);
    };
  }, [mode]);
  return <div className="activity-stage" ref={el} />;
}
