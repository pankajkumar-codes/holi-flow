import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/engine';
import { rewindLast } from '../src/core/rewind';
import { solve, type Move } from '../src/core/solver';
import type { LevelData } from '../src/core/types';
import levels from '../src/levels/levels.json';

const L = levels as LevelData[];

/** Play moves through a fresh game the way the UI does, stopping right before move `upTo`. */
function playUntil(level: LevelData, moves: Move[], upTo: number): Game {
  const g = new Game(level);
  let i = 0;
  while (g.status === 'playing') {
    while (i < upTo && moves[i].tick === g.tick) g.deploy(moves[i++].lane);
    if (i >= upTo && (upTo === moves.length || moves[upTo].tick === g.tick)) break;
    g.step();
  }
  return g;
}

describe('undo last pichkari', () => {
  it('returns null with nothing to undo', () => {
    expect(rewindLast(L[0], [])).toBeNull();
  });

  it('rebuilds the exact state from before each deploy', () => {
    for (const level of [L[2], L[7], L[15]]) {
      const { moves, solved } = solve(level);
      expect(solved).toBe(true);
      for (let k = 1; k <= moves.length; k++) {
        const r = rewindLast(level, moves.slice(0, k))!;
        expect(r.moves).toEqual(moves.slice(0, k - 1));
        const want = playUntil(level, moves, k - 1);
        expect(r.game.tick).toBe(moves[k - 1].tick);
        expect(r.game.stateKey()).toBe(want.stateKey());
        // The undone pichkari can go straight back on.
        expect(r.game.canDeploy(moves[k - 1].lane)).toBe(true);
      }
    }
  });

  it('rewinds after the attempt is over', () => {
    const level: LevelData = {
      id: 't', name: 't', palette: ['#f00', '#00f'], slots: 1, width: 2, height: 1,
      pixels: [0, 1],
      lanes: [[{ color: 0, shots: 1 }], [{ color: 1, shots: 1 }]],
    };
    const g = new Game(level);
    g.deploy(1);
    const log: Move[] = [{ tick: 0, lane: 1 }];
    let guard = 0;
    while (g.status === 'playing' && guard++ < 100) g.step();
    const r = rewindLast(level, log)!;
    expect(r.game.status).toBe('playing');
    expect(r.game.track.length).toBe(0);
    expect(r.game.canDeploy(0)).toBe(true);
  });

  it('rejects a move log that does not fit the level', () => {
    expect(() => rewindLast(L[0], [{ tick: 0, lane: 9 }, { tick: 1, lane: 0 }])).toThrow();
  });
});
