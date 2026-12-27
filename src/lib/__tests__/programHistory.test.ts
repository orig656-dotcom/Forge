import { describe, expect, it } from 'vitest';
import { addToProgramHistory, archivePlan, shouldArchivePlan, type ProgramHistoryEntry } from '@/lib/programHistory';
import type { WorkoutPlan } from '@/types';

function fakePlan(id: string): WorkoutPlan {
  return { id, createdAt: '2026-12-27', title: `תוכנית ${id}`, overview: '', progression: [], weeks: [] };
}

function entry(id: string): ProgramHistoryEntry {
  return archivePlan(fakePlan(id), 'muscle_gain');
}

describe('shouldArchivePlan', () => {
  it('archives when a different plan replaces the current one', () => {
    expect(shouldArchivePlan(fakePlan('a'), fakePlan('b'))).toBe(true);
  });

  it('archives when the current plan is cleared to build a new one', () => {
    // "בניית תוכנית חדשה" clears the plan first (onPlanChange(null)) —
    // the old plan must be archived, not lost.
    expect(shouldArchivePlan(fakePlan('a'), null)).toBe(true);
  });

  it('does not archive same-id updates (e.g. swapping an exercise)', () => {
    expect(shouldArchivePlan(fakePlan('a'), fakePlan('a'))).toBe(false);
  });

  it('does not archive when there is no current plan', () => {
    expect(shouldArchivePlan(null, fakePlan('b'))).toBe(false);
    expect(shouldArchivePlan(null, null)).toBe(false);
  });
});

describe('addToProgramHistory', () => {
  it('prepends the new entry and caps the list at 10', () => {
    let history: ProgramHistoryEntry[] = [];
    for (let i = 0; i < 12; i++) history = addToProgramHistory(history, entry(`p${i}`));
    expect(history).toHaveLength(10);
    expect(history[0].id).toBe('p11');
    expect(history[9].id).toBe('p2');
  });

  it('drops duplicates of the same plan id', () => {
    const history = addToProgramHistory([entry('a'), entry('b')], entry('a'));
    expect(history.map((e) => e.id)).toEqual(['a', 'b']);
  });
});

describe('archivePlan', () => {
  it('snapshots the full plan with its title and goal', () => {
    const plan = fakePlan('x');
    const archived = archivePlan(plan, 'weight_loss');
    expect(archived.id).toBe('x');
    expect(archived.title).toBe(plan.title);
    expect(archived.goal).toBe('weight_loss');
    expect(archived.plan).toBe(plan);
    expect(archived.savedAt).toBeTruthy();
  });
});
