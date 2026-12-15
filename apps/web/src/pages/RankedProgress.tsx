import { useEffect, useState } from 'react';
import {
  emptyRankedSkillCounts,
  rankedProgressLimit,
  rankedSkillNames,
  type JlptLevel,
  type RankedProgressMatch,
  type RankedSkill,
} from '@learnjp/shared';
import { api } from '../api';
import { GameButton, Paper } from '../components/ui';

const skillKeys = Object.keys(rankedSkillNames) as RankedSkill[];
const skillWindow = 5;
const matchDate = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
});

export default function RankedProgress() {
  const [matches, setMatches] = useState<RankedProgressMatch[]>();
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    api<RankedProgressMatch[]>('/ranked/progress', { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setMatches(result);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [retry]);

  if (error)
    return (
      <Paper>
        <p className="f-error" role="alert">
          {error}
        </p>
        <GameButton
          compact
          onClick={() => {
            setError('');
            setRetry((value) => value + 1);
          }}
        >
          Thử lại
        </GameButton>
      </Paper>
    );
  if (!matches)
    return (
      <Paper>
        <p role="status">Đang tải tiến bộ xếp hạng…</p>
      </Paper>
    );
  if (!matches.length)
    return (
      <Paper>
        <p>Hoàn thành trận xếp hạng đầu tiên để xem lịch sử Elo và thống kê kỹ năng.</p>
      </Paper>
    );

  return (
    <div className="f-ranked-progress">
      <EloHistory matches={matches} />
      <SkillProgress matches={matches} />
    </div>
  );
}

function EloHistory({ matches }: { matches: RankedProgressMatch[] }) {
  const [selectedIndex, setSelectedIndex] = useState(matches.length - 1);
  const selected = matches[selectedIndex];
  const scores = matches.map(({ eloAfter }) => eloAfter);
  const startingScore = matches[0].eloBefore;
  const low = Math.floor((Math.min(startingScore, ...scores) - 1) / 10) * 10;
  const high = Math.ceil((Math.max(startingScore, ...scores) + 1) / 10) * 10;
  const ticks = [high, (low + high) / 2, low].map((score) => Math.max(0, score));
  const x = (index: number) => 49 + (index * 318) / matches.length;
  const y = (score: number) => 16 + (160 * (high - score)) / (high - low);
  const segments = matches.map(({ eloBefore, eloAfter }, index) => {
    const before = index > 0 && scores[index - 1] !== eloBefore ? x(index + 0.5) : x(index);
    return `M ${before},${y(eloBefore)} L ${x(index + 1)},${y(eloAfter)}`;
  });
  const change = selected.eloAfter - selected.eloBefore;

  return (
    <Paper className="f-ranked-progress-card">
      <h2>Lịch sử Elo</h2>
      <p className="f-ranked-note">
        {matches.length} trận gần nhất · Tối đa {rankedProgressLimit} trận
      </p>
      <svg
        viewBox="0 0 380 205"
        className="f-ranked-elo-chart"
        role="img"
        aria-label={`Biểu đồ Elo theo trận, từ ${startingScore} đến ${scores.at(-1)} Elo`}
      >
        {Array.from(new Set(ticks), (score) => (
          <g key={score}>
            <line x1={49} x2={367} y1={y(score)} y2={y(score)} className="f-ranked-elo-grid" />
            <text x={42} y={y(score)} textAnchor="end" dominantBaseline="middle">
              {score}
            </text>
          </g>
        ))}
        <path d={segments.join(' ')} className="f-ranked-elo-line" />
        <circle
          cx={x(selectedIndex + 1)}
          cy={y(selected.eloAfter)}
          r={5}
          className="f-ranked-elo-point"
        />
        <text x={49} y={201}>
          Trước trận 1
        </text>
        <text x={367} y={201} textAnchor="end">
          Trận {matches.length}
        </text>
      </svg>
      {matches.length > 1 && (
        <input
          type="range"
          min={1}
          max={matches.length}
          value={selectedIndex + 1}
          aria-label="Chọn trận để xem Elo"
          onChange={(event) => setSelectedIndex(Number(event.target.value) - 1)}
        />
      )}
      <div className="f-ranked-elo-detail">
        <span>
          Trận {selectedIndex + 1} · {matchDate.format(selected.endedAt)}
        </span>
        <strong>
          {selected.eloBefore} → {selected.eloAfter} Elo ({change > 0 ? '+' : ''}
          {change})
        </strong>
      </div>
    </Paper>
  );
}

function sumSkills(matches: RankedProgressMatch[]) {
  const counts = emptyRankedSkillCounts();
  for (const match of matches) {
    for (const skill of skillKeys) {
      counts[skill].correct += match.skills[skill].correct;
      counts[skill].answered += match.skills[skill].answered;
    }
  }
  return counts;
}

function accuracy({ answered, correct }: { answered: number; correct: number }) {
  return answered ? Math.round((100 * correct) / answered) : null;
}

const radarCenter = { x: 180, y: 140 };

function radarPoint(axis: number, radius: number) {
  const angle = (axis * Math.PI * 2) / skillKeys.length;
  return {
    x: radarCenter.x + Math.sin(angle) * radius,
    y: radarCenter.y - Math.cos(angle) * radius,
  };
}

function RadarSeries({
  scores,
  earlier = false,
}: {
  scores: (number | null)[];
  earlier?: boolean;
}) {
  const points = scores.map((score, axis) => (score === null ? null : radarPoint(axis, score)));
  const complete = points.every((point) => point !== null);
  const segments = points.flatMap((point, axis) => {
    const next = points[(axis + 1) % points.length];
    return point && next ? [`M${point.x},${point.y} L${next.x},${next.y}`] : [];
  });

  return (
    <g className={earlier ? 'f-ranked-radar-earlier' : 'f-ranked-radar-recent'}>
      {complete ? (
        <polygon points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
      ) : (
        <path d={segments.join(' ')} fill="none" />
      )}
      {points.map((point, axis) =>
        point ? <circle key={skillKeys[axis]} cx={point.x} cy={point.y} r={3} /> : null,
      )}
    </g>
  );
}

function SkillRadar({
  scores,
  earlierScores,
}: {
  scores: (number | null)[];
  earlierScores: (number | null)[];
}) {
  const hasEarlierScores = earlierScores.some((score) => score !== null);
  return (
    <>
      <svg
        className="f-ranked-radar"
        viewBox="0 0 360 270"
        role="img"
        aria-label="Biểu đồ ngũ giác kỹ năng xếp hạng"
      >
        {[20, 40, 60, 80, 100].map((scale) => (
          <polygon
            key={scale}
            className="f-ranked-radar-grid"
            points={skillKeys
              .map((_, axis) => {
                const { x, y } = radarPoint(axis, scale);
                return `${x},${y}`;
              })
              .join(' ')}
          />
        ))}
        {skillKeys.map((skill, axis) => {
          const tip = radarPoint(axis, 100);
          const label = radarPoint(axis, 109);
          return (
            <g key={skill}>
              <line
                className="f-ranked-radar-grid"
                x1={radarCenter.x}
                y1={radarCenter.y}
                x2={tip.x}
                y2={tip.y}
              />
              <text
                x={label.x}
                y={label.y}
                textAnchor={axis === 0 ? 'middle' : axis < 3 ? 'start' : 'end'}
              >
                <tspan x={label.x} dy="-7">
                  {rankedSkillNames[skill]}
                </tspan>
                <tspan x={label.x} dy="16" className="f-ranked-radar-value">
                  {scores[axis] === null ? '—' : `${scores[axis]}%`}
                </tspan>
              </text>
            </g>
          );
        })}
        {hasEarlierScores && <RadarSeries scores={earlierScores} earlier />}
        <RadarSeries scores={scores} />
      </svg>
      <div className="f-ranked-radar-legend">
        <span>Nhóm trận gần nhất</span>
        {hasEarlierScores && <span className="f-ranked-radar-legend-earlier">Nhóm trận trước</span>}
      </div>
      {scores.some((score) => score === null) && (
        <p className="f-ranked-note">Dấu — chỉ kỹ năng chưa có câu trả lời để tính tỉ lệ.</p>
      )}
    </>
  );
}

function SkillProgress({ matches }: { matches: RankedProgressMatch[] }) {
  const [level, setLevel] = useState(matches[matches.length - 1].level);
  const levels = Array.from(new Set(matches.map((match) => match.level)))
    .sort()
    .reverse();
  const atLevel = matches.filter((match) => match.level === level);
  const recent = sumSkills(atLevel.slice(-skillWindow));
  const previous = sumSkills(atLevel.slice(-2 * skillWindow, -skillWindow));

  return (
    <Paper className="f-ranked-progress-card">
      <div className="f-ranked-progress-heading">
        <h2>Kỹ năng tiếng Nhật</h2>
        <select
          aria-label="Độ khó của đề đấu"
          value={level}
          onChange={(event) => setLevel(event.target.value as JlptLevel)}
        >
          {levels.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </div>
      <p className="f-ranked-note">
        Tỉ lệ đúng trên số câu đã trả lời trong {Math.min(skillWindow, atLevel.length)} trận {level}{' '}
        gần nhất.
      </p>
      <SkillRadar
        scores={skillKeys.map((skill) => accuracy(recent[skill]))}
        earlierScores={skillKeys.map((skill) => accuracy(previous[skill]))}
      />
      <details className="f-ranked-skill-details">
        <summary>Số câu đúng theo kỹ năng</summary>
        <ul className="f-ranked-skill-list">
          {skillKeys.map((skill) => {
            const label = rankedSkillNames[skill];
            const result = recent[skill];
            const score = accuracy(result);
            const prior = accuracy(previous[skill]);
            return (
              <li key={skill}>
                <div className="f-ranked-progress-heading">
                  <strong>{label}</strong>
                  <span>
                    {score === null
                      ? 'Chưa có dữ liệu'
                      : `${score}% · ${result.correct}/${result.answered} đúng`}
                  </span>
                </div>
                {prior !== null && (
                  <small>
                    Nhóm trận trước · {prior}% ({previous[skill].correct}/{previous[skill].answered}{' '}
                    đúng)
                  </small>
                )}
              </li>
            );
          })}
        </ul>
      </details>
    </Paper>
  );
}
