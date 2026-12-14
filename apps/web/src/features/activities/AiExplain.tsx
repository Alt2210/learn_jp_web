import { useState } from 'react';
import { api } from '../../api';

const RETRY_DELAY_MS = 2000;

/** Asks the server for an AI explanation of one wrong answer in a game session. */
export default function AiExplain({ sessionId, index }: { sessionId: string; index: number }) {
  const [text, setText] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const request = () =>
    api<{ text: string }>('/sessions/' + sessionId + '/explain', {
      method: 'POST',
      body: JSON.stringify({ index }),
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
    } finally {
      setBusy(false);
    }
  };
  if (text) return <p className="f-ai-explain">{text}</p>;
  return (
    <div className="f-ai-explain-action">
      <button className="f-text-button" onClick={load} disabled={busy}>
        {busy ? 'Đang hỏi AI…' : '🤖 Giải thích chi tiết'}
      </button>
      {error && <p className="f-ai-explain-error">{error}</p>}
    </div>
  );
}
