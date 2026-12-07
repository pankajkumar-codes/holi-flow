import type { LevelData } from './types';

const int = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;

/**
 * True if `x` has the shape of a playable level. Used for levels that come from outside the
 * built-in set (the editor's play-test hand-off), so a broken or hand-edited one is ignored
 * instead of crashing the game. It checks shape only; whether the level can be won is the
 * solver's job.
 */
export function isLevelData(x: unknown): x is LevelData {
  if (!x || typeof x !== 'object') return false;
  const l = x as Record<string, unknown>;
  if (typeof l.id !== 'string' || typeof l.name !== 'string' || !l.id || l.name.length > 80) return false;
  if (!int(l.width, 1, 40) || !int(l.height, 1, 40) || !int(l.slots, 1, 12)) return false;
  const pal = l.palette;
  if (!Array.isArray(pal) || pal.length < 1 || pal.length > 16 || !pal.every((c) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c))) return false;
  const px = l.pixels;
  if (!Array.isArray(px) || px.length !== (l.width as number) * (l.height as number)) return false;
  if (!px.every((p) => int(p, -1, pal.length - 1))) return false;
  const lanes = l.lanes;
  if (!Array.isArray(lanes) || lanes.length < 1 || lanes.length > 8) return false;
  return lanes.every(
    (lane) =>
      Array.isArray(lane) &&
      lane.length <= 40 &&
      lane.every((p) => p && typeof p === 'object' && int(p.color, 0, pal.length - 1) && int(p.shots, 1, 999) && (p.toli === undefined || (Array.isArray(p.toli) && p.toli.length > 0 && p.toli.every((c: unknown) => int(c, 0, pal.length - 1))))),
  );
}
