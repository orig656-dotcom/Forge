import { EXERCISES } from '@/data/exercises';
import type { Experience, WorkoutPlan, WorkoutWeek } from '@/types';

export type ProgramGoal = 'muscle_gain' | 'weight_loss' | 'strength' | 'home';

export const PROGRAM_GOAL_LABELS: Record<ProgramGoal, string> = {
  muscle_gain: 'עלייה במסה',
  weight_loss: 'ירידה במשקל',
  strength: 'כוח',
  home: 'בבית',
};

export type ProgramExercise = {
  /** Id in the exercise library (`src/data/exercises.ts`) when the exercise exists there. */
  exerciseId?: string;
  /** Hebrew name — used as-is when there is no library entry (e.g. bodyweight moves). */
  name: string;
  sets: number;
  reps: string;
  rest?: string;
  note?: string;
};

export type ProgramDay = {
  name: string;
  focus: string;
  exercises: ProgramExercise[];
};

export type ReadyProgram = {
  id: string;
  he: string;
  description: string;
  goal: ProgramGoal;
  daysPerWeek: number;
  level: Experience;
  equipment: string;
  durationWeeks: number;
  days: ProgramDay[];
  /** Pro-only program: shown with a Pro badge and locked until Pro is active. */
  isPro?: boolean;
};

/** Hebrew display name: the library name when the exercise is in the library, otherwise the given name. */
export function programExerciseName(ex: ProgramExercise): string {
  if (ex.exerciseId) {
    const lib = EXERCISES.find((e) => e.id === ex.exerciseId);
    if (lib) return lib.he;
  }
  return ex.name;
}

const REST_MAIN = '2-3 דקות';
const REST_ACC = '60-90 שניות';
const REST_CORE = '45-60 שניות';

export const PROGRAMS: ReadyProgram[] = [
  {
    id: 'mass-gain',
    he: 'עלייה במסה',
    description: 'ארבעה אימוני כוח בשבוע בחדר כושר: חזה וידיים, רגליים, גב וכתפיים, ועוד יום רגליים. נפח גבוה עם התקדמות הדרגתית במשקלים.',
    goal: 'muscle_gain',
    daysPerWeek: 4,
    level: 'intermediate',
    equipment: 'חדר כושר',
    durationWeeks: 4,
    days: [
      {
        name: 'יום א׳ — חזה ויד קדמית',
        focus: 'חזה עליון ויד קדמית',
        exercises: [
          { exerciseId: 'incline-db-press', name: 'לחיצת חזה בשיפוע עם משקולות', sets: 4, reps: '8-12', rest: REST_MAIN },
          { exerciseId: 'barbell-curl', name: 'כפיפת מרפקים עם מוט', sets: 3, reps: '10-12', rest: REST_ACC },
          { exerciseId: 'hammer-curl', name: 'כפיפת מרפקים פטיש', sets: 3, reps: '10-12', rest: REST_ACC },
          { exerciseId: 'overhead-triceps-extension', name: 'פשיטת מרפקים מעל הראש', sets: 3, reps: '10-15', rest: REST_ACC },
        ],
      },
      {
        name: 'יום ב׳ — רגליים',
        focus: 'ארבע ראשי, ישבן וירך אחורית',
        exercises: [
          { exerciseId: 'back-squat', name: 'סקוואט', sets: 4, reps: '6-8', rest: REST_MAIN },
          { exerciseId: 'leg-press', name: 'לחיצת רגליים', sets: 3, reps: '10-12', rest: REST_ACC },
          { exerciseId: 'romanian-deadlift', name: 'דדליפט רומני', sets: 3, reps: '8-10', rest: REST_MAIN },
          { exerciseId: 'hip-thrust', name: 'היפ ת׳ראסט', sets: 3, reps: '10-12', rest: REST_ACC },
          { exerciseId: 'plank', name: 'פלאנק', sets: 3, reps: '45 שניות', rest: REST_CORE },
        ],
      },
      {
        name: 'יום ג׳ — גב וכתפיים',
        focus: 'גב עליון, כתף אחורית וליבה',
        exercises: [
          { exerciseId: 'chest-supported-row', name: 'חתירה בתמיכת חזה', sets: 4, reps: '8-12', rest: REST_MAIN },
          { exerciseId: 'face-pull', name: 'משיכת פנים בכבל', sets: 3, reps: '12-15', rest: REST_ACC },
          { exerciseId: 'overhead-triceps-extension', name: 'פשיטת מרפקים מעל הראש', sets: 3, reps: '10-12', rest: REST_ACC },
          { exerciseId: 'cable-crunch', name: 'כפיפות בטן בכבל', sets: 3, reps: '12-15', rest: REST_CORE },
        ],
      },
      {
        name: 'יום ד׳ — רגליים וידיים',
        focus: 'רגליים חד-צדדיות וידיים',
        exercises: [
          { exerciseId: 'bulgarian-split-squat', name: 'סקוואט בולגרי', sets: 3, reps: '10 לכל רגל', rest: REST_ACC },
          { exerciseId: 'hip-thrust', name: 'היפ ת׳ראסט', sets: 3, reps: '10-12', rest: REST_ACC },
          { exerciseId: 'barbell-curl', name: 'כפיפת מרפקים עם מוט', sets: 3, reps: '10-12', rest: REST_ACC },
          { exerciseId: 'hammer-curl', name: 'כפיפת מרפקים פטיש', sets: 3, reps: '12', rest: REST_ACC },
          { exerciseId: 'hanging-leg-raise', name: 'הרמת רגליים בתלייה', sets: 3, reps: '8-12', rest: REST_CORE },
        ],
      },
    ],
  },
  {
    id: 'fat-loss',
    he: 'ירידה במשקל',
    description: 'ארבעה אימוני גוף מלא בשבוע — תרגילים מורכבים, מנוחות קצרות וקצב גבוה. משלב כוח ושמירה על שריר בזמן הגירעון הקלורי.',
    goal: 'weight_loss',
    daysPerWeek: 4,
    level: 'beginner',
    equipment: 'חדר כושר',
    durationWeeks: 4,
    days: [
      {
        name: 'יום א׳ — גוף מלא א׳',
        focus: 'סקוואט, לחיצה ומשיכה',
        exercises: [
          { exerciseId: 'back-squat', name: 'סקוואט', sets: 3, reps: '10', rest: '90 שניות' },
          { exerciseId: 'incline-db-press', name: 'לחיצת חזה בשיפוע עם משקולות', sets: 3, reps: '10', rest: '90 שניות' },
          { exerciseId: 'chest-supported-row', name: 'חתירה בתמיכת חזה', sets: 3, reps: '10', rest: '90 שניות' },
          { exerciseId: 'plank', name: 'פלאנק', sets: 3, reps: '45 שניות', rest: REST_CORE },
        ],
      },
      {
        name: 'יום ב׳ — גוף מלא ב׳',
        focus: 'הינג׳, רגליים וכתפיים',
        exercises: [
          { exerciseId: 'romanian-deadlift', name: 'דדליפט רומני', sets: 3, reps: '10', rest: '90 שניות' },
          { exerciseId: 'leg-press', name: 'לחיצת רגליים', sets: 3, reps: '12', rest: '90 שניות' },
          { exerciseId: 'face-pull', name: 'משיכת פנים בכבל', sets: 3, reps: '15', rest: '60 שניות' },
          { exerciseId: 'cable-crunch', name: 'כפיפות בטן בכבל', sets: 3, reps: '15', rest: REST_CORE },
        ],
      },
      {
        name: 'יום ג׳ — גוף מלא א׳ (חזרה)',
        focus: 'סקוואט, לחיצה ומשיכה — חזרה שנייה',
        exercises: [
          { exerciseId: 'back-squat', name: 'סקוואט', sets: 3, reps: '12', rest: '90 שניות', note: 'חזרות גבוהות יותר מהיום הראשון' },
          { exerciseId: 'incline-db-press', name: 'לחיצת חזה בשיפוע עם משקולות', sets: 3, reps: '12', rest: '90 שניות' },
          { exerciseId: 'chest-supported-row', name: 'חתירה בתמיכת חזה', sets: 3, reps: '12', rest: '90 שניות' },
          { exerciseId: 'barbell-curl', name: 'כפיפת מרפקים עם מוט', sets: 3, reps: '12', rest: '60 שניות' },
        ],
      },
      {
        name: 'יום ד׳ — גוף מלא ב׳ (חזרה)',
        focus: 'הינג׳, רגליים וליבה — חזרה שנייה',
        exercises: [
          { exerciseId: 'hip-thrust', name: 'היפ ת׳ראסט', sets: 3, reps: '12', rest: '90 שניות' },
          { exerciseId: 'leg-press', name: 'לחיצת רגליים', sets: 3, reps: '15', rest: '90 שניות' },
          { exerciseId: 'face-pull', name: 'משיכת פנים בכבל', sets: 3, reps: '15', rest: '60 שניות' },
          { exerciseId: 'hanging-leg-raise', name: 'הרמת רגליים בתלייה', sets: 3, reps: '10', rest: REST_CORE },
        ],
      },
    ],
  },
  {
    id: 'strength',
    he: 'כוח',
    isPro: true,
    description: 'שלושה אימונים בשבוע סביב תרגילי הבסיס הכבדים: סקוואט, לחיצה ודדליפט רומני. סטים של 5 חזרות עם התקדמות במשקל משבוע לשבוע.',
    goal: 'strength',
    daysPerWeek: 3,
    level: 'intermediate',
    equipment: 'חדר כושר',
    durationWeeks: 4,
    days: [
      {
        name: 'יום א׳ — סקוואט',
        focus: 'רגליים כבדות',
        exercises: [
          { exerciseId: 'back-squat', name: 'סקוואט', sets: 5, reps: '5', rest: '3 דקות', note: 'התרגיל הראשי — התקדמו במשקל כשכל הסטים מלאים' },
          { exerciseId: 'leg-press', name: 'לחיצת רגליים', sets: 3, reps: '8', rest: REST_MAIN },
          { exerciseId: 'romanian-deadlift', name: 'דדליפט רומני', sets: 3, reps: '6', rest: REST_MAIN },
          { exerciseId: 'plank', name: 'פלאנק', sets: 3, reps: '60 שניות', rest: REST_CORE },
        ],
      },
      {
        name: 'יום ב׳ — לחיצה ומשיכה',
        focus: 'חזה, גב וכתפיים',
        exercises: [
          { exerciseId: 'incline-db-press', name: 'לחיצת חזה בשיפוע עם משקולות', sets: 5, reps: '5', rest: '3 דקות' },
          { exerciseId: 'chest-supported-row', name: 'חתירה בתמיכת חזה', sets: 4, reps: '6', rest: REST_MAIN },
          { exerciseId: 'overhead-triceps-extension', name: 'פשיטת מרפקים מעל הראש', sets: 3, reps: '8', rest: REST_ACC },
          { exerciseId: 'face-pull', name: 'משיכת פנים בכבל', sets: 3, reps: '15', rest: REST_ACC },
        ],
      },
      {
        name: 'יום ג׳ — הינג׳ ורגליים',
        focus: 'ישבן וירך אחורית',
        exercises: [
          { exerciseId: 'hip-thrust', name: 'היפ ת׳ראסט', sets: 4, reps: '6', rest: REST_MAIN },
          { exerciseId: 'bulgarian-split-squat', name: 'סקוואט בולגרי', sets: 3, reps: '8 לכל רגל', rest: REST_ACC },
          { exerciseId: 'barbell-curl', name: 'כפיפת מרפקים עם מוט', sets: 3, reps: '8', rest: REST_ACC },
          { exerciseId: 'hanging-leg-raise', name: 'הרמת רגליים בתלייה', sets: 3, reps: '10', rest: REST_CORE },
        ],
      },
    ],
  },
  {
    id: 'home',
    he: 'בבית — ללא ציוד',
    description: 'שלושה אימוני משקל גוף בשבוע, בלי ציוד ובלי חדר כושר. מתאים לסלון או לגינה, עם התקדמות בחזרות משבוע לשבוע.',
    goal: 'home',
    daysPerWeek: 3,
    level: 'beginner',
    equipment: 'ללא ציוד',
    durationWeeks: 4,
    days: [
      {
        name: 'יום א׳ — גוף עליון',
        focus: 'חזה, כתפיים וליבה',
        exercises: [
          { name: 'שכיבות סמיכה', sets: 3, reps: '12', rest: REST_ACC },
          { name: 'שכיבות סמיכה בשיפוע (ידיים על כיסא)', sets: 3, reps: '10', rest: REST_ACC },
          { exerciseId: 'plank', name: 'פלאנק', sets: 3, reps: '45 שניות', rest: REST_CORE },
          { name: 'כפיפות בטן', sets: 3, reps: '15', rest: REST_CORE },
        ],
      },
      {
        name: 'יום ב׳ — רגליים',
        focus: 'רגליים וישבן במשקל גוף',
        exercises: [
          { name: 'סקוואט משקל גוף', sets: 4, reps: '15', rest: REST_ACC },
          { name: 'לאנג׳ים בהליכה', sets: 3, reps: '12 לכל רגל', rest: REST_ACC },
          { name: 'גשר ישבן', sets: 3, reps: '15', rest: REST_ACC },
          { name: 'סקוואט בולגרי ללא משקל', sets: 3, reps: '10 לכל רגל', rest: REST_ACC },
        ],
      },
      {
        name: 'יום ג׳ — גוף מלא',
        focus: 'קצב גבוה, כל הגוף',
        exercises: [
          { name: 'בורפיז', sets: 3, reps: '10', rest: '90 שניות' },
          { name: 'שכיבות סמיכה', sets: 3, reps: '10', rest: REST_ACC },
          { name: 'סקוואט משקל גוף', sets: 3, reps: '15', rest: REST_ACC },
          { exerciseId: 'plank', name: 'פלאנק', sets: 3, reps: '60 שניות', rest: REST_CORE },
          { name: 'כפיפות בטן', sets: 3, reps: '15', rest: REST_CORE },
        ],
      },
    ],
  },
];

export function findProgram(id: string): ReadyProgram | undefined {
  return PROGRAMS.find((p) => p.id === id);
}

// ------------------------------------------------- conversion to WorkoutPlan

const PROGRESSION: Record<ProgramGoal, string[]> = {
  muscle_gain: [
    'הוסיפו חזרה אחת או משקל קטן (2.5 ק״ג) לתרגיל הראשי בכל שבוע שבו סיימתם את כל הסטים.',
    'שמרו על עודף קלורי קל ועמדו ביעד החלבון היומי — בלי זה המסה לא תיבנה.',
  ],
  weight_loss: [
    'שמרו על אותם משקלים ככל האפשר בזמן הירידה — זו הדרך לשמור על השריר.',
    'אם החזרות קלות מדי, הוסיפו חזרה אחת לכל סט בשבוע הבא.',
  ],
  strength: [
    'כשהשלמתם את כל הסטים של תרגיל ראשי (5×5), הוסיפו 2.5 ק״ג בשבוע הבא.',
    'אל תוותרו על החימום: 2 סטים קלים לפני הסט הכבד הראשון.',
  ],
  home: [
    'כשהגעתם לקצה העליון של טווח החזרות בכל הסטים, הוסיפו סט אחד או עברו לגרסה קשה יותר (למשל שכיבות סמיכה עם רגליים מוגבהות).',
    'קצב קבוע חשוב מהקושי: שלושה אימונים בשבוע, כל שבוע.',
  ],
};

/**
 * Convert a ready program into a full `WorkoutPlan` in the exact shape the
 * app already uses (see `generateWorkoutPlan` / `WorkoutPlanView`): one
 * `WorkoutWeek` per program week, each repeating the program's days, so the
 * existing plan view, session logging and completion tracking work unchanged.
 */
export function programToWorkoutPlan(program: ReadyProgram): WorkoutPlan {
  const weeks: WorkoutWeek[] = Array.from({ length: program.durationWeeks }, (_, i) => ({
    week: i + 1,
    theme: `שבוע ${i + 1} — ${program.he}`,
    days: program.days.map((d) => ({
      name: d.name,
      focus: d.focus,
      exercises: d.exercises.map((ex, idx) => ({
        name: programExerciseName(ex),
        sets: ex.sets,
        reps: ex.reps,
        rest: ex.rest ?? REST_ACC,
        ...(ex.note ? { note: ex.note } : {}),
        role: idx === 0 ? ('main' as const) : ('accessory' as const),
      })),
    })),
  }));
  return {
    id: `ready-${program.id}-${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    title: program.he,
    overview: program.description,
    progression: PROGRESSION[program.goal],
    weeks,
    frequencyLabel: `${program.daysPerWeek} ימים בשבוע`,
    environments: program.goal === 'home' ? ['calisthenics'] : ['gym'],
  };
}
