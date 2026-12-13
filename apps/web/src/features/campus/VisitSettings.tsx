import { useEffect, useState } from 'react';
import type { SchoolVisitSettings } from '@learnjp/shared';
import { api } from '../../api';
import { GameButton, Icon, Paper } from '../../components/ui';

const settingsUrl = '/school-visits/settings';

export default function VisitSettings() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api<SchoolVisitSettings>(settingsUrl, { signal })
      .then((settings) => {
        if (!signal.aborted) setEnabled(settings.enabled);
      })
      .catch((error: Error) => {
        if (!signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [attempt]);

  async function save(next: boolean) {
    setSaving(true);
    setError('');
    try {
      const settings = await api<SchoolVisitSettings>(settingsUrl, {
        method: 'PUT',
        body: JSON.stringify({ enabled: next }),
      });
      setEnabled(settings.enabled);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không lưu được quyền ghé thăm.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Paper>
      <div className="f-settings-switch">
        <Icon name="public_rounded" />
        <section>
          <strong>Cho phép người khác ghé thăm</strong>
          <p>Người chơi đã đăng nhập có thể tìm tên trường và xem khuôn viên của bạn.</p>
        </section>
        {enabled !== null && (
          <input
            aria-label="Cho phép người khác ghé thăm"
            type="checkbox"
            checked={enabled}
            disabled={saving}
            onChange={(e) => void save(e.target.checked)}
          />
        )}
      </div>
      {error ? (
        <>
          <p className="f-error" role="alert">
            {error}
          </p>
          {enabled === null && (
            <GameButton
              compact
              onClick={() => {
                setError('');
                setAttempt((value) => value + 1);
              }}
            >
              Thử lại
            </GameButton>
          )}
        </>
      ) : (
        (saving || enabled === null) && (
          <p role="status">{saving ? 'Đang lưu…' : 'Đang tải quyền ghé thăm…'}</p>
        )
      )}
    </Paper>
  );
}
