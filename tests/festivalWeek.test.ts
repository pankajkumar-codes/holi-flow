import { describe, expect, it } from 'vitest';
import { FESTIVALS } from '../src/core/festivals';
import { addPlayDay, openCount, rewardEarned, seasonDay, seasonKey, WEEK_DAYS } from '../src/core/festivalWeek';
import { FESTIVAL_LEVELS } from '../src/game/festivalLevels';

const holi = FESTIVALS.find((f) => f.id === 'holi')!;
const christmas = FESTIVALS.find((f) => f.id === 'christmas')!;

describe('festival week', () => {
  it('counts days from the start of the season (Holi 2027 is 22 March, season 15-25 March)', () => {
    expect(seasonDay(holi, 2027, 3, 14)).toBe(-1);
    expect(seasonDay(holi, 2027, 3, 15)).toBe(0);
    expect(seasonDay(holi, 2027, 3, 22)).toBe(7);
    expect(seasonDay(holi, 2027, 3, 25)).toBe(10);
    expect(seasonDay(holi, 2027, 3, 26)).toBe(-1);
  });

  it('a season across New Year keeps the year it started in', () => {
    expect(seasonDay(christmas, 2027, 1, 3)).toBe(33);
    expect(seasonKey(christmas, 2027, 1, 3)).toBe('christmas-2026');
    expect(seasonKey(christmas, 2026, 12, 20)).toBe('christmas-2026');
    expect(seasonKey(holi, 2027, 3, 20)).toBe('holi-2027');
  });

  it('opens four pictures on day one and one more each day, every one by the end', () => {
    expect(openCount(12, -1)).toBe(0);
    expect(openCount(12, 0)).toBe(4);
    expect(openCount(12, 3)).toBe(7);
    expect(openCount(12, 10)).toBe(12);
    // The Holi season is 11 days, long enough to open all of the pack.
    const regular = FESTIVAL_LEVELS.filter((l) => l.festival === 'holi' && !l.reward).length;
    expect(openCount(regular, seasonDay(holi, 2027, 3, 25))).toBe(regular);
  });

  it('records each play day once and unlocks the reward on the seventh', () => {
    let days: string[] = [];
    for (let d = 15; d < 15 + WEEK_DAYS - 1; d++) days = addPlayDay(addPlayDay(days, 2027, 3, d), 2027, 3, d);
    expect(days).toHaveLength(WEEK_DAYS - 1);
    expect(rewardEarned(days)).toBe(false);
    days = addPlayDay(days, 2027, 3, 25);
    expect(rewardEarned(days)).toBe(true);
    expect(addPlayDay(['junk', '2027-03-15'], 2027, 3, 15)).toEqual(['2027-03-15']);
  });

  it('the Holi pack has 12 pictures plus one reward, all with unique ids', () => {
    const pack = FESTIVAL_LEVELS.filter((l) => l.festival === 'holi');
    expect(pack.filter((l) => !l.reward)).toHaveLength(12);
    expect(pack.filter((l) => l.reward)).toHaveLength(1);
    expect(pack[pack.length - 1].reward).toBe(true);
    const ids = FESTIVAL_LEVELS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
