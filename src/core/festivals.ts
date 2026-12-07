/**
 * Festival seasons: limited-time picture packs. A pack can be played while its season is
 * on (dates in IST, like the Daily Rang); finished pictures stay finished afterwards.
 */
export interface Festival {
  id: string;
  name: { en: string; hi: string };
  /** Is the season on, for a date given as IST year, month (1-12) and day? */
  on: (y: number, m: number, d: number) => boolean;
  /** Last day of the current season, as IST month and day, for the "until" label. */
  until: (y: number, m: number, d: number) => { m: number; d: number };
}

/** Eid al-Fitr (approximate, moon sighting can shift it a day): month and day by year. */
export const EID: Record<number, [number, number]> = { 2026: [3, 20], 2027: [3, 10], 2028: [2, 27], 2029: [2, 14], 2030: [2, 4] };
/** Holi (Dhulandi) by year. Both festivals move, so their windows come from these tables. */
export const HOLI: Record<number, [number, number]> = { 2026: [3, 4], 2027: [3, 22], 2028: [3, 11], 2029: [3, 1], 2030: [3, 20] };

/** Thiruvonam (main Onam day) by year. */
export const ONAM: Record<number, [number, number]> = { 2026: [8, 26], 2027: [9, 12], 2028: [9, 1], 2029: [8, 22], 2030: [9, 9] };
/** Diwali (Lakshmi Puja) by year. */
export const DIWALI: Record<number, [number, number]> = { 2026: [11, 8], 2027: [10, 29], 2028: [10, 17], 2029: [11, 5], 2030: [10, 26] };

const dayOfYear = (y: number, m: number, d: number) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000);
const fromDoy = (y: number, n: number) => {
  const t = new Date(Date.UTC(y, 0, 1) + n * 86400000);
  return { m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
/** Window around a date from a per-year table: `before` days ahead to `after` days after. */
const around = (table: Record<number, [number, number]>, before: number, after: number) => ({
  on: (y: number, m: number, d: number) => {
    const e = table[y];
    if (!e) return false;
    const n = dayOfYear(y, m, d) - dayOfYear(y, e[0], e[1]);
    return n >= -before && n <= after;
  },
  until: (y: number) => fromDoy(y, dayOfYear(y, ...(table[y] ?? [1, 1])) + after),
});

/** Window of fixed dates within one year, inclusive. */
const window = (m1: number, d1: number, m2: number, d2: number) => ({
  on: (y: number, m: number, d: number) => {
    const n = dayOfYear(y, m, d);
    return n >= dayOfYear(y, m1, d1) && n <= dayOfYear(y, m2, d2);
  },
  until: () => ({ m: m2, d: d2 }),
});

export const FESTIVALS: Festival[] = [
  { id: 'pongal', name: { en: 'Pongal', hi: 'पोंगल' }, ...window(1, 10, 1, 20) },
  { id: 'holi', name: { en: 'Holi', hi: 'होली' }, ...around(HOLI, 7, 3) },
  { id: 'eid', name: { en: 'Eid', hi: 'ईद' }, ...around(EID, 3, 4) },
  { id: 'onam', name: { en: 'Onam', hi: 'ओणम' }, ...around(ONAM, 10, 3) },
  { id: 'diwali', name: { en: 'Diwali', hi: 'दिवाली' }, ...around(DIWALI, 7, 5) },
  {
    id: 'christmas',
    name: { en: 'Christmas', hi: 'क्रिसमस' },
    // Runs across New Year: 1 Dec to 6 Jan.
    on: (_y, m, d) => m === 12 || (m === 1 && d <= 6),
    until: () => ({ m: 1, d: 6 }),
  },
];

/** IST calendar date for a moment. */
export function istDate(now: Date = new Date()): { y: number; m: number; d: number } {
  const t = new Date(now.getTime() + 5.5 * 3600 * 1000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** The festival whose season is on now, if any (the first match wins; seasons don't overlap). */
export function activeFestival(now: Date = new Date()): Festival | null {
  const { y, m, d } = istDate(now);
  return FESTIVALS.find((f) => f.on(y, m, d)) ?? null;
}
