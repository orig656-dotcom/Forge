import type { AlignmentLine, Analysis, CapturedPhoto, ChatMessage, MarkKind, PhotoMark, Pose, PoseAnnotations, Profile, WorkoutPlan, WorkoutPrefs } from '@/types';
import type { Exercise, WorkoutWeek } from '@/types';
import { frequencyLabel } from '@/data/training';
import { effectivePrefsForScope, filterWeeksByScope } from '@/lib/planScope';

const BASE_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;

export const ANALYSIS_TIMEOUT_MS = 75_000;

export function isAbortError(e: unknown): boolean {
  return e instanceof DOMException && e.name === 'AbortError';
}

type CallOptions = {
  /** Aborts the request when signalled (e.g. user pressed cancel). */
  signal?: AbortSignal;
  /** Milliseconds after which the request is aborted. Defaults to no timeout. */
  timeoutMs?: number;
};

async function callFunction<T>(name: string, payload: unknown, options: CallOptions = {}): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timer =
    options.timeoutMs !== undefined
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, options.timeoutMs)
      : undefined;
  const onExternalAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort, { once: true });

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}/${name}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (e) {
    if (isAbortError(e)) {
      if (timedOut) throw new Error('הניתוח לקח יותר מדי זמן — נסו שוב.');
      throw e;
    }
    throw new Error('לא הצלחנו להתחבר לשרת. בדקו את החיבור ונסו שוב.');
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(body?.error ?? `הבקשה נכשלה (${response.status}). נסו שוב.`);
  }
  return body as T;
}

function isAnalysis(value: unknown): value is Analysis {
  const a = value as Analysis;
  return (
    !!a &&
    typeof a.summary === 'string' &&
    Array.isArray(a.strengths) &&
    Array.isArray(a.lagging) &&
    !!a.training_focus &&
    Array.isArray(a.training_focus.points)
  );
}

const ANALYSIS_POSES: Pose[] = ['front', 'side', 'back'];
const MARK_KINDS: MarkKind[] = ['focus', 'improved', 'recheck'];
const ALIGN_PARTS: AlignmentLine['part'][] = ['shoulders', 'hips', 'knees'];
const unit = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1;
const strList = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && !!s.trim()) : []);

function sanitizeMark(m: unknown): PhotoMark | null {
  const mark = m as PhotoMark | null;
  if (!mark || !MARK_KINDS.includes(mark.kind) || typeof mark.label !== 'string' || !mark.label.trim()) return null;
  const { x, y, w, h } = mark.box ?? ({} as PhotoMark['box']);
  if (![x, y, w, h].every(unit) || w <= 0 || h <= 0) return null;
  return { kind: mark.kind, label: mark.label.trim(), box: { x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y) } };
}

function sanitizeLine(l: unknown): AlignmentLine | null {
  const line = l as AlignmentLine | null;
  if (!line || !ALIGN_PARTS.includes(line.part)) return null;
  if (![line.a?.x, line.a?.y, line.b?.x, line.b?.y].every(unit)) return null;
  return { part: line.part, a: { x: line.a.x, y: line.a.y }, b: { x: line.b.x, y: line.b.y } };
}

function sanitizeAnalysis(a: Analysis, hasPrevious: boolean): Analysis {
  const annotations: PoseAnnotations[] = (Array.isArray(a.annotations) ? a.annotations : [])
    .filter((p) => !!p && ANALYSIS_POSES.includes(p.pose))
    .map((p) => ({
      pose: p.pose,
      marks: (Array.isArray(p.marks) ? p.marks : [])
        .map(sanitizeMark)
        .filter((m): m is PhotoMark => !!m && (hasPrevious || m.kind !== 'improved'))
        .slice(0, 5),
      alignment: (Array.isArray(p.alignment) ? p.alignment : []).map(sanitizeLine).filter((l): l is AlignmentLine => !!l).slice(0, 3),
    }))
    .filter((p) => p.marks.length || p.alignment.length);
  const fp = a.focus_point;
  const c = a.comparison;
  return {
    ...a,
    annotations,
    alignment_note: typeof a.alignment_note === 'string' && a.alignment_note.trim() ? a.alignment_note : undefined,
    focus_point:
      fp && typeof fp.title === 'string' && fp.title.trim()
        ? { title: fp.title, why: typeof fp.why === 'string' ? fp.why : '', action: typeof fp.action === 'string' ? fp.action : '' }
        : undefined,
    comparison:
      hasPrevious && c ? { changed: strList(c.changed), context_effects: strList(c.context_effects), unchanged: strList(c.unchanged) } : undefined,
  };
}

type PhotoPayload = Pick<CapturedPhoto, 'pose' | 'mediaType' | 'data'>;

export async function analyzePhysique(
  profile: Profile,
  photos: PhotoPayload[],
  previous?: { date: string; photos: PhotoPayload[] },
  options: CallOptions = {},
): Promise<Analysis> {
  const strip = ({ pose, mediaType, data }: PhotoPayload) => ({ pose, mediaType, data });
  const body = await callFunction<{ analysis?: unknown }>(
    'analyze-physique',
    {
      profile,
      photos: photos.map(strip),
      ...(previous ? { previous: { date: previous.date, photos: previous.photos.map(strip) } } : {}),
    },
    { timeoutMs: ANALYSIS_TIMEOUT_MS, ...options },
  );
  if (!isAnalysis(body?.analysis)) throw new Error('הניתוח התקבל חלקי. נסו שוב.');
  return sanitizeAnalysis(body.analysis, !!previous);
}

export async function askNutritionCoach(
  profile: Profile,
  messages: ChatMessage[],
  context?: string,
  options: CallOptions = {},
): Promise<string> {
  const trimmed = context?.trim().slice(0, 1500);
  const body = await callFunction<{ reply?: unknown }>(
    'coach',
    {
      mode: 'chat',
      profile,
      messages,
      ...(trimmed ? { context: trimmed } : {}),
    },
    options,
  );
  if (typeof body?.reply !== 'string' || !body.reply) throw new Error('המאמן לא השיב. נסו שוב.');
  return body.reply;
}

const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function cleanExercise(raw: unknown, index: number): Exercise | null {
  const e = raw as Record<string, unknown> | null;
  const name = str(e?.name, 120);
  if (!name) return null;
  const sets = Number(e?.sets);
  const seen = new Set([name.toLowerCase()]);
  const alternatives: string[] = [];
  for (const a of Array.isArray(e?.alternatives) ? e.alternatives : []) {
    const alt = str(a, 120);
    if (alt && !seen.has(alt.toLowerCase()) && alternatives.length < 5) {
      seen.add(alt.toLowerCase());
      alternatives.push(alt);
    }
  }
  return {
    name,
    sets: Number.isFinite(sets) ? Math.min(10, Math.max(1, Math.round(sets))) : 3,
    reps: str(e?.reps, 30) || '8-12',
    rest: str(e?.rest, 30) || '90 שניות',
    ...(str(e?.note, 300) ? { note: str(e?.note, 300) } : {}),
    role: e?.role === 'main' || e?.role === 'accessory' ? e.role : index === 0 ? 'main' : 'accessory',
    alternatives,
  };
}

export async function generateWorkoutPlan(
  profile: Profile,
  prefs: WorkoutPrefs,
  options: { avoid?: string[]; variationSeed?: number } & CallOptions = {},
): Promise<WorkoutPlan> {
  // Client-side scope enforcement: the deployed coach ignores `scope`, so
  // steer the request via focus + exclusions and filter the plan afterwards.
  const effectivePrefs = effectivePrefsForScope(prefs);
  const body = await callFunction<{ plan?: Record<string, unknown> }>(
    'coach',
    {
      mode: 'workout',
      profile,
      prefs: effectivePrefs,
      ...(options.avoid?.length ? { avoid: options.avoid.slice(0, 40).map((n) => n.slice(0, 80)) } : {}),
      ...(Number.isInteger(options.variationSeed) ? { variationSeed: options.variationSeed } : {}),
    },
    options,
  );
  const plan = body?.plan;
  const rawWeeks = Array.isArray(plan?.weeks) ? (plan.weeks as Record<string, unknown>[]) : [];
  const weeks: WorkoutWeek[] = filterWeeksByScope(
    rawWeeks
      .map((w, wi) => ({
        week: Number.isInteger(w?.week) ? (w.week as number) : wi + 1,
        theme: str(w?.theme),
        days: (Array.isArray(w?.days) ? (w.days as Record<string, unknown>[]) : [])
          .map((d, di) => ({
            name: str(d?.name, 80) || `אימון ${di + 1}`,
            focus: str(d?.focus, 120),
            exercises: (Array.isArray(d?.exercises) ? d.exercises : [])
              .map(cleanExercise)
              .filter((e): e is Exercise => !!e),
          }))
          .filter((d) => d.exercises.length > 0),
      }))
      .filter((w) => w.days.length > 0),
    prefs.scope,
  );
  if (!plan || typeof plan.title !== 'string' || weeks.length === 0) throw new Error('התוכנית התקבלה חלקית. נסו שוב.');

  const altsBySlot = new Map<string, string[]>();
  weeks.forEach((w) =>
    w.days.forEach((d, di) =>
      d.exercises.forEach((e) => {
        const k = `${di}|${e.name}`;
        if (e.alternatives?.length && !altsBySlot.has(k)) altsBySlot.set(k, e.alternatives);
      }),
    ),
  );
  weeks.forEach((w) =>
    w.days.forEach((d, di) =>
      d.exercises.forEach((e) => {
        if (!e.alternatives?.length) e.alternatives = altsBySlot.get(`${di}|${e.name}`) ?? [];
      }),
    ),
  );

  const strings = (v: unknown, max: number) =>
    Array.isArray(v) ? v.map((x) => str(x, 300)).filter(Boolean).slice(0, max) : [];
  return {
    title: str(plan.title, 120),
    overview: str(plan.overview, 600),
    progression: strings(plan.progression, 8),
    rules: strings(plan.rules, 8),
    weeks,
    split: prefs.split,
    environments: prefs.environments,
    frequencyLabel: frequencyLabel(prefs.split, prefs.daysPerWeek),
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
}
