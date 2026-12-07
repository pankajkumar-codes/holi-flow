import Phaser from 'phaser';
import { THEME, hexToInt } from './theme';

export function darken(color: number, amount: number): number {
  const c = Phaser.Display.Color.IntegerToColor(color);
  return Phaser.Display.Color.GetColor(c.red * (1 - amount), c.green * (1 - amount), c.blue * (1 - amount));
}

/** Edge colour: light colours (cream, silver, turmeric) get a clearly darker edge so they show on white (QA2-9). */
export function edgeFor(hex: string): number {
  const c = hexToInt(hex);
  const col = Phaser.Display.Color.IntegerToColor(c);
  const lum = (0.299 * col.red + 0.587 * col.green + 0.114 * col.blue) / 255;
  return darken(c, lum > 0.8 ? 0.38 : 0.18);
}

const BRASS = 0xc9a227;
const BRASS_DARK = 0xa8861c;

/**
 * A pichkari (water gun) facing right, centred at (x, y), 100 x 60 at scale 1
 * (geometry from team/design/mocks.html): plunger handle, pill reservoir, brass nozzle.
 * `bands` draws the reservoir in stripes: two for a jodi (two-colour) pichkari, three for a
 * toli (group) pichkari. `next` rings the stripe a toli fires next.
 */
export function drawPichkari(g: Phaser.GameObjects.Graphics, x: number, y: number, scale: number, hex: string, bands?: string[], next?: number): void {
  const s = scale;
  const ox = x - 50 * s;
  const oy = y - 30 * s;
  const col = hexToInt(hex);
  const d = edgeFor(hex);
  g.fillStyle(d, 1);
  g.fillRoundedRect(ox, oy + 22 * s, 22 * s, 16 * s, 5 * s);
  g.fillRoundedRect(ox - 6 * s, oy + 16 * s, 8 * s, 28 * s, 4 * s);
  if (bands && bands.length > 1) {
    const n = bands.length;
    const bw = 46 / n;
    bands.forEach((b, i) => {
      const r = { tl: i === 0 ? 18 * s : 0, bl: i === 0 ? 18 * s : 0, tr: i === n - 1 ? 18 * s : 0, br: i === n - 1 ? 18 * s : 0 };
      g.fillStyle(hexToInt(b), 1).fillRoundedRect(ox + (18 + bw * i) * s, oy + 12 * s, bw * s, 36 * s, r);
    });
    if (next !== undefined) {
      // A white dot with a dark ring on the stripe that fires next.
      const cx = ox + (18 + bw * next + bw / 2) * s;
      g.fillStyle(0xffffff, 1).fillCircle(cx, oy + 38 * s, 5 * s);
      g.lineStyle(Math.max(1, 2 * s), THEME.ink, 1).strokeCircle(cx, oy + 38 * s, 5 * s);
    }
  } else {
    g.fillStyle(col, 1).fillRoundedRect(ox + 18 * s, oy + 12 * s, 46 * s, 36 * s, 18 * s);
  }
  g.lineStyle(Math.max(1.5, 3 * s), d, 1).strokeRoundedRect(ox + 18 * s, oy + 12 * s, 46 * s, 36 * s, 18 * s);
  g.fillStyle(0xffffff, 0.5).fillRoundedRect(ox + 26 * s, oy + 18 * s, 22 * s, 7 * s, 3.5 * s);
  g.fillStyle(BRASS, 1);
  g.fillPoints([
    new Phaser.Geom.Point(ox + 62 * s, oy + 24 * s),
    new Phaser.Geom.Point(ox + 96 * s, oy + 27 * s),
    new Phaser.Geom.Point(ox + 96 * s, oy + 33 * s),
    new Phaser.Geom.Point(ox + 62 * s, oy + 36 * s),
  ], true);
  g.fillStyle(BRASS_DARK, 1).fillRoundedRect(ox + 94 * s, oy + 25 * s, 6 * s, 10 * s, 2 * s);
}

/** Where the symbol sits on a pichkari drawn at (x, y, scale). */
export function pichkariSymbolAt(x: number, y: number, scale: number): { x: number; y: number; r: number } {
  return { x: x - 9 * scale, y, r: 13 * scale };
}

/** Charcoal count badge. */
export function badge(scene: Phaser.Scene, x: number, y: number, n: number, size: number): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(THEME.ink, 1).fillCircle(0, 0, size / 2);
  g.lineStyle(3, 0xffffff, 1).strokeCircle(0, 0, size / 2);
  const t = scene.add
    .text(0, -1, `${n}`, { fontFamily: THEME.font, fontSize: `${Math.round(size * 0.55)}px`, color: '#ffffff', fontStyle: '800' })
    .setOrigin(0.5)
    .setName('n');
  return scene.add.container(x, y, [g, t]);
}

export function setBadge(c: Phaser.GameObjects.Container, n: number): void {
  (c.getByName('n') as Phaser.GameObjects.Text).setText(`${n}`);
}

/** A five-point star centred on (x, y), filled (earned) or a soft outline (not yet). */
export function drawStar(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, earned: boolean): void {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
  }
  if (earned) {
    g.fillStyle(0xf1a305, 1).fillPoints(pts.map((p) => new Phaser.Math.Vector2(p.x, p.y + Math.max(2, r * 0.12))), true);
    g.fillStyle(0xffe111, 1).fillPoints(pts, true);
  } else {
    g.fillStyle(0xeadfcc, 1).fillPoints(pts, true);
  }
}
