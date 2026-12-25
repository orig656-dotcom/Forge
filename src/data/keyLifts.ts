/**
 * Key lifts used for the strength tiers (Bronze → Apex).
 *
 * Thresholds are ratios of working weight to body weight, in tier order:
 * [Bronze, Silver, Gold, Platinum, Apex]. They are tuned for adult male lifters
 * (roughly: Bronze ≈ a few months of consistent training, Gold ≈ solid intermediate,
 * Apex ≈ competitive / elite); female lifters get the FEMALE_FACTOR scale below.
 *
 * Load conventions:
 * - barbell / machine: total weight on the bar or stack.
 * - dumbbell: the weight of ONE dumbbell (as people log it).
 * - bodyweight: only the ADDED load counts (belt/vest/dumbbell). Bronze is
 *   bodyweight only for `bronzeReps` clean reps, so its threshold is 0.
 *
 *   Lift                     Bronze  Silver  Gold   Platinum  Apex
 *   Weighted pull-up (+)     5 reps  0.10    0.25   0.50      0.75
 *   Chin-up (+)              5 reps  0.10    0.30   0.55      0.80
 *   Barbell row              0.50    0.75    1.00   1.25      1.50
 *   Dumbbell row (1 DB)      0.25    0.40    0.55   0.70      0.85
 *   Lat pulldown             0.50    0.75    1.00   1.20      1.40
 *   Dumbbell bench (1 DB)    0.20    0.30    0.40   0.50      0.60
 *   Weighted dips (+)        8 reps  0.15    0.35   0.60      0.90
 *   Barbell bench press      0.50    0.75    1.00   1.25      1.50
 *   Incline DB press (1 DB)  0.17    0.26    0.35   0.45      0.55
 *   Back squat               0.75    1.00    1.50   2.00      2.50
 *   Deadlift                 1.00    1.25    1.75   2.25      2.75
 *   Romanian deadlift        0.60    0.90    1.25   1.60      2.00
 *   Bulgarian split (1 DB)   0.15    0.25    0.35   0.50      0.65
 */

export type SlotId = 'pull' | 'push' | 'legs';
export type LoadKind = 'barbell' | 'dumbbell' | 'bodyweight' | 'machine';

export type KeyLift = {
  id: string;
  he: string;
  en: string;
  aliases: string[];
  exclude?: string[];
  kind: LoadKind;
  region: 'upper' | 'lower';
  thresholds: [number, number, number, number, number];
  bronzeReps?: number;
};

export const FEMALE_FACTOR = { upper: 0.65, lower: 0.8 } as const;

export const KEY_LIFTS: KeyLift[] = [
  {
    id: 'weighted-pullup',
    he: 'מתח בתוספת משקל',
    en: 'Weighted Pull-up',
    aliases: ['pull up', 'pullup', 'pull ups', 'pullups', 'weighted pull', 'מתח', 'עליות מתח'],
    exclude: ['assisted', 'band', 'negative', 'גומי', 'בעזרת', 'שלילי', 'אוסטרלי', 'australian', 'inverted'],
    kind: 'bodyweight',
    region: 'upper',
    thresholds: [0, 0.1, 0.25, 0.5, 0.75],
    bronzeReps: 5,
  },
  {
    id: 'chinup',
    he: "צ'ין-אפס",
    en: 'Chin-up',
    aliases: ['chin up', 'chinup', 'chin ups', 'chinups', "צ'ין", 'צין', 'מתח באחיזה הפוכה', 'מתח אחיזה הפוכה'],
    exclude: ['assisted', 'band', 'negative', 'גומי', 'בעזרת', 'שלילי'],
    kind: 'bodyweight',
    region: 'upper',
    thresholds: [0, 0.1, 0.3, 0.55, 0.8],
    bronzeReps: 5,
  },
  {
    id: 'barbell-row',
    he: 'חתירה כבדה במוט',
    en: 'Barbell Row',
    aliases: ['barbell row', 'bent over row', 'bent over barbell row', 'pendlay row', 'חתירה במוט', 'חתירה בהטיה', 'חתירה כבדה', 'חתירה בכפיפה'],
    exclude: ['dumbbell', 'משקולת', 'cable', 'כבל', 'upright', 'לסנטר'],
    kind: 'barbell',
    region: 'upper',
    thresholds: [0.5, 0.75, 1.0, 1.25, 1.5],
  },
  {
    id: 'dumbbell-row',
    he: 'חתירה כבדה במשקולת',
    en: 'Dumbbell Row',
    aliases: ['dumbbell row', 'one arm dumbbell row', 'single arm dumbbell row', 'one arm row', 'single arm row', 'kroc row', 'חתירה במשקולת', 'חתירה במשקולות', 'חתירה ביד אחת', 'חתירה כבדה במשקולת'],
    exclude: ['upright', 'לסנטר', 'incline', 'שיפוע'],
    kind: 'dumbbell',
    region: 'upper',
    thresholds: [0.25, 0.4, 0.55, 0.7, 0.85],
  },
  {
    id: 'lat-pulldown',
    he: 'פולי עליון',
    en: 'Lat Pulldown',
    aliases: ['lat pulldown', 'lat pull down', 'pulldown', 'pull down', 'פולי עליון', 'משיכה לחזה', 'משיכת פולי'],
    exclude: ['straight arm', 'ידיים ישרות', 'single arm', 'יד אחת'],
    kind: 'machine',
    region: 'upper',
    thresholds: [0.5, 0.75, 1.0, 1.2, 1.4],
  },
  {
    id: 'db-bench',
    he: 'לחיצת חזה במשקולות',
    en: 'Dumbbell Bench Press',
    aliases: ['dumbbell bench press', 'dumbbell bench', 'db bench', 'dumbbell press', 'flat dumbbell press', 'לחיצת חזה במשקולות', 'לחיצת חזה עם משקולות', 'לחיצת משקולות'],
    exclude: ['incline', 'decline', 'שיפוע', 'shoulder', 'overhead', 'כתפיים', 'floor', 'רצפה'],
    kind: 'dumbbell',
    region: 'upper',
    thresholds: [0.2, 0.3, 0.4, 0.5, 0.6],
  },
  {
    id: 'weighted-dips',
    he: 'מקבילים בתוספת משקל',
    en: 'Weighted Dips',
    aliases: ['dips', 'weighted dip', 'parallel bar dip', 'chest dip', 'tricep dip', 'מקבילים'],
    exclude: ['bench dip', 'ספסל', 'assisted', 'בעזרת', 'גומי', 'machine', 'מכונה'],
    kind: 'bodyweight',
    region: 'upper',
    thresholds: [0, 0.15, 0.35, 0.6, 0.9],
    bronzeReps: 8,
  },
  {
    id: 'barbell-bench',
    he: 'לחיצת חזה במוט',
    en: 'Barbell Bench Press',
    aliases: ['barbell bench press', 'bench press', 'barbell bench', 'לחיצת חזה במוט', 'לחיצת חזה עם מוט', 'לחיצת חזה'],
    exclude: ['incline', 'decline', 'שיפוע', 'dumbbell', 'משקולות', 'close grip', 'צרה', 'machine', 'מכונה'],
    kind: 'barbell',
    region: 'upper',
    thresholds: [0.5, 0.75, 1.0, 1.25, 1.5],
  },
  {
    id: 'incline-db',
    he: 'לחיצת חזה בשיפוע עם משקולות',
    en: 'Incline Dumbbell Press',
    aliases: ['incline dumbbell press', 'incline dumbbell bench', 'incline db press', 'לחיצת חזה בשיפוע עם משקולות', 'לחיצת חזה בשיפוע במשקולות', 'לחיצת חזה בשיפוע חיובי עם משקולות'],
    kind: 'dumbbell',
    region: 'upper',
    thresholds: [0.17, 0.26, 0.35, 0.45, 0.55],
  },
  {
    id: 'squat',
    he: 'סקוואט',
    en: 'Back Squat',
    aliases: ['squat', 'back squat', 'barbell squat', 'high bar squat', 'low bar squat', 'סקוואט', 'כפיפות ברכיים', 'כפיפת ברכיים'],
    exclude: ['goblet', 'גביע', 'split', 'bulgarian', 'בולגרי', 'jump', 'קפיצה', 'pistol', 'sissy', 'wall', 'קיר', 'air squat', 'bodyweight', 'משקל גוף', 'hack', 'האק'],
    kind: 'barbell',
    region: 'lower',
    thresholds: [0.75, 1.0, 1.5, 2.0, 2.5],
  },
  {
    id: 'deadlift',
    he: 'דדליפט',
    en: 'Deadlift',
    aliases: ['deadlift', 'conventional deadlift', 'sumo deadlift', 'trap bar deadlift', 'דדליפט', 'הרמה מתה', 'הרמת מתים'],
    exclude: ['romanian', 'rdl', 'רומני', 'stiff', 'ישרות', 'single leg', 'רגל אחת', 'dumbbell', 'משקולות'],
    kind: 'barbell',
    region: 'lower',
    thresholds: [1.0, 1.25, 1.75, 2.25, 2.75],
  },
  {
    id: 'rdl',
    he: 'דדליפט רומני',
    en: 'Romanian Deadlift',
    aliases: ['romanian deadlift', 'rdl', 'stiff leg deadlift', 'דדליפט רומני', 'הרמה מתה רומנית', 'דדליפט ברגליים ישרות'],
    exclude: ['single leg', 'רגל אחת', 'dumbbell', 'משקולות'],
    kind: 'barbell',
    region: 'lower',
    thresholds: [0.6, 0.9, 1.25, 1.6, 2.0],
  },
  {
    id: 'bulgarian',
    he: 'סקוואט בולגרי',
    en: 'Bulgarian Split Squat',
    aliases: ['bulgarian split squat', 'bulgarian squat', 'rear foot elevated split squat', 'סקוואט בולגרי', 'בולגרי', 'ספליט סקוואט בולגרי'],
    kind: 'dumbbell',
    region: 'lower',
    thresholds: [0.15, 0.25, 0.35, 0.5, 0.65],
  },
];

export type Slot = { id: SlotId; label: string; hint: string; defaultLift: string; lifts: string[] };

export const SLOTS: Slot[] = [
  { id: 'pull', label: 'משיכה', hint: 'גב ובייספס', defaultLift: 'weighted-pullup', lifts: ['weighted-pullup', 'chinup', 'barbell-row', 'dumbbell-row', 'lat-pulldown'] },
  { id: 'push', label: 'דחיפה', hint: 'חזה, כתפיים וטרייספס', defaultLift: 'db-bench', lifts: ['db-bench', 'weighted-dips', 'barbell-bench', 'incline-db'] },
  { id: 'legs', label: 'רגליים / הינג׳', hint: 'ירך, ישבן וגב תחתון', defaultLift: 'squat', lifts: ['squat', 'deadlift', 'rdl', 'bulgarian', 'barbell-row'] },
];

export const DEFAULT_SLOTS: Record<SlotId, string> = { pull: 'weighted-pullup', push: 'db-bench', legs: 'squat' };

export const getLift = (id: string) => KEY_LIFTS.find((l) => l.id === id);

const normalize = (s: string) => ` ${s.toLowerCase().replace(/[^a-z\u0590-\u05ff]+/g, ' ').trim()}`;

/** Best key lift for a logged exercise name: the longest alias that starts a word wins, so "Romanian deadlift" beats "deadlift". */
export function matchKeyLift(name: string): KeyLift | undefined {
  const n = normalize(name);
  let best: { lift: KeyLift; len: number } | undefined;
  for (const lift of KEY_LIFTS) {
    if (lift.exclude?.some((x) => n.includes(normalize(x).trim()))) continue;
    for (const alias of [lift.en, lift.he, ...lift.aliases]) {
      const a = normalize(alias);
      if (n.includes(a) && (!best || a.length > best.len)) best = { lift, len: a.length };
    }
  }
  return best?.lift;
}
