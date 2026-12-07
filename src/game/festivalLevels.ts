import type { LevelData } from '../core/types';
import data from '../levels/festivals.json';
import { activeFestival, istDate, type Festival } from '../core/festivals';
import { openCount, seasonDay, WEEK_DAYS } from '../core/festivalWeek';

export type FestivalLevel = LevelData & { festival: string; reward?: true };
export const FESTIVAL_LEVELS = data as FestivalLevel[];

export function festivalLevels(id: string): FestivalLevel[] {
  return FESTIVAL_LEVELS.filter((l) => l.festival === id);
}

/** Season on now. Test hook (dev and e2e builds only): ?festivalDate=ISO-date pretends it is that day. */
export function currentFestival(): Festival | null {
  return activeFestival(forcedDate() ?? new Date());
}

/** Today's IST date (honours the same test hook). */
export function today(): { y: number; m: number; d: number } {
  return istDate(forcedDate() ?? new Date());
}

function forcedDate(): Date | null {
  if (!import.meta.env.DEV && !import.meta.env.VITE_E2E) return null;
  try {
    const f = new URLSearchParams(location.search).get('festivalDate');
    return f ? new Date(f) : null;
  } catch {
    return null;
  }
}

export type PictureState = { open: true } | { open: false; reason: 'day'; on: { m: number; d: number } } | { open: false; reason: 'week'; daysLeft: number };

/**
 * Which pictures of a pack can be played today: the regular ones open a few at a time
 * through the season, the reward once the player has WEEK_DAYS play days this season.
 */
export function packState(f: Festival, days: readonly string[], date = today()): PictureState[] {
  const levels = festivalLevels(f.id);
  const regular = levels.filter((l) => !l.reward).length;
  const day = seasonDay(f, date.y, date.m, date.d);
  const open = openCount(regular, day);
  let k = 0;
  return levels.map((l) => {
    if (l.reward) return days.length >= WEEK_DAYS ? { open: true } : { open: false, reason: 'week', daysLeft: WEEK_DAYS - days.length };
    const i = k++;
    if (i < open) return { open: true };
    const t = new Date(Date.UTC(date.y, date.m - 1, date.d + (i - open + 1)));
    return { open: false, reason: 'day', on: { m: t.getUTCMonth() + 1, d: t.getUTCDate() } };
  });
}
