import { describe, expect, it } from 'vitest';
import { Game, requiredShots } from '../src/core/engine';
import { solve } from '../src/core/solver';
import type { LevelData } from '../src/core/types';

const base = { id: 't', name: 't', palette: ['#f00', '#ff0', '#f80', '#00f'], slots: 3 };

describe('colour mixing', () => {
  // 1x1 orange pixel (2) made from red (0) + yellow (1).
  const level: LevelData = {
    ...base, width: 1, height: 1, pixels: [2],
    mixes: [{ a: 0, b: 1, result: 2 }],
    lanes: [[{ color: 0, shots: 1 }], [{ color: 1, shots: 1 }]],
  };

  it('counts one shot from each parent colour', () => {
    expect([...requiredShots(level)]).toEqual([[0, 1], [1, 1]]);
  });

  it('a lone pichkari cannot paint a mixed pixel', () => {
    const g = new Game(level);
    g.deploy(0);
    for (let i = 0; i < 4; i++) g.step();
    expect(g.remaining).toBe(1);
  });

  it('two pichkaris side by side paint it together, one shot each', () => {
    const g = new Game(level);
    g.deploy(0);
    g.step(); // red moves to pos 1
    g.deploy(1); // yellow at pos 0, right behind red
    let hit: any;
    for (let i = 0; i < 8 && g.status === 'playing'; i++) {
      hit = g.step().find((e) => e.type === 'hit') ?? hit;
    }
    expect(g.status).toBe('won');
    expect(hit.color).toBe(2);
    expect(hit.partner).toBeDefined();
    expect(g.track.length).toBe(0);
  });

  it('the solver finds the side-by-side deploy', () => {
    expect(solve(level).solved).toBe(true);
  });

  it('rejects a queue that carries the mixed colour itself', () => {
    expect(() => new Game({ ...level, lanes: [[{ color: 2, shots: 1 }]] })).toThrow();
  });
});

describe('gulaal clouds', () => {
  // 3x1 row: red, red(clouded), red. From the top, the middle is hidden until a neighbour is painted.
  const level: LevelData = {
    ...base, width: 3, height: 1, pixels: [0, 0, 0], clouds: [1],
    lanes: [[{ color: 0, shots: 3 }]],
  };

  it('a clouded cell cannot be hit', () => {
    const g = new Game(level);
    expect(g.targetFor(1, 0)).toBe(-1);
  });

  it('painting a neighbour clears the cloud', () => {
    const g = new Game(level);
    g.deploy(0);
    const ev = g.step(); // hits cell 0 from the top
    expect(ev.some((e) => e.type === 'cloud' && e.cell === 1)).toBe(true);
    expect(g.clouded[1]).toBe(0);
    for (let i = 0; i < 20 && g.status === 'playing'; i++) g.step();
    expect(g.status).toBe('won');
  });

  it('loses instead of hanging when the queue is empty and nothing can hit', () => {
    // Clouded cell whose only neighbours are empty can never clear.
    const stuck: LevelData = { ...base, width: 3, height: 1, pixels: [-1, 0, -1], clouds: [1], lanes: [[{ color: 0, shots: 1 }]] };
    const g = new Game(stuck);
    g.deploy(0);
    for (let i = 0; i < 100 && g.status === 'playing'; i++) g.step();
    expect(g.status).toBe('lost');
  });
});
