import { useEffect, useState } from 'react';
import { type Unit } from '@learnjp/shared';
import { api, useApp } from '../api';
import { Banner, Room, Paper, GameButton, Icon } from '../components/ui';
import GameScreen from '../features/activities/GameScreen';
import { speakJapanese } from '../lib/speech';
import type { Route, Nav } from '../app/navigation';
export function Learning({ route, push, back }: Nav & { route: Route }) {
  const school = useApp((s) => s.school)!,
    [units, setUnits] = useState<Unit[]>([]),
    [practice, setPractice] = useState(false);
  useEffect(() => {
    api<Unit[]>('/catalog')
      .then(setUnits)
      .catch((e) => useApp.getState().notify(e.message));
  }, []);
  const lessons = units.flatMap((u) => u.lessons);
  if (route.name === 'lesson' && route.lesson) {
    const l = route.lesson;
    return practice ? (
      <GameScreen activity="lesson" lessonId={l.id} level={1} onBack={back} />
    ) : (
      <Room title={l.title} back={back} width={760}>
        <Banner
          title={l.title}
          subtitle="Học cùng lớp · Đọc ví dụ, nghe phát âm rồi bắt đầu ôn tập."
        />
        <h3>{l.goal}</h3>
        <Paper>
          <p>{l.note}</p>
        </Paper>
        {l.passage && (
          <Paper>
            <p className="f-japanese">{l.passage}</p>
          </Paper>
        )}
        {l.examples.map((x, i) => (
          <Paper key={i}>
            <div className="f-example">
              <div>
                <h2 className="f-japanese">{x.japanese}</h2>
                <p>{x.reading}</p>
                <p>{x.meaning}</p>
              </div>
              <button title="Nghe phát âm" onClick={() => speakJapanese(x.japanese, 0.84)}>
                <Icon name="volume_up" />
              </button>
            </div>
            {x.characters && (
              <div className="f-character-list">
                {x.characters.map((c, j) => (
                  <button key={j} onClick={() => speakJapanese(c.glyph, 0.84)}>
                    <strong>{c.glyph}</strong>
                    <span>{c.reading}</span>
                    <Icon name="volume_up" size={20} />
                  </button>
                ))}
              </div>
            )}
          </Paper>
        ))}
        <GameButton icon="play_arrow" onClick={() => setPractice(true)}>
          BẮT ĐẦU LUYỆN TẬP
        </GameButton>
      </Room>
    );
  }
  const free = (
    <button className="f-outline" onClick={() => push({ name: 'minigames' })}>
      <Icon name="sports_esports" />
      LUYỆN MINIGAME TỰ DO
    </button>
  );
  return (
    <Room title={route.name === 'n5' ? 'JLPT N5 · NHẬP MÔN' : 'LỘ TRÌNH HỌC'} back={back}>
      <Banner
        title={route.name === 'n5' ? 'Lớp học N5' : 'Hành trình học tập'}
        subtitle={
          route.name === 'n5'
            ? 'Đi theo các mốc bài học. Bài mới mở khi bạn hoàn thành bài phía trước.'
            : 'Chinh phục từng bài học để đón học sinh và phát triển ngôi trường.'
        }
      />
      {route.name === 'learning' ? (
        <>
          {[
            ['JLPT N5', 'Từ bảng chữ cái đến nghe và đọc cơ bản', 'flag'],
            ['JLPT N4', 'Từ vựng, ngữ pháp và giao tiếp sơ trung cấp', 'school_outlined'],
            ['Giao tiếp cơ bản', 'Tình huống thường gặp trong đời sống', 'forum_outlined'],
          ].map(([title, sub, icon], i) => (
            <button
              key={title}
              className="f-catalog"
              onClick={() => i === 0 && push({ name: 'n5' })}
            >
              <span className="f-circle">
                <Icon name={icon} />
              </span>
              <section>
                <strong>{title}</strong>
                <p>{sub}</p>
                <b>
                  {i === 0
                    ? school.lessons.length + ' / ' + lessons.length + ' bài hoàn thành'
                    : 'Đang xây dựng'}
                </b>
                {i === 0 && <progress value={school.lessons.length} max={lessons.length || 10} />}
              </section>
              <Icon name={i ? 'lock_outline' : 'chevron_right'} />
            </button>
          ))}
          {free}
        </>
      ) : (
        <>
          <Paper className="f-path-progress">
            <b>GIAI ĐOẠN NHẬP MÔN · JLPT N5</b>
            <p>Từ Hiragana cơ bản đến câu giao tiếp hằng ngày.</p>
            <p>
              {school.lessons.length} / {lessons.length} bài đã hoàn thành
            </p>
            <progress value={school.lessons.length} max={lessons.length || 10} />
          </Paper>
          {units.map((u, i) => (
            <section className="f-unit" key={i}>
              <h2>{u.title}</h2>
              {u.lessons.map((l) => {
                const index = lessons.indexOf(l),
                  completed = school.lessons.includes(l.id),
                  unlocked = index === 0 || school.lessons.includes(lessons[index - 1].id);
                return (
                  <button
                    key={l.id}
                    className="f-lesson-node"
                    disabled={!unlocked}
                    onClick={() => push({ name: 'lesson', lesson: l })}
                  >
                    <span className="f-circle">
                      {completed ? (
                        <Icon name="check" />
                      ) : unlocked ? (
                        index + 1
                      ) : (
                        <Icon name="lock_outline" />
                      )}
                    </span>
                    <section>
                      <strong>{l.title}</strong>
                      <p>{l.goal}</p>
                    </section>
                    <Icon name="chevron_right" />
                  </button>
                );
              })}
            </section>
          ))}
          {free}
        </>
      )}
    </Room>
  );
}
