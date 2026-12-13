import { useState } from 'react';
import { api, logout } from '../api';
import { Dialog } from '../components/ui';
export function Password({ back }: { back: () => void }) {
  const [current, setCurrent] = useState(''),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(''),
    [error, setError] = useState('');
  return (
    <Dialog title="Đổi mật khẩu" onClose={back}>
      <form
        className="f-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (confirm !== password) {
            setError('Mật khẩu xác nhận không khớp');
            return;
          }
          try {
            await api('/auth/password', {
              method: 'POST',
              body: JSON.stringify({ current, password }),
            });
            await logout();
            back();
          } catch (e: any) {
            setError(e.message);
          }
        }}
      >
        {[
          ['Mật khẩu cũ', current, setCurrent],
          ['Mật khẩu mới', password, setPassword],
          ['Xác nhận mật khẩu mới', confirm, setConfirm],
        ].map(([label, value, fn]) => (
          <label key={String(label)}>
            {label as string}
            <input
              type="password"
              required
              minLength={6}
              value={value as string}
              onChange={(e) => (fn as (v: string) => void)(e.target.value)}
            />
          </label>
        ))}
        <p className="f-error">{error}</p>
        <button className="f-submit">Lưu và đăng nhập lại</button>
      </form>
    </Dialog>
  );
}
