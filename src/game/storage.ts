import type { Lang } from './strings';
import { recordDaily, type StreakState } from '../core/daily';
import { addPlayDay, seasonKey } from '../core/festivalWeek';
import type { Festival } from '../core/festivals';

export type Speed = 'slow' | 'normal' | 'fast';

export interface SaveData {
  version: 1;
  completed: Record<string, { bestTicks: number; at: string }>;
  daily: StreakState & { results: Record<number, number> };
  /** Coach tips already shown, by id. */
  tips: Record<string, true>;
  /** Water balloons in hand (booster). */
  balloons: number;
  /** Festival week: IST days with a finished picture, per season ("holi-2027"). */
  festivalDays: Record<string, string[]>;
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
    festivalDays: {},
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
      cache = { ...base, ...d, tips: d.tips ?? {}, festivalDays: d.festivalDays ?? {}, daily: { ...base.daily, ...d.daily }, settings: { ...base.settings, ...d.settings } };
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
export function markCompleted(levelId: string, ticks: number): boolean {
  const d = load();
  const prev = d.completed[levelId];
  if (!prev || ticks < prev.bestTicks) d.completed[levelId] = { bestTicks: ticks, at: new Date().toISOString() };
  let earned = false;
  if (!prev && Object.keys(d.completed).length % BALLOON_EVERY === 0 && d.balloons < BALLOON_MAX) {
    d.balloons++;
    earned = true;
  }
  save();
  onProgress?.();
  return earned;
}

/** Counts today towards the festival week of the season that is on. Returns the season's days. */
export function markFestivalDay(f: Festival, y: number, m: number, d: number): string[] {
  const s = load();
  const key = seasonKey(f, y, m, d);
  s.festivalDays[key] = addPlayDay(s.festivalDays[key], y, m, d);
  save();
  return s.festivalDays[key];
}

/** The play days of the season that is on (empty when none). */
export function festivalDays(f: Festival, y: number, m: number, d: number): string[] {
  return load().festivalDays[seasonKey(f, y, m, d)] ?? [];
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
