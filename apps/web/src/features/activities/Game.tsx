import { useEffect, useRef, useState } from 'react';
import { ACTIVITY_TIMING, type PublicQuestion } from '@learnjp/shared';
import { api, useApp, readDraft, saveDraft } from '../../api';
import {
  GameButton,
  Dialog,
  Icon,
  Briefing,
  ACTIVITY,
  Paper,
  Banner,
  Room,
} from '../../components/ui';
import Arena from './Arena';
import AiExplain from './AiExplain';
import {
  VerbPrompt,
  DialoguePrompt,
  DictationPrompt,
  LockerPrompt,
  ReadingPaper,
  DrawingPad,
} from './QuestionLayouts';
import { speakJapanese } from '../../lib/speech';
const japanese = (text: string) =>
  text.match(/[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf]+/g)?.join(' ') ||
  text
    .replace(/^Từ\s+["']?/i, '')
    .replace(/["']?\s*(?:\([^)]*\))?\s*nghĩa là gì\??/i, '')
    .trim();
export default function Game({
  activity,
  level,
  onBack,
  lessonId,
}: {
  activity: string;
  level: number;
  onBack: () => void;
  lessonId?: string;
}) {
  const [session, setSession] = useState<any>(null),
    [shown, setShown] = useState<PublicQuestion>(),
    [feedback, setFeedback] = useState<any>(null),
    [result, setResult] = useState<any>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [pause, setPause] = useState(false),
    [submitExam, setSubmitExam] = useState(false),
    [examIndex, setExamIndex] = useState(0),
    [seconds, setSeconds] = useState(1500),
    [input, setInput] = useState(''),
    [order, setOrder] = useState<number[]>([]),
    [strokes, setStrokes] = useState<number[][][]>([]),
    [reading, setReading] = useState(activity === 'reading'),
    [gate, setGate] = useState(activity !== 'runner'),
    [typed, setTyped] = useState(''),
    [dictationTime, setDictationTime] = useState(25),
    [selected, setSelected] = useState<number | null>(null);
  const locked = useRef(false),
    latest = useRef<any>({}),
    transition = useRef(0),
    initialized = useRef(false),
    typingDone = useRef(false),
    source = useRef(0);
  latest.current = { session, pause, result, feedback, shown, busy, input };
  const store = useApp(),
    examKey = 'exam:' + store.user!.id;
  const meta = ACTIVITY[activity] || {
    header:
      activity === 'exam'
        ? 'THI THỬ JLPT N5'
        : activity === 'lesson'
          ? 'LUYỆN TẬP BÀI HỌC'
          : 'ÔN CÙNG HỌC SINH',
    room: 'classroom',
  };
  const load = async (restart = false) => {
    setError('');
    setBusy(true);
    setResult(null);
    setFeedback(null);
    setSelected(null);
    setInput('');
    setOrder([]);
    try {
      let s, saved;
      if (activity === 'exam' && !restart) {
        saved = await readDraft<any>(examKey);
        if (saved) s = await api('/sessions/' + saved.id).catch(() => null);
      }
      if (!s)
        s = await api('/sessions', {
          method: 'POST',
          body: JSON.stringify({ activity, level, lessonId }),
        });
      setSession(s);
      if (activity === 'exam') {
        const index = saved?.index || 0;
        setExamIndex(index);
        setSelected(s.answers.find((a: any) => a.index === index)?.answer ?? null);
        if (s.status === 'completed') setResult(s.result);
      }
      setShown(s.questions?.[0] || s.question);
      if (activity === 'exam') await saveDraft(examKey, { id: s.id, index: saved?.index || 0 });
      setDictationTime(25);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      void load();
    }
    return () => {
      source.current++;
      speechSynthesis?.cancel();
    };
  }, []);
  const finish = async () => {
    const s = latest.current.session;
    if (!s || locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const r = await api('/sessions/' + s.id + '/finish', {
        method: 'POST',
        body: JSON.stringify({ operationId: 'finish-' + s.id }),
      });
      store.applySchool(r.school);
      setResult(r.extra);
      if (activity === 'exam') await saveDraft(examKey, { id: s.id, index: examIndex });
      return true;
    } catch (e: any) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
      locked.current = false;
    }
  };
  const advance = () => {
    const s = latest.current.session;
    if (!s) return;
    if (s.index >= s.total || (s.hp <= 0 && activity !== 'reading')) {
      if (activity === 'lesson') {
        setResult({
          correct: s.answers.filter((a: any) => a.correct).length,
          total: s.total,
          lesson: true,
        });
        return;
      }
      void finish();
      return;
    }
    setShown(s.question);
    setFeedback(null);
    setInput('');
    setOrder([]);
    setStrokes([]);
    setSelected(null);
    setGate(activity !== 'runner');
    setDictationTime(25);
  };
  const answer = async (value: unknown) => {
    const { session: s, feedback: f } = latest.current;
    if (!s || locked.current || (f && activity !== 'exam')) return;
    const previousSelected = selected;
    if (activity === 'exam') setSelected(value as number | null);
    locked.current = true;
    setBusy(true);
    try {
      const r = await api('/sessions/' + s.id + '/answer', {
        method: 'POST',
        body: JSON.stringify({ index: activity === 'exam' ? examIndex : s.index, answer: value }),
      });
      setSession(r);
      if (r.school) store.applySchool(r.school);
      if (activity !== 'exam') {
        setFeedback(r.feedback);
        transition.current =
          activity === 'reading'
            ? 1500
            : r.index >= r.total || r.hp <= 0
              ? 0
              : ((ACTIVITY_TIMING as Record<string, number>)[activity] ?? 2000);
      }
    } catch (e: any) {
      if (activity === 'exam') setSelected(previousSelected);
      setError(e.message);
    } finally {
      setBusy(false);
      locked.current = false;
    }
  };
  useEffect(() => {
    if (!feedback || ['lesson', 'review'].includes(activity)) return;
    let prior = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      if (!latest.current.pause) {
        transition.current -= now - prior;
        if (transition.current <= 0) {
          clearInterval(id);
          advance();
        }
      }
      prior = now;
    }, 25);
    return () => clearInterval(id);
  }, [feedback]);
  useEffect(() => {
    const q = shown;
    if (!q) return;
    setTyped('');
    typingDone.current = false;
    if (['dialogue', 'listening'].includes(activity)) {
      const text = japanese(q.text);
      const glyphs = Array.from(
        new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(text),
        (s) => s.segment,
      );
      let i = 0;
      if (localStorage.getItem('settings.speechEnabled') !== 'false') speakJapanese(text);
      const id = setInterval(() => {
        if (typingDone.current) {
          clearInterval(id);
          return;
        }
        if (latest.current.pause) return;
        i++;
        setTyped(glyphs.slice(0, i).join(''));
        if (i >= glyphs.length) clearInterval(id);
      }, 30);
      return () => clearInterval(id);
    }
    if (activity === 'dictation') speakJapanese(q.audioText || '');
  }, [shown]);
  useEffect(() => {
    if (activity !== 'dictation' || !shown || feedback || pause || result) return;
    const id = setInterval(
      () =>
        setDictationTime((t) => {
          if (t <= 1) {
            void answer(latest.current.input);
            return 0;
          }
          return t - 1;
        }),
      1000,
    );
    return () => clearInterval(id);
  }, [activity, shown, feedback, pause, result]);
  useEffect(() => {
    if (activity !== 'exam' || !session || result) return;
    const id = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((Date.parse(session.expiresAt) - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) void finish();
    }, 500);
    return () => clearInterval(id);
  }, [session?.id, result]);
  const q = activity === 'exam' ? (session?.questions?.[examIndex] as PublicQuestion) : shown;
  const changeExam = (i: number) => {
    setExamIndex(i);
    setSelected(session.answers.find((a: any) => a.index === i)?.answer ?? null);
    void saveDraft(examKey, { id: session.id, index: i });
  };
  const choices = q?.options?.map((text, i) => (
    <button
      key={i}
      disabled={
        busy ||
        !!feedback ||
        (['dialogue', 'listening'].includes(activity) && typed !== japanese(q.text))
      }
      className={
        'f-answer ' +
        (feedback
          ? feedback.answer === i
            ? 'correct'
            : selected === i
              ? 'wrong'
              : ''
          : selected === i
            ? 'chosen'
            : '')
      }
      onClick={() => {
        setSelected(i);
        void answer(i);
      }}
    >
      <span>
        {activity === 'locker' ? <Icon name="inbox" size={28} /> : String.fromCharCode(65 + i)}
      </span>
      <b>{text}</b>
      {feedback && feedback.answer === i && <Icon name="check" />}
    </button>
  ));
  const genericControls =
    q?.type === 'choice' ? (
      <div className="f-answers">{choices}</div>
    ) : q?.type === 'text' ? (
      <form
        className="f-form"
        onSubmit={(e) => {
          e.preventDefault();
          void answer(input);
        }}
      >
        {q.audioText && (
          <GameButton compact icon="volume_up" onClick={() => speakJapanese(q.audioText!)}>
            Nghe lại
          </GameButton>
        )}
        <input
          aria-label="Câu trả lời"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={busy || !!feedback}
        />
        <button className="f-submit" disabled={busy || !!feedback}>
          Kiểm tra
        </button>
      </form>
    ) : q?.type === 'arrange' ? (
      <>
        <div className="f-arrange-zone">
          {order.map((n, i) => (
            <button
              className="f-word"
              key={i}
              disabled={!!feedback}
              onClick={() => setOrder(order.filter((_, j) => i !== j))}
            >
              {q.words![n]}
            </button>
          ))}
        </div>
        <div className="f-word-pool">
          {q.words?.map((w, i) => (
            <button
              className="f-word"
              key={i}
              disabled={!!feedback || order.includes(i)}
              onClick={() => setOrder([...order, i])}
            >
              {w}
            </button>
          ))}
        </div>
        <GameButton
          disabled={busy || !!feedback || order.length !== q.words?.length}
          onClick={() => void answer(order.map((n) => q.words![n]).join(' '))}
        >
          Kiểm tra
        </GameButton>
      </>
    ) : null;
  if (activity === 'review' && !result)
    return (
      <Room title="Giúp học sinh ôn bài" back={onBack} scene="library" width={680}>
        {q ? (
          <>
            <Banner
              title="Góc ôn bài"
              scene="library"
              subtitle="Cùng học sinh xem lại những câu còn nhầm. Mỗi lượt ôn là một bước tiến."
            />
            <p>Tanaka: “Hiệu trưởng cùng em ôn những câu còn nhầm nhé!”</p>
            <p>
              Câu {session.index + (feedback ? 0 : 1)}/8 · Đúng{' '}
              {session.answers.filter((a: any) => a.correct).length - (feedback?.correct ? 1 : 0)}
            </p>
            <progress value={session.index - (feedback ? 1 : 0)} max={8} />
            <h2 style={{ marginTop: 24 }}>{q.text}</h2>
            {!feedback ? (
              genericControls
            ) : (
              <>
                <p>{feedback.correct ? 'Chính xác!' : 'Cùng xem lại nhé.'}</p>
                <h2>
                  {typeof feedback.answer === 'number'
                    ? q.options?.[feedback.answer]
                    : feedback.answer}
                </h2>
                <p>{feedback.explanation}</p>
                {!feedback.correct && (
                  <AiExplain
                    key={session.id + ':' + (session.index - 1)}
                    sessionId={session.id}
                    index={session.index - 1}
                  />
                )}
                <button className="f-submit f-wide" onClick={advance}>
                  {session.index === 8 ? 'Xem kết quả' : 'Câu tiếp theo'}
                </button>
              </>
            )}
          </>
        ) : error ? (
          <div className="f-empty">
            <img
              src="/assets/art/library-cartoon-v2.png"
              width="150"
              height="130"
              style={{ objectFit: 'contain' }}
              alt=""
            />
            <h2>Thư viện đã sẵn sàng</h2>
            <p>
              Chưa có câu cần ôn. Hãy học một bài hoặc thử thách, rồi quay lại với những câu còn
              nhầm hoặc đến hạn.
            </p>
          </div>
        ) : (
          <p>Đang tải…</p>
        )}
      </Room>
    );
  if (activity === 'exam')
    return (
      <ExamView
        session={session}
        question={q}
        index={examIndex}
        selected={selected}
        seconds={seconds}
        result={result}
        busy={busy}
        error={error}
        answer={(value) => void answer(value)}
        change={changeExam}
        finish={() => void finish()}
        restart={() => void load(true)}
        back={onBack}
      />
    );
  return (
    <section className={'f-activity activity-' + activity}>
      <div
        className="f-activity-art"
        style={{
          backgroundImage: `linear-gradient(#fff6de18,#fff6de74,#fff6deca),url('/assets/art/rooms/${meta.room}-v1.png')`,
        }}
      />
      <header className="f-appbar">
        <button
          aria-label="Quay lại"
          onClick={() => (activity === 'lesson' ? onBack() : setPause(true))}
        >
          <Icon name="arrow_back" />
        </button>
        <h1>{activity === 'runner' ? 'THỬ THÁCH CẤP ' + level : meta.header}</h1>
        <div className="f-session-badge">
          {activity === 'exam' ? (
            <>
              <Icon name="timer" size={15} />
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </>
          ) : (
            <>
              <Icon name="favorite" size={15} color="#cb8568" />
              {session?.hp ?? 100}{' '}
              <b>
                {session?.index || 0}/{session?.total || 8}
              </b>
              <Icon name="check_circle" size={15} color="#658359" />
              {session?.answers?.filter((a: any) => a.correct).length || 0}
            </>
          )}
        </div>
      </header>
      <div className="f-activity-scroll">
        {!['exam', 'lesson', 'review'].includes(activity) && <Briefing activity={activity} />}
        <div
          className={
            'f-game-body ' + (['runner', 'catch'].includes(activity) ? 'f-engine-body' : '')
          }
        >
          {error && (
            <Paper>
              <p role="alert" className="f-error">
                {error}
              </p>
              {!session && <GameButton onClick={() => void load()}>Thử lại</GameButton>}
            </Paper>
          )}
          {!session && !error && <div className="f-loading">Đang tải câu hỏi…</div>}
          {session && q && (
            <>
              {activity === 'reading' && reading ? (
                <ReadingPaper q={q} onStart={() => setReading(false)} />
              ) : (
                <>
                  {['runner', 'catch'].includes(activity) && (
                    <>
                      {activity === 'catch' && (
                        <div className="f-engine-question">
                          <b>TÌM TỪ VỰNG!</b>
                          <h3>{q.text}</h3>
                        </div>
                      )}
                      <Arena
                        key={session.id}
                        mode={activity as 'runner' | 'catch'}
                        level={level}
                        options={q.options || []}
                        correctIndex={session.engineAnswer}
                        round={session.index}
                        paused={
                          pause || busy || !!feedback || !!result || (activity === 'runner' && gate)
                        }
                        jumpSignal={feedback?.correct ? session.index : 0}
                        onGate={() => setGate(true)}
                        onChoose={(value) => void answer(value)}
                        onPause={() => setPause(true)}
                      />
                    </>
                  )}
                  {activity === 'drawing' && (
                    <DrawingPad
                      key={q.id + ':' + (session.index - (feedback ? 1 : 0))}
                      q={q}
                      busy={busy}
                      feedback={feedback}
                      onSubmit={(s) => void answer(s)}
                    />
                  )}
                  {activity === 'dictation' && (
                    <>
                      <DictationPrompt
                        feedback={feedback}
                        replay={() => speakJapanese(q.audioText || '')}
                      />
                      <div className="f-tip f-dictation-timer">
                        <Icon name="timer_outlined" size={18} />
                        Còn {feedback ? 0 : dictationTime}s
                      </div>
                      <progress
                        className="f-dictation-progress"
                        value={feedback ? 0 : dictationTime}
                        max={25}
                      />
                      <form
                        className="f-dictation-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void answer(input);
                        }}
                      >
                        <input
                          aria-label="Câu trả lời"
                          placeholder="Gõ từ/câu bạn nghe được…"
                          disabled={busy || !!feedback}
                          value={input}
                          onChange={(e) => setInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.nativeEvent.isComposing && e.key === 'Enter') e.preventDefault();
                          }}
                        />
                        <GameButton
                          icon="check_rounded"
                          color="#b8d19b"
                          disabled={busy || !!feedback}
                          onClick={() => void answer(input)}
                        >
                          NỘP BÀI
                        </GameButton>
                      </form>
                    </>
                  )}
                  {['dialogue', 'listening'].includes(activity) && (
                    <>
                      <DialoguePrompt
                        activity={activity}
                        text={typed}
                        done={typed === japanese(q.text)}
                        replay={() => {
                          if (localStorage.getItem('settings.speechEnabled') !== 'false')
                            speakJapanese(japanese(q.text));
                        }}
                      />
                      <div className="f-dialogue-answers">{choices}</div>
                      {typed !== japanese(q.text) && (
                        <button
                          className="f-skip-typing"
                          onClick={() => {
                            setTyped(japanese(q.text));
                            typingDone.current = true;
                          }}
                        >
                          &gt;&gt; Bỏ qua
                        </button>
                      )}
                    </>
                  )}
                  {activity === 'verb' && (
                    <>
                      <VerbPrompt q={q} />
                      <div className="f-answers">{choices}</div>
                    </>
                  )}
                  {activity === 'locker' && (
                    <>
                      <LockerPrompt q={q} />
                      <div className="f-answers lockers">{choices}</div>
                    </>
                  )}
                  {![
                    'runner',
                    'catch',
                    'drawing',
                    'dictation',
                    'dialogue',
                    'listening',
                    'verb',
                    'locker',
                  ].includes(activity) && (
                    <>
                      <div className="f-question-banner">
                        {activity === 'arrange' && (
                          <b>
                            <Icon name="cleaning_services" size={22} /> DỌN DẸP LỚP HỌC!
                          </b>
                        )}
                        {activity === 'verb' && <b>🍱 CHỌN MÓN CHO CĂNG TIN</b>}
                        {activity === 'dictation' ? (
                          <>
                            <p>Giáo viên đọc từ/câu. Hãy nghe kỹ và gõ lại!</p>
                            <button
                              className="f-speaker"
                              title="Nghe lại"
                              onClick={() => speakJapanese(q.audioText || '')}
                            >
                              <Icon name="volume_up" size={64} />
                            </button>
                            <p>Thời gian còn lại: {dictationTime}s</p>
                            <progress value={dictationTime} max={25} />
                          </>
                        ) : ['dialogue', 'listening'].includes(activity) ? (
                          <>
                            <span className="f-npc-name">Bạn học</span>
                            <h2 className="f-japanese">{typed || ' '}</h2>
                            <button
                              className="f-text-button"
                              onClick={() => speakJapanese(japanese(q.text))}
                            >
                              <Icon name="volume_up" />
                              Nghe lại
                            </button>
                          </>
                        ) : (
                          <h2>{q.text}</h2>
                        )}
                        {activity === 'reading' && (
                          <button className="f-text-button" onClick={() => setReading(true)}>
                            Xem lại đoạn văn
                          </button>
                        )}
                      </div>
                      {q.type === 'choice' && (
                        <div className={'f-answers ' + (activity === 'locker' ? 'lockers' : '')}>
                          {choices}
                        </div>
                      )}
                      {q.type === 'arrange' && (
                        <>
                          <div className="f-tip">
                            <Icon name="lightbulb_outline" size={18} />
                            Chạm từ để xếp câu. Chạm lại để trả về.
                          </div>
                          <div className="f-arrange-zone">
                            {order.length ? (
                              order.map((n, i) => (
                                <button
                                  className="f-word"
                                  key={i}
                                  disabled={!!feedback}
                                  onClick={() => setOrder(order.filter((_, j) => j !== i))}
                                >
                                  {q.words![n]}
                                </button>
                              ))
                            ) : (
                              <i>(Nhấn vào các từ bên dưới)</i>
                            )}
                          </div>
                          <p>Các từ sẵn có:</p>
                          <div className="f-word-pool">
                            {q.words?.map((word, i) => (
                              <button
                                className="f-word"
                                key={i}
                                disabled={order.includes(i) || !!feedback || busy}
                                onClick={() => setOrder([...order, i])}
                              >
                                {word}
                              </button>
                            ))}
                          </div>
                          <div className="f-arrange-actions">
                            <GameButton
                              icon="restart_alt"
                              color="#f0cc7b"
                              disabled={!!feedback}
                              onClick={() => setOrder([])}
                            >
                              ĐẶT LẠI
                            </GameButton>
                            <GameButton
                              icon="check"
                              disabled={busy || !!feedback || order.length !== q.words?.length}
                              onClick={() => void answer(order.map((n) => q.words![n]).join(' '))}
                            >
                              KIỂM TRA
                            </GameButton>
                          </div>
                        </>
                      )}
                      {q.type === 'text' && (
                        <form
                          className="f-dictation-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void answer(input);
                          }}
                        >
                          <input
                            aria-label="Câu trả lời"
                            placeholder="Nhập nội dung bạn nghe được…"
                            value={input}
                            disabled={!!feedback || busy}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.nativeEvent.isComposing && e.key === 'Enter')
                                e.preventDefault();
                            }}
                          />
                          <button
                            className="f-submit"
                            disabled={busy || !!feedback || !input.trim()}
                          >
                            KIỂM TRA
                          </button>
                        </form>
                      )}
                      {q.type === 'drawing' && (
                        <>
                          <Drawing
                            key={session.index}
                            kanji={q.kanji || ''}
                            disabled={busy || !!feedback}
                            onChange={setStrokes}
                          />
                          <GameButton
                            disabled={busy || !!feedback}
                            onClick={() => void answer(strokes)}
                          >
                            KIỂM TRA
                          </GameButton>
                        </>
                      )}
                    </>
                  )}
                  {feedback &&
                    ![
                      'drawing',
                      'dictation',
                      'dialogue',
                      'listening',
                      'locker',
                      'catch',
                      'runner',
                    ].includes(activity) && (
                      <div className={'f-feedback ' + (feedback.correct ? 'correct' : 'wrong')}>
                        <strong>{feedback.correct ? '✓ Chính xác!' : '✗ Chưa đúng!'}</strong>
                        <p>{feedback.explanation}</p>
                        {typeof feedback.answer === 'string' && <p>{feedback.answer}</p>}
                        {['review', 'lesson'].includes(activity) && !feedback.correct && (
                          <AiExplain
                            key={session.id + ':' + (session.index - 1)}
                            sessionId={session.id}
                            index={session.index - 1}
                          />
                        )}
                        {['review', 'lesson'].includes(activity) && (
                          <GameButton onClick={advance}>
                            {session.index === session.total ? 'XEM KẾT QUẢ' : 'CÂU TIẾP THEO'}
                          </GameButton>
                        )}
                      </div>
                    )}
                  {activity === 'exam' && (
                    <>
                      <div className="f-exam-nav">
                        {session.questions.map((_: unknown, i: number) => (
                          <button
                            className={
                              i === examIndex
                                ? 'selected'
                                : session.answers.some((a: any) => a.index === i)
                                  ? 'answered'
                                  : ''
                            }
                            key={i}
                            onClick={() => changeExam(i)}
                          >
                            {i + 1}
                          </button>
                        ))}
                      </div>
                      <GameButton color="#f0cc7b" onClick={() => setSubmitExam(true)}>
                        NỘP BÀI
                      </GameButton>
                    </>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
      {activity === 'runner' && gate && q && !result && !pause && (
        <Dialog title="VƯỢT CHƯỚNG NGẠI VẬT" locked onClose={() => {}}>
          <h3>{q.text}</h3>
          {genericControls}
        </Dialog>
      )}
      {pause && (
        <Dialog title="TẠM DỪNG" locked onClose={() => setPause(false)}>
          <p>
            {activity === 'exam'
              ? 'Bài thi được lưu để tiếp tục. Thời gian làm bài vẫn tính.'
              : 'Tiến trình sẽ mất nếu bạn thoát.'}
          </p>
          <div className="f-dialog-actions">
            <GameButton onClick={() => setPause(false)}>TIẾP TỤC</GameButton>
            <GameButton color="#dba080" onClick={onBack}>
              THOÁT
            </GameButton>
          </div>
        </Dialog>
      )}
      {submitExam && (
        <Dialog title="Nộp bài thi?" onClose={() => setSubmitExam(false)}>
          <p>
            Bạn đã trả lời {session.answers.length}/{session.total} câu. Câu chưa trả lời được tính
            là sai.
          </p>
          <GameButton
            onClick={() => {
              setSubmitExam(false);
              void finish();
            }}
          >
            NỘP BÀI
          </GameButton>
        </Dialog>
      )}
      {result && (
        <Dialog
          title={
            activity === 'lesson'
              ? result.correct / result.total >= 0.75
                ? 'Hoàn thành bài học!'
                : 'Cần ôn tập thêm'
              : activity === 'exam'
                ? 'KẾT QUẢ THI THỬ'
                : result.completed && result.correct / result.total >= 0.75
                  ? 'THỬ THÁCH HOÀN THÀNH!'
                  : 'LUYỆN THÊM MỘT CHÚT'
          }
          locked
          onClose={onBack}
        >
          <div className="f-result">
            {activity === 'lesson' ? (
              <Icon
                name={result.correct / result.total >= 0.75 ? 'emoji_events' : 'refresh'}
                size={64}
                color="#d3aa46"
              />
            ) : (
              <img
                src="/assets/art/playground-cartoon-v2.png"
                width="132"
                height="96"
                style={{ objectFit: 'contain' }}
                alt=""
              />
            )}
            {!['lesson', 'exam'].includes(activity) && (
              <div className="f-stars">
                {[1, 2, 3].map((n) => (
                  <Icon key={n} name={n <= result.stars ? 'star' : 'star_border'} size={38} />
                ))}
              </div>
            )}
            <h3>
              {activity === 'lesson'
                ? `Bạn trả lời đúng ${result.correct} / ${result.total} câu.`
                : `Đúng ${result.correct}/${result.answered} câu · Mục tiêu ${Math.ceil(result.total * 0.75)}/${result.total} câu`}
            </h3>
            {activity !== 'lesson' && (
              <p>
                {result.stars
                  ? 'Hiệu trưởng đã có thêm vật liệu để mở rộng trường. Hãy trở về xem kế hoạch khai giảng!'
                  : 'Các câu đã làm được lưu vào lịch ôn. Xem lại đáp án rồi thử lại nhé.'}
              </p>
            )}
            {result.reward && (
              <p>
                +{result.reward.gold} vàng · +{result.reward.wood} gỗ · +{result.reward.knowledge}{' '}
                tri thức
              </p>
            )}
            {result.skills &&
              Object.entries(result.skills).map(([k, v]: any) => (
                <p key={k}>
                  {k}: {v.correct}/{v.total}
                </p>
              ))}
            {activity === 'lesson' ? (
              result.correct / result.total >= 0.75 ? (
                <GameButton
                  disabled={busy}
                  onClick={async () => {
                    if (await finish()) onBack();
                  }}
                >
                  HOÀN TẤT BÀI HỌC
                </GameButton>
              ) : (
                <GameButton onClick={() => void load()}>ÔN TẬP LẠI</GameButton>
              )
            ) : (
              <>
                <GameButton
                  onClick={() => {
                    setGate(activity !== 'runner');
                    setReading(activity === 'reading');
                    void load();
                  }}
                >
                  CHƠI LẠI
                </GameButton>
                <GameButton onClick={onBack}>VỀ TRƯỜNG</GameButton>
              </>
            )}
          </div>
        </Dialog>
      )}
    </section>
  );
}
const skillName: Record<string, string> = {
  goi: 'Từ vựng',
  bunpou: 'Ngữ pháp',
  kanji: 'Kanji',
  choukai: 'Nghe hiểu',
  dokkai: 'Đọc hiểu',
};
function ExamView({
  session,
  question: q,
  index,
  selected,
  seconds,
  result,
  busy,
  error,
  answer,
  change,
  finish,
  restart,
  back,
}: {
  session: any;
  question?: PublicQuestion;
  index: number;
  selected: number | null;
  seconds: number;
  result: any;
  busy: boolean;
  error: string;
  answer: (n: number | null) => void;
  change: (n: number) => void;
  finish: () => void;
  restart: () => void;
  back: () => void;
}) {
  const skills = Object.entries(result?.skills || {}) as [
      string,
      { correct: number; total: number },
    ][],
    weakest = skills.reduce((a, b) => (!a || b[1].correct < a[1].correct ? b : a), skills[0]);
  return (
    <Room
      title="THI THỬ JLPT N5"
      back={back}
      scene="exam"
      width={1366}
      actions={
        <b style={{ padding: '0 12px', fontSize: 14 }}>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
        </b>
      }
    >
      {error && (
        <p className="f-error" role="alert">
          {error}
        </p>
      )}
      {result ? (
        <>
          <Paper className="f-result">
            <Icon name="emoji_events" size={56} color="#e9b83f" />
            <h2>
              Kết quả: {result.correct}/{result.total}
            </h2>
          </Paper>
          {skills.map(([id, r]) => (
            <div className="f-stat" key={id}>
              <span>{skillName[id]}</span>
              <b>
                {r.correct}/{r.total}
              </b>
            </div>
          ))}
          {weakest && (
            <Paper>
              <h3>Gợi ý ôn tập</h3>
              <p>
                Ưu tiên ôn {skillName[weakest[0]]} ({weakest[1].correct}/{weakest[1].total} câu
                đúng).
              </p>
            </Paper>
          )}
          {result.review?.map(
            (r: any, i: number) =>
              !r.correct && (
                <Paper key={i}>
                  <h3>{r.text}</h3>
                  <p>Đáp án: {r.options?.[r.correctIndex]}</p>
                  <p>{r.explanation}</p>
                  {session && <AiExplain sessionId={session.id} index={i} />}
                </Paper>
              ),
          )}
          <p>Câu sai hoặc bỏ qua đã được thêm vào sổ ôn tập.</p>
          <button className="f-submit f-wide" onClick={restart}>
            LÀM BÀI THI MỚI
          </button>
          <button className="f-text-button" onClick={back}>
            Quay lại
          </button>
        </>
      ) : q && session ? (
        <>
          <progress value={index + 1} max={session.total} />
          <p style={{ marginTop: 12 }}>
            Câu {index + 1}/{session.total} · {skillName[q.skillCategory]}
          </p>
          <Paper>
            <h2 style={{ fontWeight: 500, margin: 0 }}>{q.text}</h2>
          </Paper>
          <div className="f-exam-options">
            {q.options?.map((option, i) => (
              <label key={i}>
                <input
                  disabled={busy}
                  type="radio"
                  checked={selected === i}
                  name="exam-answer"
                  onChange={() => answer(i)}
                />
                {option}
              </label>
            ))}
          </div>
          <div className="f-exam-actions">
            <button
              className="f-outline"
              disabled={index === 0 || busy}
              onClick={() => change(index - 1)}
            >
              Câu trước
            </button>
            <button className="f-text-button" disabled={busy} onClick={() => answer(null)}>
              Bỏ qua câu
            </button>
            <button
              className="f-submit"
              disabled={busy}
              onClick={() => (index === session.total - 1 ? finish() : change(index + 1))}
            >
              {index === session.total - 1 ? 'Nộp bài' : 'Câu tiếp'}
            </button>
          </div>
          <p style={{ textAlign: 'center' }}>
            Bài thi thử không trừ HP và không trao phần thưởng game.
          </p>
        </>
      ) : (
        <p>Đang tải…</p>
      )}
    </Room>
  );
}
function Drawing({
  kanji,
  disabled,
  onChange,
}: {
  kanji: string;
  disabled: boolean;
  onChange: (s: number[][][]) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    strokes = useRef<number[][][]>([]);
  const clear = () => {
    strokes.current = [];
    canvas.current?.getContext('2d')?.clearRect(0, 0, 320, 320);
    onChange([]);
  };
  return (
    <div className="f-drawing">
      <div>
        <span>Mẫu chữ</span>
        <strong>{kanji}</strong>
      </div>
      <canvas
        ref={canvas}
        width={320}
        height={320}
        aria-label="Bảng viết Kanji"
        onPointerDown={(e) => {
          if (disabled) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const r = e.currentTarget.getBoundingClientRect();
          strokes.current.push([[(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]]);
        }}
        onPointerMove={(e) => {
          if (disabled || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const r = e.currentTarget.getBoundingClientRect(),
            stroke = strokes.current.at(-1)!,
            prev = stroke.at(-1)!,
            p = [
              Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
              Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
            ];
          stroke.push(p);
          const c = e.currentTarget.getContext('2d')!;
          c.strokeStyle = '#262626';
          c.lineWidth = 6;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(prev[0] * 320, prev[1] * 320);
          c.lineTo(p[0] * 320, p[1] * 320);
          c.stroke();
          onChange(structuredClone(strokes.current));
        }}
      />
      <button className="f-outline" disabled={disabled} onClick={clear}>
        XÓA / VIẾT LẠI
      </button>
    </div>
  );
}
