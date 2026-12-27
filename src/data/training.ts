import type { SplitType, TrainingEnv, TrainingScope, WorkoutPrefs } from '@/types';

export type EnvMeta = { id: TrainingEnv; label: string; description: string; equipment: string[] };

export const ENVIRONMENTS: EnvMeta[] = [
  { id: 'gym', label: 'חדר כושר', description: 'מכונות, כבלים, מוטות ומשקולות חופשיות', equipment: ['מכונות', 'כבלים', 'מוט ומשקולות', 'משקולות יד', 'ספסלים'] },
  { id: 'calisthenics', label: 'משקל גוף · קליסטניקס', description: 'מתח, מקבילים, טבעות ושכיבות סמיכה', equipment: ['מוט מתח', 'מקבילים', 'טבעות', 'משקל גוף'] },
  { id: 'home_dumbbells', label: 'משקולות יד · בית', description: 'משקולות יד, קטלבל וספסל מתכוונן', equipment: ['משקולות יד', 'קטלבל', 'ספסל מתכוונן'] },
  { id: 'park', label: 'פארק כושר · גינה ציבורית', description: 'עמדות מתח, ספסלים ומדרגות', equipment: ['מוט מתח', 'מקבילים', 'ספסלים', 'מדרגות'] },
  { id: 'running', label: 'ריצה · שטח · מסלול', description: 'אספלט, חוף, שבילים ואינטרוולים', equipment: ['מסלול ריצה', 'עליות', 'חול', 'אינטרוולים'] },
  { id: 'field', label: 'שדה · ציוד מאולתר', description: 'שק משקל, אבנים, ספסלים ותנאים משתנים', equipment: ['שק משקל', 'אבנים', 'ספסלים', 'תנאי שטח'] },
  { id: 'combat', label: 'אולם · שק אגרוף · קרב', description: 'עבודת עמידה, קומבינציות וכושר קרבי', equipment: ['שק אגרוף', 'עבודת עמידה', 'קומבינציות', 'כושר קרבי'] },
];

export const ENV_LABEL = Object.fromEntries(ENVIRONMENTS.map((e) => [e.id, e.label])) as Record<TrainingEnv, string>;

export function equipmentPool(envs: TrainingEnv[]) {
  return Array.from(new Set(ENVIRONMENTS.filter((e) => envs.includes(e.id)).flatMap((e) => e.equipment)));
}

export type SplitMeta = { id: SplitType; short: string; label: string; description: string; cycle: number };

export const SPLITS: SplitMeta[] = [
  { id: 'ab', short: 'AB', label: 'AB', description: 'שני אימונים מתחלפים: A לפלג גוף עליון, B לרגליים וליבה', cycle: 2 },
  { id: 'ppl', short: 'PPL', label: 'Push-Pull-Legs', description: 'דחיפה, משיכה ורגליים בסבב של שלושה אימונים', cycle: 3 },
  { id: 'push_pull', short: 'Push-Pull', label: 'Push-Pull', description: 'יום דחיפה ויום משיכה, כשהרגליים מתחלקות ביניהם', cycle: 2 },
  { id: 'upper_lower', short: 'Upper-Lower', label: 'Upper-Lower', description: 'פלג גוף עליון ותחתון לסירוגין, עם יום כבד ויום נפח', cycle: 2 },
  { id: 'full_body', short: 'Full Body', label: 'Full Body', description: 'כל הגוף בכל אימון, עם וריאציה בין הימים', cycle: 1 },
  { id: 'bro', short: 'Bro Split', label: 'Bro Split', description: 'קבוצת שריר אחת ביום: חזה, גב, כתפיים, רגליים וידיים', cycle: 5 },
];

export const SPLIT_META = Object.fromEntries(SPLITS.map((s) => [s.id, s])) as Record<SplitType, SplitMeta>;

export function frequencyLabel(split: SplitType, days: number) {
  const { short, cycle } = SPLIT_META[split];
  const rounds = days / cycle;
  if (Number.isInteger(rounds) && (rounds > 1 || cycle === 1)) return `${short} × ${rounds}`;
  if (rounds === 1) return `${short} · ${days} ימים`;
  return `${short} · ${days} ימים בסבב מתגלגל`;
}

export function recommendedSplit(days: number): SplitType {
  if (days <= 3) return 'full_body';
  if (days === 4) return 'upper_lower';
  return 'ppl';
}

export const EXCLUSION_PRESETS = [
  'ללא תרגילי כתפיים מבודדים',
  'ללא סקוואט עם מוט',
  'ללא קפיצות',
  'ללא תרגילים מעל הראש',
  'ללא דדליפט מהרצפה',
];

export const MAX_CUSTOM_EXCLUSIONS = 3;
export const MAX_EXCLUSION_LENGTH = 40;

const ENV_IDS = ENVIRONMENTS.map((e) => e.id);
const SPLIT_IDS = SPLITS.map((s) => s.id);

export function sanitizePrefs(p: unknown): WorkoutPrefs | null {
  const x = p as Partial<WorkoutPrefs> | null;
  if (!x || typeof x !== 'object' || !Array.isArray(x.environments)) return null;
  const environments = x.environments.filter((e): e is TrainingEnv => ENV_IDS.includes(e));
  if (!environments.length || !SPLIT_IDS.includes(x.split as SplitType)) return null;
  const int = (v: unknown, min: number, max: number, d: number) =>
    Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : d;
  const strings = (v: unknown, max: number) =>
    Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string').slice(0, max) : [];
  const scope: TrainingScope =
    x.scope === 'upper' || x.scope === 'lower' || x.scope === 'full' ? x.scope : 'full';
  return {
    environments,
    split: x.split as SplitType,
    daysPerWeek: int(x.daysPerWeek, 2, 6, 4),
    sessionMinutes: [30, 45, 60, 75, 90].includes(x.sessionMinutes as number) ? (x.sessionMinutes as number) : 60,
    focus: strings(x.focus, 6),
    exclusions: strings(x.exclusions, 10),
    runDays: int(x.runDays, 0, 4, 0),
    combatDays: int(x.combatDays, 0, 4, 0),
    scope,
  };
}
