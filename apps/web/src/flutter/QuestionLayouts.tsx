import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { PublicQuestion } from '@learnjp/shared';
import { GameButton, Icon } from './ui';
export function VerbPrompt({ q }: { q: PublicQuestion }) {
  const form = q.form || 'masu',
    labels: Record<string, string> = {
      masu: '~ます (lịch sự)',
      te: '~て (dạng te)',
      nai: '~ない (phủ định)',
      ta: '~た (quá khứ)',
    },
    requests: Record<string, string> = {
      masu: 'Cho tôi xin dạng lịch sự của động từ này!',
      te: 'Hãy chia sang dạng te cho tôi!',
      nai: 'Tôi cần dạng phủ định của nó!',
      ta: 'Dạng quá khứ là gì nhỉ?',
    };
  return (
    <>
      <div className="f-verb-prompt">
        <span>
          <Icon name="restaurant" size={30} />
        </span>
        <section>
          <strong>{requests[form]}</strong>
          <div>
            <b>{q.baseForm}</b>
            <strong>({q.meaning})</strong>
          </div>
          <small>{labels[form]}</small>
        </section>
      </div>
      <div className="f-tip">
        <Icon name="restaurant_rounded" size={18} />
        Chọn cách chia đúng
      </div>
    </>
  );
}
export function DialoguePrompt({
  activity,
  text,
  done,
  replay,
  skip,
}: {
  activity: string;
  text: string;
  done: boolean;
  replay: () => void;
  skip: () => void;
}) {
  return (
    <>
      <div className={'f-dialogue-scene ' + (activity === 'listening' ? 'broadcast' : '')}>
        <div className="f-dialogue-avatar">
          <img src="/assets/art/rooms/aoi-guide-v1.png" alt="Cô Aoi" />
          {done && (
            <button title="Nghe lại" onClick={replay}>
              <Icon name="volume_up" size={36} />
            </button>
          )}
        </div>
        <div className="f-speech-bubble">{text || ' '}</div>
        {!done && <p>...</p>}
      </div>
      {done && (
        <p className="f-dialogue-instruction">Câu trên có nghĩa là gì? (Chọn đáp án đúng)</p>
      )}
    </>
  );
}
export function DictationPrompt({ feedback, replay }: { feedback: any; replay: () => void }) {
  return (
    <div className="f-dictation-prompt">
      <div>
        <span>
          <Icon name="school" size={30} />
        </span>
        <strong>Giáo viên đọc từ/câu. Hãy nghe kỹ và gõ lại!</strong>
      </div>
      <button
        className={
          'f-dictation-audio ' + (feedback ? (feedback.correct ? 'correct' : 'wrong') : '')
        }
        onClick={replay}
      >
        {feedback ? (
          <>
            <strong>{feedback.answer}</strong>
            <b>{feedback.correct ? '✓ Chính xác!' : '✗ Đáp án đúng'}</b>
          </>
        ) : (
          <>
            <Icon name="volume_up" size={48} />
            <b>Nhấn để nghe lại</b>
          </>
        )}
      </button>
    </div>
  );
}
export function LockerPrompt({ q }: { q: PublicQuestion }) {
  return (
    <>
      <div className="f-locker-prompt">
        <b>TÌM TỦ CÓ KÝ TỰ:</b>
        <h2>{q.text.replace(/^Tìm Kanji mang nghĩa: /, '')}</h2>
        <small>Tìm Kanji mang nghĩa này</small>
      </div>
      <div className="f-tip">
        <Icon name="search_rounded" size={18} />
        Chọn chiếc tủ có Kanji phù hợp
      </div>
    </>
  );
}
export function ReadingPaper({ q, onStart }: { q: PublicQuestion; onStart: () => void }) {
  return (
    <div className="f-reading-paper">
      <header>
        <Icon name="menu_book" size={28} />
        <strong>{q.passageTitle}</strong>
      </header>
      <div>
        <p>{q.content}</p>
      </div>
      <p>Đọc kỹ đoạn văn trên, sau đó trả lời câu hỏi!</p>
      <GameButton color="#a8ccd1" icon="quiz_rounded" onClick={onStart}>
        TRẢ LỜI CÂU HỎI
      </GameButton>
    </div>
  );
}
export function DrawingPad({
  q,
  busy,
  feedback,
  onSubmit,
}: {
  q: PublicQuestion;
  busy: boolean;
  feedback: any;
  onSubmit: (strokes: number[][][]) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    host = useRef<HTMLDivElement>(null),
    strokes = useRef<number[][][]>([]),
    [size, setSize] = useState({ w: 1, h: 1 });
  const draw = () => {
    const cv = ref.current;
    if (!cv) return;
    const c = cv.getContext('2d')!,
      w = cv.width,
      h = cv.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#fff6de';
    c.fillRect(0, 0, w, h);
    c.font = `bold ${h * 0.7}px NotoSansJP`;
    const m = c.measureText(q.kanji || '');
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#00000012';
    c.fillText(
      q.kanji || '',
      w / 2,
      h / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2,
    );
    c.strokeStyle = '#0000000d';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(w / 2, 0);
    c.lineTo(w / 2, h);
    c.moveTo(0, h / 2);
    c.lineTo(w, h / 2);
    c.stroke();
    c.strokeStyle = '#000';
    c.lineCap = 'round';
    c.lineWidth = 12;
    for (const stroke of strokes.current)
      for (let i = 1; i < stroke.length; i++) {
        c.beginPath();
        c.moveTo(stroke[i - 1][0] * w, stroke[i - 1][1] * h);
        c.lineTo(stroke[i][0] * w, stroke[i][1] * h);
        c.stroke();
      }
  };
  useEffect(() => {
    if (!host.current) return;
    const observer = new ResizeObserver(() => {
      const w = host.current!.clientWidth,
        h = host.current!.clientHeight;
      if (ref.current) {
        ref.current.width = w;
        ref.current.height = h;
      }
      setSize({ w, h });
      draw();
    });
    observer.observe(host.current);
    void document.fonts.ready.then(draw);
    return () => observer.disconnect();
  }, [q]);
  useEffect(() => {
    draw();
  }, [size, q]);
  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
      Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
    ];
  };
  return (
    <div className="f-drawing-panel">
      <div className="f-drawing-instruction">
        <h2>{q.text}</h2>
        <p>Vẽ đè lên chữ mờ bên dưới — hệ thống tự chấm điểm</p>
      </div>
      {feedback && (
        <div className={'f-feedback ' + (feedback.correct ? 'correct' : 'wrong')}>
          {feedback.correct ? '✓ Tốt lắm!' : '✗ Cần luyện thêm! -20 HP'}
        </div>
      )}
      <div className="f-drawing-surface" ref={host}>
        <canvas
          ref={ref}
          aria-label="Bảng viết Kanji"
          onPointerDown={(e) => {
            if (busy || feedback) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            strokes.current.push([point(e)]);
            draw();
          }}
          onPointerMove={(e) => {
            if (busy || feedback || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            strokes.current.at(-1)!.push(point(e));
            draw();
          }}
        />
      </div>
      <div className="f-drawing-actions">
        <GameButton
          compact
          color="#f0cc7b"
          icon="restart_alt_rounded"
          disabled={busy || !!feedback}
          onClick={() => {
            strokes.current = [];
            draw();
          }}
        >
          XÓA
        </GameButton>
        <GameButton
          compact
          color="#b8d19b"
          icon="check_rounded"
          disabled={busy || !!feedback}
          onClick={() => onSubmit(structuredClone(strokes.current))}
        >
          {busy ? 'ĐANG CHẤM…' : 'HOÀN THÀNH'}
        </GameButton>
      </div>
    </div>
  );
}
