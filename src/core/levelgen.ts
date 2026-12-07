import type { ColorId, Drum, LevelData, MixRule, PichkariSpec } from './types';
import { MASTER_PALETTE, MIX_RULES } from './palette';
import { requiredShots } from './engine';
import { mulberry32 } from './rng';

export interface Picture {
  id: string;
  name: string;
  /** ASCII rows; '.' is empty, other characters are MASTER_PALETTE keys. Short rows are padded. */
  rows: string[];
}

export interface DecodedPicture {
  width: number;
  height: number;
  /** Palette keys in ColorId order. */
  keys: string[];
  pixels: ColorId[];
  mixes: MixRule[];
}

export function decodePicture(pic: Picture): DecodedPicture {
  const width = Math.max(...pic.rows.map((r) => r.length));
  const height = pic.rows.length;
  const keys: string[] = [];
  const pixels: ColorId[] = [];
  const idOf = (ch: string) => {
    let id = keys.indexOf(ch);
    if (id < 0) id = keys.push(ch) - 1;
    return id;
  };
  for (const row of pic.rows) {
    for (let x = 0; x < width; x++) {
      const ch = row[x] ?? '.';
      if (ch === '.' || ch === ' ') {
        pixels.push(-1);
        continue;
      }
      if (!MASTER_PALETTE[ch]) throw new Error(`${pic.id}: unknown colour '${ch}'`);
      pixels.push(idOf(ch));
    }
  }
  // Any mixed colour in the picture brings its two parent colours into the palette.
  const mixes: MixRule[] = [];
  for (const k of [...keys]) {
    const parents = MIX_RULES[k];
    if (parents) mixes.push({ a: idOf(parents[0]), b: idOf(parents[1]), result: keys.indexOf(k) });
  }
  return { width, height, keys, pixels, mixes };
}

export interface QueueOptions {
  lanes: number;
  minShots: number;
  maxShots: number;
  seed: number;
  /** Fold shots of three colours into one toli (group) pichkari. */
  toli?: boolean;
}

/**
 * Build a pichkari queue whose shots match the picture exactly (including the shots each
 * parent colour spends on mixed pixels), split into pichkaris of minShots..maxShots and
 * dealt into lanes in a seeded random order.
 */
export function generateQueue(level: Pick<LevelData, 'pixels' | 'mixes' | 'drums'>, opts: QueueOptions): PichkariSpec[][] {
  const rand = mulberry32(opts.seed);
  const counts = requiredShots(level as LevelData);
  const all: PichkariSpec[] = [];
  for (const [color, total] of [...counts].sort((a, b) => a[0] - b[0])) {
    let left = total;
    while (left > 0) {
      let size = opts.minShots + Math.floor(rand() * (opts.maxShots - opts.minShots + 1));
      if (left - size < opts.minShots) size = left <= opts.maxShots ? left : Math.floor(left / 2);
      size = Math.min(size, left);
      all.push({ color, shots: size });
      left -= size;
    }
  }
  if (opts.toli) makeToli(all, rand);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  const lanes: PichkariSpec[][] = Array.from({ length: opts.lanes }, () => []);
  all.forEach((p, i) => lanes[i % opts.lanes].push(p));
  return lanes.filter((l) => l.length > 0);
}

/**
 * Turns some shots of three colours into one toli pichkari: takes the same number of shots
 * (2 or 3) from the biggest pichkari of each of three colours and adds a toli that fires
 * them in a random fixed order. Leaves the queue alone if there aren't three colours with
 * enough shots. Shot totals per colour are unchanged.
 */
export function makeToli(all: PichkariSpec[], rand: () => number): void {
  const biggest = new Map<ColorId, PichkariSpec>();
  for (const p of all) if (!p.toli && p.shots > (biggest.get(p.color)?.shots ?? 0)) biggest.set(p.color, p);
  const picks = [...biggest.values()].filter((p) => p.shots >= 4).sort((a, b) => b.shots - a.shots || a.color - b.color).slice(0, 3);
  if (picks.length < 3) return;
  const m = Math.min(3, Math.floor(Math.min(...picks.map((p) => p.shots)) / 2));
  for (const p of picks) p.shots -= m;
  const order = picks.map((p) => p.color);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  all.push({ color: order[0], shots: m * order.length, toli: order });
}

/**
 * Pick rain drum cells: a share of the picture's pixels (never under a cloud), each with a
 * base coat in another colour from the same picture. At most a quarter of any one colour.
 */
export function pickDrums(pixels: ColorId[], share: number, seed: number, avoid: Set<number> = new Set()): Drum[] {
  if (share <= 0) return [];
  const rand = mulberry32(seed ^ 0x51ed270b);
  const colours = [...new Set(pixels.filter((c) => c >= 0))].sort((a, b) => a - b);
  if (colours.length < 2) return [];
  const cells = pixels.map((c, i) => (c >= 0 && !avoid.has(i) ? i : -1)).filter((i) => i >= 0);
  const want = Math.max(1, Math.round(cells.length * share));
  const perColour = new Map<ColorId, number>();
  const cap = (c: ColorId) => Math.floor(pixels.filter((p) => p === c).length / 4);
  const chosen = new Map<number, ColorId>();
  let guard = 0;
  while (chosen.size < want && guard++ < 5000) {
    const cell = cells[Math.floor(rand() * cells.length)];
    const own = pixels[cell];
    if (chosen.has(cell) || (perColour.get(own) ?? 0) >= cap(own)) continue;
    const others = colours.filter((c) => c !== own);
    chosen.set(cell, others[Math.floor(rand() * others.length)]);
    perColour.set(own, (perColour.get(own) ?? 0) + 1);
  }
  return [...chosen].sort((a, b) => a[0] - b[0]).map(([cell, base]) => ({ cell, base }));
}

/** Pick cloud cells: share of the picture's pixels, each with at least one painted-able neighbour. */
export function pickClouds(pixels: ColorId[], width: number, share: number, seed: number): number[] {
  if (share <= 0) return [];
  const rand = mulberry32(seed ^ 0x9e3779b9);
  const height = pixels.length / width;
  const filled = pixels.map((c, i) => (c >= 0 ? i : -1)).filter((i) => i >= 0);
  const want = Math.round(filled.length * share);
  const chosen = new Set<number>();
  // Clouds come in small puffs: pick a centre, cover it and some neighbours.
  let guard = 0;
  while (chosen.size < want && guard++ < 5000) {
    const c = filled[Math.floor(rand() * filled.length)];
    const x = c % width;
    const y = Math.floor(c / width);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < width && ny < height && pixels[ny * width + nx] >= 0 && chosen.size < want) chosen.add(ny * width + nx);
    }
  }
  // Every cloud must border a non-cloud pixel somewhere in its puff, or it can never clear.
  const ok = (i: number, set: Set<number>) => {
    const x = i % width;
    const n = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width];
    return n.some((j) => j >= 0 && j < pixels.length && pixels[j] >= 0 && !set.has(j));
  };
  let changed = true;
  while (changed) {
    changed = false;
    const reachable = new Set<number>();
    const frontier = [...chosen].filter((i) => ok(i, chosen));
    frontier.forEach((i) => reachable.add(i));
    while (frontier.length) {
      const i = frontier.pop()!;
      const x = i % width;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (chosen.has(j) && !reachable.has(j)) {
          reachable.add(j);
          frontier.push(j);
        }
      }
    }
    for (const i of [...chosen]) if (!reachable.has(i)) {
      chosen.delete(i);
      changed = true;
    }
  }
  return [...chosen].sort((a, b) => a - b);
}

export function buildLevel(
  pic: Picture,
  opts: QueueOptions & { slots: number; clouds?: number; drums?: number; mixMode?: 'jodi' | 'adjacent' },
): LevelData {
  // In jodi mode the parent colours stay in the palette only so cards can draw them.
  const d = decodePicture(pic);
  const level: LevelData = {
    id: pic.id,
    name: pic.name,
    width: d.width,
    height: d.height,
    palette: d.keys.map((k) => MASTER_PALETTE[k].hex),
    pixels: d.pixels,
    slots: opts.slots,
    lanes: [],
  };
  if (d.mixes.length) {
    if (opts.mixMode === 'adjacent') level.mixes = d.mixes;
    else level.jodi = d.mixes;
  }
  const clouds = pickClouds(d.pixels, d.width, opts.clouds ?? 0, opts.seed);
  if (clouds.length) level.clouds = clouds;
  const drums = pickDrums(d.pixels, opts.drums ?? 0, opts.seed, new Set(clouds));
  if (drums.length) level.drums = drums;
  level.lanes = generateQueue(level, opts);
  return level;
}

/** Palette keys for a built level, so the renderer can look up symbols and names. */
export function paletteKeys(level: LevelData): string[] {
  return level.palette.map((hex) => {
    const entry = Object.values(MASTER_PALETTE).find((p) => p.hex === hex);
    if (!entry) throw new Error(`${level.id}: colour ${hex} not in master palette`);
    return entry.key;
  });
}
