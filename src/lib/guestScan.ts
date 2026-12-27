import type { Analysis } from '@/types';

/**
 * One-time friend scan ("סריקה חד-פעמית של חבר").
 *
 * The guest flow keeps everything in component state only: the friend's
 * details, photos and result are never written to localStorage, never synced
 * and never added to the user's profile, plan, check-ins or history. The
 * only thing that leaves the device is the analysis request itself — the
 * photos are sent to the existing analyze-physique function, exactly like a
 * normal scan. This file holds the pure helpers so they can be tested.
 */

/**
 * Build the Hebrew text shared with the friend after a guest scan.
 * Text only: summary, strengths, lagging groups and training focus.
 * Never includes photos, photo data, weight, or any stored identifier.
 */
export function buildGuestShareText(analysis: Analysis): string {
  const lines: string[] = ['ניתוח גוף חד-פעמי ב-Forge', analysis.summary.trim()];
  const strengths = analysis.strengths.map((s) => s.muscle_group).filter(Boolean).slice(0, 4);
  if (strengths.length) lines.push(`נקודות חוזק: ${strengths.join(' · ')}`);
  const lagging = [...analysis.lagging]
    .sort((a, b) => a.priority - b.priority)
    .map((l) => l.muscle_group)
    .filter(Boolean)
    .slice(0, 4);
  if (lagging.length) lines.push(`אזורים לחיזוק: ${lagging.join(' · ')}`);
  const headline = analysis.training_focus.headline.trim();
  if (headline) lines.push(`מיקוד אימונים: ${headline}`);
  const points = analysis.training_focus.points.filter(Boolean).slice(0, 3);
  if (points.length) lines.push(...points.map((p) => `• ${p}`));
  lines.push('סריקה חד-פעמית — התוצאה לא נשמרה באפליקציה.');
  return lines.filter(Boolean).join('\n');
}
