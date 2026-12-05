import type { ColorId, LevelData, PichkariSpec } from './types';
import { MASTER_PALETTE } from './palette';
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
}

export function decodePicture(pic: Picture): DecodedPicture {
  const width = Math.max(...pic.rows.map((r) => r.length));
  const height = pic.rows.length;
  const keys: string[] = [];
  const pixels: ColorId[] = [];
  for (const row of pic.rows) {
    for (let x = 0; x < width; x++) {
      const ch = row[x] ?? '.';
      if (ch === '.' || ch === ' ') {
        pixels.push(-1);
        continue;
      }
      if (!MASTER_PALETTE[ch]) throw new Error(`${pic.id}: unknown colour '${ch}'`);
      let id = keys.indexOf(ch);
      if (id < 0) id = keys.push(ch) - 1;
      pixels.push(id);
    }
  }
  return { width, height, keys, pixels };
}

export interface QueueOptions {
  lanes: number;
  minShots: number;
  maxShots: number;
  seed: number;
}

/**
 * Build a pichkari queue whose shots match the picture's pixel counts exactly, split into
 * pichkaris of minShots..maxShots and dealt into lanes in a seeded random order.
 */
export function generateQueue(pixels: ColorId[], opts: QueueOptions): PichkariSpec[][] {
  const rand = mulberry32(opts.seed);
  const counts = new Map<ColorId, number>();
  for (const c of pixels) if (c >= 0) counts.set(c, (counts.get(c) ?? 0) + 1);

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
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  const lanes: PichkariSpec[][] = Array.from({ length: opts.lanes }, () => []);
  all.forEach((p, i) => lanes[i % opts.lanes].push(p));
  return lanes.filter((l) => l.length > 0);
}

export function buildLevel(
  pic: Picture,
  opts: QueueOptions & { slots: number },
): LevelData {
  const d = decodePicture(pic);
  return {
    id: pic.id,
    name: pic.name,
    width: d.width,
    height: d.height,
    palette: d.keys.map((k) => MASTER_PALETTE[k].hex),
    pixels: d.pixels,
    slots: opts.slots,
    lanes: generateQueue(d.pixels, opts),
  };
}

/** Palette keys for a built level, so the renderer can look up symbols and names. */
export function paletteKeys(level: LevelData): string[] {
  return level.palette.map((hex) => {
    const entry = Object.values(MASTER_PALETTE).find((p) => p.hex === hex);
    if (!entry) throw new Error(`${level.id}: colour ${hex} not in master palette`);
    return entry.key;
  });
}
