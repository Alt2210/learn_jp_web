import { useState } from 'react';
import { useApp, api, authSuccess } from '../api';
import { Room, Banner, NotebookPaper, Icon, GameButton, Dialog, Paper } from '../components/ui';
import ProfileForm from '../features/account/ProfileForm';
export function Auth() {
  const toast = useApp((s) => s.toast);
  const [register, setRegister] = useState(false),
    [forgot, setForgot] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState('');
  if (register)
    return (
      <Room
        title="Thành lập ngôi trường của bạn"
        back={() => setRegister(false)}
        width={580}
        scene="office"
      >
        <Banner
          title="Một ngôi trường đang đợi bạn"
          subtitle="Đặt tên trường, nhận chìa khóa và bắt đầu hành trình hiệu trưởng."
          scene="office"
        />
        <NotebookPaper>
          <ProfileForm
            registration
            onSave={async (data) => {
              const result = await api('/auth/register', {
                method: 'POST',
                body: JSON.stringify(data),
              });
              await authSuccess(result);
            }}
          />
        </NotebookPaper>
      </Room>
    );
  const login = async () => {
    if (!email.trim() || !password) {
      setError(!email.trim() ? 'Vui lòng nhập email' : 'Vui lòng nhập mật khẩu');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await authSuccess(
        await api('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), password }),
        }),
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="f-login">
      <div className="f-login-center">
        <Banner
          title="JP School"
          subtitle="Học tiếng Nhật, đón học sinh và xây ngôi trường của bạn."
        />
        <form
          className="f-login-paper"
          onSubmit={(e) => {
            e.preventDefault();
            void login();
          }}
        >
          <label className="f-field">
            <Icon name="email_outlined" />
            <span>Email</span>
            <input
              aria-label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label className="f-field">
            <Icon name="lock_outline" />
            <span>Mật khẩu</span>
            <input
              aria-label="Mật khẩu"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          {error && <p className="f-error">{error}</p>}
          <GameButton color="#ff9f1c" onClick={login} disabled={busy}>
            {busy ? 'Đang đăng nhập…' : 'BẮT ĐẦU TRÒ CHƠI'}
          </GameButton>
          <button className="f-text-button forgot" type="button" onClick={() => setForgot(true)}>
            Quên mật khẩu?
          </button>
        </form>
        <button className="f-register-link" onClick={() => setRegister(true)}>
          Chưa có tài khoản? TẠO MỚI
        </button>
      </div>
      {toast && (
        <div className="f-snackbar" role="status">
          {toast}
        </div>
      )}
      {forgot && (
        <Dialog title="Quên mật khẩu?" onClose={() => setForgot(false)}>
          <label className="f-field">
            <span>Nhập email của bạn</span>
            <input
              type="email"
              aria-label="Nhập email của bạn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <div className="f-dialog-actions">
            <button onClick={() => setForgot(false)}>Hủy</button>
            <GameButton
              onClick={async () => {
                try {
                  await api('/auth/forgot', { method: 'POST', body: JSON.stringify({ email }) });
                  useApp.getState().notify('Một email khôi phục đã được gửi!');
                  setForgot(false);
                } catch (e: any) {
                  setError(e.message);
                }
              }}
            >
              Gửi Mail
            </GameButton>
          </div>
        </Dialog>
      )}
    </main>
  );
}
export function ResetPassword({ token }: { token: string }) {
  const [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [done, setDone] = useState(false);
  return (
    <Room
      title="Đặt lại mật khẩu"
      back={() => {
        location.href = '/';
      }}
      scene="office"
      width={540}
    >
      <Banner
        title="Chìa khóa mới cho hiệu trưởng"
        subtitle="Đặt lại mật khẩu để tiếp tục trở về ngôi trường của bạn."
      />
      {done ? (
        <Paper>
          <p>Đã đặt lại mật khẩu.</p>
          <GameButton
            onClick={() => {
              location.href = '/';
            }}
          >
            Đăng nhập lại
          </GameButton>
        </Paper>
      ) : (
        <Paper>
          <form
            className="f-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (password !== confirm) {
                setError('Mật khẩu xác nhận không khớp');
                return;
              }
              setBusy(true);
              try {
                await api('/auth/reset', {
                  method: 'POST',
                  body: JSON.stringify({ token, password }),
                });
                localStorage.removeItem('learnjp-user');
                setDone(true);
              } catch (e: any) {
                setError(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              Mật khẩu mới
              <input
                required
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label>
              Xác nhận mật khẩu mới
              <input
                required
                type="password"
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="f-error">
                {error}
              </p>
            )}
            <button className="f-submit" disabled={busy}>
              {busy ? 'Đang lưu…' : 'Lưu mật khẩu mới'}
            </button>
          </form>
        </Paper>
      )}
    </Room>
  );
}
