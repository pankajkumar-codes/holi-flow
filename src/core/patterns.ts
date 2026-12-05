import type { Picture } from './levelgen';
import { mulberry32 } from './rng';

/**
 * Procedural pictures with 8-fold symmetry: rangoli, mandala and tile patterns. Each is
 * grown from a seeded motif in one octant, smoothed so it reads as shapes rather than
 * noise, mirrored, then cut to an outline. Used for many levels and the Daily Rang.
 */
export type PatternKind = 'rangoli' | 'mandala' | 'tile' | 'pookalam';

const SETS: Record<PatternKind, string[][]> = {
  rangoli: [['M', 'S', 'Y', 'G'], ['M', 'P', 'Y', 'I'], ['R', 'S', 'Y', 'G'], ['M', 'B', 'Y', 'S']],
  mandala: [['I', 'B', 'Y', 'M'], ['D', 'S', 'Y', 'R'], ['I', 'M', 'P', 'F']],
  tile: [['I', 'B', 'F', 'W'], ['I', 'B', 'G', 'F'], ['B', 'I', 'Y', 'F']],
  pookalam: [['Y', 'S', 'R', 'G'], ['Y', 'S', 'M', 'G'], ['F', 'Y', 'S', 'R', 'G']],
};

const NAMES: Record<PatternKind, { en: string }> = {
  rangoli: { en: 'Rangoli' },
  mandala: { en: 'Mandala' },
  tile: { en: 'Blue pottery' },
  pookalam: { en: 'Pookalam' },
};

export interface PatternOptions {
  kind: PatternKind;
  size: number;
  colors: number;
  seed: number;
  /** Optional extra colour key used sparingly (e.g. a mixed colour like 'O'). */
  accent?: string;
}

export function makePattern(id: string, opts: PatternOptions): Picture {
  const rand = mulberry32(opts.seed);
  const n = opts.size;
  const set = SETS[opts.kind][Math.floor(rand() * SETS[opts.kind].length)].slice(0, opts.colors);
  if (opts.accent) set[set.length - 1] = opts.accent;

  // Bands from the centre out. Each band is solid, petals, or alternating spokes, and band
  // edges wobble with cos(8θ) so they read as petals. Everything is a function of
  // (|dx|, |dy|, swap), so the picture keeps 8-fold symmetry.
  const bands = 3 + Math.floor(rand() * 3);
  const edges = Array.from({ length: bands }, (_, i) => (i + 1) / bands + (rand() - 0.5) * 0.08);
  type Band = { mode: 'solid' | 'petal' | 'spoke'; a: number; b: number; k: number; t: number };
  const bandsSpec: Band[] = [];
  let prev = -1;
  for (let i = 0; i < bands; i++) {
    let a = Math.floor(rand() * set.length);
    if (a === prev) a = (a + 1) % set.length;
    let b = Math.floor(rand() * set.length);
    if (b === a) b = (b + 1) % set.length;
    const m = rand();
    bandsSpec.push({ mode: i === 0 || m < 0.4 ? 'solid' : m < 0.75 ? 'petal' : 'spoke', a, b, k: rand() < 0.5 ? 4 : 8, t: rand() * 0.6 - 0.3 });
    prev = a;
  }
  const wobble = opts.kind === 'tile' ? 0 : 0.08 + rand() * 0.1;

  const rows: string[] = [];
  const c = (n - 1) / 2;
  for (let y = 0; y < n; y++) {
    let row = '';
    for (let x = 0; x < n; x++) {
      const dx = Math.abs(x - c);
      const dy = Math.abs(y - c);
      const th = Math.atan2(dy, dx);
      const base =
        opts.kind === 'tile' ? Math.max(dx, dy) : opts.kind === 'rangoli' ? (dx + dy) * 0.62 + Math.hypot(dx, dy) * 0.38 : Math.hypot(dx, dy);
      const r = (base / (c + 0.5)) * (1 - wobble * Math.cos(8 * th));
      let inside: boolean;
      switch (opts.kind) {
        case 'rangoli':
          inside = r <= 1.02;
          break;
        case 'mandala':
        case 'pookalam':
          inside = Math.hypot(dx, dy) <= c + 0.6 && r <= 1.05;
          break;
        default:
          inside = true;
      }
      if (!inside) {
        row += '.';
        continue;
      }
      let bi = edges.findIndex((e) => r <= e);
      if (bi < 0) bi = bands - 1;
      const b = bandsSpec[bi];
      let col = b.a;
      if (b.mode === 'petal' && Math.cos(b.k * th) > b.t) col = b.b;
      if (b.mode === 'spoke' && (Math.round(Math.max(dx, dy)) + Math.round(Math.min(dx, dy))) % 2 === 0) col = b.b;
      row += set[col];
    }
    rows.push(row);
  }
  return { id, name: NAMES[opts.kind].en, rows };
}
