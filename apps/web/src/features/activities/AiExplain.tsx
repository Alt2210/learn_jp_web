import { useState } from 'react';
import { api } from '../../api';

/** Asks the server for an AI explanation of one wrong answer in a game session. */
export default function AiExplain({ sessionId, index }: { sessionId: string; index: number }) {
  const [text, setText] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const load = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await api<{ text: string }>('/sessions/' + sessionId + '/explain', {
        method: 'POST',
        body: JSON.stringify({ index }),
      });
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
