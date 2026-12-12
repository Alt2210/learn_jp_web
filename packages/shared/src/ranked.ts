export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export const startingElo = 1000;
export const rankedDurationMs = 120_000;
export const rankedSkipDelayMs = 3000;
export const rankedLeaderboardPageSize = 25;
export const ranks = [
  { title: 'Sắt', icon: 'iron_rank.png', minimum: 0, level: 'N5' },
  { title: 'Đồng', icon: 'bronze_rank.png', minimum: 1100, level: 'N5' },
  { title: 'Bạc', icon: 'silver_rank.png', minimum: 1200, level: 'N4' },
  { title: 'Vàng', icon: 'gold_rank.png', minimum: 1350, level: 'N3' },
  { title: 'Bạch Kim', icon: 'platinum_rank.png', minimum: 1500, level: 'N2' },
  { title: 'Kim Cương', icon: 'diamond_rank.png', minimum: 1700, level: 'N1' },
  { title: 'Thách Đấu', icon: 'challanger.png', minimum: 1900, level: 'N1' },
] as const satisfies readonly { title: string; icon: string; minimum: number; level: JlptLevel }[];

export function rankForElo(elo: number) {
  return ranks.filter((rank) => elo >= rank.minimum).at(-1) ?? ranks[0];
}

export type RankedAnswer = string | number | number[];

export type RankedQuestion = { prompt: string } & (
  | { kind: 'reading-kana' }
  | { kind: 'arrange'; tokens: string[] }
  | { kind: 'meaning'; options: string[] }
  | { kind: 'reading'; options: string[]; passage: string }
  | { kind: 'listening'; options: string[]; audioUrl: string }
);

export interface RankedScore {
  name: string;
  elo: number;
  score: number;
  answered: number;
  elapsedMs: number | null;
}

export interface RankedMatchView {
  id: string;
  level: JlptLevel;
  startsAt: number;
  endsAt: number;
  total: number;
  you: RankedScore;
  opponent: RankedScore;
  question: (RankedQuestion & { points: number }) | null;
  blockedUntil: number | null;
  result: { outcome: 'win' | 'loss' | 'draw'; eloChange: number } | null;
}

export interface RankedStatus {
  elo: number;
  serverTime: number;
  searching: boolean;
  match: RankedMatchView | null;
}

export interface RankedLeaderboard {
  entries: { position: number; name: string; elo: number; isYou: boolean; played: boolean }[];
  you: { position: number; elo: number } | null;
  page: number;
  totalPages: number;
  totalPlayers: number;
}
