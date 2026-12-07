import type { LevelData } from '../core/types';
import data from '../levels/festivals.json';
import { activeFestival, type Festival } from '../core/festivals';

export type FestivalLevel = LevelData & { festival: string };
export const FESTIVAL_LEVELS = data as FestivalLevel[];

export function festivalLevels(id: string): FestivalLevel[] {
  return FESTIVAL_LEVELS.filter((l) => l.festival === id);
}

/** Season on now. Test hook (dev and e2e builds only): ?festivalDate=ISO-date pretends it is that day. */
export function currentFestival(): Festival | null {
  return activeFestival(forcedDate() ?? new Date());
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
