import { useEffect, useRef, type ReactNode, type CSSProperties } from 'react';
import icons from './icons.json';
import roomRandom from '../../../../packages/shared/src/data/dart-room-random.json';
export function Icon({ name, size = 24, color }: { name: string; size?: number; color?: string }) {
  return (
    <span aria-hidden="true" className="mi" style={{ fontSize: size, color }}>
      {(icons as Record<string, string>)[name] ||
        (icons as Record<string, string>)[name + '_rounded'] ||
        '?'}
    </span>
  );
}
function hsl(hex: string, delta: number) {
  const m = hex
      .replace('#', '')
      .match(/../g)!
      .map((x) => parseInt(x, 16) / 255),
    max = Math.max(...m),
    min = Math.min(...m),
    l = (max + min) / 2,
    d = max - min;
  let h = 0,
    s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h =
      max === m[0]
        ? ((m[1] - m[2]) / d) % 6
        : max === m[1]
          ? (m[2] - m[0]) / d + 2
          : (m[0] - m[1]) / d + 4;
  }
  return `hsl(${h * 60} ${s * 100}% ${Math.max(0, Math.min(1, l + delta)) * 100}%)`;
}
export function GameButton({
  children,
  onClick,
  color = '#72a879',
  icon,
  compact = false,
  disabled = false,
  title,
  foreground,
  className = '',
}: {
  children?: ReactNode;
  onClick?: () => void;
  color?: string;
  icon?: string;
  compact?: boolean;
  disabled?: boolean;
  title?: string;
  foreground?: string;
  className?: string;
}) {
  const hue = disabled ? '#b8ad94' : color;
  const rgb = hue
    .slice(1)
    .match(/../g)!
    .map((v) => {
      const channel = parseInt(v, 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
    });
  const ink =
    foreground ||
    (rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722 > 0.2 ? '#293322' : '#fffced');
  return (
    <button
      type="button"
      className={'f-button ' + (compact ? 'compact ' : '') + className}
      disabled={disabled}
      title={title}
      aria-label={title}
      onClick={onClick}
      style={
        {
          '--face': hue,
          '--light': hsl(hue, 0.08),
          '--dark': hsl(hue, -0.2),
          color: ink,
        } as CSSProperties
      }
    >
      {icon && <Icon name={icon} size={compact ? 19 : 23} />}
      <span>{children}</span>
    </button>
  );
}
export function Paper({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={'f-paper ' + className}>{children}</div>;
}
export function NotebookPaper({ children }: { children: ReactNode }) {
  return (
    <div className="f-notebook-paper">
      <div>{children}</div>
    </div>
  );
}
export function Banner({
  title,
  subtitle,
  scene = 'academy',
}: {
  title: string;
  subtitle: string;
  scene?: string;
}) {
  const art = scene === 'library' ? 'library' : scene === 'playground' ? 'playground' : 'classroom',
    accent = scene === 'library' ? '#a8ccd1' : scene === 'playground' ? '#dba080' : '#b8d19b';
  return (
    <div className="f-banner" style={{ '--accent': accent } as CSSProperties}>
      <img alt="" src={'/assets/art/' + art + '-cartoon-v2.png'} />
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}
export function Room({
  title,
  back,
  children,
  width = 900,
  scene = 'academy',
  actions,
  tabs,
}: {
  title: string;
  back: () => void;
  children: ReactNode;
  width?: number;
  scene?: string;
  actions?: ReactNode;
  tabs?: ReactNode;
}) {
  return (
    <section className={'f-room ' + scene}>
      <RoomBackdrop scene={scene} />
      <header className="f-appbar">
        <button aria-label="Quay lại" onClick={back}>
          <Icon name="arrow_back" />
        </button>
        <h1>{title}</h1>
        <div>{actions}</div>
      </header>
      {tabs}
      <div className="f-room-scroll">
        <div className="f-responsive" style={{ maxWidth: width }}>
          {children}
        </div>
      </div>
    </section>
  );
}
function RoomBackdrop({ scene }: { scene: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const box = canvas.getBoundingClientRect(),
        w = box.width,
        h = box.height;
      canvas.width = w;
      canvas.height = h;
      const c = canvas.getContext('2d')!;
      const index = Math.max(
          0,
          ['academy', 'library', 'playground', 'office', 'club', 'exam'].indexOf(scene),
        ),
        accents = ['#b8d19b', '#a8ccd1', '#dba080', '#b8d19b', '#f0cc7b', '#cbd0a9'];
      const a = accents[index]
          .slice(1)
          .match(/../g)!
          .map((v) => parseInt(v, 16)),
        paper = [255, 246, 222],
        top = a.map((n, i) => Math.round(n * 0.35 + paper[i] * 0.65));
      const gradient = c.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, 'rgb(' + top.join(',') + ')');
      gradient.addColorStop(0.5, '#f7edd5');
      gradient.addColorStop(1, '#e6d4b0');
      c.fillStyle = gradient;
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#7c9b6516';
      const tape = roomRandom[index];
      for (let i = 0; i < 18; i++) {
        const x = i % 2 === 0 ? tape[i * 2] * 60 : w - tape[i * 2] * 60,
          y = tape[i * 2 + 1] * h;
        c.beginPath();
        c.ellipse(x, y, 13, 6.5, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = '#8b6d4318';
      c.lineWidth = 1;
      for (let x = -h; x < w; x += 100) {
        c.beginPath();
        c.moveTo(x, h);
        c.lineTo(x + 180, h - 100);
        c.stroke();
      }
    };
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    draw();
    return () => observer.disconnect();
  }, [scene]);
  return <canvas ref={ref} className="f-room-backdrop" />;
}
export function Dialog({
  title,
  children,
  onClose,
  bottom = false,
  locked = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  bottom?: boolean;
  locked?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement;
    ref.current?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !locked) onClose();
      if (e.key === 'Tab') {
        const all = Array.from(
          ref.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled),input,textarea,select,a[href]',
          ) || [],
        );
        const first = all[0],
          last = all.at(-1);
        if (!first) {
          e.preventDefault();
          return;
        }
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('keydown', esc);
      prev?.focus();
    };
  }, []);
  return (
    <div
      className={'f-scrim ' + (bottom ? 'bottom' : '')}
      onClick={(e) => {
        if (e.target === e.currentTarget && !locked) onClose();
      }}
    >
      <div
        className={'f-dialog ' + (bottom ? 'sheet' : '')}
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {bottom && <div className="drag-handle" />}
        <header>
          <h2>{title}</h2>
          {!locked && (
            <button aria-label="Đóng" onClick={onClose}>
              <Icon name="close" />
            </button>
          )}
        </header>
        {children}
      </div>
    </div>
  );
}
export const ACTIVITY: Record<
  string,
  { title: string; header: string; instruction: string; room: string; accent: string }
> = {
  runner: {
    title: 'Đại hội thể thao',
    header: 'THỬ THÁCH',
    instruction: 'Chạm sân để nhảy. Gặp chướng ngại, trả lời để đi tiếp!',
    room: 'sports',
    accent: '#dba080',
  },
  catch: {
    title: 'Lễ hội văn hóa',
    header: 'LỄ HỘI VĂN HÓA',
    instruction: 'Kéo giỏ sang hai bên và hứng đúng đáp án.',
    room: 'sports',
    accent: '#dba080',
  },
  arrange: {
    title: 'Giờ trực nhật',
    header: 'GIỜ TRỰC NHẬT',
    instruction: 'Chọn từng mảnh từ để ghép lời nhắn cho lớp.',
    room: 'classroom',
    accent: '#f0cc7b',
  },
  verb: {
    title: 'Giờ ăn trưa',
    header: 'CĂNG-TIN TRƯỜNG',
    instruction: 'Giúp căng tin chọn cách chia động từ đúng.',
    room: 'cafeteria',
    accent: '#f0cc7b',
  },
  drawing: {
    title: 'CLB thư pháp',
    header: 'CLB THƯ PHÁP',
    instruction: 'Viết trên giấy bằng chuột hoặc ngón tay.',
    room: 'studio',
    accent: '#b8d19b',
  },
  locker: {
    title: 'Tủ đựng giày',
    header: 'TỦ ĐỰNG GIÀY',
    instruction: 'Tìm chiếc tủ mang Kanji đúng với lời gợi ý.',
    room: 'hallway',
    accent: '#f0cc7b',
  },
  listening: {
    title: 'CLB phát thanh',
    header: 'CLB PHÁT THANH',
    instruction: 'Nghe lời phát thanh rồi chọn đáp án phù hợp.',
    room: 'radio',
    accent: '#a8ccd1',
  },
  dictation: {
    title: 'Kỳ thi nghe',
    header: 'KỲ THI NGHE',
    instruction: 'Nghe, phát lại nếu cần, rồi chép điều bạn nghe được.',
    room: 'radio',
    accent: '#a8ccd1',
  },
  dialogue: {
    title: 'Trò chuyện hành lang',
    header: 'TRÒ CHUYỆN HÀNH LANG',
    instruction: 'Đọc lời của bạn học và chọn câu trả lời đúng.',
    room: 'hallway',
    accent: '#f0cc7b',
  },
  reading: {
    title: 'Thư viện bí ẩn',
    header: 'THƯ VIỆN BÍ ẨN',
    instruction: 'Đọc câu chuyện, sau đó mở phần câu hỏi.',
    room: 'library',
    accent: '#b8d19b',
  },
};
export function Briefing({ activity }: { activity: string }) {
  const a = ACTIVITY[activity];
  return a ? (
    <div className="f-brief">
      <div style={{ background: a.accent }}>
        <img alt="Cô Aoi" src="/assets/art/rooms/aoi-guide-v1.png" />
      </div>
      <section>
        <strong>{a.title}</strong>
        <p>{a.instruction}</p>
      </section>
    </div>
  ) : null;
}
