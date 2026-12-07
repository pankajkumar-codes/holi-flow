import { FESTIVALS } from './festivals';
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
  const colour = (c: unknown) => int(c, 0, pal.length - 1);
  const pichkari = (p: Record<string, unknown>) => {
    if (!p || typeof p !== 'object' || !colour(p.color) || !int(p.shots, 1, 999)) return false;
    if (p.toli === undefined) return true;
    const t = p.toli;
    // A toli fires its colours in turn, starting with `color`, for whole rounds only.
    return Array.isArray(t) && t.length > 1 && t.every(colour) && t[0] === p.color && (p.shots as number) % t.length === 0;
  };
  if (!lanes.every((lane) => Array.isArray(lane) && lane.length <= 40 && lane.every(pichkari))) return false;

  // Optional parts: each must point at real cells and colours, or the game could crash on it.
  const cell = (c: unknown) => int(c, 0, px.length - 1);
  const rules = (r: unknown) => r === undefined || (Array.isArray(r) && r.every((m) => m && typeof m === 'object' && colour(m.a) && colour(m.b) && colour(m.result)));
  if (!rules(l.mixes) || !rules(l.jodi)) return false;
  if (l.clouds !== undefined && !(Array.isArray(l.clouds) && l.clouds.every(cell))) return false;
  if (l.drums !== undefined && !(Array.isArray(l.drums) && l.drums.every((d) => d && typeof d === 'object' && cell(d.cell) && px[d.cell] !== -1 && colour(d.base)))) return false;
  if (l.festival !== undefined && !FESTIVALS.some((f) => f.id === l.festival)) return false;
  return true;
}
