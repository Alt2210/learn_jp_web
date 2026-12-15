export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export const startingElo = 1000;
export const rankedSpeedMs = 30_000;
export const rankedReadingMs = 45_000;
export const rankedListeningMs = 20_000;
export const rankedAudioMs = 15_000;
export const rankedSectionBreakMs = 5_000;
export const rankedDurationMs =
  rankedSpeedMs + rankedReadingMs + 2 * rankedListeningMs + 3 * rankedSectionBreakMs;
export const rankedSkipDelayMs = 3000;
export const rankedLeaderboardPageSize = 25;
export const rankedIntroMs = 5000;
export const rankedWinReward = { gold: 30, wood: 15, knowledge: 5 };
export const rankedDailyRewardWins = 3;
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
  schoolLevel?: number;
}

export type RankedSectionScores = Record<RankedSection, number>;
export interface RankedResult {
  outcome: 'win' | 'loss' | 'draw';
  eloChange: number;
  reward?: typeof rankedWinReward;
}

export interface RankedHistoryEntry {
  id: string;
  endedAt: number;
  level: JlptLevel;
  opponent: string;
  score: number;
  opponentScore: number;
  sections: RankedSectionScores | null;
  opponentSections: RankedSectionScores | null;
  eloBefore: number;
  result: RankedResult;
}

export const rankedSkillNames = {
  vocabulary: 'Từ vựng',
  kanji: 'Chữ Hán',
  grammar: 'Ngữ pháp',
  reading: 'Đọc hiểu',
  listening: 'Nghe hiểu',
} as const;

export type RankedSkill = keyof typeof rankedSkillNames;
export type RankedSkillCounts = Record<RankedSkill, { correct: number; answered: number }>;

export function emptyRankedSkillCounts(): RankedSkillCounts {
  return {
    vocabulary: { correct: 0, answered: 0 },
    kanji: { correct: 0, answered: 0 },
    grammar: { correct: 0, answered: 0 },
    reading: { correct: 0, answered: 0 },
    listening: { correct: 0, answered: 0 },
  };
}

export const rankedProgressLimit = 30;

export interface RankedProgressMatch {
  id: string;
  endedAt: number;
  level: JlptLevel;
  eloBefore: number;
  eloAfter: number;
  skills: RankedSkillCounts;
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
  phase?: RankedPhase | null;
  phaseComplete?: boolean;
  questionIndex?: number;
  questionToken?: string;
  lastAnswer?: { index: number; correct: boolean; points: number };
  result: RankedResult | null;
}

export interface RankedReviewItem {
  index: number;
  number: number;
  question: RankedQuestion;
  submitted: RankedAnswer | null;
  expected: RankedAnswer;
  correct: boolean | null;
  points: number;
}

export type RankedSection = 'speed' | 'reading' | 'listening';

export type RankedPhase = { startsAt: number; endsAt: number } & (
  | { kind: 'speed' | 'reading' }
  | { kind: 'listening'; number: 1 | 2; answerOpensAt: number; audioUrl: string; prompt: string }
  | { kind: 'break'; section: RankedSection; youPoints: number; opponentPoints: number }
);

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
