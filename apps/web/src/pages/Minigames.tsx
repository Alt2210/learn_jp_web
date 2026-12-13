import { useState } from 'react';
import { Banner, Room, GameButton, Icon, Dialog } from '../components/ui';
import type { Nav } from '../app/navigation';
const activityGroups = [
  {
    title: 'Từ Vựng (Goi)',
    color: '#f0cc7b',
    icon: 'abc',
    games: [
      ['runner', '🏃 Đại Hội Thể Thao', 'Vượt rào - Điền từ đúng'],
      ['catch', '🎪 Lễ Hội Văn Hóa', 'Bunkasai - Hứng từ rơi'],
    ],
  },
  {
    title: 'Ngữ Pháp (Bunpou)',
    color: '#b8d19b',
    icon: 'format_list_bulleted',
    games: [
      ['arrange', '🧹 Giờ Trực Nhật', 'Souji - Sắp xếp câu hoàn chỉnh'],
      ['verb', '🍱 Giờ Ăn Trưa', 'Căng-tin - Chia động từ'],
    ],
  },
  {
    title: 'Hán Tự (Kanji)',
    color: '#dba080',
    icon: 'translate',
    games: [
      ['drawing', '🖌️ CLB Thư Pháp', 'Shodou - Tập viết Kanji'],
      ['locker', '👟 Tủ Đựng Giày', 'Getabako - Tìm Kanji theo nghĩa'],
    ],
  },
  {
    title: 'Nghe Hiểu (Choukai)',
    color: '#a8ccd1',
    icon: 'headset',
    games: [
      ['listening', '📻 CLB Phát Thanh', 'Broadcasting - Nghe & chọn đáp án'],
      ['dictation', '📝 Kỳ Thi Nghe', 'Dictation - Nghe & chép lại'],
    ],
  },
  {
    title: 'Đọc Hiểu (Dokkai)',
    color: '#a8ccd1',
    icon: 'menu_book',
    games: [
      ['dialogue', '💬 Trò Chuyện Hành Lang', 'Visual Novel - Chọn câu trả lời'],
      ['reading', '📚 Thư Viện Bí Ẩn', 'Library - Đọc đoạn văn & trả lời'],
    ],
  },
];

export function Minigames({ push, back }: Nav) {
  const [selected, setSelected] = useState<string[] | null>(null);
  return (
    <Room title="CHỌN KỸ NĂNG" back={back} scene="playground" width={1200}>
      <Banner
        title="Sân chơi học tập"
        scene="playground"
        subtitle="Chọn câu lạc bộ, thử sức theo cấp độ và mang vật liệu về xây trường."
      />
      <div className="f-skills">
        {activityGroups.map((g) => (
          <section key={g.title} className="f-skill">
            <header style={{ background: g.color }}>
              <span>
                <Icon name={g.icon} size={28} />
              </span>
              <h2>{g.title}</h2>
            </header>
            {g.games.map((e) => (
              <button className="f-game-entry" key={e[0]} onClick={() => setSelected(e)}>
                <span className="f-entry-icon" style={{ background: g.color + '40' }}>
                  <Icon
                    name={
                      (
                        {
                          runner: 'directions_run_rounded',
                          catch: 'celebration_rounded',
                          arrange: 'sort_by_alpha_rounded',
                          verb: 'restaurant_rounded',
                          drawing: 'brush_rounded',
                          locker: 'search_rounded',
                          listening: 'headphones_rounded',
                          dictation: 'edit_note_rounded',
                          dialogue: 'forum_rounded',
                          reading: 'menu_book_rounded',
                        } as Record<string, string>
                      )[e[0]]
                    }
                    size={23}
                  />
                </span>
                <section>
                  <strong>{e[1].slice(e[1].indexOf(' ') + 1)}</strong>
                  <small>{e[2]}</small>
                </section>
                <b style={{ background: g.color }}>CHƠI</b>
              </button>
            ))}
          </section>
        ))}
      </div>
      {selected && (
        <Dialog
          bottom
          title={selected[1].slice(selected[1].indexOf(' ') + 1).toUpperCase()}
          onClose={() => setSelected(null)}
        >
          <div className="f-levels">
            {[1, 2, 3].map((n) => (
              <GameButton
                key={n}
                color={['#b8d19b', '#f0cc7b', '#dba080'][n - 1]}
                onClick={() => {
                  push({ name: 'game', activity: selected[0], level: n });
                  setSelected(null);
                }}
              >
                {['MÀN 1: DỄ', 'MÀN 2: TRUNG BÌNH', 'MÀN 3: KHÓ'][n - 1]}
              </GameButton>
            ))}
          </div>
        </Dialog>
      )}
    </Room>
  );
}
