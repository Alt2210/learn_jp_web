import { useEffect, useState } from 'react';
import type { RankedAnswer, RankedQuestion, RankedReviewItem } from '@learnjp/shared';
import { api } from '../api';
import { GameButton, Paper } from '../components/ui';
import AiExplain from '../features/activities/AiExplain';

const sections: Record<RankedQuestion['kind'], string> = {
  'reading-kana': 'Cách đọc Kanji',
  arrange: 'Sắp xếp câu',
  meaning: 'Từ vựng và ngữ pháp',
  reading: 'Đọc hiểu',
  listening: 'Nghe hiểu',
};

function answerText(question: RankedQuestion, answer: RankedAnswer): string {
  if (question.kind === 'arrange' && Array.isArray(answer))
    return answer.map((index) => question.tokens[index] ?? '?').join(' ');
  if ('options' in question && typeof answer === 'number' && question.options[answer] !== undefined)
    return question.options[answer];
  return String(answer);
}

function ReviewCard({ item, matchId }: { item: RankedReviewItem; matchId: string }) {
  const { number, question, submitted, expected, correct, points } = item;
  const options = 'options' in question ? question.options : null;
  const selectedOption =
    options && typeof submitted === 'number' && options[submitted] !== undefined;
  return (
    <article className="f-paper f-ranked-review-card">
      <header>
        <span>
          Câu {number} · {sections[question.kind]}
        </span>
        {correct === null ? (
          <strong className="f-ranked-note">Chưa có đáp án của bạn</strong>
        ) : (
          <strong className={correct ? 'f-review-correct' : 'f-review-wrong'}>
            {correct ? 'Đúng' : 'Sai'} · {correct ? points : 0}/{points} điểm
          </strong>
        )}
      </header>
      {question.kind === 'reading' && (
        <p className="f-ranked-passage" lang="ja">
          {question.passage}
        </p>
      )}
      {question.kind === 'listening' && (
        <audio
          controls
          preload="none"
          src={question.audioUrl}
          aria-label={'Đoạn nghe câu ' + number}
        />
      )}
      <h2 lang={question.kind === 'arrange' ? 'vi' : 'ja'}>{question.prompt}</h2>
      {question.kind === 'arrange' && <p lang="ja">{question.tokens.join(' / ')}</p>}
      {options ? (
        <>
          <ol
            className="f-ranked-review-options"
            type="A"
            lang={question.kind === 'meaning' ? 'vi' : 'ja'}
          >
            {options.map((option, index) => (
              <li key={index}>
                {option}
                {index === expected && (
                  <small className="f-review-correct" lang="vi">
                    Đáp án đúng
                  </small>
                )}
                {index === submitted && (
                  <small className={correct ? 'f-review-correct' : 'f-review-wrong'} lang="vi">
                    Bạn chọn
                  </small>
                )}
              </li>
            ))}
          </ol>
          {submitted !== null && !selectedOption && (
            <p>
              Bạn trả lời: <strong>{answerText(question, submitted)}</strong>
            </p>
          )}
        </>
      ) : (
        <dl className="f-ranked-review-answers">
          {submitted !== null && (
            <>
              <dt>Bạn trả lời</dt>
              <dd lang="ja">{answerText(question, submitted)}</dd>
            </>
          )}
          <dt>Đáp án đúng</dt>
          <dd lang="ja" className="f-review-correct">
            {answerText(question, expected)}
          </dd>
        </dl>
      )}
      {!correct && <AiExplain matchId={matchId} index={item.index} />}
    </article>
  );
}

export default function RankedReview({ id, backToLobby }: { id: string; backToLobby: () => void }) {
  const [items, setItems] = useState<RankedReviewItem[]>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api<RankedReviewItem[]>('/ranked/matches/' + id + '/review', { signal: controller.signal })
      .then((answers) => {
        if (!controller.signal.aborted) setItems(answers);
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [id, attempt]);

  const correct = items?.filter((item) => item.correct === true).length ?? 0;
  const incorrect = items?.filter((item) => item.correct === false).length ?? 0;
  return (
    <>
      <Paper className="f-ranked-review-summary">
        <GameButton compact color="#efcc98" onClick={backToLobby}>
          Quay lại sảnh
        </GameButton>
        {items && items.length > 0 && (
          <strong>
            {correct} câu đúng · {incorrect} câu sai · {items.length - correct - incorrect} câu chưa
            có đáp án của bạn
          </strong>
        )}
        {error ? (
          <div>
            <p role="alert" className="f-error">
              {error}
            </p>
            <GameButton
              compact
              onClick={() => {
                setError('');
                setAttempt((value) => value + 1);
              }}
            >
              Thử lại
            </GameButton>
          </div>
        ) : !items ? (
          <p role="status">Đang tải bài làm…</p>
        ) : !items.length ? (
          <p>Trận này chưa có đề thi để xem lại.</p>
        ) : null}
      </Paper>
      {items?.map((item) => (
        <ReviewCard key={item.index} item={item} matchId={id} />
      ))}
    </>
  );
}
