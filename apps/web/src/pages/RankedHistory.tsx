import { useEffect, useState } from 'react';
import type { RankedHistoryEntry } from '@learnjp/shared';
import { api } from '../api';
import { GameButton, Paper } from '../components/ui';

const timeFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
});
const outcome = { win: 'Thắng', loss: 'Thua', draw: 'Hòa' };

export default function RankedHistory({ openReview }: { openReview: (id: string) => void }) {
  const [entries, setEntries] = useState<RankedHistoryEntry[]>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<RankedHistoryEntry[]>('/ranked/history', { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setEntries(result);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [retry]);

  if (error)
    return (
      <Paper>
        <p role="alert" className="f-error">
          {error}
        </p>
        <GameButton
          compact
          onClick={() => {
            setError('');
            setRetry((value) => value + 1);
          }}
        >
          Thử lại
        </GameButton>
      </Paper>
    );
  if (!entries)
    return (
      <Paper>
        <p role="status">Đang tải lịch sử đấu…</p>
      </Paper>
    );
  if (!entries.length)
    return (
      <Paper>
        <p>Bạn chưa có trận nào đã kết thúc.</p>
      </Paper>
    );

  return (
    <div className="f-ranked-history">
      {entries.map((entry) => (
        <Paper key={entry.id} className="f-ranked-history-row">
          <div className="f-ranked-history-heading">
            <div>
              <strong>
                {outcome[entry.result.outcome]} · {entry.opponent}
              </strong>
              <p className="f-ranked-note">
                {entry.level} · {timeFormat.format(entry.endedAt)}
              </p>
            </div>
            <b>
              {entry.score} – {entry.opponentScore}
            </b>
          </div>
          <p>
            Elo {entry.eloBefore} → {entry.eloBefore + entry.result.eloChange} (
            {entry.result.eloChange > 0 ? '+' : ''}
            {entry.result.eloChange})
          </p>
          {entry.sections && (
            <dl className="f-ranked-history-points" aria-label="Điểm mỗi phần của bạn và đối thủ">
              {(
                [
                  ['speed', 'Kanji, từ vựng, ngữ pháp'],
                  ['reading', 'Đọc hiểu'],
                  ['listening', 'Nghe hiểu'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>
                    {entry.sections?.[key]}
                    {entry.opponentSections ? ' – ' + entry.opponentSections[key] : ''}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <GameButton compact icon="assignment_rounded" onClick={() => openReview(entry.id)}>
            Xem lại đề
          </GameButton>
        </Paper>
      ))}
    </div>
  );
}
