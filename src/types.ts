export type Experience = 'beginner' | 'intermediate' | 'advanced';
export type Pose = 'front' | 'side' | 'back';

export type Units = 'metric' | 'imperial';
export type Goal = 'muscle_gain' | 'weight_loss';
export type Sex = 'male' | 'female';

export type Profile = {
  age: number;
  heightCm: number;
  weightKg: number;
  experience: Experience;
  goal: Goal;
  sex?: Sex;
  units?: Units;
};

export type CapturedPhoto = {
  pose: Pose;
  mediaType: 'image/jpeg';
  data: string;
  previewUrl: string;
};

/** focus = area to build (red/orange), improved = visible progress (blue/green), recheck = unclear, re-check later (yellow dashed). */
export type MarkKind = 'focus' | 'improved' | 'recheck';

/** Box coordinates are normalized 0-1 relative to the image: x,y = top-left corner. */
export type PhotoMark = { kind: MarkKind; label: string; box: { x: number; y: number; w: number; h: number } };

export type Point = { x: number; y: number };
export type AlignmentLine = { part: 'shoulders' | 'hips' | 'knees'; a: Point; b: Point };

export type PoseAnnotations = { pose: Pose; marks: PhotoMark[]; alignment: AlignmentLine[] };

export type Analysis = {
  summary: string;
  photo_note?: string;
  strengths: { muscle_group: string; note: string }[];
  lagging: { priority: number; muscle_group: string; reason: string; exercises: string[] }[];
  training_focus: { headline: string; points: string[] };
  annotations?: PoseAnnotations[];
  alignment_note?: string;
  comparison?: { changed: string[]; context_effects: string[]; unchanged: string[] };
  focus_point?: { title: string; why: string; action: string };
};

export type WeightEntry = { date: string; weightKg: number };

export type LegacyEntry = {
  id: string;
  date: string;
  weightKg: number;
  photos: Record<Pose, string>;
  summary?: string;
  annotations?: PoseAnnotations[];
};

export type TrainingEnv = 'gym' | 'calisthenics' | 'home_dumbbells' | 'park' | 'running' | 'field' | 'combat';
export type SplitType = 'ab' | 'ppl' | 'push_pull' | 'upper_lower' | 'full_body' | 'bro';
export type TrainingScope = 'full' | 'upper' | 'lower';

export type WorkoutPrefs = {
  environments: TrainingEnv[];
  split: SplitType;
  daysPerWeek: number;
  sessionMinutes: number;
  focus: string[];
  exclusions: string[];
  runDays: number;
  combatDays: number;
  scope?: TrainingScope;
};

export type Exercise = {
  name: string;
  sets: number;
  reps: string;
  rest: string;
  note?: string;
  role?: 'main' | 'accessory';
  alternatives?: string[];
  originalName?: string;
};
export type WorkoutDay = { name: string; focus: string; exercises: Exercise[] };
export type WorkoutWeek = { week: number; theme: string; days: WorkoutDay[] };

export type WorkoutPlan = {
  id: string;
  createdAt: string;
  title: string;
  overview: string;
  progression: string[];
  weeks: WorkoutWeek[];
  split?: SplitType;
  frequencyLabel?: string;
  environments?: TrainingEnv[];
  rules?: string[];
};

export type WorkoutLogEntry = { planId: string; key: string; date: string };

export type SetLog = { weightKg: number; reps: number };

export type ExerciseLog = {
  id: string;
  date: string;
  exercise: string;
  sets: SetLog[];
  planId?: string;
  sessionKey?: string;
};

export type ActivityKind = 'run' | 'combat' | 'other';
export type ActivityLog = { id: string; date: string; kind: ActivityKind; durationMin: number; distanceKm?: number; note?: string };

export type MeasurementEntry = {
  id: string;
  date: string;
  waistCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
  hipsCm?: number;
};

export type WellnessEntry = { date: string; fatigue: number; restingHr?: number };

export type ChatMessage = { role: 'user' | 'model'; content: string };
