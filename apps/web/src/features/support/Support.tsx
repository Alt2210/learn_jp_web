import { useEffect, useRef, useState } from 'react';
import { api, useApp } from '../../api';
import { Room, Banner, Paper, Icon, Dialog } from '../../components/ui';
const issueTypes = [
  'Lỗi kỹ thuật',
  'Tài khoản / đăng nhập',
  'Nội dung học tập',
  'Lối chơi / màn chơi',
  'Góp ý cải thiện',
  'Khác',
];
export default function Support({ inbox, back }: { inbox: boolean; back: () => void }) {
  const [tickets, setTickets] = useState<any[]>([]),
    [selected, setSelected] = useState<any>(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [issue, setIssue] = useState(''),
    [other, setOther] = useState(''),
    [body, setBody] = useState(''),
    [files, setFiles] = useState<File[]>([]);
  const picker = useRef<HTMLInputElement>(null),
    operation = useRef(crypto.randomUUID());
  useEffect(() => {
    if (!inbox) return;
    const refresh = () =>
      api('/support')
        .then(setTickets)
        .catch((e) => setError(e.message));
    void refresh();
    const id = setInterval(refresh, 10000);
    return () => clearInterval(id);
  }, [inbox]);
  const unread = tickets.filter((t) => t.responseVersion > t.readVersion).length;
  return (
    <Room
      title={inbox ? 'HÒM THƯ HỖ TRỢ' : 'GỬI YÊU CẦU HỖ TRỢ'}
      back={back}
      scene="office"
      width={inbox ? 900 : 760}
    >
      {error && (
        <p className="f-error" role="alert">
          {error}
        </p>
      )}
      {inbox ? (
        tickets.length ? (
          <>
            <Paper className="f-inbox-banner">
              <Icon name="mark_email_unread" size={34} />
              <section>
                <h2>Hòm thư hỗ trợ</h2>
                <p>
                  {unread} phản hồi chưa đọc · {tickets.length} yêu cầu
                </p>
              </section>
            </Paper>
            {tickets.map((t) => (
              <button
                className="f-catalog"
                key={t._id}
                onClick={() => {
                  setSelected(t);
                  void api('/support/' + t._id + '/read', { method: 'POST' }).then(() =>
                    setTickets((items) =>
                      items.map((x) =>
                        x._id === t._id ? { ...x, readVersion: x.responseVersion } : x,
                      ),
                    ),
                  );
                }}
              >
                <Icon name={t.responseVersion > t.readVersion ? 'mark_email_unread' : 'mail'} />
                <section>
                  <strong>{t.issueType || t.title}</strong>
                  <p>{t.body}</p>
                  <small>
                    {t.response ? 'Đã phản hồi' : 'Đang chờ phản hồi'} ·{' '}
                    {new Date(t.createdAt).toLocaleDateString('vi-VN')}
                  </small>
                </section>
                <Icon name="chevron_right" />
              </button>
            ))}
          </>
        ) : (
          <div className="f-empty">
            <Icon name="inbox_outlined" size={60} color="#a18151" />
            <p>Hòm thư đang trống. Các yêu cầu bạn gửi sẽ xuất hiện tại đây.</p>
          </div>
        )
      ) : (
        <>
          <Banner
            title="Gửi thư về văn phòng"
            scene="office"
            subtitle="Mô tả vấn đề bạn gặp. Phản hồi sẽ đến hòm thư hỗ trợ của bạn."
          />
          <form
            className="f-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError('');
              try {
                const data = new FormData();
                data.set('operationId', operation.current);
                data.set('issueType', issue);
                data.set('otherIssueType', other);
                data.set('title', issue === 'Khác' ? other : issue);
                data.set('body', body.trim());
                for (const f of files) data.append('files', f);
                await api('/support', { method: 'POST', body: data });
                setIssue('');
                setOther('');
                setBody('');
                setFiles([]);
                operation.current = crypto.randomUUID();
                useApp.getState().notify('Đã gửi yêu cầu hỗ trợ thành công.');
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Loại vấn đề
              <select
                required
                value={issue}
                disabled={busy}
                onChange={(e) => setIssue(e.target.value)}
              >
                <option value="">Chọn loại vấn đề</option>
                {issueTypes.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {issue === 'Khác' && (
              <label>
                Loại vấn đề khác
                <input
                  required
                  maxLength={100}
                  placeholder="Cho biết vấn đề thuộc loại nào…"
                  value={other}
                  disabled={busy}
                  onChange={(e) => setOther(e.target.value)}
                />
              </label>
            )}
            <label>
              Mô tả cụ thể
              <textarea
                required
                rows={5}
                maxLength={2000}
                placeholder="Mô tả chi tiết vấn đề hoặc câu hỏi của bạn…"
                value={body}
                disabled={busy}
                onChange={(e) => setBody(e.target.value)}
              />
              <small style={{ textAlign: 'right' }}>{body.length}/2000</small>
            </label>
            <input
              ref={picker}
              type="file"
              multiple
              accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.csv,.log"
              hidden
              onChange={(e) => {
                const selected = Array.from(e.target.files || []);
                if (files.length + selected.length > 5) {
                  setError('Tối đa 5 tệp đính kèm.');
                  return;
                }
                if (selected.some((f) => f.size > 10 * 1024 * 1024)) {
                  setError('Mỗi tệp không quá 10 MB.');
                  return;
                }
                setFiles([...files, ...selected]);
                e.target.value = '';
              }}
            />
            <button
              className="f-outline"
              type="button"
              style={{ margin: 0 }}
              disabled={busy}
              onClick={() => picker.current?.click()}
            >
              <Icon name="attach_file" />
              ĐÍNH KÈM ẢNH / TỆP ({files.length}/5)
            </button>
            <small>
              Tối đa 5 tệp, mỗi tệp không quá 10 MB. Hỗ trợ ảnh PNG/JPG/WEBP, PDF, TXT, CSV và LOG.
            </small>
            {files.map((f, i) => (
              <div className="f-admin-row" key={i}>
                <Icon name="insert_drive_file_outlined" />
                <section>
                  {f.name}
                  <small style={{ display: 'block' }}>{(f.size / 1024).toFixed(1)} KB</small>
                </section>
                <button
                  type="button"
                  title="Xóa tệp"
                  disabled={busy}
                  onClick={() => setFiles(files.filter((_, j) => i !== j))}
                >
                  <Icon name="close" />
                </button>
              </div>
            ))}
            <button className="f-submit" disabled={busy}>
              <Icon name="send" size={18} /> {busy ? 'ĐANG GỬI…' : 'GỬI YÊU CẦU'}
            </button>
          </form>
        </>
      )}
      {selected && (
        <Dialog title={selected.issueType || selected.title} onClose={() => setSelected(null)}>
          <p>{selected.body}</p>
          {selected.attachments?.map((a: any) => (
            <p key={a.id}>
              <a href={'/api/support/' + selected._id + '/files/' + a.id}>{a.name}</a>
            </p>
          ))}
          <h3>Phản hồi từ văn phòng</h3>
          <p>{selected.response || 'Yêu cầu đang chờ xử lý.'}</p>
        </Dialog>
      )}
    </Room>
  );
}
