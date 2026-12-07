import type { LevelData } from './types';
import { buildLevel } from './levelgen';
import { makePattern, type PatternKind } from './patterns';
import { hashString } from './rng';
import { solve } from './solver';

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

const KINDS: PatternKind[] = ['rangoli', 'mandala', 'pookalam', 'tile'];
const cache = new Map<number, LevelData>();

/** The same solvable picture for everyone on day n. */
export function dailyLevel(n: number): LevelData {
  const hit = cache.get(n);
  if (hit) return hit;
  const h = hashString(`holi-flow-daily-${n}`);
  const kind = KINDS[h % KINDS.length];
  const size = 13 + (h >>> 3) % 4;
  const accent = (h >>> 6) % 3 === 0 ? ['O', 'V', 'L'][(h >>> 8) % 3] : undefined;
  const pic = makePattern(`daily-${n}`, { kind, size, colors: 4, seed: h, accent });
  for (let seed = 1; seed < 200; seed++) {
    const level = buildLevel({ ...pic, name: `Daily Rang #${n}` }, { lanes: 3, slots: 3, minShots: 6, maxShots: 14, seed: h + seed });
    if (solve(level, 15_000).solved) {
      cache.set(n, level);
      return level;
    }
  }
  throw new Error(`daily ${n}: no solvable queue`);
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

/**
 * The address to put under a shared result: the configured site address if there is one,
 * else the page the game is running on, else nothing. Never a made-up domain. On a game
 * portal the page is the portal's frame, so without a configured address the line is left out.
 */
export function shareUrl(configured: string | undefined, page: { protocol: string; host: string; pathname: string } | undefined, onPortal: boolean): string {
  const strip = (s: string) => s.replace(/^https?:\/\//, '').replace(/\/(index\.html)?$/, '');
  const c = (configured ?? '').trim();
  if (/^https?:\/\/[^\s/]+/.test(c)) return strip(c);
  if (!page || onPortal || !/^https?:$/.test(page.protocol)) return '';
  if (/^(localhost|127\.|\[::1\])/.test(page.host)) return '';
  return strip(`${page.host}${page.pathname}`);
}

/** Text share card: title line, a small emoji picture, the result, and the game's address when known. */
export function shareText(n: number, level: LevelData, seconds: number, streak: number, url = ''): string {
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
  return `Holi Flow #${n} 🎨 ${time}${fire}\n${rows.join('\n')}${url ? `\n${url}` : ''}`;
}
