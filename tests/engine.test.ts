import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/engine';
import { lineOfSight, perimeter, spotAt } from '../src/core/track';
import { solve, replay } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import levels from '../src/levels/levels.json';

function lvl(over: Partial<LevelData> & Pick<LevelData, 'width' | 'height' | 'pixels' | 'lanes'>): LevelData {
  return { id: 't', name: 't', palette: ['#f00', '#0f0', '#00f'], slots: 2, ...over };
}

describe('track geometry', () => {
  it('walks the perimeter clockwise', () => {
    expect(perimeter(3, 2)).toBe(10);
    expect(spotAt(0, 3, 2)).toEqual({ side: 'top', index: 0 });
    expect(spotAt(3, 3, 2)).toEqual({ side: 'right', index: 0 });
    expect(spotAt(5, 3, 2)).toEqual({ side: 'bottom', index: 2 });
    expect(spotAt(7, 3, 2)).toEqual({ side: 'bottom', index: 0 });
    expect(spotAt(8, 3, 2)).toEqual({ side: 'left', index: 1 });
    expect(spotAt(9, 3, 2)).toEqual({ side: 'left', index: 0 });
  });
  it('looks inward, nearest cell first', () => {
    // 3x2 grid, cells 0..5
    expect(lineOfSight(1, 3, 2)).toEqual([1, 4]); // top col 1, down
    expect(lineOfSight(3, 3, 2)).toEqual([2, 1, 0]); // right row 0, leftward
    expect(lineOfSight(5, 3, 2)).toEqual([5, 2]); // bottom col 2, up
    expect(lineOfSight(8, 3, 2)).toEqual([3, 4, 5]); // left row 1, rightward
  });
});

describe('exposure rule', () => {
  it('a different unpainted colour blocks the line', () => {
    // 1x2 column: red on top, green below. From the top, green is hidden behind red.
    const g = new Game(lvl({ width: 1, height: 2, pixels: [0, 1], lanes: [[{ color: 0, shots: 1 }], [{ color: 1, shots: 1 }]] }));
    expect(g.targetFor(0, 1)).toBe(-1); // top position, green: blocked
    expect(g.targetFor(0, 0)).toBe(0); // top position, red: hits cell 0
    expect(g.targetFor(2, 1)).toBe(1); // bottom position (pos 2 of perimeter 6), green: visible
  });
  it('painted cells are transparent', () => {
    const g = new Game(lvl({ width: 1, height: 2, pixels: [0, 1], lanes: [[{ color: 0, shots: 1 }], [{ color: 1, shots: 1 }]] }));
    g.painted[0] = 1;
    expect(g.targetFor(0, 1)).toBe(1);
  });
});

describe('firing and win', () => {
  it('fires once per tick at its position, uses shots, then leaves when empty', () => {
    const g = new Game(lvl({ width: 2, height: 1, pixels: [0, 0], lanes: [[{ color: 0, shots: 2 }]] }));
    g.deploy(0);
    const e1 = g.step(); // at pos 0 (top, col 0) hits cell 0
    expect(e1.find((e) => e.type === 'hit')).toMatchObject({ x: 0, y: 0 });
    const e2 = g.step(); // pos 1 (top, col 1) hits cell 1, now empty -> leaves; picture done
    expect(e2.map((e) => e.type)).toEqual(['hit', 'empty', 'won']);
    expect(g.status).toBe('won');
    expect(g.track.length).toBe(0);
  });
  it('blocks deploy when slots are full or the entry is occupied', () => {
    const g = new Game(lvl({ width: 3, height: 3, slots: 1, pixels: Array(9).fill(0), lanes: [[{ color: 0, shots: 5 }, { color: 0, shots: 4 }]] }));
    expect(g.canDeploy(0)).toBe(true);
    g.deploy(0);
    expect(g.canDeploy(0)).toBe(false); // entry occupied and slot full
  });
});

describe('lose', () => {
  it('loses when all slots are full and a full lap passes without a hit', () => {
    // 3x3: red ring around a green centre. With one slot and the green pichkari first, it can never hit.
    const g = new Game(lvl({ width: 3, height: 3, slots: 1, pixels: [0, 0, 0, 0, 1, 0, 0, 0, 0], lanes: [[{ color: 1, shots: 1 }, { color: 0, shots: 8 }]] }));
    g.deploy(0);
    let guard = 0;
    while (g.status === 'playing' && guard++ < 100) g.step();
    expect(g.status).toBe('lost');
    expect(g.tick).toBe(g.perimeter);
  });
  it('does not lose while a slot is free', () => {
    const g = new Game(lvl({ width: 3, height: 3, slots: 2, pixels: [0, 0, 0, 0, 1, 0, 0, 0, 0], lanes: [[{ color: 1, shots: 1 }], [{ color: 0, shots: 8 }]] }));
    g.deploy(0);
    for (let i = 0; i < 50; i++) g.step();
    expect(g.status).toBe('playing');
    g.deploy(1);
    for (let i = 0; i < 50 && g.status === 'playing'; i++) g.step();
    expect(g.status).toBe('won');
  });
});

describe('lose timer (QA-1)', () => {
  it('filling the last slot after a long idle does not lose straight away', () => {
    // Green can't reach the centre until red paints the ring. It idles a long time with one
    // slot free; then red fills the last slot and must get a full lap of its own.
    const h = new Game(lvl({ width: 3, height: 3, slots: 2, pixels: [0, 0, 0, 0, 1, 0, 0, 0, 0], lanes: [[{ color: 1, shots: 1 }], [{ color: 0, shots: 8 }]] }));
    h.deploy(0); // green can't reach the centre yet
    for (let i = 0; i < 100; i++) h.step(); // long idle, one slot still free so no loss
    expect(h.status).toBe('playing');
    expect(h.ticksSinceHit).toBeGreaterThan(h.perimeter);
    h.deploy(1); // fills the last slot
    expect(h.ticksSinceHit).toBe(0);
    h.step();
    expect(h.status).toBe('playing');
    for (let i = 0; i < 100 && h.status === 'playing'; i++) h.step();
    expect(h.status).toBe('won');
  });
});

describe('level validation', () => {
  it('rejects a queue whose shots do not match the picture', () => {
    expect(() => new Game(lvl({ width: 1, height: 1, pixels: [0], lanes: [[{ color: 0, shots: 2 }]] }))).toThrow(/needs 1 shots/);
  });
});

describe('shipped levels', () => {
  for (const level of levels as LevelData[]) {
    it(`${level.id} ${level.name} is solvable and replays to a win`, () => {
      const r = solve(level, 50_000);
      expect(r.solved).toBe(true);
      expect(replay(level, r.moves).status).toBe('won');
    });
  }
});
