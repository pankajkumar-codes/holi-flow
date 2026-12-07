import type { ColorId, GameEvent, GameStatus, LevelData, MixRule, PichkariSpec, Shooter } from './types';
import { buildSightTable, perimeter } from './track';

/**
 * The whole game as a deterministic state machine. Rendering, the solver and the tests
 * all drive this same class, so they can never disagree about the rules.
 *
 * Rules:
 *  - deploy(lane) puts the front pichkari of a lane on track position 0, if a slot is free
 *    and position 0 is empty.
 *  - step() advances one tick: every pichkari on the track looks at the first unpainted
 *    cell in its line of sight (exposure rule). If that cell is its colour it paints it
 *    (one shot). If the cell is a mixed colour and a partner of the other mix colour sits
 *    right beside it on the track, the pair paints it together (one shot each). Then all
 *    pichkaris move one position clockwise. Empty pichkaris leave the track.
 *  - A toli pichkari fires its colours in a fixed order: after each shot it switches to the
 *    next colour in its list, then starts over.
 *  - Rain drum cells take two coats: first their base colour, then their own. The base coat
 *    uses a shot but doesn't finish the cell, so it still blocks the line.
 *  - Gulaal clouds hide a cell and block the line until a neighbouring cell is painted.
 *  - Won when every pixel is painted. Lost when a whole lap passes with no hit and the
 *    player cannot add anything (every slot full, or nothing left in the queue).
 */
export class Game {
  readonly level: LevelData;
  readonly width: number;
  readonly height: number;
  readonly perimeter: number;
  readonly painted: Uint8Array;
  readonly clouded: Uint8Array;
  /** Rain drums: 1 while a cell still needs its base coat. */
  readonly needsBase: Uint8Array;
  private readonly drumBase: Map<number, ColorId>;
  readonly lanes: PichkariSpec[][];
  track: Shooter[] = [];
  remaining: number;
  tick = 0;
  ticksSinceHit = 0;
  status: GameStatus = 'playing';
  deploys = 0;
  private nextUid = 1;
  private readonly sight: number[][];
  private readonly mixes: MixRule[];

  /** Relax mode: room for every pichkari and no lose state. */
  readonly relax: boolean;

  constructor(level: LevelData, opts: { relax?: boolean } = {}) {
    validateLevelShape(level);
    this.relax = !!opts.relax;
    this.level = level;
    this.width = level.width;
    this.height = level.height;
    this.perimeter = perimeter(level.width, level.height);
    this.sight = buildSightTable(level.width, level.height);
    this.mixes = level.mixes ?? [];
    this.painted = new Uint8Array(level.pixels.length);
    this.clouded = new Uint8Array(level.pixels.length);
    for (const c of level.clouds ?? []) this.clouded[c] = 1;
    this.needsBase = new Uint8Array(level.pixels.length);
    this.drumBase = new Map();
    for (const d of level.drums ?? []) {
      this.needsBase[d.cell] = 1;
      this.drumBase.set(d.cell, d.base);
    }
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
      this.track.length < this.slots &&
      !this.track.some((s) => s.pos === 0)
    );
  }

  deploy(lane: number): GameEvent[] {
    if (!this.canDeploy(lane)) return [];
    const spec = this.lanes[lane].shift()!;
    const shooter: Shooter = { uid: this.nextUid++, color: spec.color, shots: spec.shots, pos: 0 };
    if (spec.toli) {
      shooter.toli = spec.toli;
      shooter.fired = 0;
    }
    this.track.push(shooter);
    this.deploys++;
    // A new pichkari is a new chance to hit: the no-hit lap starts over (QA-1).
    this.ticksSinceHit = 0;
    return [{ type: 'deploy', uid: shooter.uid, lane, color: spec.color, shots: spec.shots, ...(spec.toli ? { toli: spec.toli } : {}) }];
  }

  /** Cells in the line of sight from a track position, nearest first. */
  line(pos: number): readonly number[] {
    return this.sight[pos];
  }

  /** First unpainted, unclouded-or-clouded cell in the line from this position, or -1. */
  frontCell(pos: number): number {
    for (const cell of this.sight[pos]) {
      if (this.painted[cell]) continue;
      return cell;
    }
    return -1;
  }

  /** The colour a cell needs next: its drum's base coat first, then its own colour. */
  wantAt(cell: number): ColorId {
    return this.needsBase[cell] ? this.drumBase.get(cell)! : this.level.pixels[cell];
  }

  /** The cell a single pichkari of this colour at this position would hit now, or -1. */
  targetFor(pos: number, color: ColorId): number {
    const cell = this.frontCell(pos);
    if (cell < 0 || this.clouded[cell]) return -1;
    return this.wantAt(cell) === color ? cell : -1;
  }

  /** Mixed colour made by these two colours, or -1. */
  mixOf(a: ColorId, b: ColorId): ColorId {
    for (const m of this.mixes) if ((m.a === a && m.b === b) || (m.a === b && m.b === a)) return m.result;
    return -1;
  }

  step(): GameEvent[] {
    if (this.status !== 'playing') return [];
    const events: GameEvent[] = [];
    const fired = new Set<number>();
    const newlyPainted: number[] = [];
    const P = this.perimeter;
    for (const s of this.track) {
      if (fired.has(s.uid) || s.shots <= 0) continue;
      const cell = this.frontCell(s.pos);
      if (cell < 0 || this.clouded[cell]) continue;
      const want = this.wantAt(cell);
      let partner: Shooter | undefined;
      if (want !== s.color) {
        if (!this.mixes.length) continue;
        partner = this.track.find(
          (o) =>
            o !== s &&
            !fired.has(o.uid) &&
            o.shots > 0 &&
            (o.pos === (s.pos + 1) % P || o.pos === (s.pos + P - 1) % P) &&
            this.mixOf(s.color, o.color) === want,
        );
        if (!partner) continue;
      }
      const base = !!this.needsBase[cell];
      if (base) this.needsBase[cell] = 0;
      else {
        this.painted[cell] = 1;
        this.remaining--;
        newlyPainted.push(cell);
      }
      spend(s);
      fired.add(s.uid);
      if (partner) {
        spend(partner);
        fired.add(partner.uid);
      }
      events.push({
        type: 'hit',
        uid: s.uid,
        x: cell % this.width,
        y: Math.floor(cell / this.width),
        color: want,
        fromPos: s.pos,
        ...(partner ? { partner: partner.uid } : {}),
        ...(base ? { base: true as const } : {}),
      });
    }
    this.clearCloudsAround(newlyPainted, events);
    for (const s of this.track) s.pos = (s.pos + 1) % P;
    this.track = this.track.filter((s) => {
      if (s.shots > 0) return true;
      events.push({ type: 'empty', uid: s.uid });
      return false;
    });
    this.tick++;
    this.ticksSinceHit = fired.size ? 0 : this.ticksSinceHit + 1;

    if (this.remaining === 0) {
      this.status = 'won';
      events.push({ type: 'won' });
    } else if (
      !this.relax &&
      this.ticksSinceHit >= P &&
      (this.track.length >= this.slots || this.queued() === 0)
    ) {
      this.status = 'lost';
      events.push({ type: 'lost' });
    }
    return events;
  }

  /** Painting a cell blows away gulaal on its four neighbours. */
  private clearCloudsAround(cells: number[], events: GameEvent[]): void {
    for (const cell of cells) {
      const x = cell % this.width;
      const n = [x > 0 ? cell - 1 : -1, x < this.width - 1 ? cell + 1 : -1, cell - this.width, cell + this.width];
      for (const c of n) {
        if (c >= 0 && c < this.clouded.length && this.clouded[c]) {
          this.clouded[c] = 0;
          events.push({ type: 'cloud', cell: c });
        }
      }
    }
  }

  /** Cells a water balloon dropped on `cell` would paint: same colour, unpainted, in the 3x3 around it. */
  balloonCells(cell: number): number[] {
    const color = this.level.pixels[cell];
    if (this.status !== 'playing' || color === undefined || color < 0 || this.painted[cell]) return [];
    // A rain drum still waiting for its base coat can't take its final colour yet.
    if (this.needsBase[cell]) return [];
    // Mixed colours are made by two pichkaris together; a balloon can't stand in for both.
    if ((this.level.mixes ?? []).some((m) => m.result === color)) return [];
    const cx = cell % this.width;
    const cy = Math.floor(cell / this.width);
    const out: number[] = [];
    for (let y = cy - 1; y <= cy + 1; y++) {
      for (let x = cx - 1; x <= cx + 1; x++) {
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) continue;
        const c = y * this.width + x;
        if (!this.painted[c] && !this.needsBase[c] && this.level.pixels[c] === color) out.push(c);
      }
    }
    // Shots come only from plain pichkaris: taking one from a toli would break its colour
    // rounds. So paint no more cells than plain shots of this colour are left (tapped cell first).
    let spare = 0;
    for (const l of this.lanes) for (const p of l) if (!p.toli && p.color === color) spare += p.shots;
    for (const t of this.track) if (!t.toli && t.color === color) spare += t.shots;
    out.sort((a, b) => (a === cell ? -1 : b === cell ? 1 : a - b));
    return out.slice(0, spare);
  }

  /**
   * Water balloon booster: paints every matching cell in the 3x3 around `cell` (clouds there
   * burst too). Shot counts must stay exact, so the same number of shots of that colour come
   * out of the queue, back of the lanes first, then from pichkaris on the track.
   */
  balloon(cell: number): GameEvent[] {
    const cells = this.balloonCells(cell);
    if (!cells.length) return [];
    const color = this.level.pixels[cell];
    const events: GameEvent[] = [{ type: 'balloon', cell, cells, color }];
    let owe = cells.length;
    for (let li = this.lanes.length - 1; li >= 0 && owe > 0; li--) {
      const lane = this.lanes[li];
      for (let k = lane.length - 1; k >= 0 && owe > 0; k--) {
        if (lane[k].toli || lane[k].color !== color) continue;
        const take = Math.min(owe, lane[k].shots);
        lane[k].shots -= take;
        owe -= take;
        if (lane[k].shots === 0) lane.splice(k, 1);
      }
    }
    for (const s of this.track) {
      if (owe <= 0) break;
      if (s.toli || s.color !== color) continue;
      const take = Math.min(owe, s.shots);
      s.shots -= take;
      owe -= take;
    }
    this.track = this.track.filter((s) => {
      if (s.shots > 0) return true;
      events.push({ type: 'empty', uid: s.uid });
      return false;
    });
    for (const c of cells) {
      this.painted[c] = 1;
      this.clouded[c] = 0;
      this.remaining--;
    }
    this.clearCloudsAround(cells, events);
    this.ticksSinceHit = 0;
    if (this.remaining === 0) {
      this.status = 'won';
      events.push({ type: 'won' });
    }
    return events;
  }

  /** Pichkaris the track can hold at once. */
  get slots(): number {
    return this.relax ? 99 : this.level.slots;
  }

  /** Remaining queue size across all lanes. */
  queued(): number {
    return this.lanes.reduce((n, l) => n + l.length, 0);
  }

  /** Compact key describing the full state, for the solver's memo table. */
  stateKey(): string {
    // Lanes are keyed by length only: their contents only ever change by shift(), so the
    // length says exactly which pichkaris are left.
    const lanes = this.lanes.map((l) => l.length).join(',');
    const track = this.track.map((s) => `${s.color}${s.toli ? 't' + s.toli.join('.') : ''}:${s.shots}@${s.pos}`).join(';');
    let paint = '';
    for (let i = 0; i < this.painted.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8 && i + j < this.painted.length; j++) b |= this.painted[i + j] << j;
      paint += String.fromCharCode(b + 48);
    }
    let coats = '';
    for (const d of this.level.drums ?? []) coats += this.needsBase[d.cell];
    return `${lanes}|${track}|${paint}|${coats}`;
  }

  clone(): Game {
    const g = Object.create(Game.prototype) as Game;
    Object.assign(g, this);
    (g as { painted: Uint8Array }).painted = new Uint8Array(this.painted);
    (g as { clouded: Uint8Array }).clouded = new Uint8Array(this.clouded);
    // Toli colour lists are never changed, so clones can share them.
    (g as { needsBase: Uint8Array }).needsBase = new Uint8Array(this.needsBase);
    (g as { lanes: PichkariSpec[][] }).lanes = this.lanes.map((l) => l.map((p) => ({ ...p })));
    g.track = this.track.map((s) => ({ ...s }));
    return g;
  }
}

/** One shot used: a toli pichkari moves on to its next colour. */
function spend(s: Shooter): void {
  s.shots--;
  if (s.toli) {
    s.fired = (s.fired ?? 0) + 1;
    s.color = s.toli[s.fired % s.toli.length];
  }
}

/** Shots of each colour a pichkari carries (a toli spreads its shots over its colours in turn). */
export function shotsByColor(p: PichkariSpec): Map<ColorId, number> {
  const m = new Map<ColorId, number>();
  if (!p.toli) return m.set(p.color, p.shots);
  for (let i = 0; i < p.shots; i++) {
    const c = p.toli[i % p.toli.length];
    m.set(c, (m.get(c) ?? 0) + 1);
  }
  return m;
}

/** Shots each queue colour must carry: its own pixels plus every mixed pixel it helps make. */
export function requiredShots(level: LevelData): Map<ColorId, number> {
  const need = new Map<ColorId, number>();
  const add = (c: ColorId, n: number) => need.set(c, (need.get(c) ?? 0) + n);
  const mixes = level.mixes ?? [];
  for (const d of level.drums ?? []) add(d.base, 1);
  for (const c of level.pixels) {
    if (c < 0) continue;
    const m = mixes.find((r) => r.result === c);
    if (m) {
      add(m.a, 1);
      add(m.b, 1);
    } else add(c, 1);
  }
  return need;
}

export function validateLevelShape(level: LevelData): void {
  const { width, height, pixels, palette, lanes, slots } = level;
  if (!(width > 0 && height > 0)) throw new Error(`${level.id}: bad size`);
  if (pixels.length !== width * height) throw new Error(`${level.id}: pixels length ${pixels.length} != ${width * height}`);
  if (!(slots >= 1)) throw new Error(`${level.id}: slots must be >= 1`);
  for (const c of pixels) if (c < -1 || c >= palette.length) throw new Error(`${level.id}: colour ${c} not in palette`);
  for (const m of level.mixes ?? []) {
    if (m.a === m.b || m.result === m.a || m.result === m.b) throw new Error(`${level.id}: bad mix rule`);
  }
  for (const c of level.clouds ?? []) {
    if (pixels[c] === undefined || pixels[c] < 0) throw new Error(`${level.id}: cloud on empty cell ${c}`);
  }
  const drumCells = new Set<number>();
  for (const d of level.drums ?? []) {
    const own = pixels[d.cell];
    if (own === undefined || own < 0) throw new Error(`${level.id}: drum on empty cell ${d.cell}`);
    if (d.base === own || d.base < 0 || d.base >= palette.length) throw new Error(`${level.id}: bad drum base on cell ${d.cell}`);
    if (drumCells.has(d.cell)) throw new Error(`${level.id}: two drums on cell ${d.cell}`);
    drumCells.add(d.cell);
  }
  const need = requiredShots(level);
  const have = new Map<number, number>();
  for (const lane of lanes) for (const p of lane) {
    if (p.shots <= 0) throw new Error(`${level.id}: pichkari with no shots`);
    if (p.toli) {
      const t = p.toli;
      if (t.length < 2 || new Set(t).size !== t.length || p.color !== t[0] || p.shots % t.length !== 0) {
        throw new Error(`${level.id}: bad toli pichkari ${JSON.stringify(p)}`);
      }
    }
    for (const [c, n] of shotsByColor(p)) have.set(c, (have.get(c) ?? 0) + n);
  }
  for (const [c, n] of need) {
    if (have.get(c) !== n) throw new Error(`${level.id}: colour ${c} needs ${n} shots, queue has ${have.get(c) ?? 0}`);
  }
  for (const [c, n] of have) {
    if (!need.has(c)) throw new Error(`${level.id}: queue has ${n} shots of unused colour ${c}`);
  }
}
