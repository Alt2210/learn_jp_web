import { useState } from 'react';
import { dayKey, learningSummary, learningStreak } from '@learnjp/shared';
import { api, useApp } from '../api';
import { Banner, Room, Paper, GameButton, Icon, Dialog } from '../components/ui';
import type { Nav } from '../app/navigation';
export function Report({ back, push }: Nav) {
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
