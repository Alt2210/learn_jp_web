import { useState } from 'react';
import { Dialog } from '../../components/ui';

// Mirrors _LearningLessonEditorDialog: edit the first example/question,
// preserving all later entries and the first example's character cards.
export default function LessonEditor({
  lesson,
  save,
  close,
  busy,
}: {
  lesson: any;
  save: (value: any) => void;
  close: () => void;
  busy: boolean;
}) {
  const [form, setForm] = useState(() => ({
    title: lesson.title || '',
    goal: lesson.goal || '',
    note: lesson.note || '',
    japanese: lesson.examples[0]?.japanese || '',
    reading: lesson.examples[0]?.reading || '',
    meaning: lesson.examples[0]?.meaning || '',
    passage: lesson.passage || '',
    prompt: lesson.questions[0]?.prompt || '',
    options: lesson.questions[0]?.options.join('\n') || 'Đáp án A\nĐáp án B\nĐáp án C\nĐáp án D',
    correctIndex: String((lesson.questions[0]?.correctIndex ?? 0) + 1),
    explanation: lesson.questions[0]?.explanation || '',
    isListening: !!lesson.isListening,
  }));
  const [error, setError] = useState('');
  const field = (key: keyof typeof form, label: string, rows = 1) => (
    <label>
      {label}
      {rows > 1 ? (
        <textarea
          required
          rows={rows}
          value={String(form[key])}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        />
      ) : (
        <input
          required
          value={String(form[key])}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        />
      )}
    </label>
  );
  return (
    <Dialog title={lesson.title ? 'Sửa bài học' : 'Thêm bài học'} onClose={close}>
      <form
        className="f-form"
        onSubmit={(e) => {
          e.preventDefault();
          const options = form.options
              .split('\n')
              .map((x: string) => x.trim())
              .filter(Boolean),
            correctIndex = Number(form.correctIndex);
          if (
            options.length < 2 ||
            !Number.isInteger(correctIndex) ||
            correctIndex < 1 ||
            correctIndex > options.length
          ) {
            setError('Nhập ít nhất 2 lựa chọn và số thứ tự đáp án đúng hợp lệ.');
            return;
          }
          save({
            ...lesson,
            title: form.title.trim(),
            goal: form.goal.trim(),
            note: form.note.trim(),
            passage: form.passage.trim() || null,
            isListening: form.isListening,
            examples: [
              {
                japanese: form.japanese.trim(),
                reading: form.reading.trim(),
                meaning: form.meaning.trim(),
                characters: lesson.examples[0]?.characters || [],
              },
              ...lesson.examples.slice(1),
            ],
            questions: [
              {
                prompt: form.prompt.trim(),
                options,
                correctIndex: correctIndex - 1,
                explanation: form.explanation.trim(),
                audioText: form.isListening ? form.japanese.trim() : null,
              },
              ...lesson.questions.slice(1),
            ],
          });
        }}
      >
        {field('title', 'Tên bài học')}
        {field('goal', 'Mục tiêu bài học', 2)}
        {field('note', 'Nội dung hướng dẫn', 3)}
        <h3>Ví dụ minh họa</h3>
        {field('japanese', 'Tiếng Nhật')}
        {field('reading', 'Cách đọc')}
        {field('meaning', 'Nghĩa tiếng Việt')}
        {field('passage', 'Đoạn văn (không bắt buộc)', 2)}
        <h3>Câu luyện tập đầu tiên</h3>
        {field('prompt', 'Nội dung câu hỏi', 2)}
        {field('options', 'Các lựa chọn (mỗi dòng một đáp án)', 3)}
        {field('correctIndex', 'Số thứ tự đáp án đúng (bắt đầu từ 1)')}
        {field('explanation', 'Giải thích đáp án', 2)}
        <label className="f-switch">
          Bài luyện nghe
          <input
            type="checkbox"
            checked={form.isListening}
            onChange={(e) => setForm({ ...form, isListening: e.target.checked })}
          />
        </label>
        {error && (
          <p className="f-error" role="alert">
            {error}
          </p>
        )}
        <div className="f-actions">
          <button type="button" className="f-text-button" onClick={close}>
            Hủy
          </button>
          <button disabled={busy} className="f-submit">
            Lưu bài học
          </button>
        </div>
      </form>
    </Dialog>
  );
}
