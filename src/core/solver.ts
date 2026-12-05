import { Game } from './engine';
import type { LevelData } from './types';
import { mulberry32 } from './rng';

/** A recorded move: deploy from `lane` when the game reaches `tick`. */
export interface Move {
  tick: number;
  lane: number;
}

export interface SolveResult {
  solved: boolean;
  moves: Move[];
  nodes: number;
  /** Ticks the found solution takes. */
  ticks: number;
}

const WAIT = -1;

/**
 * Advance until the next moment the player has a real choice: a lane can be deployed,
 * or the game ends. Returns false if the game is stuck waiting with nothing to wait for.
 */
function advanceToDecision(g: Game, maxTicks: number): void {
  let guard = 0;
  while (g.status === 'playing' && !anyDeployable(g) && guard++ < maxTicks) g.step();
}

function anyDeployable(g: Game): boolean {
  for (let i = 0; i < g.lanes.length; i++) if (g.canDeploy(i)) return true;
  return false;
}

/** Wait (no deploys) until a pichkari leaves the track or the game ends. */
function waitForChange(g: Game, maxTicks: number): boolean {
  const n = g.track.length;
  if (n === 0) return false;
  let guard = 0;
  while (g.status === 'playing' && g.track.length === n && guard++ < maxTicks) g.step();
  return g.status !== 'playing' || g.track.length < n;
}

/** How many currently exposed targets the front pichkari of a lane would have. */
function laneScore(g: Game, lane: number): number {
  const front = g.lanes[lane][0];
  if (!front) return -1;
  let n = 0;
  for (let p = 0; p < g.perimeter; p++) if (g.targetFor(p, front.color) >= 0) n++;
  return n;
}

/**
 * Depth-first search over deploy choices with a visited-state table. Proves a level can be
 * won and returns a move list that replays the win.
 */
export function solve(level: LevelData, maxNodes = 200_000): SolveResult {
  const root = new Game(level);
  const maxTicks = root.perimeter * 4 + 10;
  const seen = new Set<string>();
  let nodes = 0;

  const dfs = (g: Game, moves: Move[]): Move[] | null => {
    advanceToDecision(g, 100_000);
    if (g.status === 'won') return moves;
    if (g.status === 'lost') return null;
    if (++nodes > maxNodes) return null;
    const key = g.stateKey();
    if (seen.has(key)) return null;
    seen.add(key);

    const lanes = [...Array(g.lanes.length).keys()]
      .filter((i) => g.canDeploy(i))
      .map((i) => ({ i, s: laneScore(g, i) }))
      // Skip duplicate choices: two lanes whose fronts are identical lead to the same state shape.
      .filter((o, idx, arr) => {
        const f = g.lanes[o.i][0];
        return arr.findIndex((p) => {
          const q = g.lanes[p.i][0];
          return q.color === f.color && q.shots === f.shots && g.lanes[p.i].length === g.lanes[o.i].length;
        }) === idx;
      })
      .sort((a, b) => b.s - a.s);

    const options: number[] = lanes.map((o) => o.i);
    if (g.track.length > 0) options.push(WAIT);

    for (const opt of options) {
      const c = g.clone();
      if (opt === WAIT) {
        if (!waitForChange(c, maxTicks)) continue;
        const r = dfs(c, moves);
        if (r) return r;
      } else {
        const tick = c.tick;
        c.deploy(opt);
        c.step();
        const r = dfs(c, [...moves, { tick, lane: opt }]);
        if (r) return r;
      }
    }
    return null;
  };

  const moves = dfs(root, []);
  if (!moves) return { solved: false, moves: [], nodes, ticks: 0 };
  const check = replay(level, moves);
  return { solved: check.status === 'won', moves, nodes, ticks: check.tick };
}

/** Replay a move list from scratch. Used by tests, the UI hint and (later) server cheat checks. */
export function replay(level: LevelData, moves: Move[], maxTicks = 1_000_000): Game {
  const g = new Game(level);
  let i = 0;
  while (g.status === 'playing' && g.tick < maxTicks) {
    while (i < moves.length && moves[i].tick === g.tick) {
      if (!g.canDeploy(moves[i].lane)) return g;
      g.deploy(moves[i].lane);
      i++;
    }
    if (i < moves.length && moves[i].tick < g.tick) return g;
    if (i >= moves.length && g.track.length === 0) break;
    g.step();
  }
  return g;
}

export interface Difficulty {
  /** Share of random players (0..1) who lose. */
  failRate: number;
  pichkaris: number;
  pixels: number;
  /** Single number used to order levels; higher is harder. */
  score: number;
}

/** Estimate difficulty by playing many random-but-sensible games. */
export function rateDifficulty(level: LevelData, runs = 200, seed = 1): Difficulty {
  const rand = mulberry32(seed);
  let fails = 0;
  for (let r = 0; r < runs; r++) {
    const g = new Game(level);
    let guard = 0;
    while (g.status === 'playing' && guard++ < 200_000) {
      const open = [...Array(g.lanes.length).keys()].filter((i) => g.canDeploy(i));
      if (open.length > 0 && (g.track.length === 0 || rand() < 0.15)) {
        g.deploy(open[Math.floor(rand() * open.length)]);
      }
      if (g.queued() === 0 && g.track.length === 0) break;
      g.step();
    }
    if (g.status !== 'won') fails++;
  }
  const pichkaris = level.lanes.reduce((n, l) => n + l.length, 0);
  const pixels = level.pixels.filter((c) => c >= 0).length;
  const failRate = fails / runs;
  return { failRate, pichkaris, pixels, score: failRate * 100 + pichkaris * 0.5 + pixels / 100 };
}
