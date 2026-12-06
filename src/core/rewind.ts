import { Game } from './engine';
import type { Move } from './solver';
import type { LevelData } from './types';

export interface Rewound {
  game: Game;
  /** The move log that leads to `game` (every move but the undone one). */
  moves: Move[];
}

/**
 * Undo the last move (a pichkari, or a water balloon): rebuild the game exactly as it was
 * the moment before it. The engine is deterministic, so replaying every earlier move up to that tick
 * gives the same state, and the shortened move log still replays on the server.
 * Returns null when there is nothing to undo.
 */
export function rewindLast(level: LevelData, moves: Move[], opts: { relax?: boolean } = {}): Rewound | null {
  if (!moves.length) return null;
  const target = moves[moves.length - 1].tick;
  const keep = moves.slice(0, -1);
  const g = new Game(level, opts);
  let i = 0;
  const deployDue = () => {
    while (i < keep.length && keep[i].tick === g.tick) {
      const m = keep[i];
      if (m.lane < 0) {
        // Water balloon.
        if (m.cell === undefined || !g.balloon(m.cell).length) throw new Error(`rewind: balloon ${i} cannot be replayed`);
      } else {
        if (!g.canDeploy(m.lane)) throw new Error(`rewind: move ${i} cannot be replayed`);
        g.deploy(m.lane);
      }
      i++;
    }
  };
  while (g.tick < target && g.status === 'playing') {
    deployDue();
    g.step();
  }
  deployDue();
  if (g.status !== 'playing' || i !== keep.length) throw new Error('rewind: move log does not match the level');
  return { game: g, moves: keep };
}
