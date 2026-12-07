import { Game } from './engine';
import type { Move } from './solver';
import type { LevelData } from './types';

export interface Rewound {
  game: Game;
  /** The move log that leads to `game` (every move but the undone one). */
  moves: Move[];
}

/**
 * Undo the last pichkari: rebuild the game exactly as it was the moment before the last
 * deploy. The engine is deterministic, so replaying every earlier move up to that tick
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
      if (!g.canDeploy(keep[i].lane)) throw new Error(`rewind: move ${i} cannot be replayed`);
      g.deploy(keep[i].lane);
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
