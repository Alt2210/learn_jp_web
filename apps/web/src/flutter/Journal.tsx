import { useState } from 'react';
import {
  OPENING,
  OPENING_STORIES,
  openingIndex,
  openingReady,
  chapterReady,
  ITEMS,
  itemError,
  schoolLevel,
  profileRecommendation,
  dayKey,
  learningStreak,
  questList,
  type Placement,
} from '@learnjp/shared';
import { useApp } from '../api';
import { Paper, GameButton, Icon, Dialog, Room, Banner } from './ui';
import { StudentAvatar } from './student';
import type { Route } from './Screens';
const chapterTitles = [
  'Soạn bài đón học sinh',
  'Chuẩn bị ngày hội thể thao',
  'Sửa phòng học chính',
  'Sắp xếp giờ trực nhật',
  'Mở rộng thư viện',
  'Giúp học sinh ôn bài',
];
const descriptions = [
  'Hoàn thành một bài N5 để chuẩn bị buổi học đầu tiên.',
  'Vượt rào từ vựng cấp 1: đúng ít nhất 6/8 câu để có thể mở khu thể thao.',
  'Dùng vật liệu nâng phòng học chính lên cấp 2.',
  'Xếp câu cấp 1: trả lời đúng ít nhất 6/8 câu để chuẩn bị lớp học.',
  'Mở khu thư viện, chọn chỗ xây và nâng thư viện lên cấp 2 để mở góc đọc truyện.',
  'Ôn câu từng sai hoặc đến hạn, đạt ít nhất 6/8 câu.',
];
const students = [
  {
    id: 'aki',
    name: 'Aki',
    wish: 'Em mong có một lớp học ấm áp và hoa trước cửa.',
    greeting: 'Ohayou! Em là Aki. Từ hôm nay em sẽ đến lớp mỗi ngày!',
  },
  {
    id: 'ren',
    name: 'Ren',
    wish: 'Em muốn cùng mọi người chuẩn bị lớp học.',
    greeting: 'Em là Ren! Cảm ơn hiệu trưởng đã giúp em sắp xếp lời nhắn cho lớp.',
  },
  {
    id: 'hana',
    name: 'Hana',
    wish: 'Em muốn có một góc đọc sách và người đọc cùng.',
    greeting: 'Em là Hana. Góc đọc sách đẹp quá! Mai mình cùng đọc tiếp nhé.',
  },
];
export default function Journal({
  back,
  push,
  begin,
  start,
  onAction,
  claim,
  onFacility,
}: {
  back: () => void;
  push: (r: Route) => void;
  begin: (kind: string, p?: Placement) => void;
  start: () => void;
  onAction?: (action: string) => void;
  claim?: (action: any) => Promise<boolean>;
  onFacility?: (kind: string) => void;
}) {
  const s = useApp((x) => x.school)!,
    [tab, setTab] = useState(0),
    [busy, setBusy] = useState(false),
    [student, setStudent] = useState<(typeof students)[number] | null>(null),
    index = openingIndex(s),
    completed = chapterTitles.filter((_, i) => s.claimed.includes('chapter.' + i)).length,
    ready = index < 5 && openingReady(s, index);
  const placed = (kind: string) => s.placements.some((p) => p.kind === kind);
  const tasks: [string, boolean, string][][] = [
    [['Hoàn thành 1 bài học', s.lessons.length > 0, 'lesson']],
    [
      ['Phòng học chính đạt cấp 2', s.facilities.fac_1.level >= 2, 'classroom'],
      ['Đặt 1 bồn hoa', placed('flowers'), 'flowers'],
    ],
    [['Xếp câu cấp 1 đạt ít nhất 1 sao (6/8 câu)', (s.bestStars['arrange.1'] || 0) > 0, 'arrange']],
    [
      ['Mở đất và xây thư viện', placed('fac_2'), 'library'],
      ['Đặt 1 ghế đọc sách', placed('bench'), 'bench'],
    ],
    [
      [
        'Đọc hiểu cấp 1 đạt ít nhất 1 sao (đúng từ 75%)',
        (s.bestStars['reading.1'] || 0) > 0,
        'reading',
      ],
    ],
  ];
  const run = async (action: any) => {
    setBusy(true);
    if (claim) await claim(action);
    else await useApp.getState().action(action);
    setBusy(false);
  };
  const action = (name: string) => (onAction ? onAction(name) : start());
  return (
    <section className="f-journal">
      <header>
        <Icon name="auto_stories_rounded" color="#658359" />
        <h1>Sổ nhiệm vụ</h1>
        <button title="Đóng sổ" aria-label="Đóng sổ" onClick={back}>
          <Icon name="close_rounded" />
        </button>
      </header>
      <nav>
        {[
          ['flag_rounded', 'Dự án'],
          ['construction_rounded', 'Mở rộng'],
          ['school_rounded', 'Trường'],
        ].map(([icon, label], i) => (
          <button className={tab === i ? 'selected' : ''} key={label} onClick={() => setTab(i)}>
            <Icon name={icon} size={20} />
            {label}
          </button>
        ))}
      </nav>
      <div className="f-journal-scroll">
        {tab === 0 ? (
          <>
            <div className="f-quest-hero">
              <section>
                <small>CÔ AOI GỬI HIỆU TRƯỞNG</small>
                <h2>
                  Đón lớp học
                  <br />
                  đầu tiên
                </h2>
                <p>
                  {s.residents.length}/3 học sinh · {index}/5 mốc
                </p>
              </section>
              <img src="/assets/art/rooms/aoi-guide-v1.png" alt="Cô Aoi" />
            </div>
            <div className="f-opening-surface">
              <div className="f-opening-label">
                <Icon name="flag_rounded" size={22} />{' '}
                {index === 5 ? 'LỚP HỌC ĐÃ SẴN SÀNG' : 'MỤC TIÊU ĐANG LÀM'}
                <b>{index}/5</b>
              </div>
              <h2>{index === 5 ? 'Chào mừng lớp học đầu tiên!' : OPENING[index].title}</h2>
              <p>
                {index === 5
                  ? 'Aki, Ren và Hana đã có một ngôi trường để trở về. Chạm các em trên sân để trò chuyện nhé!'
                  : OPENING_STORIES[index]}
              </p>
              {(tasks[index] || []).map(([label, done, name]) => (
                <button
                  className={'f-opening-check ' + (done ? 'done' : '')}
                  disabled={done || busy}
                  key={name}
                  onClick={() => action(name)}
                >
                  <Icon name={done ? 'check_circle_rounded' : 'radio_button_unchecked'} size={24} />
                  <strong>{label}</strong>
                  {!done && <Icon name="arrow_forward_rounded" size={19} />}
                </button>
              ))}
              {index < 5 && (
                <>
                  <small>QUÀ HOÀN THÀNH</small>
                  <div className="f-reward-chips">
                    <span>
                      <Icon name="monetization_on_rounded" size={18} />+{OPENING[index].gold}
                    </span>
                    <span>
                      <Icon name="forest_rounded" size={18} />+{OPENING[index].wood}
                    </span>
                    <span>
                      <Icon name="auto_awesome_rounded" size={18} />
                      +30 XP
                    </span>
                    {OPENING[index].resident && (
                      <span>
                        <Icon name="person_add_alt_1_rounded" size={18} />
                        Bạn học mới
                      </span>
                    )}
                  </div>
                  <GameButton
                    disabled={busy}
                    icon={ready ? 'celebration_rounded' : 'arrow_forward_rounded'}
                    color={ready ? '#f0cc7b' : '#b8d19b'}
                    onClick={() =>
                      ready
                        ? void run({ kind: 'opening', index })
                        : action(tasks[index].find((t) => !t[1])![2])
                    }
                  >
                    {busy
                      ? 'Đang lưu…'
                      : !ready
                        ? 'Tiếp tục chuẩn bị'
                        : OPENING[index].resident
                          ? 'Chào đón học sinh'
                          : 'Hoàn tất chuẩn bị'}
                  </GameButton>
                </>
              )}
            </div>
            <h3 className="f-journal-caption">NHỮNG NGƯỜI BẠN ĐANG CHỜ</h3>
            <div className="f-student-cards">
              {students.map((student) => (
                <button
                  key={student.id}
                  className={s.residents.includes(student.id) ? 'enrolled' : ''}
                  onClick={() => setStudent(student)}
                >
                  <StudentAvatar id={student.id} size={56} />
                  <strong>{student.name}</strong>
                  <small>{s.residents.includes(student.id) ? 'Đã nhập học' : 'Đang chờ'}</small>
                </button>
              ))}
            </div>
            <details className="f-opening-surface">
              <summary>
                <strong>Hành trình 5 mốc</strong>
                <small>Xem các bước tiếp theo</small>
              </summary>
              {OPENING.map((step, i) => (
                <div className="f-journey-step" key={i}>
                  <Icon
                    name={
                      i < index
                        ? 'check_circle_rounded'
                        : i === index
                          ? 'flag_rounded'
                          : 'lock_outline_rounded'
                    }
                  />
                  <span>{step.title}</span>
                </div>
              ))}
            </details>
          </>
        ) : tab === 1 ? (
          <>
            <Paper>
              <small>KẾ HOẠCH MỞ RỘNG</small>
              <h2>Phát triển học viện</h2>
              <p>
                Bạn tiếp quản ngôi trường nhỏ. Mỗi mốc đưa học sinh trở lại: chuẩn bị bài, sửa lớp,
                mở thư viện và cùng ôn tập.
              </p>
              <progress value={completed} max={6} />
              <p>
                {completed}/6 mốc · {learningStreak(s.study?.activityDays || [])} ngày học liên tiếp
                · {s.knowledge} tri thức
              </p>
              <p>
                Hôm nay: {s.study?.todayKey === dayKey() ? s.study.todayCount : 0}/
                {s.profile.dailyGoal} câu ·{' '}
                {Object.values(s.review).filter((c) => Date.parse(c.due) <= Date.now()).length} thẻ
                đến hạn
              </p>
              {completed === 6 && (
                <p>
                  🏫 Khai giảng thành công! Thư viện đã có góc đọc và học sinh có lịch ôn riêng.
                </p>
              )}
              {chapterTitles.map((title, i) => (
                <section className="f-chapter-step" key={i}>
                  <div>
                    <Icon
                      name={i < completed ? 'check_circle' : i === completed ? 'flag' : 'lock'}
                      color={i <= completed ? '#70955c' : '#999'}
                    />
                    <section>
                      <h3>{title}</h3>
                      {i === completed && <p>{descriptions[i]}</p>}
                    </section>
                  </div>
                  {i === completed && (
                    <>
                      <p>Thưởng mốc: 60 vàng · 40 gỗ · 60 XP</p>
                      <GameButton
                        compact
                        disabled={busy}
                        onClick={() => {
                          if (chapterReady(s, i)) {
                            void run({ kind: 'chapter', index: i });
                            return;
                          }
                          if (i === 2 || i === 4) {
                            onFacility?.(i === 2 ? 'fac_1' : 'fac_2');
                          } else
                            push(
                              i === 0
                                ? { name: 'learning' }
                                : i === 5
                                  ? { name: 'schoolreview' }
                                  : {
                                      name: 'game',
                                      activity: i === 1 ? 'runner' : 'arrange',
                                      level: 1,
                                    },
                            );
                        }}
                      >
                        {chapterReady(s, i)
                          ? 'Nhận thưởng và mở mốc tiếp theo'
                          : 'Bắt đầu nhiệm vụ'}
                      </GameButton>
                    </>
                  )}
                </section>
              ))}
            </Paper>
            <button className="f-outline" onClick={() => push({ name: 'quests' })}>
              <Icon name="assignment_rounded" />
              Nhiệm vụ học tập và xây dựng
            </button>
          </>
        ) : (
          <Paper>
            <h2>{s.profile.schoolName}</h2>
            <p>
              Hiệu trưởng {s.profile.principalName} · Cấp {schoolLevel(s)}
            </p>
            <progress value={s.xp % 120} max={120} />
            <p>
              {s.xp % 120}/120 XP đến cấp {schoolLevel(s) + 1} · Tổng {s.xp} XP
            </p>
            <p>
              {OPENING_STORIES[index] ||
                'Cô Aoi: Ngôi trường đã sẵn sàng khai giảng. Giờ hãy biến khuôn viên thành nơi học sinh muốn trở lại mỗi ngày.'}
            </p>
            <h3>Cách phát triển trường</h3>
            <p>
              Bài học mới: +40 XP · Thử thách đạt sao lần đầu: +30 XP · Mốc đón lớp: +30 XP · Mốc mở
              rộng: +60 XP
              <br />
              Nâng cấp: +30 XP · Mở đất / xây mới: +25 XP · Loại trang trí mới: +10 XP
            </p>
            <h3>Hướng học của bạn</h3>
            <p>{profileRecommendation(s.profile.entryLevel)}</p>
            <h3>Trang trí và công trình đang khóa</h3>
            {ITEMS.filter((i) => !(i.facility && placed(i.kind)) && itemError(s, i.kind)).map(
              (i) => (
                <div className="f-journey-step" key={i.kind}>
                  <Icon name="lock_outline_rounded" />
                  <section>
                    <strong>{i.name}</strong>
                    <p>
                      {itemError(s, i.kind)} Chi phí khi xây: {i.gold} vàng · {i.wood} gỗ.
                    </p>
                  </section>
                </div>
              ),
            )}
            <p>
              Chạm biểu tượng khóa trên bản đồ để xem điều kiện mở từng lô đất. Đủ điều kiện rồi vẫn
              cần dùng vật liệu để mở hoặc xây.
            </p>
          </Paper>
        )}
      </div>
      {student && (
        <Dialog
          title={student.name + (s.residents.includes(student.id) ? ' · Lớp đầu tiên' : '')}
          onClose={() => setStudent(null)}
        >
          <StudentAvatar id={student.id} size={88} />
          <p>{s.residents.includes(student.id) ? student.greeting : student.wish}</p>
          <button className="f-text-button" onClick={() => setStudent(null)}>
            {s.residents.includes(student.id) ? 'Hẹn gặp ở sân trường' : 'Mình sẽ chuẩn bị!'}
          </button>
        </Dialog>
      )}
    </section>
  );
}
export function Quests({ back }: { back: () => void }) {
  const [tab, setTab] = useState(0),
    s = useApp((x) => x.school)!,
    all = questList(s);
  const labels = ['CỐT TRUYỆN', 'HỌC TẬP', 'XÂY DỰNG'],
    icons = ['auto_stories', 'book', 'architecture'],
    prefix = ['sq_', 'lq_', 'bq_'];
  const descriptions: Record<string, string> = {
    lq_1: 'Trả lời đúng 3 câu hỏi tiếng Nhật hôm nay.',
    lq_2: 'Hoàn thành một minigame hôm nay.',
    bq_1: 'Nâng cấp 2 cơ sở vật chất.',
    sq_1: 'Vượt thử thách Từ vựng cấp 1 với ít nhất 75% câu đúng.',
    sq_2: 'Nâng cấp trường học lên cấp độ 2.',
    sq_3: 'Vượt thử thách Nghe hiểu cấp 2 với ít nhất 75% câu đúng.',
  };
  return (
    <Room
      title="NHIỆM VỤ"
      back={back}
      scene="office"
      width={1100}
      tabs={
        <nav className="f-report-tabs">
          {labels.map((label, i) => (
            <button key={label} className={tab === i ? 'selected' : ''} onClick={() => setTab(i)}>
              <Icon name={icons[i]} />
              {label}
            </button>
          ))}
        </nav>
      }
    >
      <Banner
        title={['Chuyện của ngôi trường', 'Chuẩn bị buổi học', 'Góp sức xây trường'][tab]}
        scene="office"
        subtitle="Hoàn thành công việc, nhận vật liệu và mở thêm những điều mới cho học sinh."
      />
      {all
        .filter((q) => q.id.startsWith(prefix[tab]))
        .map((q) => {
          const locked =
            (q.id === 'sq_2' && !s.claimed.includes('sq_1')) ||
            (q.id === 'sq_3' && !s.claimed.includes('sq_2'));
          const total = q.id === 'lq_1' ? 3 : q.id === 'bq_1' ? 2 : 1,
            progress = Math.min(
              total,
              q.id === 'lq_1'
                ? s.daily[dayKey()]?.correct || 0
                : q.id === 'lq_2'
                  ? s.daily[dayKey()]?.sessions || 0
                  : q.id === 'bq_1'
                    ? s.upgrades
                    : q.ready || q.claimed
                      ? 1
                      : 0,
            );
          return (
            <Paper key={q.id} className={locked ? 'f-quest-locked' : ''}>
              <h3>{locked ? '🔒 NHIỆM VỤ BÍ ẨN' : q.title.toUpperCase()}</h3>
              <p>{locked ? 'Hoàn thành nhiệm vụ trước để mở khóa.' : descriptions[q.id]}</p>
              {!locked && (
                <>
                  <progress value={progress} max={total} />
                  <p>
                    {progress}/{total}
                  </p>
                  <p>
                    +{q.gold} vàng · +{q.wood} gỗ
                  </p>
                  <GameButton
                    disabled={!q.ready || q.claimed}
                    onClick={() => void useApp.getState().action({ kind: 'quest', quest: q.id })}
                  >
                    {q.claimed ? 'ĐÃ NHẬN' : q.ready ? 'NHẬN THƯỞNG' : 'ĐANG THỰC HIỆN'}
                  </GameButton>
                </>
              )}
            </Paper>
          );
        })}
    </Room>
  );
}
