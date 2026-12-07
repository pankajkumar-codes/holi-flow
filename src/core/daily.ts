import type { LevelData } from './types';
import { buildLevel } from './levelgen';
import type { Picture } from './levelgen';
import { DRAWN } from '../levels/drawn';
import { MORE_PICTURES } from '../levels/pictures2';
import { hashString } from './rng';
import seedData from '../levels/dailySeeds.json';

/** Day 1 of the Daily Rang, in India Standard Time. */
const EPOCH_IST = Date.UTC(2026, 11, 1) - 5.5 * 3600_000;

/** Daily Rang number for a moment in time; the day turns over at midnight IST for everyone. */
export function dailyNumber(now: number = Date.now()): number {
  return Math.floor((now - EPOCH_IST) / 86_400_000) + 1;
}

/** Milliseconds until the next Daily Rang. */
export function msUntilNextDaily(now: number = Date.now()): number {
  const next = EPOCH_IST + dailyNumber(now) * 86_400_000;
  return next - now;
}

/** Daily pictures: the drawn pictures of real things, up to 26 cells so a Daily stays a few minutes. */
export const DAILY_PICTURES: Picture[] = [...MORE_PICTURES, ...DRAWN].filter((p) => p.rows.length <= 26 && Math.max(...p.rows.map((r) => r.length)) <= 26);
const cache = new Map<number, LevelData>();
/**
 * Queue seeds known to solve, per Daily picture, found ahead of time by
 * scripts/build-daily-seeds.ts (npm run daily-seeds). Building a Daily is then one quick
 * buildLevel and no search, so phones don't stall and the worker stays inside its CPU limit.
 */
const SEEDS = seedData as Record<string, number[]>;

/** The level options a Daily uses for a picture (bigger pictures get bigger pichkaris). */
export function dailyOptions(pic: Picture, seed: number) {
  const pixels = pic.rows.join('').replace(/[. ]/g, '').length;
  const maxShots = Math.max(14, Math.ceil(pixels / 28));
  return { lanes: 3, slots: 3, minShots: Math.max(6, Math.round(maxShots / 2)), maxShots, seed };
}

/** The same solvable picture for everyone on day n. */
export function dailyLevel(n: number): LevelData {
  const hit = cache.get(n);
  if (hit) return hit;
  const h = hashString(`holi-flow-daily-${n}`);
  // Always a picture of a real thing, so the result people share shows something they know.
  // A day never repeats the day before's picture.
  const pool = DAILY_PICTURES;
  let pick = h % pool.length;
  if (n > 1 && pick === hashString(`holi-flow-daily-${n - 1}`) % pool.length) pick = (pick + 1) % pool.length;
  const pic = pool[pick];
  const seeds = SEEDS[pic.id];
  if (!seeds?.length) throw new Error(`daily ${n}: no seeds for ${pic.id} (run npm run daily-seeds)`);
  const seed = seeds[hashString(`holi-flow-daily-seed-${n}`) % seeds.length];
  const level = buildLevel({ ...pic, id: `daily-${n}`, name: `Daily Rang #${n}` }, dailyOptions(pic, seed));
  cache.set(n, level);
  return level;
}

export interface StreakState {
  lastDay: number;
  streak: number;
  best: number;
  /** "Missed a day" grace tokens, earned every 7 days in a row, at most 2. */
  tokens: number;
}

/** Update the streak for finishing day n. Pure, so it is easy to test. */
export function recordDaily(s: StreakState, n: number): StreakState {
  if (n <= s.lastDay) return s;
  let { streak, tokens } = s;
  const gap = n - s.lastDay;
  if (gap === 1) streak += 1;
  else if (gap === 2 && tokens > 0) {
    tokens -= 1;
    streak += 1;
  } else streak = 1;
  if (streak % 7 === 0) tokens = Math.min(2, tokens + 1);
  return { lastDay: n, streak, best: Math.max(s.best, streak), tokens };
}

/** Current streak as shown today (0 if it has lapsed beyond what a token can save). */
export function liveStreak(s: StreakState, today: number): number {
  const gap = today - s.lastDay;
  if (gap <= 1) return s.streak;
  if (gap === 2 && s.tokens > 0) return s.streak;
  return 0;
}

const EMOJI: [string, [number, number, number]][] = [
  ['🟥', [200, 30, 40]], ['🟧', [240, 140, 30]], ['🟨', [250, 220, 40]], ['🟩', [50, 170, 90]],
  ['🟦', [40, 110, 220]], ['🟪', [140, 70, 210]], ['🟫', [140, 100, 80]], ['⬛', [50, 50, 60]], ['⬜', [240, 240, 235]],
];

function nearestEmoji(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  let best = EMOJI[0][0];
  let bd = Infinity;
  for (const [e, [er, eg, eb]] of EMOJI) {
    const d = (r - er) ** 2 * 2 + (g - eg) ** 2 * 4 + (b - eb) ** 2 * 3;
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

/** Text share card: title line, a small emoji picture, and the result. */
export function shareText(n: number, level: LevelData, seconds: number, streak: number, url = 'holiflow.game'): string {
  const grid = 7;
  const rows: string[] = [];
  for (let gy = 0; gy < grid; gy++) {
    let row = '';
    for (let gx = 0; gx < grid; gx++) {
      const x = Math.min(level.width - 1, Math.floor(((gx + 0.5) * level.width) / grid));
      const y = Math.min(level.height - 1, Math.floor(((gy + 0.5) * level.height) / grid));
      const c = level.pixels[y * level.width + x];
      row += c < 0 ? '⬜' : nearestEmoji(level.palette[c]);
    }
    rows.push(row);
  }
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const fire = streak > 1 ? ` 🔥${streak}` : '';
  return `Holi Flow #${n} 🎨 ${time}${fire}\n${rows.join('\n')}\n${url}`;
}
