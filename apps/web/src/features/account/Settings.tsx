import { useState } from 'react';
import { Room, Banner, Paper, Icon } from '../../components/ui';
import VisitSettings from '../campus/VisitSettings';
export default function Settings({ back }: { back: () => void }) {
  const [rate, setRate] = useState(Number(localStorage.getItem('settings.speechRate') || '.5')),
    [enabled, setEnabled] = useState(localStorage.getItem('settings.speechEnabled') !== 'false');
  return (
    <Room title="CÀI ĐẶT" back={back} scene="office" width={900}>
      <Banner
        title="Góc hiệu trưởng"
        scene="office"
        subtitle="Điều chỉnh giọng đọc và tốc độ để học theo nhịp của bạn."
      />
      <Paper>
        <div className="f-settings-switch">
          <Icon name="record_voice_over" />
          <section>
            <strong>Giọng đọc tiếng Nhật</strong>
            <p>Bật hoặc tắt giọng đọc hội thoại. Bài chép chính tả luôn phát âm thanh.</p>
          </section>
          <input
            aria-label="Giọng đọc tiếng Nhật"
            type="checkbox"
            checked={enabled}
            onChange={(e) => {
              setEnabled(e.target.checked);
              localStorage.setItem('settings.speechEnabled', String(e.target.checked));
            }}
          />
        </div>
      </Paper>
      <Paper>
        <h3 style={{ display: 'flex', gap: 12, alignItems: 'center', fontSize: 14 }}>
          <Icon name="speed" />
          Tốc độ đọc TTS
        </h3>
        <p>{rate.toFixed(1)}×</p>
        <input
          aria-label="Tốc độ đọc TTS"
          style={{ width: '100%', accentColor: '#658359' }}
          type="range"
          min=".3"
          max="1"
          step=".1"
          value={rate}
          onChange={(e) => {
            setRate(+e.target.value);
            localStorage.setItem('settings.speechRate', e.target.value);
          }}
        />
        <p style={{ color: '#0008', fontSize: 14 }}>
          Tốc độ áp dụng cho phần nghe hiểu và chép chính tả.
        </p>
      </Paper>
      <VisitSettings />
    </Room>
  );
}
