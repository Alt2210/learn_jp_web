import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp, api, authSuccess, logout } from '../api';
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
  PLOTS,
  itemError,
  placementError,
  footprint,
  type Placement,
  type Lesson,
  type Unit,
} from '@learnjp/shared';
import World, { type WorldControl } from './World';
import { Icon, GameButton, Dialog, Banner, Room, Paper, NotebookPaper } from './ui';
import { Learning, Minigames, Office, Journal, ProfileForm, Password, type Route } from './Screens';
import { StudentAvatar } from './student';
import { BuildCatalog, FacilitySheet, PlotSheet } from './CampusPanels';
const Game = lazy(() => import('./Game'));
const chapterTitles = [
  'Soạn bài đón học sinh',
  'Chuẩn bị ngày hội thể thao',
  'Sửa phòng học chính',
  'Sắp xếp giờ trực nhật',
  'Mở rộng thư viện',
  'Giúp học sinh ôn bài',
];
const chapterActions = [
  'Vào lớp học',
  'Bắt đầu vượt rào',
  'Sửa phòng học',
  'Luyện xếp câu',
  'Mở rộng thư viện',
  'Ôn cùng học sinh',
];
export default function FlutterApp() {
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
    <div className="flutter-app">
      {stack.map((route, position) =>
        route.name === 'journal' ? null : (
          <div
            key={position}
            className="f-route-layer"
            style={{ display: position === stack.length - 1 ? 'block' : 'none' }}
          >
            {route.name === 'game' ? (
              <Suspense fallback={<div className="f-loading">Loading...</div>}>
                <Game activity={route.activity!} level={route.level || 1} onBack={back} />
              </Suspense>
            ) : ['learning', 'n5', 'lesson'].includes(route.name) ? (
              <Learning route={route} push={push} back={back} />
            ) : route.name === 'minigames' ? (
              <Minigames push={push} back={back} />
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
            begin={begin}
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
      {store.pending && (
        <div className="f-sync">
          <button onClick={() => store.retry().catch(() => {})}>Chưa đồng bộ · THỬ LẠI</button>
        </div>
      )}
    </div>
  );
}
function Auth() {
  const toast = useApp((s) => s.toast);
  const [register, setRegister] = useState(false),
    [forgot, setForgot] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState('');
  if (register)
    return (
      <Room
        title="Thành lập ngôi trường của bạn"
        back={() => setRegister(false)}
        width={580}
        scene="office"
      >
        <Banner
          title="Một ngôi trường đang đợi bạn"
          subtitle="Đặt tên trường, nhận chìa khóa và bắt đầu hành trình hiệu trưởng."
          scene="office"
        />
        <NotebookPaper>
          <ProfileForm
            registration
            onSave={async (data) => {
              const result = await api('/auth/register', {
                method: 'POST',
                body: JSON.stringify(data),
              });
              await authSuccess(result);
            }}
          />
        </NotebookPaper>
      </Room>
    );
  const login = async () => {
    if (!email.trim() || !password) {
      setError(!email.trim() ? 'Vui lòng nhập email' : 'Vui lòng nhập mật khẩu');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await authSuccess(
        await api('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), password }),
        }),
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="f-login">
      <div className="f-login-center">
        <Banner
          title="JP School"
          subtitle="Học tiếng Nhật, đón học sinh và xây ngôi trường của bạn."
        />
        <form
          className="f-login-paper"
          onSubmit={(e) => {
            e.preventDefault();
            void login();
          }}
        >
          <label className="f-field">
            <Icon name="email_outlined" />
            <span>Email</span>
            <input
              aria-label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="f-field">
            <Icon name="lock_outline" />
            <span>Mật khẩu</span>
            <input
              aria-label="Mật khẩu"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p className="f-error">{error}</p>}
          <GameButton color="#ff9f1c" onClick={login} disabled={busy}>
            {busy ? 'Đang đăng nhập…' : 'BẮT ĐẦU TRÒ CHƠI'}
          </GameButton>
          <button className="f-text-button forgot" type="button" onClick={() => setForgot(true)}>
            Quên mật khẩu?
          </button>
        </form>
        <button className="f-register-link" onClick={() => setRegister(true)}>
          Chưa có tài khoản? TẠO MỚI
        </button>
      </div>
      {toast && (
        <div className="f-snackbar" role="status">
          {toast}
        </div>
      )}
      {forgot && (
        <Dialog title="Quên mật khẩu?" onClose={() => setForgot(false)}>
          <label className="f-field">
            <span>Nhập email của bạn</span>
            <input
              type="email"
              aria-label="Nhập email của bạn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <div className="f-dialog-actions">
            <button onClick={() => setForgot(false)}>Hủy</button>
            <GameButton
              onClick={async () => {
                try {
                  await api('/auth/forgot', { method: 'POST', body: JSON.stringify({ email }) });
                  useApp.getState().notify('Một email khôi phục đã được gửi!');
                  setForgot(false);
                } catch (e: any) {
                  setError(e.message);
                }
              }}
            >
              Gửi Mail
            </GameButton>
          </div>
        </Dialog>
      )}
    </main>
  );
}
function ResetPassword({ token }: { token: string }) {
  const [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);
  return (
    <Room
      title="Đặt lại mật khẩu"
      back={() => {
        location.href = '/';
      }}
      scene="office"
      width={540}
    >
      <Banner
        title="Chìa khóa mới cho hiệu trưởng"
        subtitle="Đặt lại mật khẩu để tiếp tục trở về ngôi trường của bạn."
      />
      {done ? (
        <Paper>
          <p>Đã đặt lại mật khẩu.</p>
          <GameButton
            onClick={() => {
              location.href = '/';
            }}
          >
            Đăng nhập lại
          </GameButton>
        </Paper>
      ) : (
        <Paper>
          <form
            className="f-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (password !== confirm) {
                setError('Mật khẩu xác nhận không khớp');
                return;
              }
              setBusy(true);
              try {
                await api('/auth/reset', {
                  method: 'POST',
                  body: JSON.stringify({ token, password }),
                });
                localStorage.removeItem('learnjp-user');
                setDone(true);
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Mật khẩu mới
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label>
              Xác nhận mật khẩu mới
              <input
                required
                type="password"
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="f-error">
                {error}
              </p>
            )}
            <button className="f-submit" disabled={busy}>
              {busy ? 'Đang lưu…' : 'Lưu mật khẩu mới'}
            </button>
          </form>
        </Paper>
      )}
    </Room>
  );
}
