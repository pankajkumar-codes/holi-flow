import { load } from './storage';

/** Vibration patterns in ms, kept short: a tap you feel, never a rattle. */
const PATTERNS = { deploy: 12, win: [30, 60, 30, 60, 60], lose: 70, blocked: [15, 40, 15] } as const;
export type Buzz = keyof typeof PATTERNS;

/** True where the browser can vibrate (most Android browsers; not iOS Safari or desktops). */
export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

/** A short vibration, if the device supports it and the player has not switched it off. */
export function buzz(kind: Buzz): void {
  if (!canVibrate() || !load().settings.vibration) return;
  try {
    navigator.vibrate(PATTERNS[kind] as number | number[]);
  } catch {
    /* some browsers throw before the first user gesture */
  }
}

/** The player's OS asks for less motion: keep effects short and still. */
export function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
