import { useEffect, useState, type ReactNode } from 'react';
import {
  type Lesson,
  type Unit,
  type Placement,
  OPENING,
  CHAPTER,
  openingReady,
  openingIndex,
  chapterReady,
  schoolLevel,
  questList,
  dayKey,
  learningSummary,
  learningStreak,
} from '@learnjp/shared';
import { api, useApp, logout } from '../api';
import { Banner, Room, Paper, GameButton, Icon, Dialog, NotebookPaper } from './ui';
import ProfileForm from './ProfileForm';
export { default as ProfileForm } from './ProfileForm';
import Game, { speakJapanese } from './Game';
import Admin from './Admin';
import Support from './Support';
import Settings from './Settings';
import { Quests } from './Journal';
export { default as Journal } from './Journal';
export type Route = { name: string; activity?: string; level?: number; lesson?: Lesson };
type Nav = { push: (r: Route) => void; back: () => void };
export function Learning({ route, push, back }: Nav & { route: Route }) {
  const school = useApp((s) => s.school)!,
    [units, setUnits] = useState<Unit[]>([]),
    [practice, setPractice] = useState(false);
  useEffect(() => {
    api<Unit[]>('/catalog')
      .then(setUnits)
      .catch((e) => useApp.getState().notify(e.message));
  }, []);
  const lessons = units.flatMap((u) => u.lessons);
  if (route.name === 'lesson' && route.lesson) {
    const l = route.lesson;
    return practice ? (
      <Game activity="lesson" lessonId={l.id} level={1} onBack={back} />
    ) : (
      <Room title={l.title} back={back} width={760}>
        <Banner
          title={l.title}
          subtitle="Học cùng lớp · Đọc ví dụ, nghe phát âm rồi bắt đầu ôn tập."
        />
        <h3>{l.goal}</h3>
        <Paper>
          <p>{l.note}</p>
        </Paper>
        {l.passage && (
          <Paper>
            <p className="f-japanese">{l.passage}</p>
          </Paper>
        )}
        {l.examples.map((x, i) => (
          <Paper key={i}>
            <div className="f-example">
              <div>
                <h2 className="f-japanese">{x.japanese}</h2>
                <p>{x.reading}</p>
                <p>{x.meaning}</p>
              </div>
              <button title="Nghe phát âm" onClick={() => speakJapanese(x.japanese, 0.84)}>
                <Icon name="volume_up" />
              </button>
            </div>
            {x.characters && (
              <div className="f-character-list">
                {x.characters.map((c, j) => (
                  <button key={j} onClick={() => speakJapanese(c.glyph, 0.84)}>
                    <strong>{c.glyph}</strong>
                    <span>{c.reading}</span>
                    <Icon name="volume_up" size={20} />
                  </button>
                ))}
              </div>
            )}
          </Paper>
        ))}
        <GameButton icon="play_arrow" onClick={() => setPractice(true)}>
          BẮT ĐẦU LUYỆN TẬP
        </GameButton>
      </Room>
    );
  }
  const free = (
    <button className="f-outline" onClick={() => push({ name: 'minigames' })}>
      <Icon name="sports_esports" />
      LUYỆN MINIGAME TỰ DO
    </button>
  );
  return (
    <Room title={route.name === 'n5' ? 'JLPT N5 · NHẬP MÔN' : 'LỘ TRÌNH HỌC'} back={back}>
      <Banner
        title={route.name === 'n5' ? 'Lớp học N5' : 'Hành trình học tập'}
        subtitle={
          route.name === 'n5'
            ? 'Đi theo các mốc bài học. Bài mới mở khi bạn hoàn thành bài phía trước.'
            : 'Chinh phục từng bài học để đón học sinh và phát triển ngôi trường.'
        }
      />
      {route.name === 'learning' ? (
        <>
          {[
            ['JLPT N5', 'Từ bảng chữ cái đến nghe và đọc cơ bản', 'flag'],
            ['JLPT N4', 'Từ vựng, ngữ pháp và giao tiếp sơ trung cấp', 'school_outlined'],
            ['Giao tiếp cơ bản', 'Tình huống thường gặp trong đời sống', 'forum_outlined'],
          ].map(([title, sub, icon], i) => (
            <button
              key={title}
              className="f-catalog"
              onClick={() => i === 0 && push({ name: 'n5' })}
            >
              <span className="f-circle">
                <Icon name={icon} />
              </span>
              <section>
                <strong>{title}</strong>
                <p>{sub}</p>
                <b>
                  {i === 0
                    ? school.lessons.length + ' / ' + lessons.length + ' bài hoàn thành'
                    : 'Đang xây dựng'}
                </b>
                {i === 0 && <progress value={school.lessons.length} max={lessons.length || 10} />}
              </section>
              <Icon name={i ? 'lock_outline' : 'chevron_right'} />
            </button>
          ))}
          {free}
        </>
      ) : (
        <>
          <Paper className="f-path-progress">
            <b>GIAI ĐOẠN NHẬP MÔN · JLPT N5</b>
            <p>Từ Hiragana cơ bản đến câu giao tiếp hằng ngày.</p>
            <p>
              {school.lessons.length} / {lessons.length} bài đã hoàn thành
            </p>
            <progress value={school.lessons.length} max={lessons.length || 10} />
          </Paper>
          {units.map((u, i) => (
            <section className="f-unit" key={i}>
              <h2>{u.title}</h2>
              {u.lessons.map((l) => {
                const index = lessons.indexOf(l),
                  completed = school.lessons.includes(l.id),
                  unlocked = index === 0 || school.lessons.includes(lessons[index - 1].id);
                return (
                  <button
                    key={l.id}
                    className="f-lesson-node"
                    disabled={!unlocked}
                    onClick={() => push({ name: 'lesson', lesson: l })}
                  >
                    <span className="f-circle">
                      {completed ? (
                        <Icon name="check" />
                      ) : unlocked ? (
                        index + 1
                      ) : (
                        <Icon name="lock_outline" />
                      )}
                    </span>
                    <section>
                      <strong>{l.title}</strong>
                      <p>{l.goal}</p>
                    </section>
                    <Icon name="chevron_right" />
                  </button>
                );
              })}
            </section>
          ))}
          {free}
        </>
      )}
    </Room>
  );
}
const groups = [
  {
    title: 'Từ Vựng (Goi)',
    color: '#f0cc7b',
    icon: 'abc',
    games: [
      ['runner', '🏃 Đại Hội Thể Thao', 'Vượt rào - Điền từ đúng'],
      ['catch', '🎪 Lễ Hội Văn Hóa', 'Bunkasai - Hứng từ rơi'],
    ],
  },
  {
    title: 'Ngữ Pháp (Bunpou)',
    color: '#b8d19b',
    icon: 'format_list_bulleted',
    games: [
      ['arrange', '🧹 Giờ Trực Nhật', 'Souji - Sắp xếp câu hoàn chỉnh'],
      ['verb', '🍱 Giờ Ăn Trưa', 'Căng-tin - Chia động từ'],
    ],
  },
  {
    title: 'Hán Tự (Kanji)',
    color: '#dba080',
    icon: 'translate',
    games: [
      ['drawing', '🖌️ CLB Thư Pháp', 'Shodou - Tập viết Kanji'],
      ['locker', '👟 Tủ Đựng Giày', 'Getabako - Tìm Kanji theo nghĩa'],
    ],
  },
  {
    title: 'Nghe Hiểu (Choukai)',
    color: '#a8ccd1',
    icon: 'headset',
    games: [
      ['listening', '📻 CLB Phát Thanh', 'Broadcasting - Nghe & chọn đáp án'],
      ['dictation', '📝 Kỳ Thi Nghe', 'Dictation - Nghe & chép lại'],
    ],
  },
  {
    title: 'Đọc Hiểu (Dokkai)',
    color: '#a8ccd1',
    icon: 'menu_book',
    games: [
      ['dialogue', '💬 Trò Chuyện Hành Lang', 'Visual Novel - Chọn câu trả lời'],
      ['reading', '📚 Thư Viện Bí Ẩn', 'Library - Đọc đoạn văn & trả lời'],
    ],
  },
];
export function Minigames({ push, back }: Nav) {
  const [selected, setSelected] = useState<string[] | null>(null);
  return (
    <Room title="CHỌN KỸ NĂNG" back={back} scene="playground" width={1200}>
      <Banner
        title="Sân chơi học tập"
        scene="playground"
        subtitle="Chọn câu lạc bộ, thử sức theo cấp độ và mang vật liệu về xây trường."
      />
      <div className="f-skills">
        {groups.map((g) => (
          <section key={g.title} className="f-skill">
            <header style={{ background: g.color }}>
              <span>
                <Icon name={g.icon} size={28} />
              </span>
              <h2>{g.title}</h2>
            </header>
            {g.games.map((e) => (
              <button className="f-game-entry" key={e[0]} onClick={() => setSelected(e)}>
                <span className="f-entry-icon" style={{ background: g.color + '40' }}>
                  <Icon
                    name={
                      (
                        {
                          runner: 'directions_run_rounded',
                          catch: 'celebration_rounded',
                          arrange: 'sort_by_alpha_rounded',
                          verb: 'restaurant_rounded',
                          drawing: 'brush_rounded',
                          locker: 'search_rounded',
                          listening: 'headphones_rounded',
                          dictation: 'edit_note_rounded',
                          dialogue: 'forum_rounded',
                          reading: 'menu_book_rounded',
                        } as Record<string, string>
                      )[e[0]]
                    }
                    size={23}
                  />
                </span>
                <section>
                  <strong>{e[1].slice(e[1].indexOf(' ') + 1)}</strong>
                  <small>{e[2]}</small>
                </section>
                <b style={{ background: g.color }}>CHƠI</b>
              </button>
            ))}
          </section>
        ))}
      </div>
      {selected && (
        <Dialog
          bottom
          title={selected[1].slice(selected[1].indexOf(' ') + 1).toUpperCase()}
          onClose={() => setSelected(null)}
        >
          <div className="f-levels">
            {[1, 2, 3].map((n) => (
              <GameButton
                key={n}
                color={['#b8d19b', '#f0cc7b', '#dba080'][n - 1]}
                onClick={() => {
                  push({ name: 'game', activity: selected[0], level: n });
                  setSelected(null);
                }}
              >
                {['MÀN 1: DỄ', 'MÀN 2: TRUNG BÌNH', 'MÀN 3: KHÓ'][n - 1]}
              </GameButton>
            ))}
          </div>
        </Dialog>
      )}
    </Room>
  );
}
export function Tabs({
  labels,
  tab,
  setTab,
}: {
  labels: string[];
  tab: number;
  setTab: (n: number) => void;
}) {
  return (
    <nav className="f-tabs">
      {labels.map((l, i) => (
        <button key={l} className={i === tab ? 'selected' : ''} onClick={() => setTab(i)}>
          {l}
        </button>
      ))}
    </nav>
  );
}
export function Office({ route, push, back }: Nav & { route: Route }) {
  const store = useApp(),
    s = store.school!;
  if (route.name === 'schoolreview') return <Game activity="review" level={1} onBack={back} />;
  if (route.name === 'quests') return <Quests back={back} />;
  if (route.name === 'report') return <Report push={push} back={back} />;
  if (route.name === 'admin') return <Admin back={back} />;
  if (route.name === 'supportinbox' || route.name === 'supportrequest')
    return <Support inbox={route.name === 'supportinbox'} back={back} />;
  if (route.name === 'password') return <Password back={back} />;
  if (route.name === 'profile')
    return (
      <Room title="Hồ sơ trường" back={back} scene="office" width={580}>
        <NotebookPaper>
          <Banner
            title="Tấm biển của ngôi trường"
            scene="office"
            subtitle="Tên trường và hồ sơ học tập sẽ đồng hành cùng bạn trong câu chuyện."
          />
          <ProfileForm
            onSave={async (profile) => {
              if (await store.action({ kind: 'profile', profile })) back();
              else throw Error(useApp.getState().error);
            }}
          />
        </NotebookPaper>
      </Room>
    );
  return <Settings back={back} />;
}
export function Password({ back }: { back: () => void }) {
  const [current, setCurrent] = useState(''),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(''),
    [error, setError] = useState('');
  return (
    <Dialog title="Đổi mật khẩu" onClose={back}>
      <form
        className="f-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (confirm !== password) {
            setError('Mật khẩu xác nhận không khớp');
            return;
          }
          try {
            await api('/auth/password', {
              method: 'POST',
              body: JSON.stringify({ current, password }),
            });
            await logout();
            back();
          } catch (e: any) {
            setError(e.message);
          }
        }}
      >
        {[
          ['Mật khẩu cũ', current, setCurrent],
          ['Mật khẩu mới', password, setPassword],
          ['Xác nhận mật khẩu mới', confirm, setConfirm],
        ].map(([label, value, fn]) => (
          <label key={String(label)}>
            {label as string}
            <input
              type="password"
              required
              minLength={6}
              value={value as string}
              onChange={(e) => (fn as (v: string) => void)(e.target.value)}
            />
          </label>
        ))}
        <p className="f-error">{error}</p>
        <button className="f-submit">Lưu và đăng nhập lại</button>
      </form>
    </Dialog>
  );
}
function Report({ back, push }: Nav) {
  const s = useApp((x) => x.school)!,
    [tab, setTab] = useState(0);
  const today = s.study?.todayKey === dayKey() ? s.study.todayCount : 0;
  const stats = (s as any).answerStats || {};
  return (
    <Room
      title="BÁO CÁO"
      back={back}
      width={1200}
      scene="office"
      tabs={
        <nav className="f-report-tabs">
          {[
            ['analytics', 'NĂNG LỰC'],
            ['history', 'LỊCH SỬ'],
            ['style', 'ÔN TẬP'],
            ['flag', 'MỤC TIÊU'],
          ].map(([icon, label], i) => (
            <button key={label} className={tab === i ? 'selected' : ''} onClick={() => setTab(i)}>
              <Icon name={icon} />
              {label}
            </button>
          ))}
        </nav>
      }
    >
      {tab === 0 ? (
        <>
          <Banner
            title="Sổ học vụ"
            scene="office"
            subtitle="Theo dõi năng lực, lịch sử và những điều cần ôn để chuẩn bị buổi học tiếp theo."
          />
          <div className="f-analysis">
            <Icon name="psychology" size={32} />
            <p>{learningSummary(stats)}</p>
          </div>
          <Radar stats={stats} />
          {[
            ['choukai', 'Nghe hiểu'],
            ['goi', 'Từ vựng'],
            ['dokkai', 'Đọc hiểu'],
            ['bunpou', 'Ngữ pháp'],
            ['kanji', 'Kanji'],
          ].map(([id, label]) => (
            <div className="f-stat f-report-stat" key={id}>
              <strong>{label.toUpperCase()}</strong>
              <b>
                {stats[id]?.correct || 0} / {stats[id]?.total || 0} CÂU ĐÚNG
              </b>
            </div>
          ))}
        </>
      ) : tab === 1 ? (
        (s as any).recentAnswers?.length ? (
          (s as any).recentAnswers.map((a: any, i: number) => (
            <Paper key={i}>
              <div className="f-history">
                <Icon name={a.correct ? 'check' : 'close'} color={a.correct ? 'green' : 'red'} />
                <section>
                  <small>
                    {a.skill} ·{' '}
                    {new Date(a.time).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </small>
                  <p>{a.text}</p>
                </section>
              </div>
            </Paper>
          ))
        ) : (
          <p className="f-empty">Chưa có lịch sử học tập. Hãy chơi vài game nhé!</p>
        )
      ) : tab === 2 ? (
        Object.keys(s.review).length ? (
          Object.entries(s.review)
            .sort(([, a], [, b]) => Date.parse(a.due) - Date.parse(b.due))
            .map(([id, card]) => <Flashcard key={id} id={id} card={card} />)
        ) : (
          <p className="f-empty">Sổ tay đang trống. Câu trả lời sai sẽ được lưu để ôn lại.</p>
        )
      ) : (
        <>
          <Paper>
            <h2>Mục tiêu hôm nay</h2>
            <progress value={today} max={s.profile.dailyGoal} />
            <p>
              {today} / {s.profile.dailyGoal} câu đã luyện
            </p>
            <p>Số câu mục tiêu mỗi ngày</p>
            <div className="f-chips">
              {[5, 10, 15, 20, 30, 50].map((n) => (
                <button
                  className={s.profile.dailyGoal === n ? 'selected' : ''}
                  key={n}
                  onClick={() =>
                    void useApp
                      .getState()
                      .action({ kind: 'profile', profile: { ...s.profile, dailyGoal: n } })
                  }
                >
                  {n}
                </button>
              ))}
            </div>
          </Paper>
          <Paper>
            <div className="f-stat" style={{ border: 0, padding: 0 }}>
              <span>🔥 Chuỗi ngày học</span>
              <strong>{learningStreak(s.study?.activityDays || [])} ngày</strong>
            </div>
          </Paper>
          <Paper>
            <h3>Hoạt động 7 ngày qua</h3>
            <div className="f-week">
              {Array.from({ length: 7 }, (_, i) => {
                const d = new Date();
                d.setDate(d.getDate() - 6 + i);
                return (
                  <span
                    key={i}
                    className={s.study?.activityDays.includes(dayKey(d)) ? 'active' : ''}
                  >
                    {d.getDate()}/{d.getMonth() + 1}
                    <Icon name="local_florist" />
                  </span>
                );
              })}
            </div>
          </Paper>
          <Paper>
            <p>
              Thẻ đến hạn ôn:{' '}
              {Object.values(s.review).filter((c) => c.due <= new Date().toISOString()).length}
            </p>
          </Paper>
          <GameButton
            icon="timer"
            onClick={() => push({ name: 'game', activity: 'exam', level: 1 })}
          >
            LÀM BÀI THI THỬ JLPT N5
          </GameButton>
        </>
      )}
    </Room>
  );
}
function Flashcard({ id, card }: { id: string; card: any }) {
  const [revealed, setRevealed] = useState(false),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false);
  const rate = async (rating: string) => {
    setBusy(true);
    try {
      const r = await api('/study/review', {
        method: 'POST',
        body: JSON.stringify({ operationId: crypto.randomUUID(), id, rating }),
      });
      useApp.getState().applySchool(r.school);
    } catch (e: any) {
      useApp.getState().notify(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Paper>
      <h3>{card.question?.text || id}</h3>
      <small>
        {card.due <= new Date().toISOString()
          ? 'Đến hạn ôn'
          : 'Ôn lại ngày ' + new Date(card.due).toLocaleDateString('vi-VN')}
      </small>
      {revealed ? (
        <>
          <hr />
          <b>
            Đáp án:{' '}
            {typeof card.answer === 'number' ? card.question?.options?.[card.answer] : card.answer}
          </b>
          <p>{card.explanation}</p>
          <div className="f-chips">
            {[
              ['again', 'Ôn lại'],
              ['hard', 'Khó'],
              ['good', 'Nhớ'],
              ['easy', 'Dễ'],
            ].map(([r, t]) => (
              <button key={r} disabled={busy} onClick={() => void rate(r)}>
                {t}
              </button>
            ))}
          </div>
          <button className="f-text-button" disabled={busy} onClick={() => void rate('remove')}>
            Đã biết
          </button>
          <button className="f-text-button" disabled={busy} onClick={() => setConfirm(true)}>
            Xóa thẻ
          </button>
        </>
      ) : (
        <button className="f-text-button" onClick={() => setRevealed(true)}>
          Xem đáp án
        </button>
      )}
      {confirm && (
        <Dialog title="Xóa thẻ ôn tập?" onClose={() => setConfirm(false)}>
          <p>Thẻ này sẽ bị xóa khỏi sổ tay của bạn.</p>
          <GameButton color="#dba080" onClick={() => void rate('remove')}>
            Xóa
          </GameButton>
        </Dialog>
      )}
    </Paper>
  );
}
function Radar({ stats }: { stats: any }) {
  const keys = ['choukai', 'goi', 'dokkai', 'bunpou', 'kanji'],
    labels = ['Nghe hiểu', 'Từ vựng', 'Đọc hiểu', 'Ngữ pháp', 'Kanji'];
  const point = (i: number, r: number) => [
    180 + Math.sin((i * Math.PI * 2) / 5) * r,
    165 - Math.cos((i * Math.PI * 2) / 5) * r,
  ];
  return (
    <svg className="f-radar" viewBox="0 0 360 330" aria-label="Biểu đồ kỹ năng">
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <circle key={n} cx="180" cy="165" r={n * 22} fill="none" stroke="#aaa" />
      ))}
      {keys.map((k, i) => (
        <g key={k}>
          <line x1="180" y1="165" x2={point(i, 132)[0]} y2={point(i, 132)[1]} stroke="#000" />
          <text x={point(i, 159)[0]} y={point(i, 159)[1]} textAnchor="middle" fontSize="14">
            {labels[i]}
          </text>
        </g>
      ))}
      <polygon
        points={keys
          .map((k, i) =>
            point(i, (132 * (stats[k]?.correct || 0)) / Math.max(1, stats[k]?.total || 0)).join(
              ',',
            ),
          )
          .join(' ')}
        fill="#2196f366"
        stroke="#2196f3"
        strokeWidth="2"
      />
    </svg>
  );
}
