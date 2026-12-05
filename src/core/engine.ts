import type { ColorId, GameEvent, GameStatus, LevelData, PichkariSpec, Shooter } from './types';
import { buildSightTable, perimeter } from './track';

/**
 * The whole game as a deterministic state machine. Rendering, the solver and the tests
 * all drive this same class, so they can never disagree about the rules.
 *
 * Rules:
 *  - deploy(lane) puts the front pichkari of a lane on track position 0, if a slot is free
 *    and position 0 is empty.
 *  - step() advances one tick: every pichkari on the track fires at the first unpainted
 *    cell in its line of sight if that cell is its colour (one shot, one pixel), then moves
 *    one position clockwise. Empty pichkaris leave the track.
 *  - Exposure rule: a pichkari can only hit the nearest unpainted cell in its line, so an
 *    unpainted cell of another colour blocks everything behind it.
 *  - Won when every pixel is painted. Lost when every slot is full and a whole lap passes
 *    with no hit (nothing can change after that).
 */
export class Game {
  readonly level: LevelData;
  readonly width: number;
  readonly height: number;
  readonly perimeter: number;
  readonly painted: Uint8Array;
  readonly lanes: PichkariSpec[][];
  track: Shooter[] = [];
  remaining: number;
  tick = 0;
  ticksSinceHit = 0;
  status: GameStatus = 'playing';
  deploys = 0;
  private nextUid = 1;
  private readonly sight: number[][];

  constructor(level: LevelData) {
    validateLevelShape(level);
    this.level = level;
    this.width = level.width;
    this.height = level.height;
    this.perimeter = perimeter(level.width, level.height);
    this.sight = buildSightTable(level.width, level.height);
    this.painted = new Uint8Array(level.pixels.length);
    this.remaining = 0;
    level.pixels.forEach((c, i) => {
      if (c < 0) this.painted[i] = 1;
      else this.remaining++;
    });
    this.lanes = level.lanes.map((lane) => lane.map((p) => ({ ...p })));
    if (this.remaining === 0) this.status = 'won';
  }

  /** Can the front pichkari of this lane go on the track right now? */
  canDeploy(lane: number): boolean {
    return (
      this.status === 'playing' &&
      lane >= 0 &&
      lane < this.lanes.length &&
      this.lanes[lane].length > 0 &&
      this.track.length < this.level.slots &&
      !this.track.some((s) => s.pos === 0)
    );
  }

  deploy(lane: number): GameEvent[] {
    if (!this.canDeploy(lane)) return [];
    const spec = this.lanes[lane].shift()!;
    const shooter: Shooter = { uid: this.nextUid++, color: spec.color, shots: spec.shots, pos: 0 };
    this.track.push(shooter);
    this.deploys++;
    return [{ type: 'deploy', uid: shooter.uid, lane, color: spec.color, shots: spec.shots }];
  }

  /** The cell a pichkari of this colour at this position would hit now, or -1. */
  targetFor(pos: number, color: ColorId): number {
    for (const cell of this.sight[pos]) {
      if (this.painted[cell]) continue;
      return this.level.pixels[cell] === color ? cell : -1;
    }
    return -1;
  }

  step(): GameEvent[] {
    if (this.status !== 'playing') return [];
    const events: GameEvent[] = [];
    let hit = false;
    for (const s of this.track) {
      const cell = this.targetFor(s.pos, s.color);
      if (cell >= 0) {
        this.painted[cell] = 1;
        this.remaining--;
        s.shots--;
        hit = true;
        events.push({
          type: 'hit',
          uid: s.uid,
          x: cell % this.width,
          y: Math.floor(cell / this.width),
          color: s.color,
          fromPos: s.pos,
        });
      }
    }
    for (const s of this.track) s.pos = (s.pos + 1) % this.perimeter;
    const before = this.track.length;
    this.track = this.track.filter((s) => {
      if (s.shots > 0) return true;
      events.push({ type: 'empty', uid: s.uid });
      return false;
    });
    this.tick++;
    this.ticksSinceHit = hit ? 0 : this.ticksSinceHit + 1;

    if (this.remaining === 0) {
      this.status = 'won';
      events.push({ type: 'won' });
    } else if (
      this.track.length >= this.level.slots &&
      this.track.length === before &&
      this.ticksSinceHit >= this.perimeter
    ) {
      this.status = 'lost';
      events.push({ type: 'lost' });
    }
    return events;
  }

  /** Remaining queue size across all lanes. */
  queued(): number {
    return this.lanes.reduce((n, l) => n + l.length, 0);
  }

  /** Total pichkaris left that the player has not used: queue plus track. */
  sparePichkaris(): number {
    return this.queued();
  }

  /** Compact key describing the full state, for the solver's memo table. */
  stateKey(): string {
    const lanes = this.lanes.map((l) => l.length).join(',');
    const track = this.track
      .map((s) => `${s.color}:${s.shots}@${s.pos}`)
      .join(';');
    let paint = '';
    for (let i = 0; i < this.painted.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8 && i + j < this.painted.length; j++) b |= this.painted[i + j] << j;
      paint += String.fromCharCode(b + 48);
    }
    return `${lanes}|${track}|${paint}`;
  }

  clone(): Game {
    const g = Object.create(Game.prototype) as Game;
    Object.assign(g, this);
    (g as { painted: Uint8Array }).painted = new Uint8Array(this.painted);
    (g as { lanes: PichkariSpec[][] }).lanes = this.lanes.map((l) => l.map((p) => ({ ...p })));
    g.track = this.track.map((s) => ({ ...s }));
    return g;
  }
}

export function validateLevelShape(level: LevelData): void {
  const { width, height, pixels, palette, lanes, slots } = level;
  if (!(width > 0 && height > 0)) throw new Error(`${level.id}: bad size`);
  if (pixels.length !== width * height) throw new Error(`${level.id}: pixels length ${pixels.length} != ${width * height}`);
  if (!(slots >= 1)) throw new Error(`${level.id}: slots must be >= 1`);
  const need = new Map<number, number>();
  for (const c of pixels) {
    if (c < -1 || c >= palette.length) throw new Error(`${level.id}: colour ${c} not in palette`);
    if (c >= 0) need.set(c, (need.get(c) ?? 0) + 1);
  }
  const have = new Map<number, number>();
  for (const lane of lanes) for (const p of lane) {
    if (p.shots <= 0) throw new Error(`${level.id}: pichkari with no shots`);
    have.set(p.color, (have.get(p.color) ?? 0) + p.shots);
  }
  for (const [c, n] of need) {
    if (have.get(c) !== n) throw new Error(`${level.id}: colour ${c} needs ${n} shots, queue has ${have.get(c) ?? 0}`);
  }
  for (const [c, n] of have) {
    if (!need.has(c)) throw new Error(`${level.id}: queue has ${n} shots of unused colour ${c}`);
  }
}
