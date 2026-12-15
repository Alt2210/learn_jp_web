import { useState } from 'react';
import { api, useApp } from '../../api';

const RETRY_DELAY_MS = 2000;

type Props = { index: number } & ({ sessionId: string } | { matchId: string });

export default function AiExplain(props: Props) {
  const path =
    'matchId' in props ? '/ranked/matches/' + props.matchId : '/sessions/' + props.sessionId;
  const [text, setText] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [upgrade, setUpgrade] = useState(false);
  const email = useApp((s) => s.user?.email);
  const request = () =>
    api<{ text: string }>(path + '/explain', {
      method: 'POST',
      body: JSON.stringify({ index: props.index }),
    });
  const load = async () => {
    setBusy(true);
    setError('');
    try {
      let r;
      try {
        r = await request();
      } catch (e: any) {
        // Server or network trouble is often brief (a cold Render start, a busy AI key): retry once.
        if (e.status && e.status < 500) throw e;
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        r = await request();
      }
      setText(r.text);
    } catch (e: any) {
      setError(e.message);
      setUpgrade(e.status === 402);
    } finally {
      setBusy(false);
    }
  };
  if (text) return <p className="f-ai-explain">{text}</p>;
  if (upgrade)
    return (
      <div className="f-ai-upgrade">
        <strong>Nâng cấp gói</strong>
        <p>{error}</p>
        <img src="/assets/payment/upgrade-qr.jpg" alt="Mã QR chuyển khoản nâng cấp gói" />
        {email && (
          <p>
            Nội dung chuyển khoản: <b>{email}</b>
          </p>
        )}
      </div>
    );
  return (
    <div className="f-ai-explain-action">
      <button type="button" className="f-text-button" onClick={load} disabled={busy}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 0C13.5 8.5 15.5 10.5 24 12C15.5 13.5 13.5 15.5 12 24C10.5 15.5 8.5 13.5 0 12C8.5 10.5 10.5 8.5 12 0Z" />
        </svg>
        {busy ? 'Đang hỏi AI…' : 'Giải thích chi tiết'}
      </button>
      {error && <p className="f-ai-explain-error">{error}</p>}
    </div>
  );
}
