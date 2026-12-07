import type { Lang } from './strings';
import { recordDaily, type StreakState } from '../core/daily';
import { CHEST_BALLOONS, chestsOpen } from '../core/stars';

export type Speed = 'slow' | 'normal' | 'fast';

export interface SaveData {
  version: 1;
  completed: Record<string, { bestTicks: number; at: string; stars?: number }>;
  daily: StreakState & { results: Record<number, number> };
  /** Coach tips already shown, by id. */
  tips: Record<string, true>;
  /** Water balloons in hand (booster). */
  balloons: number;
  /** Star chests already opened, per chapter index. */
  chests: Record<string, number>;
  settings: { sound: boolean; music: boolean; symbols: boolean; speed: Speed; lang: Lang; relax: boolean; vibration: boolean };
}

const KEY = 'holiflow.save.v1';

/** Balloons: a few to start, one more for every few new pictures, capped so they stay special. */
export const BALLOON_START = 3;
export const BALLOON_EVERY = 3;
export const BALLOON_MAX = 9;
/** Level index (0-based) from which balloons can be used: after the basics are learned. */
export const BALLOON_FROM_LEVEL = 5;

function defaults(): SaveData {
  const hindi = typeof navigator !== 'undefined' && navigator.language?.startsWith('hi');
  return {
    version: 1,
    completed: {},
    tips: {},
    balloons: BALLOON_START,
    daily: { lastDay: 0, streak: 0, best: 0, tokens: 0, results: {} },
    chests: {},
    settings: { sound: true, music: true, symbols: false, speed: 'normal', lang: hindi ? 'hi' : 'en', relax: false, vibration: true },
  };
}

let cache: SaveData | null = null;

export function load(): SaveData {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as SaveData;
      const base = defaults();
      cache = { ...base, ...d, tips: d.tips ?? {}, chests: d.chests ?? {}, daily: { ...base.daily, ...d.daily }, settings: { ...base.settings, ...d.settings } };
      return cache;
    }
  } catch {
    // Private mode or corrupt data: start fresh.
  }
  cache = defaults();
  return cache;
}

/** Called after progress changes (account sync hooks in here). */
let onProgress: (() => void) | null = null;
export function setProgressListener(fn: (() => void) | null): void {
  onProgress = fn;
}

export function save(): void {
  if (!cache) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // Storage full or blocked: progress lives for this session only.
  }
}

/** Saves a finished picture. Returns true when this finish earned a water balloon. */
export function markCompleted(levelId: string, ticks: number, stars = 1): boolean {
  const d = load();
  const prev = d.completed[levelId];
  if (!prev || ticks < prev.bestTicks) d.completed[levelId] = { bestTicks: ticks, at: new Date().toISOString() };
  // Best stars are kept even when a faster time replaces the entry.
  d.completed[levelId].stars = Math.max(prev?.stars ?? 0, stars);
  let earned = false;
  if (!prev && Object.keys(d.completed).length % BALLOON_EVERY === 0 && d.balloons < BALLOON_MAX) {
    d.balloons++;
    earned = true;
  }
  save();
  onProgress?.();
  return earned;
}

/**
 * Opens any star chests a chapter has reached and adds their water balloons (a gift, so it
 * may go over the usual cap). Returns the balloons given.
 */
export function openChests(chapter: number, got: number, max: number): number {
  const d = load();
  const had = d.chests[chapter] ?? 0;
  const now = chestsOpen(got, max);
  if (now <= had) return 0;
  const gift = CHEST_BALLOONS.slice(had, now).reduce((a, b) => a + b, 0);
  d.chests[chapter] = now;
  d.balloons += gift;
  save();
  return gift;
}

/** Gives a balloon back (Undo of a throw). May go over the cap, so it is never lost. */
export function refundBalloon(): void {
  load().balloons++;
  save();
}

/** Uses one balloon; false if there are none. */
export function spendBalloon(): boolean {
  const d = load();
  if (d.balloons <= 0) return false;
  d.balloons--;
  save();
  return true;
}

export function tipSeen(id: string): boolean {
  return !!load().tips[id];
}

export function markTip(id: string): void {
  load().tips[id] = true;
  save();
}

/** Replay the guided level; one-time tips for later rules stay seen (QA2-8). */
export function resetTutorial(): void {
  const d = load();
  for (const k of ['tut1', 'c9', 'taps3']) delete d.tips[k];
  save();
}

/** Delete my data: forget everything in memory and in storage (QA2-2). */
export function wipeAll(): void {
  cache = null;
  try {
    localStorage.removeItem(KEY);
    for (const k of ['holiflow.device', 'holiflow.account', 'holiflow.aid']) localStorage.removeItem(k);
  } catch {
    /* storage blocked */
  }
}

/** Save a Daily Rang finish (best time kept) and update the streak. */
export function markDaily(n: number, ticks: number): void {
  const d = load();
  const prev = d.daily.results[n];
  if (prev === undefined || ticks < prev) d.daily.results[n] = ticks;
  const next = recordDaily(d.daily, n);
  d.daily = { ...next, results: d.daily.results };
  save();
  onProgress?.();
}

/** Replace progress with the account's merged copy after signing in. */
export function adoptProgress(p: { completed: SaveData['completed']; daily: SaveData['daily'] }): void {
  const d = load();
  d.completed = p.completed;
  d.daily = { ...d.daily, ...p.daily };
  save();
}
