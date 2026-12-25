import { sameExercise } from '@/data/alternatives';
import type { Exercise, WorkoutPlan } from '@/types';

function mapSlot(plan: WorkoutPlan, dayIndex: number, currentName: string, fn: (ex: Exercise) => Exercise): WorkoutPlan {
  return {
    ...plan,
    weeks: plan.weeks.map((w) => ({
      ...w,
      days: w.days.map((d, di) =>
        di !== dayIndex ? d : { ...d, exercises: d.exercises.map((ex) => (ex.name === currentName ? fn(ex) : ex)) },
      ),
    })),
  };
}

export function swapExercise(plan: WorkoutPlan, dayIndex: number, currentName: string, nextName: string): WorkoutPlan {
  return mapSlot(plan, dayIndex, currentName, (ex) => {
    const originalName = ex.originalName ?? ex.name;
    if (sameExercise(originalName, nextName)) return { ...ex, name: originalName, originalName: undefined };
    const alternatives = Array.from(new Set([...(ex.alternatives ?? []), ex.name])).filter((a) => !sameExercise(a, nextName));
    return { ...ex, name: nextName, originalName, alternatives };
  });
}

export function revertExercise(plan: WorkoutPlan, dayIndex: number, currentName: string): WorkoutPlan {
  return mapSlot(plan, dayIndex, currentName, (ex) => {
    if (!ex.originalName) return ex;
    const { originalName, ...rest } = ex;
    return { ...rest, name: originalName, alternatives: (ex.alternatives ?? []).filter((a) => !sameExercise(a, originalName)) };
  });
}

export function planExerciseNames(plan: WorkoutPlan): string[] {
  const names = plan.weeks.flatMap((w) => w.days.flatMap((d) => d.exercises.flatMap((e) => [e.name, e.originalName ?? ''])));
  return Array.from(new Set(names.filter(Boolean)));
}
