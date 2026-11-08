import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Volume2, Check, RotateCcw, Star, Heart } from 'lucide-react';
import { ACTIVITIES, type PublicQuestion } from '@learnjp/shared';
import { api, useApp, saveDraft, readDraft } from './api';
import ActivityStage from './game/ActivityStage';
export function speak(text: string, rate = 1) {
  if (!('speechSynthesis' in window)) throw Error('Trình duyệt không hỗ trợ phát âm.');
  const voices = speechSynthesis.getVoices();
  const voice = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
  if (!voice)
    throw Error(
      'Thiết bị chưa có giọng tiếng Nhật. Hãy cài giọng Nhật hoặc dùng trình duyệt hỗ trợ.',
    );
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP';
  u.voice = voice;
  u.rate = rate;
  speechSynthesis.speak(u);
}
function Drawing({
  onChange,
  kanji,
}: {
  onChange: (strokes: number[][][]) => void;
  kanji?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    strokes = useRef<number[][][]>([]);
  const clear = () => {
    strokes.current = [];
    ref.current?.getContext('2d')?.clearRect(0, 0, 320, 320);
    onChange([]);
  };
  return (
    <div className="drawing-wrap">
      <span className="kanji-reference">Mẫu: {kanji}</span>
      <canvas
        ref={ref}
        width={320}
        height={320}
        className="drawing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const r = e.currentTarget.getBoundingClientRect();
          strokes.current.push([[(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]]);
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId) || !strokes.current.length) return;
          const r = e.currentTarget.getBoundingClientRect(),
            stroke = strokes.current.at(-1)!,
            last = stroke.at(-1)!;
          const point = [
            Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
            Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
          ];
          stroke.push(point);
          const c = e.currentTarget.getContext('2d')!;
          c.lineWidth = 9;
          c.lineCap = 'round';
          c.strokeStyle = '#263e33';
          c.beginPath();
          c.moveTo(last[0] * 320, last[1] * 320);
          c.lineTo(point[0] * 320, point[1] * 320);
          c.stroke();
          onChange(structuredClone(strokes.current));
        }}
      />
      <button className="btn subtle" onClick={clear}>
        <RotateCcw size={15} />
        Viết lại
      </button>
      <small>Đánh giá gần đúng hình dạng, không chấm thứ tự nét.</small>
    </div>
  );
}
export default function Play({
  activity,
  level,
  lessonId,
  practice = false,
  onClose,
}: {
  activity: string;
  level: number;
  lessonId?: string;
  practice?: boolean;
  onClose: () => void;
}) {
  const [session, setSession] = useState<any>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState<any>(null),
    [input, setInput] = useState(''),
    [order, setOrder] = useState<number[]>([]),
    [drawing, setDrawing] = useState<number[][][]>([]),
    [gate, setGate] = useState(activity !== 'runner'),
    [result, setResult] = useState<any>(null),
    [examIndex, setExamIndex] = useState(0),
    [remaining, setRemaining] = useState('');
  const locked = useRef(false),
    school = useApp((s) => s.school)!,
    user = useApp((s) => s.user)!;
  const info = ACTIVITIES.find((a) => a.id === activity);
  const key = 'active:' + user.id;
  const load = async () => {
    setError('');
    try {
      const old = await readDraft<any>(key);
      let s =
        old?.activity === activity &&
        old?.level === level &&
        old?.lessonId === lessonId &&
        !!old?.practice === practice
          ? await api('/sessions/' + old.id).catch(() => null)
          : null;
      if (!s || s.status !== 'active')
        s = await api('/sessions', {
          method: 'POST',
          body: JSON.stringify({ activity, level, lessonId, practice }),
        });
      setSession(s);
      await saveDraft(key, { id: s.id, activity, level, lessonId, practice });
    } catch (e: any) {
      setError(e.message);
    }
  };
  useEffect(() => {
    void load();
    if ('speechSynthesis' in window) void speechSynthesis.getVoices();
    return () => {
      if ('speechSynthesis' in window) speechSynthesis.cancel();
    };
  }, []);
  const finish = async () => {
    if (!session || locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      const r = await api('/sessions/' + session.id + '/finish', {
        method: 'POST',
        body: JSON.stringify({ operationId: 'finish-' + session.id }),
      });
      useApp.getState().applySchool(r.school);
      setResult(r.extra);
      await saveDraft(key, null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      locked.current = false;
    }
  };
  useEffect(() => {
    if (!session || activity !== 'exam' || result) return;
    const timer = setInterval(() => {
      const secs = Math.max(
        0,
        Math.ceil((new Date(session.expiresAt).getTime() - Date.now()) / 1000),
      );
      setRemaining(Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'));
      if (!secs) void finish();
    }, 1000);
    return () => clearInterval(timer);
  }, [session, result]);
  const q: PublicQuestion | undefined =
    activity === 'exam' ? session?.questions[examIndex] : session?.question;
  const answered = activity === 'exam' && session?.answers.some((a: any) => a.index === examIndex);
  const submit = async (answer: unknown) => {
    if (!session || locked.current || feedback || answered) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      const s = await api('/sessions/' + session.id + '/answer', {
        method: 'POST',
        body: JSON.stringify({ index: activity === 'exam' ? examIndex : session.index, answer }),
      });
      setSession(s);
      setFeedback(s.feedback || null);
      if (activity === 'exam') setExamIndex(Math.min(examIndex + 1, s.total - 1));
      await saveDraft('draft:' + user.id + ':' + s.id, { index: s.index, answer });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
      locked.current = false;
    }
  };
  const next = () => {
    setFeedback(null);
    setInput('');
    setOrder([]);
    setDrawing([]);
    setGate(activity !== 'runner');
  };
  return (
    <div
      className="play-view"
      style={{
        backgroundImage: `linear-gradient(#f9f6ede8,#f9f6edf7),url('/assets/art/rooms/${info?.room || 'classroom'}-v1.png')`,
      }}
    >
      <div className="play-top">
        <button className="btn subtle" onClick={onClose}>
          <ArrowLeft size={17} />
          Về trường
        </button>
        <span>
          {activity === 'lesson' ? 'BÀI HỌC N5' : info?.name.toUpperCase()} ·{' '}
          {activity === 'exam' ? remaining : practice ? 'LUYỆN TỰ DO' : 'CẤP ' + level}
        </span>
        <span className="hp">
          <Heart size={16} />
          {session?.hp ?? 100}
        </span>
      </div>
      {result ? (
        <div className="result-card">
          <span className="eyebrow">MỘT BƯỚC TIẾN MỚI</span>
          <h1>{result.completed ? 'Bạn đã hoàn thành!' : 'Hẹn gặp lại ở lượt sau'}</h1>
          <div className="stars">
            {[1, 2, 3].map((i) => (
              <Star
                key={i}
                size={42}
                fill={i <= result.stars ? '#d7a54b' : 'transparent'}
                color="#d7a54b"
              />
            ))}
          </div>
          <p>
            {result.correct}/{result.total} câu đúng ·{' '}
            {activity === 'exam' ? result.percent + '%' : 'Thành quả đã được lưu vào trường.'}
          </p>
          <div className="reward-row">
            <span>🪙 +{result.reward.gold}</span>
            <span>🪵 +{result.reward.wood}</span>
            <span>✦ +{result.reward.xp} XP</span>
          </div>
          {result.skills &&
            Object.entries(result.skills).map(([k, v]: any) => (
              <p key={k}>
                {k}: {v.correct}/{v.total}
              </p>
            ))}
          <button className="btn primary" onClick={onClose}>
            Mang thành quả về trường <ArrowRight size={17} />
          </button>
        </div>
      ) : (
        <div className="challenge-wrap">
          <span className="eyebrow">
            {school.profile.schoolName} /{' '}
            {activity === 'lesson' ? 'LUYỆN TẬP BÀI HỌC' : info?.subtitle}
          </span>
          <h1>{activity === 'lesson' ? 'Thử một chút, nhớ lâu hơn.' : info?.name}</h1>
          {session && (
            <>
              <div className="progress-line">
                <span style={{ width: (session.index / session.total) * 100 + '%' }} />
              </div>
              <p className="muted">
                {activity === 'exam'
                  ? `Câu ${examIndex + 1} / ${session.total} · Đã trả lời ${session.answers.length}`
                  : `${Math.min(session.index + 1, session.total)} / ${session.total} câu`}
              </p>
              {['runner', 'catch'].includes(activity) && (
                <ActivityStage
                  mode={activity}
                  options={q?.options}
                  paused={!!feedback || busy}
                  onGate={() => setGate(true)}
                  onChoose={submit}
                />
              )}
              {activity === 'runner' && !gate && !feedback && q ? (
                <div className="waiting">
                  <span>🏃</span>Chạy đến chướng ngại và giúp bạn nhỏ trả lời nhé…
                </div>
              ) : q && !feedback ? (
                <div className="question-card" key={q.id + ':' + session.index}>
                  {q.content && <div className="passage japanese">{q.content}</div>}
                  <h2>{q.text}</h2>
                  {q.audioText && (
                    <button
                      className="btn audio"
                      onClick={() => {
                        try {
                          speak(
                            q.audioText!,
                            Number(localStorage.getItem('speech-rate') || '0.85'),
                          );
                        } catch (e: any) {
                          setError(e.message);
                        }
                      }}
                    >
                      <Volume2 size={18} />
                      Nghe tiếng Nhật
                    </button>
                  )}
                  {q.type === 'choice' && (
                    <div className="answers">
                      {q.options?.map((option, i) => (
                        <button
                          disabled={busy || answered}
                          className="answer"
                          key={i}
                          onClick={() => submit(i)}
                        >
                          <span>{String.fromCharCode(65 + i)}</span>
                          {option}
                        </button>
                      ))}
                    </div>
                  )}
                  {q.type === 'arrange' && (
                    <>
                      <div className="sentence japanese">
                        {order.map((i, j) => (
                          <button key={j} onClick={() => setOrder(order.filter((_, k) => k !== j))}>
                            {q.words![i]}
                          </button>
                        ))}
                      </div>
                      <div className="word-pool">
                        {q.words?.map((word, i) => (
                          <button
                            className="btn"
                            disabled={order.includes(i) || busy}
                            key={i}
                            onClick={() => setOrder([...order, i])}
                          >
                            {word}
                          </button>
                        ))}
                      </div>
                      <button
                        className="btn primary"
                        disabled={busy || order.length !== q.words?.length}
                        onClick={() => submit(order.map((i) => q.words![i]).join(' '))}
                      >
                        Kiểm tra câu <Check size={16} />
                      </button>
                    </>
                  )}
                  {q.type === 'text' && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void submit(input);
                      }}
                    >
                      <input
                        className="japanese"
                        aria-label="Câu trả lời"
                        placeholder="Nhập câu trả lời của bạn…"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.nativeEvent.isComposing && e.key === 'Enter') e.preventDefault();
                        }}
                      />
                      <button className="btn primary" disabled={busy || !input.trim()}>
                        Kiểm tra đáp án <Check size={16} />
                      </button>
                    </form>
                  )}
                  {q.type === 'drawing' && (
                    <>
                      <Drawing kanji={q.kanji} onChange={setDrawing} />
                      <button
                        className="btn primary"
                        disabled={busy || !drawing.length}
                        onClick={() => submit(drawing)}
                      >
                        Chấm nét viết
                      </button>
                    </>
                  )}
                  {answered && <p className="notice">Câu này đã được ghi nhận.</p>}
                </div>
              ) : feedback ? (
                <div className={'feedback ' + (feedback.correct ? 'correct' : 'wrong')}>
                  <span>{feedback.correct ? '✦ Đúng rồi!' : 'Mình cùng ghi nhớ lại nhé'}</span>
                  <h2>{feedback.explanation}</h2>
                  {typeof feedback.answer === 'string' && (
                    <p className="japanese">{feedback.answer}</p>
                  )}
                  <button
                    className="btn primary"
                    onClick={() => {
                      next();
                      if (!session.question || session.hp <= 0) void finish();
                    }}
                  >
                    {session.question && session.hp > 0 ? 'Câu tiếp theo' : 'Xem kết quả'}
                    <ArrowRight size={17} />
                  </button>
                </div>
              ) : (
                <button className="btn primary" disabled={busy} onClick={finish}>
                  Xem kết quả
                </button>
              )}
              {activity === 'exam' && (
                <>
                  <div className="exam-nav">
                    {session.questions.map((_: any, i: number) => (
                      <button
                        key={i}
                        className={i === examIndex ? 'active' : ''}
                        onClick={() => setExamIndex(i)}
                      >
                        {i + 1}
                        {session.answers.some((a: any) => a.index === i) ? ' ✓' : ''}
                      </button>
                    ))}
                  </div>
                  <button className="btn primary" onClick={finish} disabled={busy}>
                    Nộp bài thi
                  </button>
                </>
              )}
            </>
          )}
          {!session && !error && <p>Đang chuẩn bị hoạt động…</p>}
          {error && (
            <div className="error" role="alert">
              {error}
              <button className="btn subtle" onClick={() => (session ? finish() : load())}>
                Thử lại
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
