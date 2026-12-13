import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp, api, logout } from '../api';
import {
  schoolLevel,
  OPENING_STORIES,
  profileRecommendation,
  OPENING,
  CHAPTER,
  openingIndex,
  openingReady,
  chapterReady,
  ITEMS,
  itemError,
  placementError,
  footprint,
  type Placement,
  type Unit,
} from '@learnjp/shared';
import World, { type WorldControl } from '../features/campus/World';
import { Icon, GameButton, Dialog, Paper } from '../components/ui';
import { Learning, Minigames, Office, Journal, Password, type Route } from './screens';
import { StudentAvatar } from '../components/student';
import { BuildCatalog, FacilitySheet, PlotSheet } from '../features/campus/CampusPanels';
import GameScreen from '../features/activities/GameScreen';
import { chapterTitles } from '../features/campus/chapters';
import { Auth, ResetPassword } from '../pages/Auth';
import SchoolVisits from '../pages/SchoolVisits';
import Ranked from '../pages/Ranked';
const chapterActions = [
  'Vào lớp học',
  'Bắt đầu vượt rào',
  'Sửa phòng học',
  'Luyện xếp câu',
  'Mở rộng thư viện',
  'Ôn cùng học sinh',
];
export default function App() {
  const store = useApp(),
    [stack, setStack] = useState<Route[]>([]),
    [dialog, setDialog] = useState<ReactNode>(null),
    [drawer, setDrawer] = useState(false),
    [draft, setDraft] = useState<Placement | null>(null),
    [moving, setMoving] = useState<string>(),
    [reset, setReset] = useState(0),
    [saving, setSaving] = useState(false);
  const control = useRef<WorldControl | null>(null);
  const school = store.school;
  useEffect(() => {
    void store.load();
  }, []);
  useEffect(() => {
    setStack([]);
    setDialog(null);
    setDrawer(false);
    setDraft(null);
  }, [store.user?.id]);
  const push = (route: Route) => {
      setDialog(null);
      setDrawer(false);
      if (route.name === 'password') {
        setDialog(<Password back={() => setDialog(null)} />);
        return;
      }
      setStack((s) => [...(s.at(-1)?.name === 'journal' ? s.slice(0, -1) : s), route]);
    },
    back = () => setStack((s) => s.slice(0, -1));
  const act = async (action: any) => {
    const before = store.school?.residents || [];
    setSaving(true);
    const ok = await store.action(action);
    setSaving(false);
    if (ok) {
      setDialog(null);
      const after = useApp.getState().school;
      const arrived = after?.residents.find((id) => !before.includes(id));
      if (arrived)
        setDialog(
          <Dialog
            title={'Chào mừng ' + arrived[0].toUpperCase() + arrived.slice(1) + '!'}
            onClose={() => setDialog(null)}
          >
            <StudentAvatar id={arrived} />
            <p>
              {arrived === 'aki'
                ? 'Ohayou! Em là Aki. Từ hôm nay em sẽ đến lớp mỗi ngày!'
                : arrived === 'ren'
                  ? 'Em là Ren! Cảm ơn hiệu trưởng đã giúp em sắp xếp lời nhắn cho lớp.'
                  : 'Em là Hana. Góc đọc sách đẹp quá! Mai mình cùng đọc tiếp nhé.'}
            </p>
            {after!.residents.length === 3 && (
              <p>
                Lớp học đầu tiên đã đủ 3 thành viên! Aki, Ren và Hana đã có một ngôi trường để trở
                về.
              </p>
            )}
            <button className="f-text-button" onClick={() => setDialog(null)}>
              Hẹn gặp ở sân trường
            </button>
          </Dialog>,
        );
    }
    return ok;
  };
  useEffect(() => {
    if (!school || stack.length) return;
    if (!school.storyIntroduced) {
      setDialog(
        <Dialog
          title={'Chào hiệu trưởng ' + school.profile.principalName + '!'}
          onClose={() => {
            setDialog(null);
            void api('/school/story', { method: 'POST', body: '{}' })
              .then((r) => store.applySchool(r.school))
              .catch((e) => store.notify(e.message));
          }}
          locked
        >
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <Icon name="mail_rounded" size={58} color="#bf8c3e" />
          </div>
          <p>
            Cô Aoi gửi bạn chìa khóa của {school.profile.schoolName}. Ngôi trường nhỏ đang chờ một
            hiệu trưởng giúp các lớp học sáng đèn trở lại.
          </p>
          <p>Dự án đầu tiên: Đón Aki, Ren và Hana. {OPENING_STORIES[openingIndex(school)]}</p>
          <p>Mở sổ nhiệm vụ để xem bước tiếp theo và nhận thưởng.</p>
          <p>{profileRecommendation(school.profile.entryLevel)}</p>
          <GameButton
            onClick={() => {
              setDialog(null);
              void api('/school/story', { method: 'POST', body: '{}' })
                .then((r) => store.applySchool(r.school))
                .catch((e) => store.notify(e.message));
            }}
          >
            Bắt đầu câu chuyện
          </GameButton>
        </Dialog>,
      );
    } else if (schoolLevel(school) > school.seenLevel)
      setDialog(
        <Dialog title={'Trường đã lên cấp ' + schoolLevel(school) + '!'} onClose={() => {}} locked>
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            <Icon name="auto_awesome_rounded" size={58} color="#bf8c3e" />
          </div>
          <p>Những buổi học và công việc xây trường đã mang lại kết quả.</p>
          <p>
            Quà lên cấp: {(schoolLevel(school) - school.seenLevel) * 30} vàng ·{' '}
            {(schoolLevel(school) - school.seenLevel) * 20} gỗ.
            <br />
            Trang trí mới có thể cần thêm điều kiện học hoặc mở đất; xem chi tiết trong sổ nhiệm vụ.
          </p>
          <GameButton onClick={() => act({ kind: 'level' })}>Nhận quà và tiếp tục</GameButton>
        </Dialog>,
      );
  }, [school?.storyIntroduced, school?.xp, stack.length]);
  if (!store.ready) return <div className="f-loading">Đang tải…</div>;
  const resetToken = new URLSearchParams(location.search).get('reset');
  if (resetToken) return <ResetPassword token={resetToken} />;
  if (!store.user || !school) return <Auth />;
  const oi = openingIndex(school),
    opening = oi < 5,
    ci = CHAPTER.findIndex((_, i) => !school.claimed.includes('chapter.' + i)),
    index = opening ? oi : ci < 0 ? 6 : ci,
    done = !opening && index === 6,
    ready = !done && (opening ? openingReady(school, index) : chapterReady(school, index));
  const objective = opening
    ? index >= 3
      ? 'fac_2'
      : 'fac_1'
    : ['fac_1', 'fac_3', 'fac_1', 'fac_1', 'fac_2', 'fac_2'][index] || 'fac_1';
  const begin = (kind: string, p?: Placement) => {
    const item = ITEMS.find((i) => i.kind === kind)!;
    const existing =
      p || (item.facility ? school.placements.find((p) => p.kind === kind) : undefined);
    if (!existing) {
      const err = itemError(school, kind);
      if (err) {
        if (item.plot !== undefined && !school.plots.includes(item.plot)) {
          plot(item.plot);
          return;
        }
        store.notify(err);
        return;
      }
    }
    const center = control.current?.center() || { x: 12, y: 12 };
    setMoving(existing?.id);
    setDraft(
      existing || {
        id: crypto.randomUUID(),
        kind,
        x: Math.max(0, Math.min(24 - item.width, Math.floor(center.x - item.width / 2))),
        y: Math.max(0, Math.min(24 - item.height, Math.floor(center.y - item.height / 2))),
        rotated: false,
      },
    );
    setDialog(null);
    if (existing) {
      const f = footprint(existing);
      control.current?.focus(existing.x + f.width / 2, existing.y + f.height / 2);
    }
  };
  const plot = (id: number) => setDialog(<PlotSheet id={id} close={() => setDialog(null)} />);
  const facility = (p: Placement) => {
    if (!p.kind.startsWith('fac_')) {
      setDialog(
        <Dialog
          bottom
          title={ITEMS.find((i) => i.kind === p.kind)!.name}
          onClose={() => setDialog(null)}
        >
          <GameButton icon="open_with_rounded" onClick={() => begin(p.kind, p)}>
            Đổi vị trí
          </GameButton>
        </Dialog>,
      );
      return;
    }
    setDialog(
      <FacilitySheet
        placement={p}
        close={() => setDialog(null)}
        move={() => begin(p.kind, p)}
        push={push}
      />,
    );
  };
  const startObjective = async () => {
    if (done) {
      push({ name: 'journal' });
      return;
    }
    if (ready) {
      await act({ kind: opening ? 'opening' : 'chapter', index });
      return;
    }
    if (opening) {
      if (index === 0) {
        const units: Unit[] = await api('/catalog');
        const lessons = units.flatMap((u) => u.lessons),
          next = lessons.find((l) => !school.lessons.includes(l.id));
        push(next ? { name: 'lesson', lesson: next } : { name: 'learning' });
      } else if (index === 1) {
        if (school.facilities.fac_1.level < 2)
          facility(school.placements.find((p) => p.kind === 'fac_1')!);
        else begin('flowers');
      } else if (index === 2) push({ name: 'game', activity: 'arrange', level: 1 });
      else if (index === 3) {
        if (!school.placements.some((p) => p.kind === 'fac_2')) begin('fac_2');
        else begin('bench');
      } else push({ name: 'game', activity: 'reading', level: 1 });
    } else {
      if (index === 0) push({ name: 'learning' });
      else if (index === 1) push({ name: 'game', activity: 'runner', level: 1 });
      else if (index === 2 || index === 4) {
        const p = school.placements.find((p) => p.kind === objective);
        if (p) facility(p);
        else begin(objective);
      } else if (index === 3) push({ name: 'game', activity: 'arrange', level: 1 });
      else push({ name: 'schoolreview' });
    }
  };
  const openFacility = (kind: string) => {
    setStack([]);
    const p = school.placements.find((p) => p.kind === kind);
    if (p) facility(p);
    else begin(kind);
  };
  const openingAction = async (action: string) => {
    setStack([]);
    if (action === 'lesson') {
      const units: Unit[] = await api('/catalog');
      const lessons = units.flatMap((u) => u.lessons);
      const lesson =
        lessons.find(
          (l, i) =>
            (i === 0 || school.lessons.includes(lessons[i - 1].id)) &&
            !school.lessons.includes(l.id),
        ) || lessons[0];
      push(lesson ? { name: 'lesson', lesson } : { name: 'learning' });
    } else if (action === 'classroom' || action === 'library')
      openFacility(action === 'classroom' ? 'fac_1' : 'fac_2');
    else if (action === 'arrange' || action === 'reading')
      push({ name: 'game', activity: action, level: 1 });
    else begin(action);
  };
  const root = stack.at(-1);
  const today =
    school.study?.todayKey === new Date().toLocaleDateString('en-CA') ? school.study.todayCount : 0;
  const resource = (value: number) =>
    value >= 1e6
      ? (value / 1e6).toFixed(1) + 'M'
      : value >= 1e4
        ? (value / 1e3).toFixed(1) + 'k'
        : String(value);
  return (
    <div className="learnjp-app">
      {stack.map((route, position) =>
        route.name === 'journal' ? null : (
          <div
            key={position}
            className="f-route-layer"
            style={{ display: position === stack.length - 1 ? 'block' : 'none' }}
          >
            {route.name === 'game' ? (
              <GameScreen activity={route.activity!} level={route.level || 1} onBack={back} />
            ) : ['learning', 'n5', 'lesson'].includes(route.name) ? (
              <Learning route={route} push={push} back={back} />
            ) : route.name === 'minigames' ? (
              <Minigames push={push} back={back} />
            ) : route.name === 'school-visits' ? (
              <SchoolVisits back={back} />
            ) : route.name === 'ranked' ? (
              <Ranked back={back} />
            ) : (
              <Office route={route} push={push} back={back} />
            )}
          </div>
        ),
      )}
      <div className={'f-campus ' + (root && root.name !== 'journal' ? 'hidden' : '')}>
        <World
          school={school}
          objective={objective}
          ready={ready}
          draft={draft}
          movingId={moving}
          reset={reset}
          control={control}
          paused={!!dialog || drawer || !!root}
          hidden={!!root && root.name !== 'journal'}
          onObject={facility}
          onMove={(p) => begin(p.kind, p)}
          onCell={(x, y) => draft && setDraft({ ...draft, x, y })}
          onPlot={plot}
          onResident={(id) =>
            setDialog(
              <Dialog
                title={id === 'aki' ? 'Aki' : id === 'ren' ? 'Ren' : 'Hana'}
                onClose={() => setDialog(null)}
              >
                <StudentAvatar id={id} />
                <p>
                  {id === 'aki'
                    ? 'Ohayou! Em là Aki. Từ hôm nay em sẽ đến lớp mỗi ngày!'
                    : id === 'ren'
                      ? 'Em là Ren! Cảm ơn hiệu trưởng đã giúp em sắp xếp lời nhắn cho lớp.'
                      : 'Em là Hana. Góc đọc sách đẹp quá! Mai mình cùng đọc tiếp nhé.'}
                </p>
                <GameButton onClick={() => setDialog(null)}>Đóng</GameButton>
              </Dialog>,
            )
          }
        />
        {!draft && (
          <>
            <div className="f-hud-top">
              <button
                className="f-identity"
                onClick={() => setDrawer(true)}
                title={school.profile.schoolName + ' · Hiệu trưởng ' + school.profile.principalName}
              >
                <span className="f-avatar">
                  <Icon name="face_rounded" size={28} />
                </span>
                <span>
                  <strong>{school.profile.schoolName}</strong>
                  <small>
                    Cấp {schoolLevel(school)} · {school.xp % 120}/120 XP
                  </small>
                  <i>
                    <b style={{ width: ((school.xp % 120) / 120) * 100 + '%' }} />
                  </i>
                </span>
              </button>
              <div className="f-hud-spacer" />
              <div className="f-resource" title={'Vàng: ' + school.gold}>
                <span className="money">
                  <Icon name="monetization_on_rounded" size={18} />
                </span>
                <strong>{resource(school.gold)}</strong>
              </div>
              <div className="f-resource" title={'Gỗ: ' + school.wood}>
                <span className="wood">
                  <Icon name="forest_rounded" size={18} />
                </span>
                <strong>{resource(school.wood)}</strong>
              </div>
            </div>
            <button
              className="f-daily"
              onClick={() => push({ name: 'schoolreview' })}
              title={today + '/' + school.profile.dailyGoal + ' câu hôm nay'}
            >
              <span>
                <Icon name="local_florist_rounded" size={22} />
              </span>
              <b>
                {today}/{school.profile.dailyGoal}
              </b>
            </button>
            <div className="f-build-control">
              <GameButton
                color="#ffd37c"
                compact
                icon="construction_rounded"
                title="Xây dựng và trang trí"
                onClick={() =>
                  setDialog(<BuildCatalog begin={begin} close={() => setDialog(null)} />)
                }
              />
            </div>
            <div className="f-objective">
              <button className="f-objective-description" onClick={() => push({ name: 'journal' })}>
                <span>
                  <Icon name={ready ? 'redeem_rounded' : 'flag_rounded'} size={16} />
                  {done
                    ? 'KHAI GIẢNG THÀNH CÔNG'
                    : opening
                      ? 'LỚP ĐẦU TIÊN · ' + school.residents.length + '/3 HỌC SINH'
                      : 'MỞ RỘNG TRƯỜNG · ' + (index + 1) + '/6'}
                  <Icon name="chevron_right_rounded" size={16} />
                </span>
                <strong>
                  {opening
                    ? OPENING[index]?.title
                    : chapterTitles[index] || 'Tiếp tục hành trình học tập'}
                </strong>
              </button>
              <div className="f-objective-action">
                <GameButton
                  color={ready ? '#ffcc68' : '#94bf8e'}
                  compact
                  icon={ready ? 'redeem_rounded' : 'play_arrow_rounded'}
                  disabled={saving}
                  title={
                    ready
                      ? opening
                        ? 'Hoàn tất mốc chuẩn bị'
                        : 'Nhận 60 vàng + 40 gỗ'
                      : 'Tiếp tục chuẩn bị'
                  }
                  onClick={() => void startObjective()}
                >
                  <span className="objective-long">
                    {ready
                      ? opening
                        ? 'Hoàn tất mốc chuẩn bị'
                        : 'Nhận 60 vàng + 40 gỗ'
                      : opening
                        ? 'Tiếp tục chuẩn bị'
                        : chapterActions[index]}
                  </span>
                </GameButton>
              </div>
            </div>
            <div className="f-campus-dock">
              <nav className="f-dock">
                {[
                  ['assignment_rounded', 'Nhiệm vụ', '#f4c76c', 'journal'],
                  ['menu_book_rounded', 'Bài học', '#b8d78f', 'learning'],
                  ['holiday_village_rounded', 'Trường học', '#72ab89', 'campus'],
                  ['sports_esports_rounded', 'Minigame', '#edab8f', 'minigames'],
                  ['insights_rounded', 'Học vụ', '#a6cdd9', 'report'],
                ].map(([icon, label, color, name]) => (
                  <button
                    key={name}
                    className={name === 'campus' ? 'selected' : ''}
                    onClick={() => (name === 'campus' ? setReset((n) => n + 1) : push({ name }))}
                  >
                    <span style={{ background: color }}>
                      <Icon name={icon} size={name === 'campus' ? 31 : 25} />
                    </span>
                    <b>{label}</b>
                    {name === 'journal' && ready && <i />}
                  </button>
                ))}
              </nav>
              <GameButton
                className="f-ranked-entry"
                color="#ffc86e"
                title="Đấu xếp hạng"
                onClick={() => push({ name: 'ranked' })}
              >
                <img className="f-ranked-entry-icon" src="/assets/art/ranking/rank.png" alt="" />
                <span>Đấu xếp hạng</span>
              </GameButton>
            </div>
          </>
        )}
        <div className="f-map-controls">
          <GameButton
            compact
            icon="add_rounded"
            title="Phóng to"
            color="#f9e3a8"
            onClick={() => control.current?.zoom(1.25)}
          />
          <GameButton
            compact
            icon="remove_rounded"
            title="Thu nhỏ"
            color="#f9e3a8"
            onClick={() => control.current?.zoom(0.8)}
          />
          <GameButton
            compact
            icon="my_location_rounded"
            title="Về mục tiêu"
            color="#f9e3a8"
            onClick={() => control.current?.home()}
          />
        </div>
        {draft && (
          <>
            <div className="f-placement-instruction">
              {moving ? 'Di chuyển' : 'Đặt'} {ITEMS.find((i) => i.kind === draft.kind)?.name} · Chạm
              ô đất để chọn chỗ
            </div>
            <div className="f-placement-panel">
              <Paper>
                <p
                  style={{
                    color: placementError(school, draft, moving) ? '#a34136' : '#3e7146',
                    fontWeight: 800,
                  }}
                >
                  {placementError(school, draft, moving) ||
                    (moving
                      ? 'Vị trí hợp lệ · Di chuyển miễn phí'
                      : `Vị trí hợp lệ · ${ITEMS.find((i) => i.kind === draft.kind)?.gold} vàng · ${ITEMS.find((i) => i.kind === draft.kind)?.wood} gỗ`)}
                </p>
                <div>
                  <button
                    className="f-icon-button"
                    aria-label="Hủy"
                    title="Hủy"
                    disabled={saving}
                    onClick={() => {
                      setDraft(null);
                      setMoving(undefined);
                    }}
                  >
                    <Icon name="close_rounded" />
                  </button>
                  <button
                    className="f-icon-button"
                    aria-label="Đổi hướng"
                    title="Đổi hướng"
                    disabled={saving}
                    onClick={() => setDraft({ ...draft, rotated: !draft.rotated })}
                  >
                    <Icon name="rotate_right_rounded" />
                  </button>
                  <GameButton
                    compact
                    disabled={saving || !!placementError(school, draft, moving)}
                    icon="check_rounded"
                    onClick={async () => {
                      if (await act({ kind: moving ? 'move' : 'place', placement: draft })) {
                        setDraft(null);
                        setMoving(undefined);
                      }
                    }}
                  >
                    {saving ? 'Đang lưu…' : 'Đặt tại đây'}
                  </GameButton>
                </div>
              </Paper>
            </div>
          </>
        )}
      </div>
      {root?.name === 'journal' && (
        <div
          className="f-journal-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) back();
          }}
        >
          <Journal
            back={back}
            push={push}
            start={startObjective}
            onAction={openingAction}
            claim={act}
            onFacility={openFacility}
          />
        </div>
      )}
      {drawer && (
        <div className="f-drawer-scrim" onClick={() => setDrawer(false)}>
          <aside className="f-drawer" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => push({ name: 'profile' })}>
              <Icon name="badge_rounded" />
              Hồ sơ trường
            </button>
            <button onClick={() => push({ name: 'school-visits' })}>
              <Icon name="travel_explore_rounded" />
              Ghé thăm trường
            </button>
            <button onClick={() => push({ name: 'ranked' })}>
              <img className="f-ranked-entry-icon" src="/assets/art/ranking/rank.png" alt="" />
              Đấu xếp hạng
            </button>
            <h3>VĂN PHÒNG HIỆU TRƯỞNG</h3>
            {[
              ['lock_rounded', 'Đổi mật khẩu', 'password'],
              ['settings_rounded', 'Cài đặt', 'settings'],
              ['mail_rounded', 'Hòm thư hỗ trợ', 'supportinbox'],
              ['help_rounded', 'Gửi yêu cầu hỗ trợ', 'supportrequest'],
            ].map(([icon, label, name]) => (
              <button key={name} onClick={() => push({ name })}>
                <Icon name={icon} />
                {label}
              </button>
            ))}
            {store.user.role === 'admin' && (
              <button onClick={() => push({ name: 'admin' })}>
                <Icon name="admin_panel_settings_rounded" />
                Quản trị
              </button>
            )}
            <button onClick={() => logout().catch((e) => store.notify(e.message))}>
              <Icon name="logout" />
              Đăng xuất
            </button>
          </aside>
        </div>
      )}
      {dialog}
      {store.error && (
        <div className="f-snackbar error" role="alert" onClick={() => store.set({ error: '' })}>
          {store.error}
        </div>
      )}
      {store.toast && (
        <div className="f-snackbar" role="status">
          {store.toast}
        </div>
      )}
      {store.pending && !store.syncing && (
        <div className="f-sync">
          <button onClick={() => store.retry().catch(() => {})}>Chưa đồng bộ · THỬ LẠI</button>
        </div>
      )}
    </div>
  );
}
