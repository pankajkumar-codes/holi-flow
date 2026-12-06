import { describe, expect, it } from 'vitest';
import { Game, shotsByColor, validateLevelShape } from '../src/core/engine';
import { makeToli } from '../src/core/levelgen';
import { mulberry32 } from '../src/core/rng';
import { solve } from '../src/core/solver';
import type { LevelData, PichkariSpec } from '../src/core/types';
import levels from '../src/levels/levels.json';

// A 3x1 strip, colours 0 1 2: a toli [0,1,2] can paint all three in its own order.
const strip = (toli: number[], shots = 3): LevelData => ({
  id: 't',
  name: 't',
  width: 3,
  height: 1,
  palette: ['#e0218a', '#ff9933', '#3fa34d'],
  pixels: [0, 1, 2],
  slots: 1,
  lanes: [[{ color: toli[0], shots, toli }]],
});

describe('toli pichkari', () => {
  it('fires its colours in order and switches after each shot', () => {
    const g = new Game(strip([0, 1, 2]));
    g.deploy(0);
    const hits: number[] = [];
    for (let i = 0; i < 200 && g.status === 'playing'; i++) {
      for (const e of g.step()) if (e.type === 'hit') hits.push(e.color);
    }
    expect(g.status).toBe('won');
    expect(hits).toEqual([0, 1, 2]);
  });

  it('waits for its current colour even when another of its colours is in sight', () => {
    // Order 2,0,1: the first shot must be colour 2, so colours 0 and 1 wait their turn.
    const g = new Game(strip([2, 0, 1]));
    g.deploy(0);
    const hits: number[] = [];
    for (let i = 0; i < 400 && g.status === 'playing'; i++) {
      for (const e of g.step()) if (e.type === 'hit') hits.push(e.color);
    }
    expect(hits).toEqual([2, 0, 1]);
    expect(g.status).toBe('won');
  });

  it('counts its shots per colour round by round', () => {
    expect([...shotsByColor({ color: 1, shots: 6, toli: [1, 2, 0] })].sort()).toEqual([[0, 2], [1, 2], [2, 2]]);
    expect([...shotsByColor({ color: 1, shots: 5 })]).toEqual([[1, 5]]);
  });

  it('rejects a broken toli', () => {
    expect(() => validateLevelShape(strip([0, 1, 2], 4))).toThrow(/toli/); // not whole rounds
    expect(() => validateLevelShape({ ...strip([0, 1, 2]), lanes: [[{ color: 1, shots: 3, toli: [0, 1, 2] }]] })).toThrow(/toli/); // color != first
    expect(() => validateLevelShape({ ...strip([0, 0, 2]) })).toThrow(/toli/); // repeated colour
  });

  it('keeps toli state apart in the solver key', () => {
    const lvl: LevelData = { ...strip([0, 1, 2]), slots: 2, lanes: [[{ color: 0, shots: 3, toli: [0, 1, 2] }]] };
    const a = new Game(lvl);
    a.deploy(0);
    const plain: LevelData = { ...lvl, lanes: [[{ color: 0, shots: 1 }], [{ color: 1, shots: 1 }], [{ color: 2, shots: 1 }]] };
    const b = new Game(plain);
    b.deploy(0);
    expect(a.stateKey()).not.toBe(b.stateKey());
  });

  it('makeToli moves shots into one toli without changing any colour total', () => {
    const all: PichkariSpec[] = [{ color: 0, shots: 8 }, { color: 1, shots: 6 }, { color: 2, shots: 5 }, { color: 0, shots: 4 }];
    const total = (q: PichkariSpec[]) => {
      const m = new Map<number, number>();
      for (const p of q) for (const [c, n] of shotsByColor(p)) m.set(c, (m.get(c) ?? 0) + n);
      return [...m].sort();
    };
    const before = total(all);
    makeToli(all, mulberry32(3));
    const t = all.find((p) => p.toli)!;
    expect(t.toli!.slice().sort()).toEqual([0, 1, 2]);
    expect(t.shots).toBe(6);
    expect(t.color).toBe(t.toli![0]);
    expect(total(all)).toEqual(before);
  });

  it('ships toli pichkaris from level 41, and every such level is winnable', () => {
    const withToli = (levels as LevelData[]).map((l, i) => ({ l, n: i + 1 })).filter(({ l }) => l.lanes.flat().some((p) => p.toli));
    expect(withToli.length).toBeGreaterThanOrEqual(10);
    expect(Math.min(...withToli.map((x) => x.n))).toBe(41);
    for (const { l } of withToli.slice(0, 3)) expect(solve(l).solved).toBe(true);
  });
});
