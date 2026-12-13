import { useEffect, useRef, useState } from 'react';
import type { SchoolVisit, SchoolVisitPage, SchoolVisitSummary } from '@learnjp/shared';
import { api } from '../api';
import World, { type WorldControl } from '../features/campus/World';
import { GameButton, Icon, Paper, Room } from '../components/ui';
import './school-visits.css';

export default function SchoolVisits({ back }: { back: () => void }) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({ q: '', cursor: null as string | null });
  const [schools, setSchools] = useState<SchoolVisitSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ q: query.q });
    if (query.cursor) params.set('cursor', query.cursor);
    api<SchoolVisitPage>('/school-visits?' + params, { signal: controller.signal })
      .then((page) => {
        if (controller.signal.aborted) return;
        setSchools((current) => (query.cursor ? [...current, ...page.schools] : page.schools));
        setNextCursor(page.nextCursor);
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query]);

  function load(q: string, cursor: string | null) {
    setError('');
    setLoading(true);
    if (!cursor) {
      setSchools([]);
      setNextCursor(null);
    }
    setQuery({ q, cursor });
  }

  if (selected) return <SchoolVisitMap id={selected} back={() => setSelected(null)} />;

  return (
    <Room title="Ghé thăm trường" back={back} scene="office" width={680}>
      <Paper>
        <form
          className="f-visit-search"
          onSubmit={(event) => {
            event.preventDefault();
            load(search.trim(), null);
          }}
        >
          <input
            aria-label="Tên trường"
            placeholder="Tìm theo tên trường"
            type="search"
            maxLength={40}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button type="submit">Tìm trường</button>
        </form>
        <ul className="f-visit-list">
          {schools.map((school) => (
            <li key={school.id}>
              <div>
                <strong>{school.name}</strong>
                <span>Cấp {school.level}</span>
              </div>
              <GameButton
                compact
                onClick={() => setSelected(school.id)}
                title={'Thăm ' + school.name}
              >
                Thăm trường
              </GameButton>
            </li>
          ))}
        </ul>
        {loading ? (
          <p role="status">Đang tìm trường…</p>
        ) : error ? (
          <>
            <p className="f-error" role="alert">
              {error}
            </p>
            <GameButton compact onClick={() => load(query.q, query.cursor)}>
              Thử lại
            </GameButton>
          </>
        ) : schools.length === 0 ? (
          <p role="status">Không tìm thấy trường nào đang mở cửa.</p>
        ) : (
          nextCursor && (
            <GameButton compact onClick={() => load(query.q, nextCursor)}>
              Xem thêm
            </GameButton>
          )
        )}
      </Paper>
    </Room>
  );
}

function SchoolVisitMap({ id, back }: { id: string; back: () => void }) {
  const [visit, setVisit] = useState<SchoolVisit | null>(null);
  const [error, setError] = useState('');
  const control = useRef<WorldControl | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api<SchoolVisit>('/school-visits/' + encodeURIComponent(id), { signal: controller.signal })
      .then((school) => {
        if (!controller.signal.aborted) setVisit(school);
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [id]);

  if (!visit)
    return (
      <Room title="Ghé thăm trường" back={back} scene="office" width={680}>
        <Paper>
          {error ? (
            <p className="f-error" role="alert">
              {error}
            </p>
          ) : (
            <p role="status">Đang tải khuôn viên…</p>
          )}
        </Paper>
      </Room>
    );

  return (
    <section className="f-visit-campus" aria-label="Khuôn viên trường đang ghé thăm">
      <World
        school={visit.campus}
        control={control}
        readOnly
        objective=""
        draft={null}
        reset={0}
        paused={false}
      />
      <header className="f-appbar f-visit-header">
        <button aria-label="Quay về danh sách trường" onClick={back}>
          <Icon name="arrow_back" />
        </button>
        <div>
          <h1>{visit.name}</h1>
          <span>Cấp {visit.level} · Đang ghé thăm</span>
        </div>
      </header>
      <div className="f-map-controls">
        <GameButton
          compact
          icon="add_rounded"
          title="Phóng to"
          color="#f9e3a8"
          onClick={() => control.current?.zoom(1.25)}
        />
        <GameButton
          compact
          icon="remove_rounded"
          title="Thu nhỏ"
          color="#f9e3a8"
          onClick={() => control.current?.zoom(0.8)}
        />
        <GameButton
          compact
          icon="my_location_rounded"
          title="Về giữa khuôn viên"
          color="#f9e3a8"
          onClick={() => control.current?.home()}
        />
      </div>
    </section>
  );
}
