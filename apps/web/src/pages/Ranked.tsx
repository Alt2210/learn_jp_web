import { useEffect, useRef, useState } from 'react';
import {
  rankForElo,
  rankedIntroMs,
  type RankedAnswer,
  type RankedMatchView,
  type RankedPhase,
  type RankedQuestion,
  type RankedScore,
  type RankedSection,
  type RankedStatus,
} from '@learnjp/shared';
import { api, useApp } from '../api';
import { GameButton, Icon, Paper, Room } from '../components/ui';
import { RankedLeaderboardDialog, RankedRules, rankIcon } from './RankedInfo';
import RankedReview from './RankedReview';
import RankedHistory from './RankedHistory';
import RankedProgress from './RankedProgress';
import './ranked.css';

export default function Ranked({ back }: { back: () => void }) {
  const userId = useApp((state) => state.user?.id);
  const dismissedKey = 'learnjp-ranked-dismissed:' + userId;
  const [status, setStatus] = useState<RankedStatus>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [details, setDetails] = useState<'rules' | 'leaderboard' | null>(null);
  const [dismissedMatch, setDismissedMatch] = useState(() => {
    try {
      return sessionStorage.getItem(dismissedKey);
    } catch {
      return null;
    }
  });
  const [showLastResult, setShowLastResult] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(false);
  const [historicalReview, setHistoricalReview] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<RankedMatchView['lastAnswer']>();
  const refreshedMatch = useRef<string | undefined>(undefined);
  const snapshot = useRef<RankedStatus | undefined>(undefined);
  const offset = useRef(0);
  const action = useRef(false);
  const poll = useRef<Promise<void> | null>(null);
  const reschedule = useRef<() => void>(() => {});

  function apply(next: RankedStatus) {
    offset.current = next.serverTime - Date.now();
    snapshot.current = next;
    setStatus(next);
    setNow(next.serverTime);
    if (next.match?.result?.reward && refreshedMatch.current !== next.match.id) {
      refreshedMatch.current = next.match.id;
      void useApp
        .getState()
        .refresh()
        .catch(() => {
          refreshedMatch.current = undefined;
        });
    }
    if (next.match && !next.match.result) {
      setDetails(null);
      setReviewing(false);
      setShowLastResult(false);
      setHistoryOpen(false);
      setHistoricalReview(null);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    let nextPoll: ReturnType<typeof setTimeout>;
    let stream: EventSource | undefined;
    let running = false;
    let pending = false;
    const wake = () => {
      pending = true;
      if (!running && !action.current) schedule();
    };
    const tick = async () => {
      if (controller.signal.aborted || running || action.current) return;
      pending = false;
      running = true;
      let failed = false;
      try {
        const searching = snapshot.current?.searching;
        poll.current = api<RankedStatus>(searching ? '/ranked/queue/heartbeat' : '/ranked', {
          method: searching ? 'POST' : 'GET',
          signal: controller.signal,
        })
          .then((next) => {
            if (!controller.signal.aborted) {
              apply(next);
              setError('');
            }
          })
          .catch((error: Error) => {
            failed = true;
            if (!controller.signal.aborted) setError(error.message);
          });
        await poll.current;
      } finally {
        running = false;
        if (!action.current) schedule(failed);
      }
    };
    function schedule(failed = false) {
      if (controller.signal.aborted) return;
      clearTimeout(nextPoll);
      const match = snapshot.current?.match;
      const active = match && !match.result;
      const searching = snapshot.current?.searching;
      const hidden = document.hidden && !active;
      if (hidden || (!searching && !active)) {
        stream?.close();
        stream = undefined;
        if (hidden || (!pending && !failed)) return;
      } else if (!stream && typeof EventSource !== 'undefined') {
        stream = new EventSource('/api/ranked/events');
        stream.onmessage = (event) => {
          if (event.data === 'refresh') wake();
        };
      }
      const phase = match?.phase;
      const time = Date.now() + offset.current;
      const deadlines = [
        match?.startsAt,
        match?.blockedUntil,
        match?.endsAt,
        phase?.endsAt,
        phase?.kind === 'listening' ? phase.answerOpensAt : undefined,
      ];
      const remaining = Math.min(
        searching ? 3200 : stream?.readyState === 1 ? 10000 : 1600,
        ...deadlines
          .filter((deadline): deadline is number => typeof deadline === 'number' && deadline > time)
          .map((deadline) => deadline - time + 25),
      );
      nextPoll = setTimeout(tick, failed ? 4000 : pending ? 50 : remaining);
    }
    reschedule.current = schedule;
    document.addEventListener('visibilitychange', wake);
    void tick();
    return () => {
      controller.abort();
      stream?.close();
      document.removeEventListener('visibilitychange', wake);
      clearTimeout(nextPoll);
    };
  }, []);

  const needsClock = !!status?.searching || !!(status?.match && !status.match.result);
  useEffect(() => {
    if (!needsClock) return;
    const clock = setInterval(() => setNow(Date.now() + offset.current), 200);
    return () => clearInterval(clock);
  }, [needsClock]);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(undefined), 950);
    return () => clearTimeout(timer);
  }, [feedback]);

  async function send(path: string, init: RequestInit): Promise<RankedStatus | undefined> {
    if (action.current) return;
    action.current = true;
    setBusy(true);
    setError('');
    try {
      await poll.current;
      const next = await api<RankedStatus>(path, init);
      apply(next);
      return next;
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không thể kết nối trận đấu.');
    } finally {
      action.current = false;
      reschedule.current();
      setBusy(false);
    }
  }

  async function leave() {
    if (action.current) return;
    if (snapshot.current?.searching) {
      const next = await send('/ranked/queue', { method: 'DELETE' });
      if (!next || (next.match && !next.match.result)) return;
    }
    back();
  }

  const match = status?.match;
  const playing = match && !match.result;
  const finished = match?.result ? match : null;
  const showingResult = finished && (finished.id !== dismissedMatch || showLastResult);

  function returnToLobby() {
    if (finished) {
      setDismissedMatch(finished.id);
      try {
        sessionStorage.setItem(dismissedKey, finished.id);
      } catch {}
    }
    setShowLastResult(false);
    setReviewing(false);
    setHistoryOpen(false);
    setHistoricalReview(null);
  }

  function roomBack() {
    if (historicalReview) setHistoricalReview(null);
    else if (historyOpen) setHistoryOpen(false);
    else if (progressOpen) setProgressOpen(false);
    else if (showingResult) {
      if (reviewing) setReviewing(false);
      else returnToLobby();
    } else void leave();
  }

  return (
    <Room
      title={
        historicalReview || reviewing
          ? 'Xem lại bài làm'
          : historyOpen
            ? 'Lịch sử đấu'
            : progressOpen
              ? 'Tiến bộ xếp hạng'
              : showingResult
                ? 'Kết quả trận'
                : 'Đấu xếp hạng'
      }
      scene="office"
      back={roomBack}
      width={progressOpen ? 960 : 760}
      actions={
        !playing &&
        !showingResult &&
        !historyOpen &&
        !progressOpen && (
          <button
            className="f-ranked-help"
            type="button"
            aria-label="Luật chơi"
            title="Luật chơi"
            onClick={() => setDetails('rules')}
          >
            <Icon name="info_outline_rounded" size={25} />
          </button>
        )
      }
    >
      {error && (
        <p className="f-error f-ranked-error" role="alert">
          {error}
        </p>
      )}
      {!status ? (
        <Paper>
          <p role="status">Đang tải xếp hạng…</p>
        </Paper>
      ) : playing ? (
        now < match.startsAt ? (
          <MatchIntro match={match} now={now} />
        ) : (
          <MatchPanel
            match={match}
            now={now}
            busy={busy}
            feedback={feedback}
            submit={async (answer) => {
              const index = match.questionIndex ?? match.you.answered;
              const next = await send('/ranked/matches/' + match.id + '/answers', {
                method: 'POST',
                body: JSON.stringify({
                  index,
                  questionToken: match.questionToken,
                  answer,
                }),
              });
              if (
                answer !== null &&
                next?.match?.id === match.id &&
                next.match.lastAnswer?.index === index
              )
                setFeedback(next.match.lastAnswer);
            }}
          />
        )
      ) : historicalReview ? (
        <RankedReview key={historicalReview} id={historicalReview} backToLobby={returnToLobby} />
      ) : historyOpen ? (
        <RankedHistory openReview={setHistoricalReview} />
      ) : progressOpen ? (
        <RankedProgress key={userId} />
      ) : showingResult ? (
        reviewing ? (
          <RankedReview key={finished.id} id={finished.id} backToLobby={returnToLobby} />
        ) : (
          <RankedResult
            match={finished}
            review={() => setReviewing(true)}
            backToLobby={returnToLobby}
          />
        )
      ) : (
        <Paper className="f-ranked-lobby">
          <img className="f-ranked-badge" src={rankIcon(rankForElo(status.elo).icon)} alt="" />
          <h2>{rankForElo(status.elo).title}</h2>
          <p>
            <strong>{status.elo} Elo</strong> · Độ khó {rankForElo(status.elo).level}
          </p>
          {status.searching && <p role="status">Đang tìm đối thủ có Elo gần bạn…</p>}
          <div className="f-ranked-lobby-actions">
            {status.searching ? (
              <GameButton
                color="#efcc98"
                disabled={busy}
                onClick={() => void send('/ranked/queue', { method: 'DELETE' })}
              >
                Hủy tìm trận
              </GameButton>
            ) : (
              <GameButton
                icon="sports_esports_rounded"
                disabled={busy}
                onClick={() => void send('/ranked/queue', { method: 'POST' })}
              >
                Tìm trận
              </GameButton>
            )}
            <GameButton
              color="#efcc98"
              icon="leaderboard_rounded"
              onClick={() => setDetails('leaderboard')}
            >
              Bảng xếp hạng
            </GameButton>
            {!status.searching && (
              <>
                <GameButton
                  color="#e9dda9"
                  icon="history_rounded"
                  onClick={() => setHistoryOpen(true)}
                >
                  Lịch sử đấu
                </GameButton>
                <GameButton color="#cfe2b4" icon="show_chart" onClick={() => setProgressOpen(true)}>
                  Tiến bộ
                </GameButton>
              </>
            )}
            {finished && (
              <GameButton color="#e9dda9" onClick={() => setShowLastResult(true)}>
                Kết quả trận gần nhất
              </GameButton>
            )}
          </div>
        </Paper>
      )}
      {details === 'rules' && <RankedRules close={() => setDetails(null)} />}
      {details === 'leaderboard' && <RankedLeaderboardDialog close={() => setDetails(null)} />}
    </Room>
  );
}

function Score({ player, total, label }: { player: RankedScore; total?: number; label: string }) {
  return (
    <div className="f-ranked-score" aria-label={label}>
      <img src={rankIcon(rankForElo(player.elo).icon)} alt="" />
      <div>
        <strong>{player.name}</strong>
        <span>{total === undefined ? player.answered : player.answered + '/' + total} câu</span>
      </div>
      <b>{player.score}</b>
    </div>
  );
}

function RankedResult({
  match,
  review,
  backToLobby,
}: {
  match: RankedMatchView;
  review: () => void;
  backToLobby: () => void;
}) {
  const result = match.result!;
  const label = { win: 'Chiến thắng', loss: 'Thua trận', draw: 'Hòa' }[result.outcome];
  return (
    <Paper>
      <section className="f-ranked-result" aria-label="Kết quả trận">
        <h3>
          {label} · {result.eloChange > 0 ? '+' : ''}
          {result.eloChange} Elo
        </h3>
        {result.reward && (
          <p className="f-ranked-reward" role="status">
            Thưởng thắng · +{result.reward.gold} vàng · +{result.reward.wood} gỗ · +
            {result.reward.knowledge} tri thức
          </p>
        )}
        <Score
          label="Bạn"
          player={match.you}
          total={match.phase === undefined ? match.total : undefined}
        />
        <Score
          label="Đối thủ"
          player={match.opponent}
          total={match.phase === undefined ? match.total : undefined}
        />
        <div className="f-ranked-lobby-actions">
          <GameButton icon="assignment_rounded" onClick={review}>
            Xem lại bài làm
          </GameButton>
          <GameButton color="#efcc98" onClick={backToLobby}>
            Quay lại sảnh
          </GameButton>
        </div>
      </section>
    </Paper>
  );
}

function MatchIntro({ match, now }: { match: RankedMatchView; now: number }) {
  const seconds = Math.min(
    rankedIntroMs / 1000,
    Math.max(1, Math.ceil((match.startsAt - now) / 1000)),
  );
  return (
    <section className="f-ranked-intro" aria-label="Đã tìm thấy trận">
      <h2>Đã tìm thấy trận</h2>
      <div className="f-ranked-intro-teams">
        {[match.you, match.opponent].map((player, index) => {
          const rank = rankForElo(player.elo);
          return (
            <div key={index} className="f-ranked-intro-player">
              <span>{index === 0 ? 'Bạn' : 'Đối thủ'}</span>
              <img src={rankIcon(rank.icon)} alt="" />
              <strong>{player.name}</strong>
              <small>
                {rank.title} · {player.elo} Elo
              </small>
              {player.schoolLevel != null && <small>Trường cấp {player.schoolLevel}</small>}
            </div>
          );
        })}
        <img className="f-ranked-intro-vs" src={rankIcon('rank.png')} alt="" />
      </div>
      <p>
        Đề {match.level} · Bắt đầu sau <b key={seconds}>{seconds}</b> giây
      </p>
    </section>
  );
}

const sectionNames: Record<RankedSection, string> = {
  speed: 'Kanji · Từ vựng · Ngữ pháp',
  reading: 'Đọc hiểu',
  listening: 'Nghe hiểu',
};
const nextSection: Record<RankedSection, string> = {
  speed: 'Phần tiếp theo · Đọc hiểu',
  reading: 'Phần tiếp theo · Nghe hiểu',
  listening: 'Sắp hiện kết quả chung cuộc',
};

function MatchPanel({
  match,
  now,
  busy,
  submit,
  feedback,
}: {
  match: RankedMatchView;
  now: number;
  busy: boolean;
  submit: (answer: RankedAnswer | null) => void;
  feedback?: RankedMatchView['lastAnswer'];
}) {
  const clock = useRef<HTMLDivElement>(null);
  const phase = match.phase;
  const phased = phase !== undefined;
  useEffect(() => {
    clock.current?.closest('.f-room-scroll')?.scrollTo({ top: 0 });
  }, [match.you.answered, phase?.startsAt]);
  const seconds = Math.max(0, Math.ceil((match.endsAt - now) / 1000));
  const countdown = Math.max(0, Math.ceil((match.startsAt - now) / 1000));
  const penalty = Math.max(0, Math.ceil(((match.blockedUntil ?? 0) - now) / 1000));
  const phaseSeconds = phase ? Math.max(0, Math.ceil((phase.endsAt - now) / 1000)) : seconds;
  const hearing = phase?.kind === 'listening' && now < phase.answerOpensAt;
  const current = match.questionIndex ?? match.you.answered;
  const phaseName =
    !phase || phase.kind === 'break'
      ? ''
      : sectionNames[phase.kind] +
        (phase.kind === 'listening' ? ' · Câu ' + phase.number + '/2' : '');
  const total = !phased ? match.total : phase?.kind === 'speed' ? undefined : 2;
  const number =
    phase?.kind === 'listening'
      ? phase.number
      : phase?.kind === 'reading'
        ? current - (match.total - 4) + 1
        : current + 1;
  const visibleQuestion =
    !phased || (phase && phaseSeconds > 0 && !hearing) ? match.question : null;
  if (phase?.kind === 'break') {
    return (
      <Paper className="f-ranked-section-summary">
        <div ref={clock} role="region" aria-label="Điểm tạm thời">
          <h2>Điểm tạm thời</h2>
          <p className="f-ranked-note">{sectionNames[phase.section]}</p>
          <div className="f-ranked-scores">
            <SectionScore
              label="Bạn"
              name={match.you.name}
              points={phase.youPoints}
              total={match.you.score}
            />
            <SectionScore
              label="Đối thủ"
              name={match.opponent.name}
              points={phase.opponentPoints}
              total={match.opponent.score}
            />
          </div>
          <p>{nextSection[phase.section]}</p>
          <time aria-label="Thời gian chuyển phần">{phaseSeconds} giây</time>
        </div>
      </Paper>
    );
  }
  return (
    <>
      <Paper className="f-ranked-match">
        <div className="f-ranked-clock" ref={clock}>
          <strong>
            {match.level}
            {phaseName && ' · ' + phaseName}
          </strong>
          <time
            aria-label={phase ? 'Thời gian phần thi' : 'Thời gian còn lại'}
            data-urgent={phaseSeconds <= 10}
          >
            {Math.floor(phaseSeconds / 60)}:{String(phaseSeconds % 60).padStart(2, '0')}
          </time>
        </div>
        <div className="f-ranked-scores">
          <Score label="Bạn" player={match.you} total={phased ? undefined : match.total} />
          <Score label="Đối thủ" player={match.opponent} total={phased ? undefined : match.total} />
        </div>
      </Paper>
      {feedback && (
        <div
          key={feedback.index}
          role="status"
          className={'f-ranked-answer-effect ' + (feedback.correct ? 'is-correct' : 'is-wrong')}
        >
          <Icon name={feedback.correct ? 'check_circle_rounded' : 'cancel_rounded'} />
          <span>{feedback.correct ? 'Chính xác · +' + feedback.points : 'Chưa đúng'}</span>
        </div>
      )}
      <Paper>
        {phase?.kind === 'listening' && <TimedAudio phase={phase} now={now} />}
        {hearing ? null : penalty > 0 && seconds > 0 ? (
          <div className="f-ranked-penalty" role="status">
            <strong>Câu tiếp theo sau {penalty} giây</strong>
            <p>Thời gian phạt do bỏ qua câu hỏi.</p>
          </div>
        ) : visibleQuestion && seconds > 0 ? (
          <AnswerForm
            key={match.id + ':' + current}
            question={visibleQuestion}
            number={number}
            total={total}
            timedListening={phase?.kind === 'listening'}
            disabled={busy}
            submit={submit}
          />
        ) : (
          <p role="status">
            {countdown > 0
              ? 'Trận bắt đầu sau ' + countdown + ' giây…'
              : seconds === 0
                ? 'Hết giờ. Đang tính kết quả…'
                : match.phaseComplete
                  ? 'Đã hoàn thành phần này. Đang chờ hết giờ…'
                  : !phased && match.you.answered === match.total
                    ? 'Đã hoàn thành. Đang chờ đối thủ…'
                    : 'Đang tải câu hỏi…'}
          </p>
        )}
      </Paper>
    </>
  );
}

function SectionScore({
  label,
  name,
  points,
  total,
}: {
  label: string;
  name: string;
  points: number;
  total: number;
}) {
  return (
    <div className="f-ranked-section-score" aria-label={label}>
      <strong>{name}</strong>
      <b>{points} điểm phần này</b>
      <span>Tổng {total} điểm</span>
    </div>
  );
}

function TimedAudio({
  phase,
  now,
}: {
  phase: Extract<RankedPhase, { kind: 'listening' }>;
  now: number;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const currentTime = useRef(now);
  currentTime.current = now;
  const [failed, setFailed] = useState(false);
  const { startsAt, answerOpensAt, audioUrl } = phase;

  function play() {
    const player = audio.current;
    if (!player || currentTime.current >= answerOpensAt) return;
    player.currentTime = Math.max(0, (currentTime.current - startsAt) / 1000);
    void player.play().then(
      () => setFailed(false),
      () => setFailed(true),
    );
  }

  useEffect(() => {
    const player = audio.current;
    play();
    const cutoff = setTimeout(
      () => player?.pause(),
      Math.max(0, answerOpensAt - currentTime.current),
    );
    return () => {
      clearTimeout(cutoff);
      player?.pause();
    };
  }, [audioUrl, startsAt, answerOpensAt]);

  return (
    <>
      <audio ref={audio} src={audioUrl} preload="auto" onError={() => setFailed(true)} />
      {now < answerOpensAt && (
        <div className="f-ranked-listening">
          <p role="status">Đáp án mở sau {Math.ceil((answerOpensAt - now) / 1000)} giây</p>
          <h2 lang="ja">{phase.prompt}</h2>
          {failed && (
            <GameButton compact icon="volume_up" onClick={play}>
              Phát âm thanh
            </GameButton>
          )}
        </div>
      )}
    </>
  );
}

const questionLabels: Record<RankedQuestion['kind'], string> = {
  'reading-kana': 'Gõ cách đọc bằng kana',
  meaning: 'Chọn nghĩa đúng',
  arrange: 'Sắp xếp câu',
  reading: 'Đọc hiểu',
  listening: 'Nghe hiểu',
};

function AnswerForm({
  question,
  number,
  total,
  timedListening = false,
  disabled,
  submit,
}: {
  question: RankedQuestion & { points: number };
  number: number;
  total?: number;
  timedListening?: boolean;
  disabled: boolean;
  submit: (answer: RankedAnswer | null) => void;
}) {
  const [kana, setKana] = useState('');
  const [order, setOrder] = useState<number[]>([]);
  const audio = useRef<HTMLAudioElement>(null);
  const composing = useRef(false);
  const [audioError, setAudioError] = useState(false);

  return (
    <div className="f-ranked-question">
      <div className="f-ranked-question-bar">
        <div>
          <p className="f-ranked-note">
            Câu {number}
            {total ? '/' + total : ''} · {questionLabels[question.kind]}
          </p>
          <strong className="f-ranked-points">+{question.points} điểm</strong>
        </div>
        {!timedListening && (
          <button
            type="button"
            className="f-ranked-skip"
            disabled={disabled}
            onClick={() => submit(null)}
          >
            Bỏ qua <span>−3 giây</span>
          </button>
        )}
      </div>
      {question.kind === 'reading' && (
        <p className="f-ranked-passage" lang="ja">
          {question.passage}
        </p>
      )}
      {question.kind === 'listening' && !timedListening && (
        <>
          <audio
            ref={audio}
            src={question.audioUrl}
            preload="auto"
            onError={() => setAudioError(true)}
          />
          <GameButton
            compact
            icon="volume_up"
            onClick={() => {
              if (audio.current) {
                audio.current.currentTime = 0;
                void audio.current.play().then(
                  () => setAudioError(false),
                  () => setAudioError(true),
                );
              }
            }}
          >
            Phát đoạn nghe
          </GameButton>
          {audioError && (
            <p className="f-error" role="alert">
              Không phát được đoạn nghe. Hãy thử lại.
            </p>
          )}
        </>
      )}
      <h2 lang={question.kind === 'arrange' ? 'vi' : 'ja'}>{question.prompt}</h2>
      {question.kind === 'reading-kana' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!disabled && !composing.current && kana.trim()) submit(kana.trim());
          }}
        >
          <input
            aria-label="Cách đọc bằng kana"
            lang="ja"
            autoComplete="off"
            maxLength={100}
            disabled={disabled}
            value={kana}
            onChange={(e) => setKana(e.target.value)}
            onCompositionStart={() => {
              composing.current = true;
            }}
            onCompositionEnd={() => {
              composing.current = false;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.nativeEvent.isComposing || composing.current))
                e.preventDefault();
            }}
          />
          <button type="submit" disabled={disabled || !kana.trim()}>
            Gửi đáp án
          </button>
        </form>
      ) : question.kind === 'arrange' ? (
        <>
          <div className="f-ranked-tokens" aria-label="Thứ tự đã chọn">
            {order.map((index) => (
              <button
                type="button"
                lang="ja"
                key={index}
                disabled={disabled}
                onClick={() => setOrder(order.filter((item) => item !== index))}
              >
                {question.tokens[index]}
              </button>
            ))}
          </div>
          <div className="f-ranked-tokens" aria-label="Các cụm từ">
            {question.tokens.map((token, index) => (
              <button
                type="button"
                lang="ja"
                key={index}
                disabled={disabled || order.includes(index)}
                onClick={() => setOrder([...order, index])}
              >
                {token}
              </button>
            ))}
          </div>
          <GameButton
            compact
            disabled={disabled || order.length !== question.tokens.length}
            onClick={() => submit(order)}
          >
            Gửi đáp án
          </GameButton>
        </>
      ) : (
        <div className="f-ranked-options">
          {question.options.map((option, index) => (
            <button
              type="button"
              key={option}
              disabled={disabled}
              lang={question.kind === 'meaning' ? 'vi' : 'ja'}
              onClick={() => submit(index)}
            >
              <span>{String.fromCharCode(65 + index)}</span>
              {option}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
