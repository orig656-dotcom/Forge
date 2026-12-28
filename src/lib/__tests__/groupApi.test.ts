import { describe, expect, it } from 'vitest';
import {
  buildGroupBoardRows,
  type GroupBoardMemberInput,
} from '@/lib/groupApi';

const member = (over: Partial<GroupBoardMemberInput> & { user_id: string }): GroupBoardMemberInput => ({
  display_name: '',
  is_creator: false,
  ...over,
});

const progressRow = (user_id: string, display_name: string) => ({
  user_id,
  display_name,
  xp: 20,
  level: 1,
  level_name: 'מתחיל',
  streak_days: 0,
  active_days_week: 0,
  last_workout_date: null,
  updated_at: '2026-12-28T11:00:00.000Z',
});

describe('buildGroupBoardRows — membership name is the source of truth', () => {
  it('shows the name each member chose when joining, not the progress row name', () => {
    const rows = buildGroupBoardRows(
      [
        member({ user_id: 'dani', display_name: 'דני', is_creator: true }),
        member({ user_id: 'noa', display_name: 'נועה' }),
        member({ user_id: 'yossi', display_name: 'יוסי' }),
      ],
      [
        progressRow('dani', 'דני'),
        // Noa's progress row was overwritten by a shared device's sync
        // with a previous account's name — the board must ignore it.
        progressRow('noa', 'יוסי'),
        progressRow('yossi', 'יוסי'),
      ],
      'dani',
    );
    expect(rows.map((r) => r.displayName)).toEqual(['דני', 'נועה', 'יוסי']);
    expect(rows.map((r) => r.userId)).toEqual(['dani', 'noa', 'yossi']);
    expect(rows[0].isMe).toBe(true);
    expect(rows[0].isCreator).toBe(true);
    expect(rows[1].isMe).toBe(false);
    expect(rows[1].isCreator).toBe(false);
  });

  it('falls back to the progress name when the membership has none, then to חבר/ה', () => {
    const rows = buildGroupBoardRows(
      [
        member({ user_id: 'a', display_name: '' }),
        member({ user_id: 'b', display_name: '  ' }),
      ],
      [progressRow('a', 'שם מהסנכרון')],
      'a',
    );
    expect(rows[0].displayName).toBe('שם מהסנכרון');
    expect(rows[1].displayName).toBe('חבר/ה');
    expect(rows[1].progress.xp).toBe(0);
    expect(rows[1].progress.levelName).toBe('מתחיל');
  });

  it('keeps each member’s own progress (XP is per member, not shared)', () => {
    const rows = buildGroupBoardRows(
      [member({ user_id: 'dani', display_name: 'דני' }), member({ user_id: 'noa', display_name: 'נועה' })],
      [
        { ...progressRow('dani', 'דני'), xp: 120, level: 3, level_name: 'עקבי' },
        { ...progressRow('noa', 'נועה'), xp: 20, level: 1, level_name: 'מתחיל' },
      ],
      'noa',
    );
    expect(rows[0].progress.xp).toBe(120);
    expect(rows[0].progress.levelName).toBe('עקבי');
    expect(rows[1].progress.xp).toBe(20);
    expect(rows[1].isMe).toBe(true);
  });
});
