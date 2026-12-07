/**
 * Festival week: a pack opens a few pictures at a time, one more each day of the season, and
 * playing on WEEK_DAYS different days of the season unlocks its reward picture. Gives players
 * a reason to come back every day of the festival instead of finishing the pack in one sitting.
 */
import type { Festival } from './festivals';

/** Pictures open on the first day of the season; one more opens each day after. */
export const OPEN_AT_START = 4;
/** Days of play in one season that unlock the reward picture. */
export const WEEK_DAYS = 7;

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Day of the season (0 on its first day) for an IST date, or -1 when the season is off. */
export function seasonDay(f: Festival, y: number, m: number, d: number): number {
  if (!f.on(y, m, d)) return -1;
  let n = 0;
  const t = new Date(Date.UTC(y, m - 1, d));
  for (;;) {
    t.setUTCDate(t.getUTCDate() - 1);
    if (n > 60 || !f.on(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())) return n;
    n++;
  }
}

/** How many of a pack's regular (non-reward) pictures are open on a day of the season. */
export function openCount(regular: number, day: number): number {
  return day < 0 ? 0 : Math.min(regular, OPEN_AT_START + day);
}

/** Key for one season's play days: the festival and the year its season started in. */
export function seasonKey(f: Festival, y: number, m: number, d: number): string {
  const day = seasonDay(f, y, m, d);
  const t = new Date(Date.UTC(y, m - 1, d - Math.max(0, day)));
  return `${f.id}-${t.getUTCFullYear()}`;
}

/** Adds today to a season's play days (no repeats). Returns the new list. */
export function addPlayDay(days: readonly string[] | undefined, y: number, m: number, d: number): string[] {
  const today = iso(y, m, d);
  const list = (days ?? []).filter((x) => /^\d{4}-\d\d-\d\d$/.test(x));
  return list.includes(today) ? list : [...list, today].slice(-40);
}

/** True once a season has WEEK_DAYS play days. */
export function rewardEarned(days: readonly string[] | undefined): boolean {
  return (days?.length ?? 0) >= WEEK_DAYS;
}
