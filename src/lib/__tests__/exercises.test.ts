import { describe, expect, it } from 'vitest';
import { EXERCISES, findLibraryExercise } from '@/data/exercises';

// Hebrew coach name -> expected library entry id, for every exercise added in
// the library expansion (38 entries). These are the names the AI coach and the
// program/alternative data use when prescribing an exercise.
const HEBREW_NAMES: [string, string][] = [
  ['מתח', 'pull-up'],
  ['מתח באחיזה הפוכה', 'chin-up'],
  ['מקבילים', 'dips'],
  ['שכיבות סמיכה', 'push-up'],
  ['לחיצת כתפיים', 'overhead-press'],
  ['הרחקת כתפיים', 'lateral-raise'],
  ['הרמת ידיים קדימה', 'front-raise'],
  ['לחיצת חזה', 'barbell-bench-press'],
  ['לחיצת חזה עם משקולות', 'dumbbell-bench-press'],
  ['פרפר עם משקולות', 'dumbbell-fly'],
  ['פרפר בכבל', 'cable-fly'],
  ['חתירה במוט', 'barbell-row'],
  ['חתירה עם משקולת', 'dumbbell-row'],
  ['פולי עליון', 'lat-pulldown'],
  ['חתירה בכבל בישיבה', 'seated-cable-row'],
  ['חתירה הפוכה', 'inverted-row'],
  ['כפיפת מרפקים עם משקולות', 'dumbbell-curl'],
  ['כפיפת מרפקים בכבל', 'cable-curl'],
  ['פשיטת מרפקים בכבל', 'triceps-pushdown'],
  ['שקיעות על ספסל', 'bench-dip'],
  ['פרפר לכתף אחורית', 'rear-delt-fly'],
  ['חתירה זקופה', 'upright-row'],
  ['שכיבות סמיכה פייק', 'pike-push-up'],
  ['לחיצת חזה בכבל', 'cable-press'],
  ['דדליפט', 'deadlift'],
  ['לנג׳ בהליכה', 'walking-lunge'],
  ['הרמת עקבים', 'calf-raise'],
  ['כפיפת ברכיים בשכיבה', 'lying-leg-curl'],
  ['פשיטת ברכיים', 'leg-extension'],
  ['סקוואט גובלט', 'goblet-squat'],
  ['עלייה למדרגה', 'step-up'],
  ['גשר ישבן', 'glute-bridge'],
  ['כפיפות בטן', 'crunches'],
  ['דד באג', 'dead-bug'],
  ['לחיצת פאלוף', 'pallof-press'],
  ['הליכת חקלאי', 'farmer-carry'],
  ['החזקת גוף חלול', 'hollow-hold'],
  ['בורפי', 'burpee'],
];

describe('findLibraryExercise — expanded library', () => {
  it('resolves every newly added exercise by its Hebrew coach name', () => {
    for (const [hebrew, id] of HEBREW_NAMES) {
      expect(findLibraryExercise(hebrew)?.id, `Hebrew name "${hebrew}"`).toBe(id);
    }
  });

  it('resolves the new exercises by their English names too', () => {
    const english: [string, string][] = [
      ['Pull-Up', 'pull-up'],
      ['Chin-Up', 'chin-up'],
      ['Dips', 'dips'],
      ['Push-Up', 'push-up'],
      ['Overhead Press', 'overhead-press'],
      ['Lateral Raise', 'lateral-raise'],
      ['Front Raise', 'front-raise'],
      ['Barbell Bench Press', 'barbell-bench-press'],
      ['Dumbbell Bench Press', 'dumbbell-bench-press'],
      ['Dumbbell Fly', 'dumbbell-fly'],
      ['Cable Fly', 'cable-fly'],
      ['Barbell Row', 'barbell-row'],
      ['Dumbbell Row', 'dumbbell-row'],
      ['Lat Pulldown', 'lat-pulldown'],
      ['Seated Cable Row', 'seated-cable-row'],
      ['Inverted Row', 'inverted-row'],
      ['Dumbbell Curl', 'dumbbell-curl'],
      ['Cable Curl', 'cable-curl'],
      ['Triceps Pushdown', 'triceps-pushdown'],
      ['Bench Dip', 'bench-dip'],
      ['Rear Delt Fly', 'rear-delt-fly'],
      ['Upright Row', 'upright-row'],
      ['Pike Push-Up', 'pike-push-up'],
      ['Cable Press', 'cable-press'],
      ['Deadlift', 'deadlift'],
      ['Walking Lunge', 'walking-lunge'],
      ['Calf Raise', 'calf-raise'],
      ['Lying Leg Curl', 'lying-leg-curl'],
      ['Leg Extension', 'leg-extension'],
      ['Goblet Squat', 'goblet-squat'],
      ['Step-Up', 'step-up'],
      ['Glute Bridge', 'glute-bridge'],
      ['Crunches', 'crunches'],
      ['Dead Bug', 'dead-bug'],
      ['Pallof Press', 'pallof-press'],
      ['Farmer Carry', 'farmer-carry'],
      ['Hollow Hold', 'hollow-hold'],
      ['Burpee', 'burpee'],
    ];
    for (const [en, id] of english) {
      expect(findLibraryExercise(en)?.id, `English name "${en}"`).toBe(id);
    }
  });

  it('prefers the most specific match when names overlap', () => {
    // These used to resolve to the base exercise under first-match.
    expect(findLibraryExercise('מתח באחיזה הפוכה')?.id).toBe('chin-up');
    expect(findLibraryExercise('סקוואט גובלט')?.id).toBe('goblet-squat');
    expect(findLibraryExercise('לחיצת חזה עם משקולות')?.id).toBe('dumbbell-bench-press');
    expect(findLibraryExercise('שכיבות סמיכה פייק')?.id).toBe('pike-push-up');
    expect(findLibraryExercise('bench dip')?.id).toBe('bench-dip');
  });

  it('still resolves the original 14 exercises', () => {
    expect(findLibraryExercise('סקוואט')?.id).toBe('back-squat');
    expect(findLibraryExercise('דדליפט רומני')?.id).toBe('romanian-deadlift');
    expect(findLibraryExercise('פלאנק')?.id).toBe('plank');
    expect(findLibraryExercise('לחיצת חזה בשיפוע עם משקולות')?.id).toBe('incline-db-press');
    expect(findLibraryExercise('כפיפות בטן בכבל')?.id).toBe('cable-crunch');
    expect(findLibraryExercise('היפ ת׳ראסט')?.id).toBe('hip-thrust');
  });

  it('returns undefined for an unknown exercise', () => {
    expect(findLibraryExercise('תרגיל שלא קיים בכלל')).toBeUndefined();
  });

  it('every entry has the full technique content in Hebrew', () => {
    expect(EXERCISES.length).toBe(52);
    for (const e of EXERCISES) {
      expect(e.he.length, `${e.id}: he`).toBeGreaterThan(0);
      expect(e.target.length, `${e.id}: target`).toBeGreaterThan(0);
      expect(e.setup.length, `${e.id}: setup`).toBeGreaterThanOrEqual(2);
      expect(e.execution.length, `${e.id}: execution`).toBeGreaterThanOrEqual(2);
      expect(e.breathing.length, `${e.id}: breathing`).toBeGreaterThanOrEqual(1);
      expect(e.mistakes.length, `${e.id}: mistakes`).toBeGreaterThanOrEqual(2);
      expect(e.prescription.length, `${e.id}: prescription`).toBeGreaterThan(0);
      if (e.videoUrl) {
        expect(e.videoUrl, `${e.id}: videoUrl`).toMatch(
          /^https:\/\/www\.youtube\.com\/watch\?v=[A-Za-z0-9_-]+$/,
        );
      }
    }
  });

  it('all video URLs are specific videos, never search links', () => {
    for (const e of EXERCISES) {
      expect(e.videoUrl ?? '', `${e.id}: no search link`).not.toContain('results?search_query');
    }
  });
});
