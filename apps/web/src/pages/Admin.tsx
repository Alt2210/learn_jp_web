import { useEffect, useState } from 'react';
import { Plus, Save, Trash2, ArrowRight } from 'lucide-react';
import { api } from '../api';
import { Modal, PageTitle } from '../App';
export default function Admin() {
  const [tab, setTab] = useState('stats'),
    [stats, setStats] = useState<any>(null),
    [questions, setQuestions] = useState<any[]>([]),
    [catalog, setCatalog] = useState<any>(null),
    [tickets, setTickets] = useState<any[]>([]),
    [edit, setEdit] = useState<any>(null),
    [text, setText] = useState(''),
    [error, setError] = useState(''),
    [filter, setFilter] = useState(''),
    [busy, setBusy] = useState(false);
  const load = async () => {
    setError('');
    try {
      if (tab === 'stats') setStats(await api('/admin/stats'));
      if (tab === 'questions') setQuestions(await api('/admin/questions'));
      if (tab === 'catalog') {
        const c = await api('/admin/catalog');
        setCatalog(c);
        setText(JSON.stringify(c.units, null, 2));
      }
      if (tab === 'tickets') setTickets(await api('/admin/tickets'));
    } catch (e: any) {
      setError(e.message);
    }
  };
  useEffect(() => {
    void load();
  }, [tab]);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      setEdit(null);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageTitle
        label="KHÔNG GIAN QUẢN TRỊ"
        title="Chăm chút cho ngôi trường."
        text="Quản lý nội dung học và lắng nghe phản hồi từ người chơi."
      />
      <div className="tabs admin-tabs">
        {[
          ['stats', 'Tổng quan'],
          ['questions', 'Câu hỏi'],
          ['catalog', 'Lộ trình N5'],
          ['tickets', 'Hỗ trợ'],
        ].map(([k, l]) => (
          <button className={tab === k ? 'active' : ''} key={k} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {tab === 'stats' && stats && (
        <div className="stats-grid">
          {Object.entries(stats).map(([k, v]) => (
            <article key={k}>
              <span>
                {
                  {
                    users: 'Tài khoản',
                    schools: 'Ngôi trường',
                    sessions: 'Phiên hoàn tất',
                    questions: 'Câu hỏi hoạt động',
                    pendingTickets: 'Thư chờ phản hồi',
                  }[k]
                }
              </span>
              <strong>{String(v)}</strong>
            </article>
          ))}
        </div>
      )}
      {tab === 'questions' && (
        <>
          <div className="filters">
            <input
              aria-label="Tìm câu hỏi"
              placeholder="Tìm câu hỏi, kỹ năng hoặc loại…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <button
              className="btn primary"
              onClick={() => {
                setEdit({ new: true });
                setText(
                  JSON.stringify(
                    {
                      id: 'custom_' + crypto.randomUUID(),
                      type: 'multipleChoice',
                      text: '',
                      options: ['', '', '', ''],
                      correctOptionIndex: 0,
                      skillCategory: 'goi',
                      difficultyLevel: 1,
                      version: 1,
                      explanation: '',
                    },
                    null,
                    2,
                  ),
                );
              }}
            >
              <Plus size={16} />
              Thêm câu hỏi
            </button>
          </div>
          <div className="admin-question-list">
            {questions
              .filter((q) => JSON.stringify(q.data).toLowerCase().includes(filter.toLowerCase()))
              .map((q) => (
                <article className="admin-question" key={q._id}>
                  <div>
                    <span className="eyebrow">
                      {q.data.type} · {q.data.skillCategory} · Cấp {q.data.difficultyLevel} · v
                      {q.data.version}
                    </span>
                    <h3>{q.data.text}</h3>
                    <small>
                      {q.active ? 'Đang dùng' : 'Đã ngừng dùng'} · {q._id}
                    </small>
                  </div>
                  <button
                    className="btn"
                    onClick={() => {
                      setEdit(q);
                      setText(JSON.stringify(q.data, null, 2));
                    }}
                  >
                    Chỉnh sửa
                  </button>
                  <button
                    className="icon-btn"
                    aria-label="Ngừng dùng câu hỏi"
                    onClick={() => {
                      if (confirm('Ngừng sử dụng câu hỏi này trong phiên mới?'))
                        void run(async () => {
                          await api('/admin/questions/' + q._id, { method: 'DELETE' });
                        });
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </article>
              ))}
          </div>
        </>
      )}
      {tab === 'catalog' && catalog && (
        <section className="paper">
          <h2>Catalog N5 · Phiên bản {catalog.version}</h2>
          <p>
            Giữ nguyên ID của bài đã phát hành để bảo toàn tiến độ. Trình soạn thảo cấu trúc dùng
            cho quản trị nội dung nâng cao.
          </p>
          <textarea
            className="code-editor"
            aria-label="Nội dung catalog"
            rows={24}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            className="btn primary"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api('/admin/catalog', {
                  method: 'PUT',
                  body: JSON.stringify({ version: catalog.version, units: JSON.parse(text) }),
                });
              })
            }
          >
            <Save size={16} />
            Phát hành phiên bản mới
          </button>
        </section>
      )}
      {tab === 'tickets' && (
        <div className="ticket-list">
          {tickets.length === 0 && <p>Chưa có yêu cầu hỗ trợ.</p>}
          {tickets.map((t) => (
            <button
              className="ticket-row"
              key={t._id}
              onClick={() => {
                setEdit(t);
                setText(t.response || '');
              }}
            >
              <div>
                <h3>{t.title}</h3>
                <p>{t.body.slice(0, 150)}</p>
                <small>
                  {t.ownerId} · {new Date(t.createdAt).toLocaleString('vi-VN')}
                </small>
              </div>
              <span className="tag">{t.status === 'answered' ? 'Đã phản hồi' : 'Chờ trả lời'}</span>
              <ArrowRight size={17} />
            </button>
          ))}
        </div>
      )}
      {edit && (
        <Modal
          title={tab === 'tickets' ? edit.title : 'Chỉnh sửa câu hỏi'}
          onClose={() => setEdit(null)}
        >
          {tab === 'tickets' ? (
            <>
              <p className="prewrap">{edit.body}</p>
              <div className="attachments">
                {edit.attachments.map((f: any) => (
                  <a href={'/api/support/' + edit._id + '/files/' + f.id} key={f.id}>
                    {f.name} ↗
                  </a>
                ))}
              </div>
              <label>
                Phản hồi
                <textarea rows={7} value={text} onChange={(e) => setText(e.target.value)} />
              </label>
            </>
          ) : (
            <>
              <p className="muted">
                Chỉnh cấu trúc theo loại câu hỏi. ID ổn định; phiên cũ giữ nguyên nội dung đã cấp.
              </p>
              <textarea
                className="code-editor"
                aria-label="Nội dung câu hỏi"
                rows={18}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </>
          )}
          {error && <div className="error">{error}</div>}
          <button
            className="btn primary wide"
            disabled={busy}
            onClick={() =>
              run(async () => {
                if (tab === 'tickets')
                  await api('/admin/tickets/' + edit._id, {
                    method: 'PUT',
                    body: JSON.stringify({ response: text, version: edit.responseVersion }),
                  });
                else {
                  const q = JSON.parse(text);
                  await api('/admin/questions/' + q.id, { method: 'PUT', body: JSON.stringify(q) });
                }
              })
            }
          >
            <Save size={16} />
            {busy ? 'Đang lưu…' : tab === 'tickets' ? 'Gửi phản hồi' : 'Lưu câu hỏi'}
          </button>
        </Modal>
      )}
    </>
  );
}
