import { findLibraryExercise } from '@/data/exercises';
import { activeDays, computeStreak } from '@/lib/activity';
import { exerciseKey } from '@/lib/strength';
import type { ActivityLog, ExerciseLog, MeasurementEntry, WeightEntry, WellnessEntry, WorkoutLogEntry } from '@/types';

const DAY = 86_400_000;

/**
 * Retention state — the SINGLE shared schema for all retention phases.
 * Stored under the `forge.retention` localStorage key via useStoredState
 * (see src/lib/storage.ts; the `forge.` prefix is added automatically).
 * Only XP-earning events are stored here: quest completion is derived from
 * the real logs on every render (see questStatusForDay) and recorded into
 * questDays the first time a quest becomes complete for that day, so XP is
 * never lost if a log is later deleted. `freezesUsed` counts freezes already
 * spent per ISO calendar week (key `YYYY-Www`); Phase 2 may add
 * user-activated freezes on top of the derived rescue below.
 */
export type RetentionState = {
  /** Date key `YYYY-MM-DD` -> quest ids completed (and banked as XP) that day. */
  questDays: Record<string, string[]>;
  /** ISO week key `YYYY-Www` -> number of streak freezes spent that week. */
  freezesUsed: Record<string, number>;
  /** Joined challenges: challenge id -> when the user joined (ISO date). */
  challenges?: Record<string, { joinedAt: string }>;
};

export type QuestId = 'train' | 'weigh' | 'log-extra';

export type Quest = {
  id: QuestId;
  title: string;
  description: string;
  xp: number;
};

/** The three daily quests, derived only from logs the app already keeps. */
export const QUESTS: Quest[] = [
  { id: 'train', title: 'יום פעיל', description: 'אימון, תרגיל מתועד או פעילות היום', xp: 50 },
  { id: 'weigh', title: 'שקילה יומית', description: 'תיעוד משקל גוף היום', xp: 20 },
  { id: 'log-extra', title: 'תיעוד נוסף', description: 'פעילות, מדידה או מדד רווחה היום', xp: 30 },
];

const QUEST_XP: Record<QuestId, number> = { train: 50, weigh: 20, 'log-extra': 30 };

/** Local `YYYY-MM-DD` key for a date (local time, not UTC — matches the app's sameDay logic). */
export function toDateKey(date: Date | string): string {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayKey(now = new Date()): string {
  return toDateKey(now);
}

/** ISO-8601 week key `YYYY-Www` for a date (Monday-first, week 1 holds the first Thursday). */
export function weekKey(date: Date | string): string {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  // Shift to Thursday of this week to get the ISO week-year.
  const thursday = new Date(d);
  thursday.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const year = thursday.getFullYear();
  const jan1 = new Date(year, 0, 1);
  const week = Math.ceil(((thursday.getTime() - jan1.getTime()) / DAY + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}

const dayStart = (d: Date | string) => {
  const out = new Date(d);
  out.setHours(0, 0, 0, 0);
  return out.getTime();
};

const sameLocalDay = (a: string, b: string) => toDateKey(a) === toDateKey(b);

// ---------------------------------------------------------------- XP / levels

/** XP thresholds for levels 1..10. */
export const LEVEL_THRESHOLDS = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];

export const LEVEL_NAMES = [
  'מתחיל',
  'מתאמן',
  'עקבי',
  'חזק',
  'לוחם',
  'אלוף',
  'מאסטר',
  'אגדה',
  'אגדת ברזל',
  'פורג׳ אגדי',
] as const;

export type LevelInfo = {
  level: number;
  name: string;
  /** XP earned inside the current level. */
  xpIntoLevel: number;
  /** XP needed to go from this level to the next (0 at the max level). */
  xpForNextLevel: number;
  /** Progress through the current level, 0..1 (1 at the max level). */
  progress: number;
};

export function levelForXp(xp: number): LevelInfo {
  let idx = 0;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i]) idx = i;
  }
  const isMax = idx === LEVEL_THRESHOLDS.length - 1;
  const current = LEVEL_THRESHOLDS[idx];
  const next = isMax ? current : LEVEL_THRESHOLDS[idx + 1];
  const xpIntoLevel = xp - current;
  const xpForNextLevel = isMax ? 0 : next - current;
  return {
    level: idx + 1,
    name: LEVEL_NAMES[idx],
    xpIntoLevel,
    xpForNextLevel,
    progress: isMax ? 1 : Math.max(0, Math.min(1, xpIntoLevel / xpForNextLevel)),
  };
}

/** Total XP banked across all recorded quest days (unknown ids are ignored). */
export function totalXp(questDays: Record<string, string[]>): number {
  let total = 0;
  for (const ids of Object.values(questDays)) {
    for (const id of ids) total += QUEST_XP[id as QuestId] ?? 0;
  }
  return total;
}

// --------------------------------------------------------------------- quests

export type QuestDayInput = {
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
  weights: WeightEntry[];
  measurements: MeasurementEntry[];
  wellness: WellnessEntry[];
  /** Day to check, defaults to today. */
  date?: Date | string;
};

/** Quest ids completed on the given day, derived from the real logs. */
export function questStatusForDay(input: QuestDayInput): QuestId[] {
  const day = input.date ? toDateKey(input.date) : todayKey();
  const done: QuestId[] = [];
  const isToday = (date: string) => toDateKey(date) === day;
  const trained =
    input.workoutLog.some((l) => isToday(l.date)) ||
    input.exerciseLogs.some((l) => isToday(l.date)) ||
    input.activities.some((a) => isToday(a.date));
  if (trained) done.push('train');
  if (input.weights.some((w) => isToday(w.date))) done.push('weigh');
  if (
    input.activities.some((a) => isToday(a.date)) ||
    input.measurements.some((m) => isToday(m.date)) ||
    input.wellness.some((w) => sameLocalDay(w.date, day))
  ) {
    done.push('log-extra');
  }
  return done;
}

// ------------------------------------------------------- streak + freeze

export type StreakWithFreeze = {
  /** Length in calendar days of the current run (freeze-rescued if needed). */
  days: number;
  /** Active days inside the current run. */
  activeInRun: number;
  /** Freezes spent in the current calendar week (stored + the rescue below, if any). */
  freezesUsedThisWeek: number;
  /** A freeze is still available this week. */
  freezeAvailable: boolean;
  /** Local `YYYY-MM-DD` key of the missed day a freeze rescued, if any. */
  frozenDayKey: string | null;
};

/**
 * Streak with one freeze per calendar week.
 *
 * Rule (deterministic, derived — nothing is written here): the base streak
 * comes from computeStreak, which already tolerates rest gaps of up to 2 days
 * between active days. A freeze covers exactly ONE extra missed day beyond
 * that tolerance — i.e. a gap of 3 missed days (4 days) between two active
 * days, or between the last active day and today. The frozen day is the
 * missed day just before the run resumes (or just before today, for a tail
 * gap). The freeze is spent for the week of that frozen day and only if
 * `freezesUsed` shows no freeze spent that week yet (max 1 per week).
 * Because the rescue is derived from the same `days` on every render, it is
 * idempotent: it can never double-consume, and it stops applying by itself
 * once the user is active again. `freezesUsed` therefore records freezes
 * spent elsewhere (e.g. a user-activated freeze in a later phase) and blocks
 * a second rescue in the same week. At most one freeze is applied per run.
 */
export function streakWithFreeze(days: number[], freezesUsed: Record<string, number>, now = new Date()): StreakWithFreeze {
  const today = dayStart(now);
  const currentWeek = weekKey(now);
  const storedThisWeek = freezesUsed[currentWeek] ?? 0;
  const base = computeStreak(days, now);
  const noFreeze = {
    days: base.days,
    activeInRun: base.activeInRun,
    freezesUsedThisWeek: storedThisWeek,
    freezeAvailable: storedThisWeek < 1,
    frozenDayKey: null as string | null,
  };
  if (!days.length) return noFreeze;
  const sorted = [...days].sort((a, b) => a - b);
  const last = sorted[sorted.length - 1];
  const tailGap = (today - last) / DAY;
  // The run must still reach today: last active at most 4 days ago (3 days
  // is the normal tolerance, the 4th day is the one the freeze buys).
  if (tailGap > 4) return noFreeze;

  // Walk back from the most recent active day, allowing normal gaps (<=3
  // days between actives) and exactly one 4-day gap covered by a freeze.
  let runStart = last;
  let activeInRun = 1;
  let frozenDay: number | null = null;
  for (let i = sorted.length - 2; i >= 0; i--) {
    const gap = (runStart - sorted[i]) / DAY;
    if (gap <= 3) {
      runStart = sorted[i];
      activeInRun++;
    } else if (gap === 4 && frozenDay === null) {
      const candidate = runStart - DAY; // missed day just before the run resumes
      if ((freezesUsed[weekKey(new Date(candidate))] ?? 0) >= 1) break;
      frozenDay = candidate;
      runStart = sorted[i];
      activeInRun++;
    } else {
      break;
    }
  }

  // Tail gap: last active exactly 4 days before today — the freeze buys the
  // missed day just before today.
  if (frozenDay === null && tailGap === 4) {
    const candidate = today - DAY;
    if ((freezesUsed[weekKey(new Date(candidate))] ?? 0) < 1) frozenDay = candidate;
  }

  if (frozenDay === null) return noFreeze;

  const frozenWeek = weekKey(new Date(frozenDay));
  const freezeSpentHere = frozenWeek === currentWeek;
  return {
    days: Math.round((today - runStart) / DAY) + 1,
    activeInRun,
    freezesUsedThisWeek: storedThisWeek + (freezeSpentHere ? 1 : 0),
    freezeAvailable: storedThisWeek + (freezeSpentHere ? 1 : 0) < 1,
    frozenDayKey: toDateKey(new Date(frozenDay)),
  };
}

/** Longest run in calendar days, using the same gap tolerance as computeStreak (<=3 days between active days). */
export function longestStreak(days: number[]): number {
  if (!days.length) return 0;
  const sorted = [...days].sort((a, b) => a - b);
  let best = 1;
  let runStart = sorted[0];
  let prev = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if ((sorted[i] - prev) / DAY <= 3) {
      prev = sorted[i];
    } else {
      best = Math.max(best, Math.round((prev - runStart) / DAY) + 1);
      runStart = sorted[i];
      prev = sorted[i];
    }
  }
  return Math.max(best, Math.round((prev - runStart) / DAY) + 1);
}

/** Whole days since the most recent active day (null when there is none yet). */
export function daysSinceLastActive(days: number[], now = new Date()): number | null {
  if (!days.length) return null;
  return Math.max(0, Math.floor((dayStart(now) - days[days.length - 1]) / DAY));
}

/** Total XP banked from quest days whose date falls in [from, to). Date keys are ISO `YYYY-MM-DD`, so plain string comparison works. */
export function xpInRange(questDays: Record<string, string[]>, from: Date, to: Date): number {
  const fromKey = toDateKey(from);
  const toKey = toDateKey(to);
  let total = 0;
  for (const [key, ids] of Object.entries(questDays)) {
    if (key < fromKey || key >= toKey) continue;
    for (const id of ids) total += QUEST_XP[id as QuestId] ?? 0;
  }
  return total;
}

// ----------------------------------------------------------------- challenges

export type ChallengeId = '30-day' | 'squat';

export type Challenge = {
  id: ChallengeId;
  title: string;
  description: string;
  /** Challenge window in days from joining. */
  durationDays: number;
  /** How many counted events complete the challenge. */
  target: number;
};

/** Joinable challenges. Progress is always derived from the real logs — nothing is stored except the join date. */
export const CHALLENGES: Challenge[] = [
  { id: '30-day', title: 'אתגר 30 הימים', description: '20 ימים פעילים בתוך 30 ימים מההצטרפות', durationDays: 30, target: 20 },
  { id: 'squat', title: 'אתגר הסקוואט', description: '8 אימוני סקוואט מתועדים בתוך 30 ימים מההצטרפות', durationDays: 30, target: 8 },
];

/** Squat variants that do NOT count as a back-squat session (Bulgarian, goblet, front, hack, …). */
const SQUAT_EXCLUDE = ['בולגרי', 'bulgarian', 'split', 'ספליט', 'goblet', 'גובלט', 'front', 'קדמי', 'hack', 'האק', 'pistol', 'jump', 'קפיצה', 'wall', 'קיר', 'sissy'];

/**
 * True when an exercise log counts as a back-squat session for the squat
 * challenge: the library maps it to `back-squat`, or the name contains
 * 'סקוואט'/'squat' — excluding known variants (Bulgarian, goblet, front…).
 */
export function isSquatExercise(name: string): boolean {
  const key = exerciseKey(name);
  if (SQUAT_EXCLUDE.some((w) => key.includes(w))) return false;
  if (findLibraryExercise(name)?.id === 'back-squat') return true;
  return key.includes('סקוואט') || key.includes('squat');
}

export type ChallengeProgress = {
  challenge: Challenge;
  joinedAt: string;
  /** Counted events inside the challenge window. */
  current: number;
  target: number;
  completed: boolean;
  /** Whole days left in the window (0 once it ends). */
  daysRemaining: number;
  /** ISO date the window ends. */
  endDate: string;
};

export type ChallengeProgressInput = {
  workoutLog: WorkoutLogEntry[];
  exerciseLogs: ExerciseLog[];
  activities: ActivityLog[];
};

/**
 * Progress for one joined challenge, derived from the logs since joining.
 * The window starts at local midnight of the join day and lasts
 * `durationDays` days. '30-day' counts active days (same definition as the
 * streak); 'squat' counts logged back-squat sessions.
 */
export function challengeProgress(challenge: Challenge, joinedAt: string, input: ChallengeProgressInput, now = new Date()): ChallengeProgress {
  const start = dayStart(joinedAt);
  const end = start + challenge.durationDays * DAY;
  const inWindow = (date: string) => {
    const t = new Date(date).getTime();
    return t >= start && t < end;
  };
  let current = 0;
  if (challenge.id === '30-day') {
    current = activeDays(input.workoutLog, input.exerciseLogs, input.activities).filter((d) => d >= start && d < end).length;
  } else {
    current = input.exerciseLogs.filter((l) => inWindow(l.date) && isSquatExercise(l.exercise)).length;
  }
  return {
    challenge,
    joinedAt,
    current,
    target: challenge.target,
    completed: current >= challenge.target,
    daysRemaining: Math.max(0, Math.ceil((end - now.getTime()) / DAY)),
    endDate: new Date(end).toISOString(),
  };
}

// --------------------------------------------------------------------- nudges

export type Nudge = {
  id: string;
  title: string;
  body: string;
  actionLabel?: string;
  actionTab?: 'scan' | 'train' | 'progress';
};

export type NudgeInput = {
  /** Whole days since the last active day (null = never active). */
  daysSinceLastActive: number | null;
  weights: WeightEntry[];
  wellness: WellnessEntry[];
  /** ISO date of the latest Legacy check-in, or null when there is none. */
  legacyLastDate: string | null;
  isTrainingDay?: boolean;
  now?: Date;
};

/** Up to 2 nudges, pure and deterministic. Priority: rest (fatigue) → get moving → plateau → monthly check-in. */
export function getNudges(input: NudgeInput): Nudge[] {
  const now = input.now ?? new Date();
  const nudges: Nudge[] = [];

  const sortedWellness = [...input.wellness].sort((a, b) => a.date.localeCompare(b.date));
  const latestWellness = sortedWellness[sortedWellness.length - 1];
  if (latestWellness && latestWellness.fatigue >= 7) {
    nudges.push({
      id: 'fatigue',
      title: 'הגוף מבקש מנוחה',
      body: 'העייפות האחרונה שתועדה גבוהה (7 ומעלה). שקלו יום מנוחה או אימון קליל היום.',
    });
  }

  if (input.daysSinceLastActive === null || input.daysSinceLastActive >= 2) {
    nudges.push({
      id: 'inactive',
      title: input.isTrainingDay ? 'היום יום אימון — בואו נתחיל' : 'חזרה קצרה לשגרה',
      body:
        input.daysSinceLastActive === null
          ? 'עוד לא תועד אימון. אימון קצר של 20 דקות מספיק כדי להתחיל את הרצף.'
          : `עברו ${input.daysSinceLastActive} ימים מאז הפעילות האחרונה. אימון קצר יספיק כדי לחזור לשגרה.`,
      actionLabel: 'פתיחת האימון',
      actionTab: 'train',
    });
  }

  const cutoff = now.getTime() - 14 * DAY;
  const recentWeights = [...input.weights]
    .filter((w) => new Date(w.date).getTime() >= cutoff)
    .map((w) => w.weightKg);
  if (recentWeights.length >= 4) {
    const spread = Math.max(...recentWeights) - Math.min(...recentWeights);
    if (spread < 0.5) {
      nudges.push({
        id: 'plateau',
        title: 'המשקל תקוע כבר שבועיים',
        body: 'ב-14 הימים האחרונים המשקל כמעט לא זז (פחות מחצי קילו). שינוי קטן בתזונה או באימון יכול לשבור את הקיפאון.',
        actionLabel: 'צפייה בהתקדמות',
        actionTab: 'progress',
      });
    }
  }

  const lastLegacy = input.legacyLastDate ? new Date(input.legacyLastDate).getTime() : null;
  if (lastLegacy === null || (now.getTime() - lastLegacy) / DAY >= 28) {
    nudges.push({
      id: 'legacy',
      title: 'זמן לבדיקת Legacy חודשית',
      body:
        lastLegacy === null
          ? 'עוד לא תועדה בדיקת Legacy. צלמו תמונות חדשות כדי שיהיה למה להשוות.'
          : 'עברו יותר מ-28 ימים מאז בדיקת ה-Legacy האחרונה. צלמו תמונות חדשות והשוו להתקדמות.',
      actionLabel: 'סריקה חדשה',
      actionTab: 'scan',
    });
  }

  return nudges.slice(0, 2);
}

// ------------------------------------------------------------------ reminders

export type ReminderInput = {
  isTrainingDay: boolean;
  hasWeighedToday: boolean;
  /** Whole days since the last active day (null = never active). */
  daysSinceLastActive: number | null;
  /** ISO date of the latest Legacy check-in, or null when there is none. */
  lastLegacyDate: string | null;
  now?: Date;
};

/** Date-based reminder strings for today (Hebrew). */
export function getReminders(input: ReminderInput): string[] {
  const now = input.now ?? new Date();
  const reminders: string[] = [];
  if (input.isTrainingDay) reminders.push('היום יום אימון — אל תשכחו לפתוח את התוכנית');
  if (!input.hasWeighedToday) reminders.push('עוד לא נשקלתם היום');
  if (input.daysSinceLastActive === null) {
    reminders.push('עוד לא תועד אימון — זה זמן טוב להתחיל');
  } else if (input.daysSinceLastActive >= 2) {
    reminders.push(`עברו ${input.daysSinceLastActive} ימים מאז האימון האחרון`);
  }
  const lastLegacy = input.lastLegacyDate ? new Date(input.lastLegacyDate).getTime() : null;
  if (lastLegacy === null || (now.getTime() - lastLegacy) / DAY >= 28) {
    reminders.push('בדיקת Legacy חודשית ממתינה — צלמו תמונות חדשות');
  }
  return reminders;
}
