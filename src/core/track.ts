/**
 * Loop track ("parikrama") geometry.
 *
 * The track runs clockwise around the picture. Each track position faces one row or
 * column of the picture and looks inward along it:
 *   [0, W)          top edge, left to right, looking down
 *   [W, W+H)        right edge, top to bottom, looking left
 *   [W+H, 2W+H)     bottom edge, right to left, looking up
 *   [2W+H, 2W+2H)   left edge, bottom to top, looking right
 */

export function perimeter(width: number, height: number): number {
  return 2 * width + 2 * height;
}

export type Side = 'top' | 'right' | 'bottom' | 'left';

export interface TrackSpot {
  side: Side;
  /** Column for top/bottom, row for left/right. */
  index: number;
}

export function spotAt(pos: number, width: number, height: number): TrackSpot {
  const W = width;
  const H = height;
  if (pos < W) return { side: 'top', index: pos };
  if (pos < W + H) return { side: 'right', index: pos - W };
  if (pos < 2 * W + H) return { side: 'bottom', index: W - 1 - (pos - W - H) };
  return { side: 'left', index: H - 1 - (pos - 2 * W - H) };
}

/** Cell indices (row-major) along the line of sight from a track position, nearest first. */
export function lineOfSight(pos: number, width: number, height: number): number[] {
  const { side, index } = spotAt(pos, width, height);
  const out: number[] = [];
  switch (side) {
    case 'top':
      for (let y = 0; y < height; y++) out.push(y * width + index);
      break;
    case 'right':
      for (let x = width - 1; x >= 0; x--) out.push(index * width + x);
      break;
    case 'bottom':
      for (let y = height - 1; y >= 0; y--) out.push(y * width + index);
      break;
    case 'left':
      for (let x = 0; x < width; x++) out.push(index * width + x);
      break;
  }
  return out;
}

/** Precomputed lines of sight for every track position. */
export function buildSightTable(width: number, height: number): number[][] {
  const P = perimeter(width, height);
  const table: number[][] = [];
  for (let p = 0; p < P; p++) table.push(lineOfSight(p, width, height));
  return table;
}
