import { EXCLUSION_PRESETS } from '@/data/training';
import type { TrainingEnv } from '@/types';

export type BankExercise = { name: string; envs: TrainingEnv[]; lowFatigue?: boolean };
export type AlternativeGroup = { id: string; name: string; keywords: string[]; exercises: BankExercise[] };

const ALL_STRENGTH: TrainingEnv[] = ['gym', 'calisthenics', 'home_dumbbells', 'park', 'field'];

export const ALTERNATIVE_GROUPS: AlternativeGroup[] = [
  {
    id: 'legs',
    name: 'רגליים (Legs)',
    keywords: ['squat', 'lunge', 'deadlift', 'rdl', 'leg press', 'leg curl', 'leg extension', 'step-up', 'step up', 'hip thrust', 'glute', 'nordic', 'hamstring', 'calf', 'sprint', 'סקוואט', 'לאנג', 'דדליפט', 'רגליים'],
    exercises: [
      { name: 'סקוואט גובלט (Goblet Squat)', envs: ['gym', 'home_dumbbells', 'field'], lowFatigue: true },
      { name: 'בולגריאן ספליט סקוואט (Bulgarian Split Squat)', envs: ['gym', 'home_dumbbells', 'park', 'calisthenics', 'field'] },
      { name: 'דדליפט רומני במשקולות (Dumbbell Romanian Deadlift)', envs: ['gym', 'home_dumbbells'] },
      { name: "לאנג'ים בהליכה (Walking Lunges)", envs: ['gym', 'home_dumbbells', 'park', 'calisthenics', 'field', 'running'] },
      { name: 'ספרינטים בעלייה (Hill Sprints)', envs: ['running', 'field', 'park'] },
      { name: 'עליות על ספסל (Step-Ups)', envs: ['gym', 'home_dumbbells', 'park', 'field'], lowFatigue: true },
      { name: 'לחיצת רגליים (Leg Press)', envs: ['gym'], lowFatigue: true },
      { name: 'גשר ישבן ברגל אחת (Single-Leg Glute Bridge)', envs: ['calisthenics', 'home_dumbbells', 'park', 'field', 'gym'], lowFatigue: true },
      { name: 'סקוואט עם שק משקל (Sandbag Squat)', envs: ['field'] },
    ],
  },
  {
    id: 'arms',
    name: 'יד קדמית / אחורית (Biceps / Triceps)',
    keywords: ['curl', 'triceps', 'tricep', 'skull', 'pushdown', 'hammer', 'french', 'bench dip', 'kickback', 'כפיפות מרפקים', 'פטישים', 'פשיטת מרפקים', 'יד קדמית', 'יד אחורית'],
    exercises: [
      { name: 'כפיפות מרפקים במשקולות (Dumbbell Curl)', envs: ['gym', 'home_dumbbells'], lowFatigue: true },
      { name: 'פטישים (Hammer Curl)', envs: ['gym', 'home_dumbbells'], lowFatigue: true },
      { name: 'לחיצה צרפתית מעל הראש (Overhead Triceps Extension)', envs: ['gym', 'home_dumbbells'] },
      { name: 'דיפס ספסל (Bench Dips)', envs: ['calisthenics', 'park', 'home_dumbbells', 'field', 'gym'] },
      { name: 'פשיטת מרפקים בכבל (Cable Triceps Pushdown)', envs: ['gym'], lowFatigue: true },
      { name: 'כפיפות מרפקים בכבל (Cable Curl)', envs: ['gym'], lowFatigue: true },
      { name: "צ'ין-אפס באחיזה צרה (Close-Grip Chin-Up)", envs: ['calisthenics', 'park', 'gym'] },
    ],
  },
  {
    id: 'shoulders',
    name: 'כתפיים (Shoulders)',
    keywords: ['shoulder press', 'overhead press', 'military', 'lateral raise', 'front raise', 'face pull', 'rear delt', 'pike', 'arnold', 'upright row', 'כתפיים', 'הרחקה'],
    exercises: [
      { name: 'לחיצת כתפיים במשקולות (Dumbbell Shoulder Press)', envs: ['gym', 'home_dumbbells'] },
      { name: 'הרחקת כתפיים (Lateral Raise)', envs: ['gym', 'home_dumbbells'], lowFatigue: true },
      { name: 'פייס פול (Face Pull)', envs: ['gym'], lowFatigue: true },
      { name: 'שכיבות סמיכה פייק (Pike Push-Up)', envs: ['calisthenics', 'park', 'field', 'home_dumbbells'] },
      { name: 'פרפר אחורי בהטיה (Rear Delt Fly)', envs: ['gym', 'home_dumbbells'], lowFatigue: true },
      { name: 'לחיצת לנדמין (Landmine Press)', envs: ['gym'] },
    ],
  },
  {
    id: 'core',
    name: 'ליבה (Core)',
    keywords: ['plank', 'crunch', 'leg raise', 'knee raise', 'ab wheel', 'rollout', 'dead bug', 'pallof', 'hollow', 'carry', 'ליבה', 'פלאנק', 'בטן'],
    exercises: [
      { name: 'פלאנק (Plank)', envs: [...ALL_STRENGTH, 'combat', 'running'], lowFatigue: true },
      { name: 'הרמות רגליים בתלייה (Hanging Leg Raise)', envs: ['calisthenics', 'park', 'gym'] },
      { name: 'דד באג (Dead Bug)', envs: [...ALL_STRENGTH, 'combat'], lowFatigue: true },
      { name: 'פאלוף פרס (Pallof Press)', envs: ['gym'], lowFatigue: true },
      { name: 'הליכת חקלאי (Farmer Carry)', envs: ['gym', 'home_dumbbells', 'field'] },
      { name: 'הולו הולד (Hollow Hold)', envs: ['calisthenics', 'park', 'home_dumbbells', 'combat'] },
    ],
  },
  {
    id: 'back',
    name: 'משיכת גב (Back / Pull)',
    keywords: ['row', 'pull-up', 'pull up', 'pullup', 'chin', 'pulldown', 'pull-down', 'lat ', 'חתירה', 'מתח', 'פולי', 'משיכה'],
    exercises: [
      { name: 'מתח בתוספת משקל (Weighted Pull-Up)', envs: ['gym', 'calisthenics', 'park'] },
      { name: "צ'ין-אפס (Chin-Up)", envs: ['gym', 'calisthenics', 'park'] },
      { name: 'חתירה במשקולות (Dumbbell Row)', envs: ['gym', 'home_dumbbells'] },
      { name: 'חתירה ביד אחת (Single-Arm Row)', envs: ['gym', 'home_dumbbells', 'field'], lowFatigue: true },
      { name: 'חתירה בחזה נשען (Chest-Supported Row)', envs: ['gym', 'home_dumbbells'], lowFatigue: true },
      { name: 'פולי עליון (Lat Pulldown)', envs: ['gym'], lowFatigue: true },
      { name: 'חתירה אוסטרלית (Inverted Row)', envs: ['calisthenics', 'park', 'field'], lowFatigue: true },
    ],
  },
  {
    id: 'chest',
    name: 'דחיפת חזה (Chest / Push)',
    keywords: ['bench', 'chest press', 'push-up', 'push up', 'pushup', 'dip', 'fly', 'flye', 'press', 'לחיצת חזה', 'שכיבות סמיכה', 'מקבילים', 'פרפר', 'דחיפה'],
    exercises: [
      { name: 'לחיצת חזה במשקולות (Dumbbell Bench Press)', envs: ['gym', 'home_dumbbells'] },
      { name: 'לחיצת חזה בשיפוע (Incline Press)', envs: ['gym', 'home_dumbbells'] },
      { name: 'מקבילים (Dips)', envs: ['gym', 'calisthenics', 'park'] },
      { name: 'שכיבות סמיכה בתוספת משקל (Weighted Push-Up)', envs: ['calisthenics', 'park', 'home_dumbbells', 'field', 'gym'] },
      { name: 'לחיצה בכבלים (Cable Press)', envs: ['gym'], lowFatigue: true },
      { name: 'שכיבות סמיכה בשיפוע (Incline Push-Up)', envs: ['calisthenics', 'park', 'field', 'home_dumbbells'], lowFatigue: true },
    ],
  },
];

const norm = (s: string) => s.toLowerCase().replace(/[׳'"`]/g, '').replace(/\s+/g, ' ').trim();
const englishPart = (s: string) => norm(s.match(/\(([^)]+)\)/)?.[1] ?? s);

export function sameExercise(a: string, b: string) {
  return norm(a) === norm(b) || englishPart(a) === englishPart(b);
}

export function findGroup(name: string): AlternativeGroup | undefined {
  const exact = ALTERNATIVE_GROUPS.find((g) => g.exercises.some((e) => sameExercise(e.name, name)));
  if (exact) return exact;
  const n = ` ${norm(name)} `;
  return ALTERNATIVE_GROUPS.find((g) => g.keywords.some((k) => n.includes(norm(k))));
}

const PRESET_MATCHERS: Record<string, { match: string[]; unless?: string[] }> = {
  [EXCLUSION_PRESETS[0]]: { match: ['lateral raise', 'front raise', 'rear delt', 'face pull', 'הרחקת כתפיים', 'פרפר אחורי'] },
  [EXCLUSION_PRESETS[1]]: { match: ['barbell squat', 'back squat', 'front squat', 'סקוואט עם מוט'] },
  [EXCLUSION_PRESETS[2]]: { match: ['jump', 'plyo', 'burpee', 'קפיצ'] },
  [EXCLUSION_PRESETS[3]]: { match: ['overhead', 'shoulder press', 'military', 'pike', 'landmine', 'מעל הראש', 'לחיצת כתפיים'] },
  [EXCLUSION_PRESETS[4]]: { match: ['deadlift', 'דדליפט'], unless: ['romanian', 'rdl', 'רומני'] },
};

export function isExcluded(name: string, exclusions: string[]) {
  const n = norm(name);
  return exclusions.some((ex) => {
    const preset = PRESET_MATCHERS[ex];
    if (preset) {
      return preset.match.some((m) => n.includes(norm(m))) && !(preset.unless ?? []).some((u) => n.includes(norm(u)));
    }
    const custom = norm(ex.replace(/^ללא\s+/, ''));
    return custom.length >= 3 && n.includes(custom);
  });
}

export function bankAlternatives(name: string, envs: TrainingEnv[] | undefined, exclusions: string[]): BankExercise[] {
  const group = findGroup(name);
  if (!group) return [];
  return group.exercises.filter(
    (e) => !sameExercise(e.name, name) && (!envs?.length || e.envs.some((x) => envs.includes(x))) && !isExcluded(e.name, exclusions),
  );
}
