export interface Profile {
  principalName: string;
  schoolName: string;
  entryLevel: string;
  dailyGoal: number;
}
export interface Placement {
  id: string;
  kind: string;
  x: number;
  y: number;
  rotated: boolean;
}
export interface Reward {
  gold: number;
  wood: number;
  knowledge: number;
  xp: number;
}
export interface School {
  questProgress?: Record<string, number>;
  study?: { todayKey: string; todayCount: number; activityDays: string[] };
  storyIntroduced?: boolean;
  id: string;
  ownerId: string;
  profile: Profile;
  version: number;
  gold: number;
  wood: number;
  knowledge: number;
  xp: number;
  seenLevel: number;
  plots: number[];
  placements: Placement[];
  facilities: Record<string, { level: number; gold: number; wood: number }>;
  lessons: string[];
  bestStars: Record<string, number>;
  claimed: string[];
  residents: string[];
  decorated: string[];
  attempts: Record<string, number>;
  reviewDays: string[];
  daily: Record<string, { correct: number; sessions: number }>;
  upgrades: number;
  review: Record<
    string,
    {
      wrong: number;
      due: string;
      repetitions?: number;
      intervalDays?: number;
      easeFactor?: number;
      lapses?: number;
    }
  >;
  history: HistoryEntry[];
}
export interface HistoryEntry {
  sessionId: string;
  activity: string;
  level: number;
  answered: number;
  correct: number;
  stars: number;
  time: string;
  reward: Reward;
}
export interface SchoolVisitSummary {
  id: string;
  name: string;
  level: number;
}

export interface SchoolVisitPage {
  schools: SchoolVisitSummary[];
  nextCursor: string | null;
}

export interface SchoolVisitSettings {
  enabled: boolean;
}

export interface SchoolVisit extends SchoolVisitSummary {
  campus: Pick<School, 'plots' | 'placements' | 'residents'> & {
    facilities: Record<string, { level: number }>;
  };
}

export interface Question {
  id: string;
  type: string;
  skillCategory: string;
  difficultyLevel: number;
  version: number;
  text: string;
  options?: string[];
  correctOptionIndex?: number;
  explanation?: string;
  expectedText?: string;
  audioUrl?: string;
  jumbledWords?: string[];
  correctOrder?: string[];
  sentenceWithBlank?: string;
  kanji?: string;
  stem?: string;
  baseForm?: string;
  forms?: Record<string, string>;
  content?: string;
  questions?: Question[];
}
export interface PublicQuestion {
  baseForm?: string;
  meaning?: string;
  passageTitle?: string;
  id: string;
  type: string;
  skillCategory: string;
  text: string;
  options?: string[];
  words?: string[];
  kanji?: string;
  content?: string;
  audioText?: string;
  audioUrl?: string;
  form?: string;
}
export interface Lesson {
  id: string;
  title: string;
  goal: string;
  note: string;
  passage?: string;
  isListening?: boolean;
  examples: {
    japanese: string;
    reading: string;
    meaning: string;
    characters?: { glyph: string; reading: string }[];
  }[];
  questions: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    audioText?: string;
  }[];
}
export interface Unit {
  title: string;
  lessons: Lesson[];
}
export interface Item {
  kind: string;
  name: string;
  width: number;
  height: number;
  gold: number;
  wood: number;
  plot?: number;
  lessons?: number;
  schoolLevel?: number;
  facility?: boolean;
}
