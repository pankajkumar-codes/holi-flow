import { buildLevel, type Picture } from './levelgen';
import { MASTER_PALETTE } from './palette';
import { rateDifficulty, solve } from './solver';
import type { LevelData } from './types';

/** Grid of palette keys ('.' for empty) to ASCII picture rows, trimmed to the drawing. */
export function gridToRows(grid: string[][]): string[] {
  let top = grid.length, bottom = -1, left = Infinity, right = -1;
  grid.forEach((row, y) => row.forEach((ch, x) => {
    if (ch === '.') return;
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    left = Math.min(left, x);
    right = Math.max(right, x);
  }));
  if (bottom < 0) return [];
  return grid.slice(top, bottom + 1).map((row) => row.slice(left, right + 1).join(''));
}

/** ASCII rows (as in src/levels/pictures.ts) back into a width x height grid, top-left aligned. */
export function rowsToGrid(rows: string[], width: number, height: number): string[][] {
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const ch = rows[y]?.[x] ?? '.';
      return ch === ' ' || !MASTER_PALETTE[ch] ? '.' : ch;
    }),
  );
}

export interface BuildOptions {
  lanes: number;
  slots: number;
  minShots: number;
  maxShots: number;
  clouds: number;
  /** First queue seed to try; the next `tries - 1` seeds follow. */
  seed: number;
  tries: number;
}

export interface BuildReport {
  level: LevelData | null;
  seed: number;
  solved: boolean;
  /** Share of sensible random players who lose (0..1), when solved. */
  failRate: number;
  pichkaris: number;
  pixels: number;
  /** Solver moves for a play-through, when solved. */
  moves: number;
  error?: string;
}

/** Builds the picture with successive seeds until the solver proves one winnable. */
export function buildAndCheck(pic: Picture, o: BuildOptions, maxNodes = 20_000): BuildReport {
  if (!pic.rows.length) return { level: null, seed: o.seed, solved: false, failRate: 1, pichkaris: 0, pixels: 0, moves: 0, error: 'Draw something first.' };
  let last: BuildReport | null = null;
  for (let seed = o.seed; seed < o.seed + o.tries; seed++) {
    let level: LevelData;
    try {
      level = buildLevel(pic, { ...o, seed });
    } catch (e) {
      return { level: null, seed, solved: false, failRate: 1, pichkaris: 0, pixels: 0, moves: 0, error: String((e as Error).message ?? e) };
    }
    const s = solve(level, maxNodes);
    const pichkaris = level.lanes.flat().length;
    const pixels = level.pixels.filter((c) => c >= 0).length;
    last = { level, seed, solved: s.solved, failRate: 1, pichkaris, pixels, moves: s.moves.length };
    if (s.solved) {
      last.failRate = rateDifficulty(level, 60, seed).failRate;
      return last;
    }
  }
  return last!;
}

/** A ready-to-paste entry for src/levels/pictures.ts. */
export function pictureSpecSource(pic: Picture, o: BuildOptions, failRate: number): string {
  const lo = Math.max(0, Math.round((failRate - 0.1) * 100) / 100);
  const hi = Math.min(1, Math.round((failRate + 0.1) * 100) / 100);
  return [
    '  {',
    `    id: '${pic.id}', name: '${pic.name.replace(/'/g, "\\'")}', lanes: ${o.lanes}, slots: ${o.slots}, minShots: ${o.minShots}, maxShots: ${o.maxShots}, target: [${lo}, ${hi}],`,
    '    rows: [',
    ...pic.rows.map((r) => `      '${r}',`),
    '    ],',
    '  },',
  ].join('\n');
}
