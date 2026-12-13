import { useEffect, useState } from 'react';
import { api, logout } from '../../api';
import { Room, Paper, Dialog, GameButton, Icon } from '../../components/ui';
import LessonEditor from './LessonEditor';
const types: Record<string, string> = {
  multipleChoice: 'Trắc nghiệm',
  listening: 'Nghe',
  grammarArrange: 'Sắp xếp câu',
  fillInBlank: 'Điền từ',
  kanjiWriting: 'Viết Kanji',
  verbConjugation: 'Chia động từ',
  readingPassage: 'Đọc hiểu',
};
export default function Admin({ back }: { back: () => void }) {
  const [tab, setTab] = useState(0),
    [questions, setQuestions] = useState<any[]>([]),
    [tickets, setTickets] = useState<any[]>([]),
    [catalog, setCatalog] = useState<any>(),
    [filter, setFilter] = useState(''),
    [type, setType] = useState(''),
    [edit, setEdit] = useState<any>(),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const load = async () => {
    try {
      const [q, t, c] = await Promise.all([
        api('/admin/questions'),
        api('/admin/tickets'),
        api('/admin/catalog'),
      ]);
      setQuestions(q.filter((x: any) => x.active));
      setTickets(t);
      setCatalog(c);
    } catch (e: any) {
      setError(e.message);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const run = async (fn: () => Promise<any>) => {
    setBusy(true);
    try {
      await fn();
      setEdit(undefined);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const saveCatalog = (units: any[]) =>
    run(() =>
      api('/admin/catalog', {
        method: 'PUT',
        body: JSON.stringify({ version: catalog.version, units }),
      }),
    );
  return (
    <Room
      title="QUẢN TRỊ"
      back={back}
      scene="office"
      width={1280}
      actions={
        <button title="Đăng xuất" onClick={() => void logout()}>
          <Icon name="logout" />
        </button>
      }
      tabs={
        <nav className="f-admin-tabs">
          {[
            ['quiz_outlined', 'CÂU HỎI'],
            ['support_agent', 'HỖ TRỢ'],
            ['route_outlined', 'LỘ TRÌNH'],
          ].map(([icon, t], i) => (
            <button
              key={t}
              className={tab === i ? 'selected' : ''}
              onClick={() => {
                setTab(i);
                setError('');
              }}
            >
              <Icon name={icon} size={18} />
              {t}
            </button>
          ))}
        </nav>
      }
    >
      {error && (
        <p role="alert" className="f-error">
          {error}
        </p>
      )}
      {tab === 0 ? (
        <>
          <Paper className="f-admin-banner">
            <Icon name="quiz_outlined" size={36} />
            <section>
              <small>NGÂN HÀNG HỌC TẬP</small>
              <h2>Quản lý câu hỏi</h2>
              <p>Theo dõi nội dung đang có và tự động bổ sung bộ câu hỏi N5 mẫu còn thiếu.</p>
            </section>
            <strong>
              {questions.length}
              <small>CÂU HỎI</small>
            </strong>
          </Paper>
          <button
            className="f-submit f-wide"
            onClick={() =>
              setEdit({
                kind: 'question',
                data: {
                  id: 'custom_' + crypto.randomUUID(),
                  type: 'multipleChoice',
                  text: '',
                  options: ['', '', '', ''],
                  correctOptionIndex: 0,
                  skillCategory: 'goi',
                  difficultyLevel: 1,
                  version: 1,
                },
              })
            }
          >
            <Icon name="add" size={18} /> THÊM CÂU HỎI
          </button>
          <label className="f-admin-search">
            <Icon name="search" />
            <input
              aria-label="Tìm câu hỏi"
              placeholder="Tìm theo nội dung câu hỏi…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </label>
          <div className="f-chips">
            <button className={!type ? 'selected' : ''} onClick={() => setType('')}>
              Tất cả ({questions.length})
            </button>
            {Object.entries(types).map(([id, label]) => (
              <button
                key={id}
                className={type === id ? 'selected' : ''}
                onClick={() => setType(id)}
              >
                {label} ({questions.filter((q) => q.data.type === id).length})
              </button>
            ))}
          </div>
          {questions
            .filter(
              (q) =>
                (!type || q.data.type === type) &&
                q.data.text.toLowerCase().includes(filter.trim().toLowerCase()),
            )
            .map((q) => (
              <Paper key={q._id}>
                <div className="f-admin-row">
                  <Icon name="quiz_outlined" />
                  <section>
                    <small>
                      {types[q.data.type]} · {q.data.skillCategory.toUpperCase()} · Độ khó{' '}
                      {q.data.difficultyLevel}
                    </small>
                    <h3>{q.data.text}</h3>
                  </section>
                  <button
                    title="Xóa câu hỏi"
                    onClick={() => setEdit({ kind: 'delete', data: q.data })}
                  >
                    <Icon name="delete_outline" />
                  </button>
                </div>
              </Paper>
            ))}
        </>
      ) : tab === 1 ? (
        <>
          <Paper>
            <h2>Yêu cầu hỗ trợ</h2>
            <p>Theo dõi và trả lời phản hồi của người học.</p>
          </Paper>
          {tickets.map((t) => (
            <button
              key={t._id}
              className="f-catalog"
              onClick={() => setEdit({ kind: 'ticket', data: t })}
            >
              <Icon name="mail" />
              <section>
                <strong>{t.title}</strong>
                <p>{t.body}</p>
                <small>{t.status === 'answered' ? 'Đã phản hồi' : 'Chờ phản hồi'}</small>
              </section>
              <Icon name="chevron_right" />
            </button>
          ))}
        </>
      ) : catalog ? (
        <>
          <Paper>
            <h2>Quản lý lộ trình N5</h2>
            <p>Cập nhật các chặng học, bài học và nội dung luyện tập.</p>
            <GameButton
              compact
              icon="add"
              onClick={() =>
                setEdit({
                  kind: 'unit',
                  data: { title: '', lessons: [] },
                  index: catalog.units.length,
                })
              }
            >
              THÊM CHẶNG
            </GameButton>
          </Paper>
          {catalog.units.map((u: any, i: number) => (
            <Paper key={i}>
              <div className="f-admin-row">
                <h2>{u.title}</h2>
                <button
                  title="Sửa tên chặng"
                  onClick={() => setEdit({ kind: 'unit', data: u, index: i })}
                >
                  <Icon name="edit_outlined" />
                </button>
                <button
                  title="Xóa chặng"
                  onClick={() =>
                    catalog.units.length <= 1
                      ? setError('Lộ trình phải còn ít nhất một chặng.')
                      : setEdit({ kind: 'deleteUnit', index: i, data: u })
                  }
                >
                  <Icon name="delete_outline" />
                </button>
              </div>
              {u.lessons.map((l: any, j: number) => (
                <div key={l.id} className="f-admin-row">
                  <section>
                    <strong>{l.title}</strong>
                    <p>{l.goal}</p>
                    <small>{l.questions.length} câu luyện tập</small>
                  </section>
                  <button
                    title="Sửa bài học"
                    onClick={() => setEdit({ kind: 'lesson', data: l, index: i, lesson: j })}
                  >
                    <Icon name="edit_outlined" />
                  </button>
                  <button
                    title="Xóa bài học"
                    onClick={() => setEdit({ kind: 'deleteLesson', index: i, lesson: j, data: l })}
                  >
                    <Icon name="delete_outline" />
                  </button>
                </div>
              ))}
              <button
                className="f-outline"
                onClick={() =>
                  setEdit({
                    kind: 'lesson',
                    index: i,
                    lesson: u.lessons.length,
                    data: {
                      id: 'n5_custom_' + crypto.randomUUID(),
                      title: '',
                      goal: '',
                      note: '',
                      examples: [],
                      questions: [],
                    },
                  })
                }
              >
                THÊM BÀI HỌC
              </button>
            </Paper>
          ))}
        </>
      ) : (
        <p>Đang tải…</p>
      )}
      {edit?.kind === 'question' && (
        <QuestionEditor
          data={edit.data}
          close={() => setEdit(undefined)}
          busy={busy}
          save={(data) =>
            void run(() =>
              api('/admin/questions/' + data.id, { method: 'PUT', body: JSON.stringify(data) }),
            )
          }
        />
      )}
      {edit?.kind === 'delete' && (
        <Dialog title="Xóa câu hỏi?" onClose={() => setEdit(undefined)}>
          <p>{edit.data.text}</p>
          <GameButton
            disabled={busy}
            color="#dba080"
            onClick={() =>
              void run(() => api('/admin/questions/' + edit.data.id, { method: 'DELETE' }))
            }
          >
            XÓA
          </GameButton>
        </Dialog>
      )}
      {edit?.kind === 'ticket' && (
        <TicketEditor
          ticket={edit.data}
          close={() => setEdit(undefined)}
          busy={busy}
          save={(response) =>
            void run(() =>
              api('/admin/tickets/' + edit.data._id, {
                method: 'PUT',
                body: JSON.stringify({ response, version: edit.data.responseVersion }),
              }),
            )
          }
        />
      )}
      {edit?.kind === 'unit' && (
        <Dialog title="Tên chặng học" onClose={() => setEdit(undefined)}>
          <form
            className="f-form"
            onSubmit={(e) => {
              e.preventDefault();
              const title = String(new FormData(e.currentTarget).get('title'));
              const units = structuredClone(catalog.units);
              units[edit.index] = { ...edit.data, title };
              void saveCatalog(units);
            }}
          >
            <input
              aria-label="Tên chặng học"
              name="title"
              defaultValue={edit.data.title}
              required
            />
            <button className="f-submit" disabled={busy}>
              LƯU
            </button>
          </form>
        </Dialog>
      )}
      {edit?.kind === 'lesson' && (
        <LessonEditor
          lesson={edit.data}
          busy={busy}
          close={() => setEdit(undefined)}
          save={(lesson) => {
            const units = structuredClone(catalog.units);
            units[edit.index].lessons[edit.lesson] = lesson;
            void saveCatalog(units);
          }}
        />
      )}
      {edit?.kind === 'deleteLesson' && (
        <Dialog title="Xóa bài học?" onClose={() => setEdit(undefined)}>
          <p>{edit.data.title}</p>
          <GameButton
            color="#dba080"
            disabled={busy}
            onClick={() => {
              const units = structuredClone(catalog.units);
              units[edit.index].lessons.splice(edit.lesson, 1);
              void saveCatalog(units);
            }}
          >
            Xóa
          </GameButton>
        </Dialog>
      )}
      {edit?.kind === 'deleteUnit' && (
        <Dialog title="Xóa chặng học?" onClose={() => setEdit(undefined)}>
          <p>
            Chặng "{edit.data.title}" và {edit.data.lessons.length} bài học sẽ bị xóa.
          </p>
          <button className="f-text-button" onClick={() => setEdit(undefined)}>
            Hủy
          </button>
          <button
            className="f-submit"
            disabled={busy}
            onClick={() => {
              const units = structuredClone(catalog.units);
              units.splice(edit.index, 1);
              void saveCatalog(units);
            }}
          >
            Xóa
          </button>
        </Dialog>
      )}
    </Room>
  );
}
function TicketEditor({
  ticket,
  save,
  close,
  busy,
}: {
  ticket: any;
  save: (v: string) => void;
  close: () => void;
  busy: boolean;
}) {
  const [response, setResponse] = useState(ticket.response || '');
  return (
    <Dialog title={ticket.title} onClose={close}>
      <p>{ticket.body}</p>
      {ticket.attachments?.map((a: any) => (
        <p key={a.id}>
          <a href={'/api/support/' + ticket._id + '/files/' + a.id}>{a.name}</a>
        </p>
      ))}
      <form
        className="f-form"
        onSubmit={(e) => {
          e.preventDefault();
          save(response);
        }}
      >
        <label>
          Phản hồi
          <textarea
            required
            rows={6}
            value={response}
            onChange={(e) => setResponse(e.target.value)}
          />
        </label>
        <button className="f-submit" disabled={busy}>
          GỬI PHẢN HỒI
        </button>
      </form>
    </Dialog>
  );
}
function QuestionEditor({
  data,
  save,
  close,
  busy,
}: {
  data: any;
  save: (v: any) => void;
  close: () => void;
  busy: boolean;
}) {
  const [q, setQ] = useState({
      ...data,
      options: data.options?.join('\n') || '',
      jumbledWords: data.jumbledWords?.join(', ') || '',
      correctOrder: data.correctOrder?.join(', ') || '',
      forms: Object.entries(data.forms || {})
        .map(([k, v]) => k + '=' + v)
        .join('\n'),
      correctOptionIndex: (data.correctOptionIndex ?? 0) + 1,
    }),
    [error, setError] = useState('');
  const set = (key: string, v: any) => setQ((s: any) => ({ ...s, [key]: v }));
  const field = (label: string, key: string, rows = 1, required = true) => (
    <label key={key}>
      {label}
      {rows > 1 ? (
        <textarea
          required={required}
          rows={rows}
          value={q[key] || ''}
          onChange={(e) => set(key, e.target.value)}
        />
      ) : (
        <input
          required={required}
          value={q[key] ?? ''}
          onChange={(e) => set(key, e.target.value)}
        />
      )}
    </label>
  );
  return (
    <Dialog title={data.text ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi'} onClose={close}>
      <form
        className="f-form"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            const value: any = {
              ...q,
              difficultyLevel: Number(q.difficultyLevel),
              correctOptionIndex: Number(q.correctOptionIndex) - 1,
              options: q.options
                .split('\n')
                .map((v: string) => v.trim())
                .filter(Boolean),
              jumbledWords: q.jumbledWords
                .split(',')
                .map((v: string) => v.trim())
                .filter(Boolean),
              correctOrder: q.correctOrder
                .split(',')
                .map((v: string) => v.trim())
                .filter(Boolean),
              forms: Object.fromEntries(
                q.forms
                  .split('\n')
                  .filter(Boolean)
                  .map((v: string) => {
                    const i = v.indexOf('=');
                    if (i < 1 || i === v.length - 1)
                      throw Error('Các dạng chia cần nhập theo dạng key=đáp án.');
                    return [v.slice(0, i).trim(), v.slice(i + 1).trim()];
                  }),
              ),
            };
            if (q.type === 'readingPassage')
              value.questions = [
                {
                  ...value,
                  id: value.id + '.0',
                  type: 'multipleChoice',
                  skillCategory: 'dokkai',
                  content: undefined,
                  questions: undefined,
                },
              ];
            if (!['multipleChoice', 'fillInBlank', 'readingPassage'].includes(q.type)) {
              delete value.options;
              delete value.correctOptionIndex;
            }
            if (q.type !== 'grammarArrange') {
              delete value.jumbledWords;
              delete value.correctOrder;
            }
            if (q.type !== 'verbConjugation') delete value.forms;
            save(value);
          } catch (e: any) {
            setError(e.message);
          }
        }}
      >
        <label>
          Loại câu hỏi
          <select
            value={q.type}
            onChange={(e) => {
              set('type', e.target.value);
              set(
                'skillCategory',
                (
                  {
                    multipleChoice: 'goi',
                    listening: 'choukai',
                    grammarArrange: 'bunpou',
                    fillInBlank: 'bunpou',
                    kanjiWriting: 'kanji',
                    verbConjugation: 'bunpou',
                    readingPassage: 'dokkai',
                  } as any
                )[e.target.value],
              );
            }}
          >
            {Object.entries(types).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kỹ năng
          <select value={q.skillCategory} onChange={(e) => set('skillCategory', e.target.value)}>
            {['goi', 'bunpou', 'kanji', 'choukai', 'dokkai', 'general'].map((k) => (
              <option key={k} value={k}>
                {k.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        {field('Nội dung / câu hỏi', 'text', 3)}
        {q.type === 'readingPassage' && field('Đoạn văn', 'content', 5)}
        {q.type === 'fillInBlank' && field('Câu có chỗ trống (dùng ___)', 'sentenceWithBlank')}
        {['multipleChoice', 'fillInBlank', 'readingPassage'].includes(q.type) && (
          <>
            {field('Các lựa chọn (mỗi dòng một đáp án)', 'options', 4)}
            {field('Số thứ tự đáp án đúng (bắt đầu từ 1)', 'correctOptionIndex')}
          </>
        )}
        {q.type === 'listening' && field('Đáp án cần nghe/nhập', 'expectedText')}
        {q.type === 'kanjiWriting' && field('Kanji đáp án', 'kanji')}
        {q.type === 'grammarArrange' && (
          <>
            {field('Các từ bị xáo trộn (cách nhau bằng dấu phẩy)', 'jumbledWords')}
            {field('Thứ tự đúng (cách nhau bằng dấu phẩy)', 'correctOrder')}
          </>
        )}
        {q.type === 'verbConjugation' && (
          <>
            {field('Thân động từ', 'stem')}
            {field('Thể từ điển', 'baseForm')}
            {field('Các dạng chia (mỗi dòng dạng=đáp án, ví dụ masu=たべます)', 'forms', 4)}
          </>
        )}
        {field('Giải thích (không bắt buộc)', 'explanation', 3, false)}
        <label>
          Độ khó (1–5)
          <input
            required
            type="number"
            min={1}
            max={5}
            value={q.difficultyLevel}
            onChange={(e) => set('difficultyLevel', e.target.value)}
          />
        </label>
        {error && <p className="f-error">{error}</p>}
        <button disabled={busy} className="f-submit">
          Lưu câu hỏi
        </button>
      </form>
    </Dialog>
  );
}
