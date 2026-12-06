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
const EID: Record<number, [number, number]> = { 2026: [3, 20], 2027: [3, 10], 2028: [2, 27], 2029: [2, 14], 2030: [2, 4] };

const dayOfYear = (y: number, m: number, d: number) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 1)) / 86400000);
const fromDoy = (y: number, n: number) => {
  const t = new Date(Date.UTC(y, 0, 1) + n * 86400000);
  return { m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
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
  { id: 'holi', name: { en: 'Holi', hi: 'होली' }, ...window(2, 25, 3, 31) },
  {
    id: 'eid',
    name: { en: 'Eid', hi: 'ईद' },
    on: (y, m, d) => {
      const e = EID[y];
      if (!e) return false;
      const n = dayOfYear(y, m, d) - dayOfYear(y, e[0], e[1]);
      return n >= -3 && n <= 7;
    },
    until: (y) => fromDoy(y, dayOfYear(y, ...(EID[y] ?? [1, 1])) + 7),
  },
  { id: 'onam', name: { en: 'Onam', hi: 'ओणम' }, ...window(8, 20, 9, 20) },
  { id: 'diwali', name: { en: 'Diwali', hi: 'दिवाली' }, ...window(10, 10, 11, 20) },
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
