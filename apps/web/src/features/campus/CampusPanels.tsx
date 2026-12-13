import { useEffect, useRef, useState } from 'react';
import { ITEMS, PLOTS, itemError, plotReady, type Placement } from '@learnjp/shared';
import { useApp } from '../../api';
import { Dialog, Icon, GameButton } from '../../components/ui';
import { decoration } from './terrain';
import type { Route } from '../../app/screens';
function ItemArt({ kind }: { kind: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (c) {
      c.clearRect(0, 0, 62, 62);
      decoration(c, kind, 0, 0, 62, 62);
    }
  }, [kind]);
  return kind.startsWith('fac_') ? (
    <img
      alt=""
      width="62"
      height="62"
      style={{ objectFit: 'contain' }}
      src={
        '/assets/art/' +
        (kind === 'fac_1' ? 'classroom' : kind === 'fac_2' ? 'library' : 'playground') +
        '-cartoon-v2.png'
      }
    />
  ) : (
    <canvas ref={ref} width="62" height="62" />
  );
}
export function BuildCatalog({
  begin,
  close,
}: {
  begin: (kind: string) => void;
  close: () => void;
}) {
  const school = useApp((s) => s.school)!;
  return (
    <Dialog bottom title="Xây ngôi trường của bạn" onClose={close}>
      <div className="f-catalog-sheet">
        <p>
          Chọn vật thể, chạm vị trí trên đất đã mở, rồi xác nhận. Nhấn giữ vật thể trên bản đồ để
          đổi chỗ.
        </p>
        {ITEMS.map((i) => {
          const built = i.facility && school.placements.some((p) => p.kind === i.kind),
            reason = built ? null : itemError(school, i.kind),
            afford = built || (school.gold >= i.gold && school.wood >= i.wood);
          return (
            <button
              key={i.kind}
              className="f-build-row"
              disabled={!!reason || !afford}
              onClick={() => begin(i.kind)}
            >
              <ItemArt kind={i.kind} />
              <section>
                <strong>{i.name}</strong>
                <small>
                  {reason ||
                    (built
                      ? 'Đã xây · Di chuyển miễn phí'
                      : `${i.width} × ${i.height} ô · ${i.gold} vàng · ${i.wood} gỗ${afford ? '' : '\nChưa đủ vật liệu'}`)}
                </small>
              </section>
              <Icon
                name={reason ? 'lock_rounded' : built ? 'open_with_rounded' : 'add_circle_rounded'}
                color={reason || !afford ? '#8d8978' : '#56845a'}
              />
            </button>
          );
        })}
        <button className="f-text-button" onClick={close}>
          Trở lại khuôn viên
        </button>
      </div>
    </Dialog>
  );
}
export function FacilitySheet({
  placement: p,
  close,
  move,
  push,
}: {
  placement: Placement;
  close: () => void;
  move: () => void;
  push: (r: Route) => void;
}) {
  const store = useApp(),
    school = store.school!,
    f = school.facilities[p.kind],
    [busy, setBusy] = useState(false),
    item = ITEMS.find((i) => i.kind === p.kind)!;
  return (
    <Dialog bottom title={item.name + ' · Cấp ' + f.level} onClose={close}>
      <div className="f-facility-sheet">
        <img
          src={
            '/assets/art/' +
            (p.kind === 'fac_1' ? 'classroom' : p.kind === 'fac_2' ? 'library' : 'playground') +
            '-cartoon-v2.png'
          }
          alt=""
          style={{ height: 170, width: '100%', objectFit: 'contain' }}
        />
        <p>
          {p.kind === 'fac_1'
            ? 'Vào lớp để học ngay. Nâng cấp phòng học giúp phát triển học viện.'
            : f.level >= 2
              ? 'Khu hoạt động đã sẵn sàng đón học sinh.'
              : 'Nâng lên cấp 2 để mở khu hoạt động tại công trình này.'}
        </p>
        {(f.level >= 2 || p.kind === 'fac_1') && (
          <GameButton
            icon="play_arrow_rounded"
            onClick={() =>
              push(
                p.kind === 'fac_1'
                  ? { name: 'learning' }
                  : { name: 'game', activity: p.kind === 'fac_2' ? 'reading' : 'runner', level: 1 },
              )
            }
          >
            {p.kind === 'fac_2'
              ? 'Vào góc đọc truyện'
              : p.kind === 'fac_1'
                ? 'Vào lớp học'
                : 'Vào ngày hội thể thao'}
          </GameButton>
        )}
        <button className="f-text-button" disabled={busy} onClick={move}>
          <Icon name="open_with_rounded" size={18} />
          Di chuyển công trình
        </button>
        <GameButton
          color="#e2b66f"
          icon="construction"
          disabled={busy || school.gold < f.gold || school.wood < f.wood}
          onClick={async () => {
            setBusy(true);
            const ok = await store.action({ kind: 'upgrade', facility: p.kind });
            setBusy(false);
            if (ok) store.notify('Công trình đã lên cấp! Học viện đang lớn dần.');
          }}
        >
          {busy ? 'Đang xây dựng…' : `Nâng cấp · ${f.gold} vàng + ${f.wood} gỗ`}
        </GameButton>
        <button className="f-text-button" onClick={close}>
          Trở lại sân trường
        </button>
      </div>
    </Dialog>
  );
}
export function PlotSheet({ id, close }: { id: number; close: () => void }) {
  const store = useApp(),
    s = store.school!,
    p = PLOTS[id],
    [busy, setBusy] = useState(false);
  const adjacent = s.plots.some(
      (open) =>
        Math.abs((open % 3) - (id % 3)) + Math.abs(Math.floor(open / 3) - Math.floor(id / 3)) === 1,
    ),
    requirement = plotReady(s, id),
    afford = s.gold >= p.gold && s.wood >= p.wood;
  return (
    <Dialog bottom title={p.name} onClose={close}>
      <div className="f-plot-sheet">
        <Icon name="landscape_rounded" size={48} color="#75955f" />
        <p>Mở thêm 8 × 8 ô để bố trí công trình và trang trí.</p>
        <p>{adjacent ? '✓' : '○'} Có một lô đất liền kề đã mở</p>
        <p>
          {requirement ? '✓' : '○'} {p.requirement}
        </p>
        <p>
          <strong>
            {p.gold} vàng · {p.wood} gỗ
          </strong>
        </p>
        {!afford && <p>Chưa đủ vật liệu. Học bài và làm thử thách để kiếm thêm.</p>}
        {id === 5 && <p>Mở khu này sẽ cho phép xây thư viện.</p>}
        {id === 7 && <p>Mở khu này sẽ cho phép xây sân chơi và đèn sân vườn.</p>}
        <GameButton
          icon="lock_open_rounded"
          disabled={busy || !adjacent || !requirement || !afford}
          onClick={async () => {
            setBusy(true);
            if (await store.action({ kind: 'plot', plot: id })) close();
            setBusy(false);
          }}
        >
          {busy ? 'Đang mở đất…' : 'Mở khu đất'}
        </GameButton>
        <button className="f-text-button" onClick={close}>
          Để sau
        </button>
      </div>
    </Dialog>
  );
}
