import type { Goal, WorkoutPlan } from '@/types';

/** localStorage key (the `forge.` prefix is added by useStoredState). */
export const PROGRAM_HISTORY_KEY = 'programHistory';

/** One archived plan: when it was replaced, under which goal, and the full plan. */
export type ProgramHistoryEntry = {
  id: string;
  savedAt: string;
  goal: Goal;
  title: string;
  plan: WorkoutPlan;
};

const MAX_ENTRIES = 10;

/**
 * Should the current plan be archived before switching to `next`?
 * Yes when a plan exists and it is being replaced by a different plan —
 * and also when it is being cleared (next is null), e.g. the user tapped
 * "build a new program": the old plan is archived first so it is not lost,
 * and only then is the new one built. Same-id updates (e.g. swapping an
 * exercise) are edits to the current plan, not a replacement.
 */
export function shouldArchivePlan(current: WorkoutPlan | null, next: WorkoutPlan | null): boolean {
  return !!current && (!next || current.id !== next.id);
}

/** Snapshot of a plan being replaced, ready to prepend to the history list. */
export function archivePlan(plan: WorkoutPlan, goal: Goal): ProgramHistoryEntry {
  return { id: plan.id, savedAt: new Date().toISOString(), goal, title: plan.title, plan };
}

/** Prepend an entry, dropping duplicates of the same plan and capping the list. */
export function addToProgramHistory(prev: ProgramHistoryEntry[], entry: ProgramHistoryEntry): ProgramHistoryEntry[] {
  return [entry, ...prev.filter((e) => e.id !== entry.id)].slice(0, MAX_ENTRIES);
}

export function planSessionCount(plan: WorkoutPlan): number {
  return plan.weeks.reduce((n, w) => n + w.days.length, 0);
}
