import { useEffect, useRef, useState } from 'react';
import {
  rankForElo,
  type RankedAnswer,
  type RankedMatchView,
  type RankedQuestion,
  type RankedScore,
  type RankedStatus,
} from '@learnjp/shared';
import { api } from '../../api';
import { GameButton, Icon, Paper, Room } from '../ui';
import { RankedLeaderboardDialog, RankedRules, rankIcon } from './RankedInfo';
import './ranked.css';

export default function Ranked({ back }: { back: () => void }) {
  const [status, setStatus] = useState<RankedStatus>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [details, setDetails] = useState<'rules' | 'leaderboard' | null>(null);
  const snapshot = useRef<RankedStatus | undefined>(undefined);
  const offset = useRef(0);
  const action = useRef(false);
  const poll = useRef<Promise<void> | null>(null);

  function apply(next: RankedStatus) {
    offset.current = next.serverTime - Date.now();
    snapshot.current = next;
    setStatus(next);
    setNow(next.serverTime);
    if (next.match && !next.match.result) setDetails(null);
  }

  useEffect(() => {
    const controller = new AbortController();
    let nextPoll: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (!action.current) {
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
            if (!controller.signal.aborted) setError(error.message);
          });
        await poll.current;
      }
      const blockedUntil = snapshot.current?.match?.blockedUntil;
      const remaining = blockedUntil ? blockedUntil - Date.now() - offset.current : 0;
      if (!controller.signal.aborted)
        nextPoll = setTimeout(tick, remaining > 0 ? Math.min(1300, remaining + 25) : 1300);
    };
    void tick();
    const clock = setInterval(() => setNow(Date.now() + offset.current), 200);
    return () => {
      controller.abort();
      clearTimeout(nextPoll);
      clearInterval(clock);
    };
  }, []);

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
  return (
    <Room
      title="Đấu xếp hạng"
      scene="office"
      back={() => void leave()}
      width={760}
      actions={
        !playing && (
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
        <MatchPanel
          match={match}
          now={now}
          busy={busy}
          submit={(answer) =>
            void send('/ranked/matches/' + match.id + '/answers', {
              method: 'POST',
              body: JSON.stringify({ index: match.you.answered, answer }),
            })
          }
        />
      ) : (
        <Paper className="f-ranked-lobby">
          <img className="f-ranked-badge" src={rankIcon(rankForElo(status.elo).icon)} alt="" />
          <h2>{rankForElo(status.elo).title}</h2>
          <p>
            <strong>{status.elo} Elo</strong> · Độ khó {rankForElo(status.elo).level}
          </p>
          {match?.result && <Result match={match} />}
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
                {match?.result ? 'Tìm trận mới' : 'Tìm trận'}
              </GameButton>
            )}
            <GameButton
              color="#efcc98"
              icon="leaderboard_rounded"
              onClick={() => setDetails('leaderboard')}
            >
              Bảng xếp hạng
            </GameButton>
          </div>
        </Paper>
      )}
      {details === 'rules' && <RankedRules close={() => setDetails(null)} />}
      {details === 'leaderboard' && <RankedLeaderboardDialog close={() => setDetails(null)} />}
    </Room>
  );
}

function Score({ player, total, label }: { player: RankedScore; total: number; label: string }) {
  return (
    <div className="f-ranked-score" aria-label={label}>
      <img src={rankIcon(rankForElo(player.elo).icon)} alt="" />
      <div>
        <strong>{player.name}</strong>
        <span>
          {player.answered}/{total} câu
        </span>
      </div>
      <b>{player.score}</b>
    </div>
  );
}

function Result({ match }: { match: RankedMatchView }) {
  const result = match.result!;
  const label = { win: 'Chiến thắng', loss: 'Thua trận', draw: 'Hòa' }[result.outcome];
  return (
    <section className="f-ranked-result" aria-label="Kết quả trận">
      <h3>
        {label} · {result.eloChange > 0 ? '+' : ''}
        {result.eloChange} Elo
      </h3>
      <Score label="Bạn" player={match.you} total={match.total} />
      <Score label="Đối thủ" player={match.opponent} total={match.total} />
    </section>
  );
}

function MatchPanel({
  match,
  now,
  busy,
  submit,
}: {
  match: RankedMatchView;
  now: number;
  busy: boolean;
  submit: (answer: RankedAnswer | null) => void;
}) {
  const clock = useRef<HTMLDivElement>(null);
  useEffect(() => {
    clock.current?.closest('.f-room-scroll')?.scrollTo({ top: 0 });
  }, [match.you.answered]);
  const seconds = Math.max(0, Math.ceil((match.endsAt - now) / 1000));
  const countdown = Math.max(0, Math.ceil((match.startsAt - now) / 1000));
  const penalty = Math.max(0, Math.ceil(((match.blockedUntil ?? 0) - now) / 1000));
  return (
    <>
      <Paper className="f-ranked-match">
        <div className="f-ranked-clock" ref={clock}>
          <strong>{match.level}</strong>
          <time aria-label="Thời gian còn lại" data-urgent={seconds <= 15}>
            {Math.floor(Math.min(seconds, 120) / 60)}:
            {String(Math.min(seconds, 120) % 60).padStart(2, '0')}
          </time>
        </div>
        <div className="f-ranked-scores">
          <Score label="Bạn" player={match.you} total={match.total} />
          <Score label="Đối thủ" player={match.opponent} total={match.total} />
        </div>
      </Paper>
      <Paper>
        {penalty > 0 && seconds > 0 ? (
          <div className="f-ranked-penalty" role="status">
            <strong>Câu tiếp theo sau {penalty} giây</strong>
            <p>Thời gian phạt do bỏ qua câu hỏi.</p>
          </div>
        ) : match.question && seconds > 0 ? (
          <AnswerForm
            key={match.id + ':' + match.you.answered}
            question={match.question}
            number={match.you.answered + 1}
            total={match.total}
            disabled={busy}
            submit={submit}
          />
        ) : (
          <p role="status">
            {countdown > 0
              ? 'Trận bắt đầu sau ' + countdown + ' giây…'
              : match.you.answered === match.total && seconds > 0
                ? 'Đã hoàn thành. Đang chờ đối thủ…'
                : seconds === 0
                  ? 'Hết giờ. Đang tính kết quả…'
                  : 'Đang tải câu hỏi…'}
          </p>
        )}
      </Paper>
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
  disabled,
  submit,
}: {
  question: RankedQuestion & { points: number };
  number: number;
  total: number;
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
            Câu {number}/{total} · {questionLabels[question.kind]}
          </p>
          <strong className="f-ranked-points">+{question.points} điểm</strong>
        </div>
        <button
          type="button"
          className="f-ranked-skip"
          disabled={disabled}
          onClick={() => submit(null)}
        >
          Bỏ qua <span>−3 giây</span>
        </button>
      </div>
      {question.kind === 'reading' && (
        <p className="f-ranked-passage" lang="ja">
          {question.passage}
        </p>
      )}
      {question.kind === 'listening' && (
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
