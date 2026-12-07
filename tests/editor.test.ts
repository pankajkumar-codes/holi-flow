import { describe, expect, it } from 'vitest';
import { buildAndCheck, gridToRows, pictureSpecSource, rowsToGrid } from '../src/core/editorTools';
import { replay, solve } from '../src/core/solver';

const opts = { lanes: 2, slots: 3, minShots: 3, maxShots: 6, clouds: 0, seed: 1, tries: 20 };

describe('level editor tools', () => {
  it('trims the drawing to its bounding box and round-trips rows', () => {
    const grid = rowsToGrid(['', '..MM', '..YM'], 6, 4);
    expect(grid.length).toBe(4);
    expect(gridToRows(grid)).toEqual(['MM', 'YM']);
    expect(gridToRows(rowsToGrid([], 3, 3))).toEqual([]);
    // Unknown characters become empty.
    expect(rowsToGrid(['Mz'], 2, 1)[0]).toEqual(['M', '.']);
  });

  it('builds a solvable level and reports it', () => {
    const r = buildAndCheck({ id: 'x', name: 'Test', rows: ['MMYY', 'MMYY', 'GGGG'] }, opts);
    expect(r.solved).toBe(true);
    expect(r.level).not.toBeNull();
    expect(r.pixels).toBe(12);
    expect(replay(r.level!, solve(r.level!).moves).status).toBe('won');
    expect(r.failRate).toBeGreaterThanOrEqual(0);
  });

  it('says so when there is nothing to build', () => {
    expect(buildAndCheck({ id: 'x', name: 'x', rows: [] }, opts).error).toMatch(/Draw/);
  });

  it('writes a pictures.ts entry', () => {
    const src = pictureSpecSource({ id: 'c6-00', name: "Raju's kite", rows: ['MM', 'YY'] }, opts, 0.2);
    expect(src).toContain("id: 'c6-00', name: 'Raju\\'s kite', lanes: 2, slots: 3");
    expect(src).toContain('target: [0.1, 0.3]');
    expect(src).toContain("      'MM',");
  });
});
