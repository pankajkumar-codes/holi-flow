/**
 * Stars for a finished picture, out of 3:
 * one for finishing, one for finishing without help (no Undo, no water balloon),
 * one for never filling every track space. Relax mode has unlimited spaces, so it can earn two.
 */
export interface StarRun {
  helped: boolean;
  maxOnTrack: number;
  slots: number;
  relax: boolean;
}

export function starsFor(r: StarRun): { stars: number; noHelp: boolean; spare: boolean } {
  const noHelp = !r.helped;
  const spare = !r.relax && r.maxOnTrack < r.slots;
  return { stars: 1 + (noHelp ? 1 : 0) + (spare ? 1 : 0), noHelp, spare };
}

/** Stars earned and available over a set of levels (a chapter, or all). */
export function starTotal(ids: string[], completed: Record<string, { stars?: number }>): { got: number; max: number } {
  let got = 0;
  for (const id of ids) got += Math.min(3, Math.max(0, completed[id] ? completed[id].stars ?? 1 : 0));
  return { got, max: ids.length * 3 };
}

/** Star chests: a chapter's stars open a chest at a third, two thirds and all of them. */
export const CHESTS = 3;

/** Star counts at which each chest of a chapter opens. */
export function chestSteps(max: number): number[] {
  return Array.from({ length: CHESTS }, (_, i) => Math.round((max * (i + 1)) / CHESTS));
}

/** How many chests a star count has opened. */
export function chestsOpen(got: number, max: number): number {
  return chestSteps(max).filter((n) => got >= n).length;
}

/** Water balloons inside each chest, in order: the last one holds more. */
export const CHEST_BALLOONS = [1, 1, 2];
