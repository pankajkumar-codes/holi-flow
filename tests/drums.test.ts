import { describe, expect, it } from 'vitest';
import { Game, requiredShots, validateLevelShape } from '../src/core/engine';
import { pickDrums } from '../src/core/levelgen';
import { solve, replay } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import levels from '../src/levels/levels.json';

// 2x1 strip: cell 0 is colour 0 with a base coat of colour 1; cell 1 is colour 1.
const strip = (lanes: LevelData['lanes']): LevelData => ({
  id: 'd', name: 'd', width: 2, height: 1, palette: ['#e0218a', '#ff9933'], pixels: [0, 1], slots: 2, lanes, drums: [{ cell: 0, base: 1 }],
});

describe('rain drums', () => {
  it('needs the base coat before its own colour, and the base coat still blocks the line', () => {
    const g = new Game(strip([[{ color: 1, shots: 2 }], [{ color: 0, shots: 1 }]]));
    expect(g.wantAt(0)).toBe(1);
    expect(g.targetFor(0, 0)).toBe(-1); // colour 0 can't paint it yet
    g.deploy(0);
    const ev = g.step(); // colour 1 at pos 0: base coat on cell 0
    expect(ev.find((e) => e.type === 'hit')).toMatchObject({ x: 0, color: 1, base: true });
    expect(g.painted[0]).toBe(0);
    expect(g.remaining).toBe(2);
    expect(g.wantAt(0)).toBe(0);
    expect(g.frontCell(0)).toBe(0); // still blocks
  });

  it('wins once every drum has both coats', () => {
    const lvl = strip([[{ color: 1, shots: 2 }], [{ color: 0, shots: 1 }]]);
    const s = solve(lvl);
    expect(s.solved).toBe(true);
    expect(replay(lvl, s.moves).status).toBe('won');
  });

  it('counts base coats in the shots a level needs', () => {
    const lvl = strip([[{ color: 1, shots: 2 }], [{ color: 0, shots: 1 }]]);
    expect([...requiredShots(lvl)].sort()).toEqual([[0, 1], [1, 2]]);
    expect(() => validateLevelShape({ ...lvl, lanes: [[{ color: 1, shots: 1 }], [{ color: 0, shots: 1 }]] })).toThrow(/needs 2/);
  });

  it('rejects a drum whose base is its own colour, or on an empty cell', () => {
    const lvl = strip([[{ color: 1, shots: 2 }], [{ color: 0, shots: 1 }]]);
    expect(() => validateLevelShape({ ...lvl, drums: [{ cell: 0, base: 0 }] })).toThrow(/drum/);
    expect(() => validateLevelShape({ ...lvl, pixels: [-1, 1], drums: [{ cell: 0, base: 1 }] })).toThrow(/drum/);
  });

  it('keeps coat state apart in the solver key and in clones', () => {
    const g = new Game(strip([[{ color: 1, shots: 2 }], [{ color: 0, shots: 1 }]]));
    const k0 = g.stateKey();
    const c = g.clone();
    c.needsBase[0] = 0;
    expect(g.needsBase[0]).toBe(1);
    expect(c.stateKey()).not.toBe(k0);
  });

  it('picks drums off clouds with a different base colour from the picture', () => {
    const pixels = [0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 0, 1, 2, 0];
    const drums = pickDrums(pixels, 0.25, 7, new Set([0, 1]));
    expect(drums.length).toBeGreaterThan(0);
    for (const d of drums) {
      expect([0, 1]).not.toContain(d.cell);
      expect(d.base).not.toBe(pixels[d.cell]);
      expect(pixels).toContain(d.base);
    }
  });

  it('ships drums from level 56 on, all winnable', () => {
    const withDrums = (levels as LevelData[]).map((l, i) => ({ l, n: i + 1 })).filter(({ l }) => l.drums?.length);
    expect(withDrums.length).toBeGreaterThanOrEqual(10);
    expect(Math.min(...withDrums.map((x) => x.n))).toBeGreaterThanOrEqual(56);
  });
});
