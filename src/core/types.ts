/** Pure game types. No rendering code may live in src/core. */

/** Index into a level's palette. -1 means "no pixel here" (transparent, nothing to paint). */
export type ColorId = number;

export interface PichkariSpec {
  color: ColorId;
  shots: number;
}

export interface LevelData {
  id: string;
  name: string;
  width: number;
  height: number;
  /** Hex colours, e.g. "#e91e63". Index = ColorId. */
  palette: string[];
  /** Row-major, length width*height. -1 = empty cell. */
  pixels: ColorId[];
  /** Max pichkaris on the parikrama at once. */
  slots: number;
  /** Queue lanes under the board. The player may tap the front of any lane. */
  lanes: PichkariSpec[][];
  /**
   * Colour mixing: two pichkaris side by side on the track (colours a and b) together
   * paint pixels of colour `result`, using one shot from each.
   */
  mixes?: MixRule[];
  /**
   * Jodi (pair) pichkaris: a mixed colour delivered as one two-tone pichkari. The engine
   * treats `result` as an ordinary colour; this only tells the renderer to draw both parents.
   */
  jodi?: MixRule[];
  /** Chapter index (0-based) for menus. */
  chapter?: number;
  /** Gulaal clouds: these cells are hidden (and block the line) until a neighbour is painted. */
  clouds?: number[];
  /**
   * Rain drums: these cells need two coats, first `base`, then their own colour. Until the
   * final coat lands the cell is unpainted and blocks the line like any other.
   */
  drums?: Drum[];
}

export interface Drum {
  cell: number;
  base: ColorId;
}

export interface MixRule {
  a: ColorId;
  b: ColorId;
  result: ColorId;
}

export interface Shooter {
  uid: number;
  color: ColorId;
  shots: number;
  /** Position on the loop track, 0..perimeter-1, clockwise from the top-left. */
  pos: number;
}

export type GameStatus = 'playing' | 'won' | 'lost';

export type GameEvent =
  | { type: 'deploy'; uid: number; lane: number; color: ColorId; shots: number }
  | { type: 'hit'; uid: number; x: number; y: number; color: ColorId; fromPos: number; partner?: number; base?: true }
  | { type: 'cloud'; cell: number }
  | { type: 'empty'; uid: number }
  | { type: 'won' }
  | { type: 'lost' };
