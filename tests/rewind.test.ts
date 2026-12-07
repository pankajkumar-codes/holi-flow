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

describe('undo with water balloons in the log', () => {
  it('replays an earlier balloon and can take back the balloon itself', () => {
    const level = L[7];
    const { moves } = solve(level);
    // Play two deploys, then throw a balloon at the first unpainted pixel, then one more deploy.
    const g = new Game(level);
    const log: Move[] = [];
    let i = 0;
    while (i < 2) {
      while (i < 2 && moves[i].tick === g.tick) {
        g.deploy(moves[i].lane);
        log.push(moves[i++]);
      }
      if (i < 2) g.step();
    }
    const cell = level.pixels.findIndex((c, k) => c >= 0 && !g.painted[k] && g.balloonCells(k).length > 0);
    const painted = g.balloonCells(cell).length;
    const beforeBalloon = g.stateKey();
    g.balloon(cell);
    log.push({ tick: g.tick, lane: -1, cell });

    // Undo the balloon: back to the state just before it.
    const r1 = rewindLast(level, log)!;
    expect(r1.game.stateKey()).toBe(beforeBalloon);
    expect(r1.moves).toEqual(log.slice(0, -1));

    // A later deploy, undone: the balloon's paint stays.
    g.step();
    const lane = [...g.lanes.keys()].find((k) => g.canDeploy(k))!;
    const beforeDeploy = g.stateKey();
    g.deploy(lane);
    log.push({ tick: g.tick, lane });
    const r2 = rewindLast(level, log)!;
    expect(r2.game.stateKey()).toBe(beforeDeploy);
    expect(painted).toBeGreaterThan(0);
  });

  it('rejects a balloon that cannot land', () => {
    expect(() => rewindLast(L[7], [{ tick: 0, lane: -1, cell: -5 }, { tick: 0, lane: 0 }])).toThrow();
  });
});
