import { useRef, useState } from 'react';
import { useApp } from '../../api';
import { Icon, GameButton } from '../../components/ui';
export default function ProfileForm({
  registration = false,
  onSave,
}: {
  registration?: boolean;
  onSave: (data: any) => Promise<void>;
}) {
  const school = useApp((s) => s.school),
    [form, setForm] = useState({
      principalName: school?.profile.principalName || '',
      schoolName: school?.profile.schoolName || '',
      entryLevel: school?.profile.entryLevel || 'new',
      dailyGoal: school?.profile.dailyGoal || 10,
      email: '',
      password: '',
    }),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [errors, setErrors] = useState<Record<string, string>>({}),
    ref = useRef<HTMLFormElement>(null);
  const change = (key: string, value: any) => setForm((s) => ({ ...s, [key]: value }));
  const field = (
    label: string,
    key: 'principalName' | 'schoolName' | 'email' | 'password',
    icon: string,
    maxLength?: number,
  ) => (
    <div className="f-profile-group">
      <label className={'f-profile-field ' + (form[key] ? 'filled' : '')}>
        <Icon name={icon} />
        <span>{label}</span>
        <input
          aria-label={label}
          type={key === 'password' ? 'password' : key === 'email' ? 'email' : 'text'}
          value={form[key]}
          disabled={busy}
          maxLength={maxLength}
          onChange={(e) => change(key, e.target.value)}
        />
      </label>
      {maxLength && (
        <small className="f-character-count">
          {form[key].length}/{maxLength}
        </small>
      )}
      {errors[key] && <small className="f-error">{errors[key]}</small>}
    </div>
  );
  return (
    <form
      ref={ref}
      noValidate
      className="f-profile-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const issues: Record<string, string> = {};
        if (form.principalName.trim().length < 2) issues.principalName = 'Nhập tên từ 2 ký tự.';
        if (form.schoolName.trim().length < 2) issues.schoolName = 'Nhập tên trường từ 2 ký tự.';
        if (registration && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()))
          issues.email = 'Nhập email hợp lệ.';
        if (registration && form.password.length < 6) issues.password = 'Cần ít nhất 6 ký tự.';
        setErrors(issues);
        if (Object.keys(issues).length) return;
        setBusy(true);
        setError('');
        try {
          await onSave({
            ...form,
            principalName: form.principalName.trim(),
            schoolName: form.schoolName.trim(),
            email: form.email.trim(),
          });
        } catch (e: any) {
          setError(e.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <p>
        Bạn được giao khôi phục một ngôi trường nhỏ. Mỗi buổi học giúp đón học sinh trở lại, mở đất
        và làm đẹp khuôn viên.
      </p>
      {field('Tên hiệu trưởng', 'principalName', 'person_rounded', 30)}
      {field('Tên ngôi trường của bạn', 'schoolName', 'school_rounded', 40)}
      <label className="f-profile-field filled">
        <Icon name="translate_rounded" />
        <span>Trình độ tiếng Nhật hiện tại</span>
        <select
          aria-label="Trình độ tiếng Nhật hiện tại"
          value={form.entryLevel}
          disabled={busy}
          onChange={(e) => change('entryLevel', e.target.value)}
        >
          {[
            ['new', 'Mới bắt đầu'],
            ['kana', 'Đã biết Hiragana / Katakana'],
            ['n5', 'Đang học hoặc đã học N5'],
            ['n4plus', 'N4 trở lên'],
          ].map(([v, t]) => (
            <option key={v} value={v}>
              {t}
            </option>
          ))}
        </select>
      </label>
      <small>Trình độ do bạn tự đánh giá; dùng để gợi ý cách bắt đầu.</small>
      <label className="f-profile-field filled">
        <Icon name="flag_rounded" />
        <span>Mục tiêu mỗi ngày</span>
        <select
          aria-label="Mục tiêu mỗi ngày"
          value={form.dailyGoal}
          disabled={busy}
          onChange={(e) => change('dailyGoal', +e.target.value)}
        >
          {[5, 10, 15, 20, 30, 50].map((n) => (
            <option key={n} value={n}>
              {n} câu mỗi ngày
            </option>
          ))}
        </select>
      </label>
      {registration && (
        <>
          {field('Email', 'email', 'email_rounded')}
          {field('Mật khẩu', 'password', 'lock_rounded')}
        </>
      )}
      {error && (
        <p className="f-error" role="alert">
          {error}
        </p>
      )}
      <GameButton icon="check_rounded" disabled={busy} onClick={() => ref.current?.requestSubmit()}>
        {busy ? 'Đang lưu…' : registration ? 'Nhận nhiệm vụ hiệu trưởng' : 'Lưu hồ sơ trường'}
      </GameButton>
    </form>
  );
}
