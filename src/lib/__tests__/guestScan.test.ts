import { describe, expect, it } from 'vitest';
import { buildGuestShareText } from '@/lib/guestScan';
import type { Analysis } from '@/types';

const analysis = (over: Partial<Analysis> = {}): Analysis => ({
  summary: 'גוף מאוזן עם חזה חזק, הגב דורש עבודה.',
  strengths: [
    { muscle_group: 'חזה', note: 'מפותח היטב' },
    { muscle_group: 'כתפיים', note: 'רחבות' },
  ],
  lagging: [
    { muscle_group: 'גב', reason: 'חלש יחסית', exercises: ['מתח'], priority: 1 },
    { muscle_group: 'רגליים', reason: 'מאחור', exercises: ['סקוואט'], priority: 2 },
  ],
  training_focus: { headline: 'לבנות גב חזק', points: ['מתח פעמיים בשבוע', 'חתירה בכל אימון גב'] },
  ...over,
});

describe('buildGuestShareText', () => {
  it('includes the summary, strengths, lagging groups and training focus', () => {
    const text = buildGuestShareText(analysis());
    expect(text).toContain('גוף מאוזן עם חזה חזק');
    expect(text).toContain('נקודות חוזק: חזה · כתפיים');
    expect(text).toContain('אזורים לחיזוק: גב · רגליים');
    expect(text).toContain('מיקוד אימונים: לבנות גב חזק');
    expect(text).toContain('מתח פעמיים בשבוע');
  });

  it('orders lagging groups by priority (1 = highest)', () => {
    const text = buildGuestShareText(
      analysis({
        lagging: [
          { muscle_group: 'רגליים', reason: '', exercises: [], priority: 3 },
          { muscle_group: 'גב', reason: '', exercises: [], priority: 1 },
        ],
      }),
    );
    expect(text.indexOf('גב')).toBeLessThan(text.indexOf('רגליים'));
  });

  it('says the result is one-time and not saved', () => {
    expect(buildGuestShareText(analysis())).toContain('חד-פעמית');
    expect(buildGuestShareText(analysis())).toContain('לא נשמרה');
  });

  it('never includes photo data or identifiers', () => {
    const text = buildGuestShareText(
      analysis({
        annotations: [
          {
            pose: 'front',
            marks: [{ kind: 'focus', label: 'חזה', box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 } }],
            alignment: [],
          },
        ],
      }),
    );
    expect(text).not.toContain('data:image');
    expect(text).not.toContain('base64');
  });

  it('handles empty strengths, lagging and focus points without crashing', () => {
    const text = buildGuestShareText(
      analysis({ strengths: [], lagging: [], training_focus: { headline: '', points: [] } }),
    );
    expect(text).toContain('גוף מאוזן עם חזה חזק');
    expect(text).not.toContain('נקודות חוזק');
    expect(text).not.toContain('אזורים לחיזוק');
  });
});
