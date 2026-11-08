import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  Map,
  Flag,
  BarChart3,
  MessageCircle,
  Settings,
  LogOut,
  ArrowUpRight,
  ArrowRight,
  Plus,
  X,
  Hammer,
  RotateCw,
  Coins,
  Trees,
  Sparkles,
  GraduationCap,
  Shield,
  Check,
  ChevronRight,
  WifiOff,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import {
  ITEMS,
  PLOTS,
  OPENING,
  CHAPTER,
  RESIDENTS,
  ACTIVITIES,
  schoolLevel,
  openingIndex,
  openingReady,
  chapterReady,
  questList,
  itemError,
  type School,
  type Placement,
  type Unit,
  type Lesson,
  type Profile,
} from '@learnjp/shared';
import { api, useApp, authSuccess, logout, readDraft, saveDraft } from './api';
const Campus = lazy(() => import('./game/Campus'));
const Play = lazy(() => import('./Play'));
const Admin = lazy(() => import('./pages/Admin'));
type Nav = 'campus' | 'lessons' | 'games' | 'quests' | 'reports' | 'support' | 'settings' | 'admin';
const NAV = [
  { id: 'campus', label: 'Khuôn viên', icon: Map },
  { id: 'lessons', label: 'Lộ trình N5', icon: BookOpen },
  { id: 'games', label: 'Câu lạc bộ', icon: GraduationCap },
  { id: 'quests', label: 'Sổ nhiệm vụ', icon: Flag },
  { id: 'reports', label: 'Hành trình học', icon: BarChart3 },
  { id: 'support', label: 'Hộp thư', icon: MessageCircle },
] as const;
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const globalError = useApp((s) => s.error);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement;
    root.current?.focus();
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const nodes = Array.from(
          root.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input,select,textarea,a[href]',
          ) || [],
        );
        if (!nodes.length) {
          e.preventDefault();
          return;
        }
        const first = nodes[0],
          last = nodes.at(-1)!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', f);
    return () => {
      document.removeEventListener('keydown', f);
      prev?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={root}
      >
        <header>
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Đóng" onClick={onClose}>
            <X size={20} />
          </button>
        </header>
        {globalError && (
          <div className="error" role="alert">
            {globalError}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
function Auth() {
  const reset = new URLSearchParams(location.search).get('reset');
  const [mode, setMode] = useState(reset ? 'reset' : 'login'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const [values, setValues] = useState({
    email: '',
    password: '',
    confirm: '',
    principalName: '',
    schoolName: '',
    entryLevel: 'new',
    dailyGoal: 10,
  });
  const field = (name: keyof typeof values, label: string, type = 'text') => (
    <label>
      {label}
      <input
        required
        type={type}
        name={name}
        value={values[name]}
        minLength={
          name === 'password' && mode !== 'login'
            ? 12
            : name === 'principalName' || name === 'schoolName'
              ? 2
              : undefined
        }
        maxLength={
          name === 'principalName'
            ? 30
            : name === 'schoolName'
              ? 40
              : name === 'password'
                ? 128
                : 254
        }
        onChange={(e) => setValues({ ...values, [name]: e.target.value })}
      />
    </label>
  );
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (['register', 'reset'].includes(mode) && values.password !== values.confirm)
        throw Error('Hai mật khẩu chưa khớp.');
      if (mode === 'forgot') {
        const r = await api('/auth/forgot', {
          method: 'POST',
          body: JSON.stringify({ email: values.email }),
        });
        setMessage(r.message);
      } else if (mode === 'reset') {
        await api('/auth/reset', {
          method: 'POST',
          body: JSON.stringify({ token: reset, password: values.password }),
        });
        history.replaceState({}, '', location.pathname);
        setMode('login');
        setMessage('Đã đặt lại mật khẩu. Bạn có thể đăng nhập.');
      } else {
        const data = await api('/auth/' + mode, { method: 'POST', body: JSON.stringify(values) });
        await authSuccess(data);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="auth-layout">
      <section className="auth-story">
        <a className="brand" href="/">
          <span className="brand-mark">学</span>learn<span>jp.</span>
        </a>
        <div className="auth-title">
          <span className="eyebrow">MỖI NGÀY MỘT CHÚT TIẾNG NHẬT</span>
          <h1>
            Học một chút.
            <br />
            Xây một điều
            <br />
            <em>thật đẹp.</em>
          </h1>
          <p>
            Biến từng bài học thành một góc trường mới.
            <br />
            Một hành trình nhỏ, do chính bạn viết nên.
          </p>
        </div>
        <div className="auth-image" />
        <div className="auth-foot">
          日本語を学ぼう <span>Học tập · Khám phá · Trưởng thành</span>
        </div>
      </section>
      <section className="auth-form">
        <div className="auth-form-inner">
          <span className="eyebrow">CHÀO MỪNG ĐẾN LEARN JP</span>
          <h2>
            {mode === 'register'
              ? 'Ngôi trường đang chờ bạn.'
              : mode === 'forgot'
                ? 'Tìm lại chiếc chìa khóa.'
                : mode === 'reset'
                  ? 'Một khởi đầu mới.'
                  : 'Rất vui được gặp lại bạn.'}
          </h2>
          <p className="muted">
            {mode === 'register'
              ? 'Tạo tài khoản và bắt đầu câu chuyện hiệu trưởng.'
              : 'Tiếp tục hành trình học tiếng Nhật của riêng bạn.'}
          </p>
          <form onSubmit={submit}>
            {mode !== 'reset' && field('email', 'Email', 'email')}
            {!['forgot'].includes(mode) &&
              field(
                'password',
                mode === 'login' ? 'Mật khẩu' : 'Mật khẩu mới · ít nhất 12 ký tự',
                'password',
              )}
            {['register', 'reset'].includes(mode) &&
              field('confirm', 'Nhập lại mật khẩu', 'password')}
            {mode === 'register' && (
              <>
                <div className="form-grid">
                  {field('principalName', 'Tên hiệu trưởng')}
                  {field('schoolName', 'Tên trường')}
                </div>
                <div className="form-grid">
                  <label>
                    Trình độ hiện tại
                    <select
                      value={values.entryLevel}
                      onChange={(e) => setValues({ ...values, entryLevel: e.target.value })}
                    >
                      <option value="new">Mới bắt đầu</option>
                      <option value="kana">Đã biết bảng chữ</option>
                      <option value="n5">Đang học N5</option>
                      <option value="n4plus">N4 trở lên</option>
                    </select>
                  </label>
                  <label>
                    Mục tiêu mỗi ngày
                    <select
                      value={values.dailyGoal}
                      onChange={(e) => setValues({ ...values, dailyGoal: Number(e.target.value) })}
                    >
                      {[5, 10, 15, 20, 30, 50].map((n) => (
                        <option value={n} key={n}>
                          {n} câu / ngày
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
            {mode === 'login' && (
              <button
                type="button"
                className="text-btn right"
                onClick={() => {
                  setMode('forgot');
                  setError('');
                }}
              >
                Quên mật khẩu?
              </button>
            )}
            {error && (
              <div className="error" role="alert">
                {error}
              </div>
            )}
            {message && <div className="notice">{message}</div>}
            <button className="btn primary wide" disabled={busy}>
              {busy
                ? 'Đang xử lý…'
                : mode === 'login'
                  ? 'Vào trường của tôi'
                  : mode === 'register'
                    ? 'Bắt đầu xây ngôi trường'
                    : mode === 'forgot'
                      ? 'Gửi hướng dẫn'
                      : 'Lưu mật khẩu mới'}
              <ArrowRight size={17} />
            </button>
          </form>
          <p className="auth-switch">
            {mode === 'login' ? 'Chưa có ngôi trường của riêng mình?' : 'Đã có tài khoản?'}{' '}
            <button
              className="text-btn"
              onClick={() => {
                setMode(mode === 'login' ? 'register' : 'login');
                setError('');
                setMessage('');
              }}
            >
              {mode === 'login' ? 'Tạo tài khoản' : 'Đăng nhập'}
            </button>
          </p>
          <div className="auth-note">
            <Shield size={16} />
            <span>
              Tiến độ được lưu theo tài khoản.
              <br />
              Học tiếp trên bất kỳ thiết bị nào của bạn.
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
function Lessons({
  onPlay,
}: {
  onPlay: (activity: string, level?: number, lessonId?: string) => void;
}) {
  const [units, setUnits] = useState<Unit[]>([]),
    [lesson, setLesson] = useState<Lesson | null>(null),
    [error, setError] = useState('');
  const school = useApp((s) => s.school)!;
  useEffect(() => {
    const key = 'catalog:' + school.ownerId;
    api<Unit[]>('/catalog')
      .then((units) => {
        setUnits(units);
        void saveDraft(key, units);
      })
      .catch(async (e) => {
        const cached = await readDraft<Unit[]>(key);
        if (cached) setUnits(cached);
        else setError(e.message);
      });
  }, []);
  return (
    <>
      <PageTitle
        label="TỪ NHỮNG ÂM THANH ĐẦU TIÊN"
        title="Một con đường nhỏ đến N5."
        text="Mỗi bài học là một viên gạch xây nên ngôi trường của bạn."
      />
      {error && <div className="error">{error}</div>}
      {units.map((unit, i) => (
        <section className="learning-unit" key={unit.title}>
          <div className="unit-heading">
            <span className="unit-number">0{i + 1}</span>
            <h2>{unit.title.replace(/^Chặng \d+ · /, '')}</h2>
            <span>
              {unit.lessons.filter((l) => school.lessons.includes(l.id)).length}/
              {unit.lessons.length} bài
            </span>
          </div>
          <div className="lesson-grid">
            {unit.lessons.map((l, j) => (
              <button className="lesson-card" key={l.id} onClick={() => setLesson(l)}>
                <span className="lesson-icon">
                  {school.lessons.includes(l.id) ? <Check size={24} /> : <BookOpen size={24} />}
                </span>
                <span className="eyebrow">BÀI {i * 2 + j + 1}</span>
                <h3>{l.title}</h3>
                <p>{l.goal}</p>
                <span className="card-link">
                  {school.lessons.includes(l.id) ? 'Ôn lại bài học' : 'Khám phá bài học'}
                  <ArrowUpRight size={16} />
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {lesson && (
        <Modal title={lesson.title} onClose={() => setLesson(null)}>
          <p className="notice">{lesson.goal}</p>
          <p>{lesson.note}</p>
          {lesson.passage && <div className="passage japanese">{lesson.passage}</div>}
          {lesson.examples.map((ex, i) => (
            <div className="example" key={i}>
              <strong className="japanese">{ex.japanese}</strong>
              <span>{ex.reading}</span>
              <p>{ex.meaning}</p>
            </div>
          ))}
          <button className="btn primary wide" onClick={() => onPlay('lesson', 1, lesson.id)}>
            Luyện tập và hoàn thành <ArrowRight size={17} />
          </button>
        </Modal>
      )}
    </>
  );
}
export function PageTitle({ label, title, text }: { label: string; title: string; text: string }) {
  return (
    <header className="page-title">
      <span className="eyebrow">{label}</span>
      <h1>{title}</h1>
      <p>{text}</p>
    </header>
  );
}
function Games({ onPlay }: { onPlay: (a: string, l: number, practice?: boolean) => void }) {
  const [practice, setPractice] = useState(false);
  const [filter, setFilter] = useState('all'),
    [level, setLevel] = useState(1);
  const school = useApp((s) => s.school)!;
  return (
    <>
      <PageTitle
        label="KHÁM PHÁ CÂU LẠC BỘ"
        title="Học bằng cách chơi."
        text="Gặp bạn mới, thử một kỹ năng và mang thành quả về trường."
      />
      <div className="filters">
        <div className="tabs">
          {[
            ['all', 'Tất cả'],
            ['goi', 'Từ vựng'],
            ['bunpou', 'Ngữ pháp'],
            ['kanji', 'Kanji'],
            ['choukai', 'Nghe'],
            ['dokkai', 'Đọc'],
          ].map(([k, l]) => (
            <button className={filter === k ? 'active' : ''} key={k} onClick={() => setFilter(k)}>
              {l}
            </button>
          ))}
        </div>
        <select
          aria-label="Chế độ"
          value={practice ? 'practice' : 'challenge'}
          onChange={(e) => setPractice(e.target.value === 'practice')}
        >
          <option value="challenge">Thử thách có thưởng</option>
          <option value="practice">Luyện tự do · không mất HP</option>
        </select>
        <select
          aria-label="Cấp độ"
          value={level}
          onChange={(e) => setLevel(Number(e.target.value))}
        >
          {[1, 2, 3].map((n) => (
            <option value={n} key={n}>
              Cấp độ {n}
            </option>
          ))}
        </select>
      </div>
      <div className="game-grid">
        {ACTIVITIES.filter((a) => filter === 'all' || a.skill === filter).map((a, i) => (
          <button className="game-card" key={a.id} onClick={() => onPlay(a.id, level, practice)}>
            <div
              className="game-art"
              style={{ backgroundImage: `url('/assets/art/rooms/${a.room}-v1.png')` }}
            >
              <span className="game-badge">{a.icon}</span>
              <span className="game-stars">
                {'★'.repeat(school.bestStars[a.id + '.' + level] || 0)}
                {'☆'.repeat(3 - (school.bestStars[a.id + '.' + level] || 0))}
              </span>
            </div>
            <div className="game-info">
              <span className="eyebrow">{a.subtitle}</span>
              <h3>{a.name}</h3>
              <span className="card-link">
                Vào câu lạc bộ <ArrowUpRight size={17} />
              </span>
            </div>
          </button>
        ))}
      </div>
    </>
  );
}
function Quests({
  onNav,
  onPlay,
}: {
  onNav: (n: Nav) => void;
  onPlay: (a: string, l: number) => void;
}) {
  const school = useApp((s) => s.school)!,
    act = useApp((s) => s.action),
    idx = openingIndex(school);
  const [busy, setBusy] = useState(false);
  const claim = async (action: any) => {
    setBusy(true);
    await act(action);
    setBusy(false);
  };
  return (
    <>
      <PageTitle
        label="CÂU CHUYỆN CỦA NGÔI TRƯỜNG"
        title="Từng việc nhỏ, một ước mơ lớn."
        text="Đón lớp học đầu tiên và viết tiếp những ngày thật đẹp."
      />
      <h2 className="section-heading">
        Đón lớp học đầu tiên <span>{idx}/5 mốc</span>
      </h2>
      <div className="quest-list">
        {OPENING.map((m, i) => (
          <article className={'quest-row ' + (i === idx ? 'current' : '')} key={i}>
            <span className="quest-index">
              {i < idx ? <Check size={20} /> : String(i + 1).padStart(2, '0')}
            </span>
            <div>
              <h3>{m.title}</h3>
              <p>{m.description}</p>
              <span className="muted">
                🪙 {m.gold} · 🪵 {m.wood} · ✦ 30 XP
              </span>
            </div>
            {i === idx ? (
              <div className="quest-actions">
                <button
                  className="btn subtle"
                  onClick={() =>
                    i === 0
                      ? onNav('lessons')
                      : i === 2
                        ? onPlay('arrange', 1)
                        : i === 4
                          ? onPlay('reading', 1)
                          : onNav('campus')
                  }
                >
                  Đi đến <ArrowRight size={15} />
                </button>
                <button
                  className="btn primary"
                  disabled={!openingReady(school, i) || busy}
                  onClick={() => claim({ kind: 'opening', index: i })}
                >
                  Nhận thưởng
                </button>
              </div>
            ) : (
              <span className="tag">{i < idx ? 'Đã hoàn thành' : 'Chưa mở'}</span>
            )}
          </article>
        ))}
      </div>
      <h2 className="section-heading">Những việc hôm nay</h2>
      <div className="daily-grid">
        {questList(school).map((q) => (
          <article className="daily-card" key={q.id}>
            <Flag size={20} />
            <h3>{q.title}</h3>
            <p>{q.detail}</p>
            <span className="muted">
              🪙 {q.gold} · 🪵 {q.wood}
            </span>
            <button
              className="btn"
              disabled={!q.ready || q.claimed || busy}
              onClick={() => claim({ kind: 'quest', quest: q.id })}
            >
              {q.claimed ? 'Đã nhận' : q.ready ? 'Nhận thưởng' : 'Đang thực hiện'}
            </button>
          </article>
        ))}
      </div>
      <h2 className="section-heading">Kế hoạch khai giảng</h2>
      <div className="quest-list">
        {CHAPTER.map((title, i) => (
          <article className="quest-row" key={i}>
            <span className="quest-index">{i + 1}</span>
            <div>
              <h3>{title}</h3>
              <span className="muted">🪙 60 · 🪵 40 · ✦ 60 XP</span>
            </div>
            <button
              className="btn"
              disabled={
                busy ||
                school.claimed.includes('chapter.' + i) ||
                !chapterReady(school, i) ||
                (i > 0 && !school.claimed.includes('chapter.' + (i - 1)))
              }
              onClick={() => claim({ kind: 'chapter', index: i })}
            >
              {school.claimed.includes('chapter.' + i) ? 'Đã nhận' : 'Nhận thưởng'}
            </button>
          </article>
        ))}
      </div>
    </>
  );
}
function Reports() {
  const [data, setData] = useState<any>(null),
    [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [error, setError] = useState('');
  const load = () => {
    const params = new URLSearchParams();
    if (from) params.set('from', new Date(from + 'T00:00:00+07:00').toISOString());
    if (to) params.set('to', new Date(to + 'T23:59:59+07:00').toISOString());
    api('/reports?' + params)
      .then(setData)
      .catch((e) => setError(e.message));
  };
  useEffect(load, []);
  return (
    <>
      <PageTitle
        label="NHÌN LẠI ĐỂ TIẾN XA HƠN"
        title="Hành trình của bạn."
        text="Từng câu trả lời đều là một bước tiến. Hãy tự hào về điều đó."
      />
      <div className="filters">
        <label>
          Từ ngày
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          Đến ngày
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <button className="btn" onClick={load}>
          Lọc kết quả
        </button>
      </div>
      {error && <div className="error">{error}</div>}
      {data && (
        <>
          <div className="stats-grid">
            <article>
              <span>Câu đã trả lời</span>
              <strong>{data.answered}</strong>
            </article>
            <article>
              <span>Câu trả lời đúng</span>
              <strong>{data.correct}</strong>
            </article>
            <article>
              <span>Tỷ lệ chính xác</span>
              <strong>
                {data.answered ? Math.round((data.correct / data.answered) * 100) + '%' : '—'}
              </strong>
            </article>
            <article>
              <span>Phiên hoàn thành</span>
              <strong>{data.sessions.length}</strong>
            </article>
          </div>
          <h2 className="section-heading">Những hoạt động gần đây</h2>
          {!data.sessions.length ? (
            <Empty
              icon="🌱"
              title="Hành trình vừa bắt đầu"
              text="Hoàn thành một bài học để nhìn thấy bước tiến đầu tiên."
            />
          ) : (
            <div className="history-list">
              {data.sessions.map((s: any) => (
                <article className="history-row" key={s.id}>
                  <span className="history-icon">
                    {ACTIVITIES.find((a) => a.id === s.activity)?.icon || '📚'}
                  </span>
                  <div>
                    <h3>{ACTIVITIES.find((a) => a.id === s.activity)?.name || 'Bài học N5'}</h3>
                    <small>{new Date(s.time).toLocaleString('vi-VN')}</small>
                  </div>
                  <div className="history-bar">
                    <i style={{ width: (s.total ? (s.correct / s.total) * 100 : 0) + '%' }} />
                  </div>
                  <strong>
                    {s.correct}/{s.total}
                  </strong>
                  <span className="gold">{'★'.repeat(s.stars)}</span>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
function Empty({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="empty">
      <span>{icon}</span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
function Support() {
  const [operationId, setOperationId] = useState(crypto.randomUUID());
  const [tickets, setTickets] = useState<any[]>([]),
    [open, setOpen] = useState(false),
    [selected, setSelected] = useState<any>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const load = () =>
    api<any[]>('/support')
      .then(setTickets)
      .catch((e) => setError(e.message));
  useEffect(() => {
    void load();
  }, []);
  const send = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const form = new FormData(e.currentTarget);
      form.set('operationId', operationId);
      for (const [key, v] of [...form.entries()])
        if (v instanceof File && !v.size) form.delete(key);
      await api('/support', { method: 'POST', body: form });
      setOpen(false);
      await load();
      useApp.getState().notify('Lá thư đã được gửi. Chúng tôi sẽ phản hồi sớm.');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageTitle
        label="CHÚNG TÔI LUÔN Ở ĐÂY"
        title="Một lá thư nhỏ."
        text="Gửi góp ý, kể một vấn đề hoặc hỏi điều bạn còn băn khoăn."
      />
      <button
        className="btn primary"
        onClick={() => {
          setOperationId(crypto.randomUUID());
          setOpen(true);
        }}
      >
        <Plus size={17} />
        Viết thư mới
      </button>
      {error && <div className="error">{error}</div>}
      <div className="ticket-list">
        {tickets.map((t) => (
          <button
            className="ticket-row"
            key={t._id}
            onClick={async () => {
              setSelected(t);
              if (t.responseVersion > t.readVersion) {
                await api('/support/' + t._id + '/read', { method: 'POST' });
                void load();
              }
            }}
          >
            <MessageCircle size={22} />
            <div>
              <h3>{t.title}</h3>
              <small>{new Date(t.createdAt).toLocaleDateString('vi-VN')}</small>
            </div>
            <span className={'tag ' + (t.responseVersion > t.readVersion ? 'unread' : '')}>
              {t.responseVersion > t.readVersion
                ? 'Phản hồi mới'
                : t.status === 'answered'
                  ? 'Đã phản hồi'
                  : 'Đang chờ'}
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
        {!tickets.length && (
          <Empty
            icon="✉️"
            title="Hộp thư vẫn còn trống"
            text="Những lá thư và phản hồi sẽ nằm ở đây."
          />
        )}
      </div>
      {open && (
        <Modal title="Gửi một lá thư" onClose={() => setOpen(false)}>
          <form onSubmit={send}>
            <label>
              Tiêu đề
              <input name="title" required minLength={3} maxLength={150} />
            </label>
            <label>
              Nội dung
              <textarea name="body" required minLength={10} maxLength={10000} rows={5} />
            </label>
            <label>
              Tệp đính kèm
              <input
                type="file"
                name="files"
                multiple
                accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.csv,.log"
              />
            </label>
            <small>Tối đa 5 tệp, mỗi tệp 10 MiB.</small>
            {error && <div className="error">{error}</div>}
            <button className="btn primary wide" disabled={busy}>
              {busy ? 'Đang gửi…' : 'Gửi thư'}
              <ArrowRight size={17} />
            </button>
          </form>
        </Modal>
      )}
      {selected && (
        <Modal title={selected.title} onClose={() => setSelected(null)}>
          <p className="prewrap">{selected.body}</p>
          <div className="attachments">
            {selected.attachments.map((f: any) => (
              <a key={f.id} href={'/api/support/' + selected._id + '/files/' + f.id}>
                {f.name} ↗
              </a>
            ))}
          </div>
          <div className="response">
            <span className="eyebrow">LỜI NHẮN TỪ LEARN JP</span>
            <p className="prewrap">
              {selected.response || 'Chúng tôi đã nhận được thư và sẽ phản hồi sớm.'}
            </p>
          </div>
        </Modal>
      )}
    </>
  );
}
function SettingsPage({
  reduced,
  setReduced,
  onAdmin,
}: {
  reduced: boolean;
  setReduced: (v: boolean) => void;
  onAdmin: () => void;
}) {
  const school = useApp((s) => s.school)!,
    action = useApp((s) => s.action);
  const [profile, setProfile] = useState(school.profile),
    [rate, setRate] = useState(localStorage.getItem('speech-rate') || '0.85'),
    [error, setError] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await action({ kind: 'profile', profile });
  };
  const passwordChange = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    try {
      await api('/auth/password', {
        method: 'POST',
        body: JSON.stringify({ current: d.get('current'), password: d.get('password') }),
      });
      useApp.setState({ user: null, school: null, csrf: '' });
    } catch (e: any) {
      setError(e.message);
    }
  };
  return (
    <>
      <PageTitle
        label="THEO CÁCH CỦA RIÊNG BẠN"
        title="Góc hiệu trưởng."
        text="Điều chỉnh hồ sơ và trải nghiệm học tập của mình."
      />
      <div className="settings-grid">
        <section className="paper">
          <h2>Hồ sơ trường</h2>
          <form onSubmit={save}>
            <label>
              Tên hiệu trưởng
              <input
                value={profile.principalName}
                required
                minLength={2}
                maxLength={30}
                onChange={(e) => setProfile({ ...profile, principalName: e.target.value })}
              />
            </label>
            <label>
              Tên trường
              <input
                value={profile.schoolName}
                required
                minLength={2}
                maxLength={40}
                onChange={(e) => setProfile({ ...profile, schoolName: e.target.value })}
              />
            </label>
            <label>
              Trình độ
              <select
                value={profile.entryLevel}
                onChange={(e) => setProfile({ ...profile, entryLevel: e.target.value })}
              >
                {[
                  ['new', 'Mới bắt đầu'],
                  ['kana', 'Biết bảng chữ'],
                  ['n5', 'Đang học N5'],
                  ['n4plus', 'N4 trở lên'],
                ].map(([v, l]) => (
                  <option value={v} key={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Mục tiêu mỗi ngày
              <select
                value={profile.dailyGoal}
                onChange={(e) => setProfile({ ...profile, dailyGoal: Number(e.target.value) })}
              >
                {[5, 10, 15, 20, 30, 50].map((n) => (
                  <option value={n} key={n}>
                    {n} câu
                  </option>
                ))}
              </select>
            </label>
            <button className="btn primary">Lưu hồ sơ</button>
          </form>
        </section>
        <div>
          <section className="paper">
            <h2>Nhịp điệu của bạn</h2>
            <label>
              Tốc độ đọc
              <select
                value={rate}
                onChange={(e) => {
                  setRate(e.target.value);
                  localStorage.setItem('speech-rate', e.target.value);
                }}
              >
                {['0.6', '0.85', '1', '1.2'].map((r) => (
                  <option value={r} key={r}>
                    {r}×
                  </option>
                ))}
              </select>
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={reduced}
                onChange={(e) => setReduced(e.target.checked)}
              />
              Giảm chuyển động trong khuôn viên
            </label>
          </section>
          <section className="paper">
            <h2>Tài khoản</h2>
            {useApp.getState().user?.role === 'admin' && (
              <button className="btn wide" onClick={onAdmin}>
                <Shield size={16} />
                Vào quản trị
              </button>
            )}
            <button className="btn wide" onClick={() => logout().catch((e) => setError(e.message))}>
              <LogOut size={16} />
              Đăng xuất tài khoản
            </button>
          </section>
          <section className="paper">
            <h2>Đổi mật khẩu</h2>
            <form onSubmit={passwordChange}>
              <label>
                Mật khẩu hiện tại
                <input name="current" type="password" required />
              </label>
              <label>
                Mật khẩu mới
                <input name="password" type="password" minLength={12} maxLength={128} required />
              </label>
              <small>Đổi thành công sẽ đăng xuất các phiên hiện tại.</small>
              {error && <div className="error">{error}</div>}
              <button className="btn">Đổi mật khẩu</button>
            </form>
          </section>
        </div>
      </div>
    </>
  );
}
export default function App() {
  const store = useApp(),
    [nav, setNav] = useState<Nav>('campus'),
    [modal, setModal] = useState<ReactNode>(null),
    [build, setBuild] = useState(false),
    [placing, setPlacing] = useState<{ kind: string; id?: string; rotated: boolean } | null>(null),
    [reduced, setReducedState] = useState(localStorage.getItem('reduced-motion') === 'true'),
    [play, setPlay] = useState<{
      activity: string;
      level: number;
      lessonId?: string;
      practice?: boolean;
    } | null>(null);
  const [working, setWorking] = useState(false);
  useEffect(() => {
    void store.load();
  }, []);
  const setReduced = (v: boolean) => {
    setReducedState(v);
    localStorage.setItem('reduced-motion', String(v));
  };
  const onPlay = (activity: string, level = 1, lessonId?: string, practice = false) => {
    if (store.offline) {
      store.set({ error: 'Hoạt động này cần kết nối máy chủ để bắt đầu.' });
      return;
    }
    setModal(null);
    setPlay({ activity, level, lessonId, practice });
  };
  if (!store.ready)
    return (
      <div className="loading">
        <span className="brand-mark">学</span>
        <p>Đang mở cánh cổng trường…</p>
      </div>
    );
  if (!store.user || !store.school) return <Auth />;
  const school = store.school,
    idx = openingIndex(school),
    level = schoolLevel(school),
    goal = questList(school)[0],
    current = OPENING[idx];
  const doAction = async (action: any) => {
    setWorking(true);
    const ok = await store.action(action);
    setWorking(false);
    if (ok) setModal(null);
    return ok;
  };
  const selectPlot = (id: number) => {
    const p = PLOTS[id];
    setModal(
      <Modal title={p.name} onClose={() => setModal(null)}>
        <div className="plot-illustration">🌿</div>
        <p>Một góc mới đang chờ được đánh thức.</p>
        <p className="notice">{p.requirement} · Đất cần liền kề khu vực đã mở.</p>
        <div className="reward-row">
          🪙 {p.gold} vàng · 🪵 {p.wood} gỗ
        </div>
        <button className="btn primary wide" onClick={() => doAction({ kind: 'plot', plot: id })}>
          Mở lô đất <Plus size={17} />
        </button>
      </Modal>,
    );
  };
  const selectObject = (p: Placement) => {
    const item = ITEMS.find((i) => i.kind === p.kind)!,
      f = school.facilities[p.kind];
    setModal(
      <Modal title={item.name} onClose={() => setModal(null)}>
        {f && (
          <>
            <p className="eyebrow">CÔNG TRÌNH CẤP {f.level}</p>
            <p>Một nơi để học hỏi, gặp gỡ và lớn lên cùng nhau.</p>
            <button
              className="btn primary wide"
              onClick={() => {
                setModal(null);
                setNav(p.kind === 'fac_2' ? 'games' : 'lessons');
              }}
            >
              {p.kind === 'fac_2' ? 'Khám phá câu lạc bộ' : 'Vào lớp học'}
              <ArrowRight size={16} />
            </button>
            <button
              className="btn wide"
              onClick={() => doAction({ kind: 'upgrade', facility: p.kind })}
            >
              Nâng cấp · 🪙 {f.gold} · 🪵 {f.wood}
            </button>
          </>
        )}
        <button
          className="btn subtle wide"
          onClick={() => {
            setPlacing({ kind: p.kind, id: p.id, rotated: p.rotated });
            setModal(null);
          }}
        >
          Di chuyển công trình <ArrowUpRight size={16} />
        </button>
      </Modal>,
    );
  };
  const cell = (x: number, y: number) => {
    if (!placing) return;
    const p = {
      id: placing.id || crypto.randomUUID(),
      kind: placing.kind,
      x,
      y,
      rotated: placing.rotated,
    };
    setModal(
      <Modal title="Đặt tại vị trí này?" onClose={() => setModal(null)}>
        <p>
          {ITEMS.find((i) => i.kind === p.kind)?.name} · Ô ({x}, {y})
        </p>
        <p className="muted">Hệ thống kiểm tra vùng đất và vật thể trước khi xác nhận.</p>
        <button
          className="btn primary wide"
          onClick={async () => {
            if (await doAction({ kind: placing.id ? 'move' : 'place', placement: p })) {
              setPlacing(null);
              setBuild(false);
            }
          }}
        >
          Xác nhận vị trí <Check size={17} />
        </button>
      </Modal>,
    );
  };
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setNav('campus');
          }}
        >
          <span className="brand-mark">学</span>learn<span>jp.</span>
        </a>
        <span className="sidebar-label">NGÔI TRƯỜNG CỦA BẠN</span>
        <nav>
          {NAV.map((n) => (
            <button
              className={nav === n.id ? 'active' : ''}
              key={n.id}
              onClick={() => {
                setNav(n.id);
                setPlay(null);
              }}
            >
              <n.icon size={19} />
              {n.label}
              {n.id === 'quests' && idx < 5 && <i />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="tiny-quote">
            <span>一日一歩</span>
            <p>Mỗi ngày, một bước nhỏ.</p>
            <div>✿</div>
          </div>
          {store.user.role === 'admin' && (
            <button className="nav-secondary" onClick={() => setNav('admin')}>
              <Shield size={18} />
              Quản trị
            </button>
          )}
          <button className="nav-secondary" onClick={() => setNav('settings')}>
            <Settings size={18} />
            Cài đặt
          </button>
          <button
            className="nav-secondary"
            onClick={() => logout().catch((e) => store.set({ error: e.message }))}
          >
            <LogOut size={18} />
            Đăng xuất
          </button>
        </div>
      </aside>
      <div className="app-body">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Học viện</span>
            <ChevronRight size={14} />
            <strong>{school.profile.schoolName}</strong>
          </div>
          <div className="topbar-right">
            <span className={'connection ' + (store.offline ? 'offline' : '')}>
              {store.offline ? 'Bản lưu ngoại tuyến' : 'Đã đồng bộ'}
            </span>
            <button
              className="avatar"
              onClick={() => setNav('settings')}
              aria-label="Hồ sơ hiệu trưởng"
            >
              {school.profile.principalName.slice(0, 1).toUpperCase()}
            </button>
          </div>
        </header>
        <main className={play ? 'main-content playing' : 'main-content'}>
          {store.offline && (
            <div className="sync-banner">
              <WifiOff size={17} />
              Bạn đang xem bản lưu. Kết nối lại để học và lưu thay đổi.
              <button onClick={() => store.load()}>Kết nối lại</button>
            </div>
          )}
          {store.pending && (
            <div className="sync-banner">
              <RefreshCw size={17} />
              Có một thao tác chờ xác nhận.
              <button onClick={() => store.retry().catch(() => {})}>Thử đồng bộ</button>
            </div>
          )}
          {store.error && (
            <div className="error global-error" role="alert">
              {store.error}
              <button
                className="icon-btn"
                onClick={() => store.set({ error: '' })}
                aria-label="Đóng lỗi"
              >
                <X size={16} />
              </button>
            </div>
          )}
          {play ? (
            <Suspense fallback={<p>Đang mở hoạt động…</p>}>
              <Play
                key={play.activity + play.level + play.lessonId}
                {...play}
                onClose={() => {
                  setPlay(null);
                  void store.refresh().catch(() => {});
                }}
              />
            </Suspense>
          ) : nav === 'campus' ? (
            <>
              <div className="welcome-row">
                <div>
                  <span className="eyebrow">MỘT NGÀY THẬT ĐẸP ĐỂ HỌC ĐIỀU MỚI</span>
                  <h1>
                    Ohayou, hiệu trưởng {school.profile.principalName}{' '}
                    <span className="sun">☀</span>
                  </h1>
                  <p>Ngôi trường của bạn đang lớn lên, từng bài học một.</p>
                </div>
                <div className="date-chip">
                  <span>
                    {new Date().toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}
                  </span>
                  <small>HÀNH TRÌNH N5</small>
                </div>
              </div>
              <div className="resource-bar">
                <div>
                  <span className="resource-icon gold-bg">
                    <Coins size={20} />
                  </span>
                  <span>
                    Vàng<strong>{school.gold.toLocaleString('vi-VN')}</strong>
                  </span>
                </div>
                <div>
                  <span className="resource-icon wood-bg">
                    <Trees size={20} />
                  </span>
                  <span>
                    Gỗ<strong>{school.wood.toLocaleString('vi-VN')}</strong>
                  </span>
                </div>
                <div>
                  <span className="resource-icon sage-bg">
                    <Sparkles size={20} />
                  </span>
                  <span>
                    Tri thức<strong>{school.knowledge.toLocaleString('vi-VN')}</strong>
                  </span>
                </div>
                <div className="level-resource">
                  <span className="level-badge">{level}</span>
                  <span>
                    Học viện cấp {level}
                    <div className="xp-bar">
                      <i style={{ width: ((school.xp % 120) / 120) * 100 + '%' }} />
                    </div>
                    <small>{school.xp % 120}/120 XP đến cấp mới</small>
                  </span>
                  {level > school.seenLevel && (
                    <button className="btn" onClick={() => doAction({ kind: 'level' })}>
                      Nhận quà
                    </button>
                  )}
                </div>
              </div>
              <div className="campus-layout">
                <section className="campus-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="live-dot" />
                      <h2>{school.profile.schoolName}</h2>
                      <span className="tag">{school.plots.length}/9 lô đất</span>
                    </div>
                    <button
                      className={'btn ' + (build ? 'primary' : '')}
                      onClick={() => {
                        setBuild(!build);
                        setPlacing(null);
                      }}
                    >
                      <Hammer size={16} />
                      {build ? 'Đóng danh mục' : 'Xây dựng'}
                    </button>
                  </div>
                  <div className="world-container">
                    <Suspense fallback={<div className="loading-map">Đang dựng ngôi trường…</div>}>
                      <Campus
                        school={school}
                        placing={placing}
                        onCell={cell}
                        onPlot={selectPlot}
                        onObject={selectObject}
                        onResident={(id) => {
                          const r = RESIDENTS.find((r) => r.id === id)!;
                          setModal(
                            <Modal title={r.name} onClose={() => setModal(null)}>
                              <div className="resident-portrait" style={{ background: r.color }}>
                                ☺
                              </div>
                              <p>{r.dialogue}</p>
                              <button
                                className="btn primary"
                                onClick={() => {
                                  setModal(null);
                                  setNav('games');
                                }}
                              >
                                Cùng học nhé <ArrowRight size={16} />
                              </button>
                            </Modal>,
                          );
                        }}
                        reduced={reduced}
                      />
                    </Suspense>
                    <div className="world-hint">
                      {placing
                        ? `Chọn ô để đặt ${ITEMS.find((i) => i.kind === placing.kind)?.name}`
                        : 'Kéo để khám phá · Cuộn để thu phóng · Chạm công trình để vào'}
                    </div>
                    {placing && (
                      <div className="placement-controls">
                        <button
                          className="btn"
                          onClick={() => setPlacing({ ...placing, rotated: !placing.rotated })}
                        >
                          <RotateCw size={16} />
                          Đổi hướng
                        </button>
                        <button className="btn" onClick={() => setPlacing(null)}>
                          Hủy
                        </button>
                      </div>
                    )}
                  </div>
                  {build && (
                    <div className="build-catalog">
                      {ITEMS.map((i) => (
                        <button
                          disabled={!!itemError(school, i.kind)}
                          title={itemError(school, i.kind) || i.name}
                          className={placing?.kind === i.kind ? 'selected' : ''}
                          key={i.kind}
                          onClick={() => setPlacing({ kind: i.kind, rotated: false })}
                        >
                          <span>
                            {i.facility
                              ? '🏡'
                              : i.kind === 'sakura'
                                ? '🌸'
                                : i.kind === 'flowers'
                                  ? '🌷'
                                  : i.kind === 'bench'
                                    ? '🪑'
                                    : i.kind === 'path'
                                      ? '🪨'
                                      : i.kind === 'lantern'
                                        ? '🏮'
                                        : '⛲'}
                          </span>
                          <strong>{i.name}</strong>
                          <small>
                            🪙 {i.gold} · 🪵 {i.wood}
                          </small>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="map-footer">
                    <span>🌱 Mỗi bài học, một góc trường mới.</span>
                    <button className="text-btn" onClick={() => setNav('quests')}>
                      Xem điều kiện mở đất <ArrowUpRight size={14} />
                    </button>
                  </div>
                </section>
                <aside className="journey-panel">
                  <div className="quest-note">
                    <span className="eyebrow">DỰ ÁN ĐẦU TIÊN</span>
                    <div className="note-art">
                      ✉<span>✿</span>
                    </div>
                    <h2>{current?.title || 'Lớp học đầu tiên đã đủ đầy!'}</h2>
                    <p>
                      {current?.description ||
                        'Aki, Ren và Hana đã đến trường. Hãy tiếp tục kế hoạch khai giảng nhé.'}
                    </p>
                    <div className="quest-progress">
                      {OPENING.map((_, i) => (
                        <i className={i < idx ? 'done' : i === idx ? 'current' : ''} key={i} />
                      ))}
                    </div>
                    <small>{Math.min(idx + 1, 5)} / 5 mốc hành trình</small>
                    <button className="btn primary wide" onClick={() => setNav('quests')}>
                      Mở sổ nhiệm vụ <ArrowRight size={17} />
                    </button>
                  </div>
                  <div className="daily-note">
                    <div>
                      <span className="eyebrow">HÔM NAY MÌNH HỌC GÌ?</span>
                      <BookOpen size={19} />
                    </div>
                    <h3>Một bài học nhỏ</h3>
                    <p>Dành chút thời gian cho tiếng Nhật. Ngôi trường sẽ cảm ơn bạn.</p>
                    <button className="text-btn" onClick={() => setNav('lessons')}>
                      Tiếp tục học <ArrowRight size={15} />
                    </button>
                  </div>
                </aside>
              </div>
              <section className="quick-section">
                <div className="section-heading">
                  <h2>Ghé một câu lạc bộ</h2>
                  <button className="text-btn" onClick={() => setNav('games')}>
                    Khám phá tất cả <ArrowUpRight size={15} />
                  </button>
                </div>
                <div className="quick-grid">
                  {ACTIVITIES.filter((a) => ['runner', 'arrange', 'reading'].includes(a.id)).map(
                    (a) => (
                      <button className="quick-card" key={a.id} onClick={() => onPlay(a.id)}>
                        <div
                          className="quick-image"
                          style={{ backgroundImage: `url('/assets/art/rooms/${a.room}-v1.png')` }}
                        />
                        <div>
                          <span className="eyebrow">{a.subtitle}</span>
                          <h3>{a.name}</h3>
                        </div>
                        <ArrowUpRight size={19} />
                      </button>
                    ),
                  )}
                </div>
              </section>
            </>
          ) : nav === 'lessons' ? (
            <Lessons onPlay={onPlay} />
          ) : nav === 'games' ? (
            <Games onPlay={(a, l, p) => onPlay(a, l, undefined, p)} />
          ) : nav === 'quests' ? (
            <Quests onNav={setNav} onPlay={onPlay} />
          ) : nav === 'reports' ? (
            <Reports />
          ) : nav === 'support' ? (
            <Support />
          ) : nav === 'settings' ? (
            <SettingsPage
              reduced={reduced}
              setReduced={setReduced}
              onAdmin={() => setNav('admin')}
            />
          ) : (
            <Suspense fallback={<p>Đang tải quản trị…</p>}>
              <Admin />
            </Suspense>
          )}
        </main>
        <footer className="app-footer">
          <span>
            learnjp. <i>Học mỗi ngày, lớn lên cùng nhau.</i>
          </span>
          <span>日本語を学ぼう ✿</span>
        </footer>
      </div>
      {modal}
      {store.toast && (
        <div className="toast" role="status">
          <Check size={18} />
          {store.toast}
        </div>
      )}
      {working && (
        <div className="working" role="status">
          Đang xác nhận…
        </div>
      )}
    </div>
  );
}
