import Phaser from 'phaser';

/**
 * Festival paint styles (spec, Holi mechanic 6). Most pictures splash gulaal powder; a few
 * festival pictures paint their own way:
 * - diya (Diwali): each pixel lights up like a lamp, a warm glow and a little flame, no powder.
 * - kolam (Pongal): white rice-flour dots and a loop stay on each painted pixel.
 * - petals (Onam pookalam): flower petals fly out instead of powder.
 * Only the look changes; the rules are the same as every other picture.
 */
export type PaintStyle = 'powder' | 'diya' | 'kolam' | 'petals';

const BY_FESTIVAL: Record<string, PaintStyle> = { diwali: 'diya', pongal: 'kolam', onam: 'petals' };

/** The style for a level: its festival pack first, then its picture name, else powder. */
export function paintStyle(level: { name: string; festival?: string }): PaintStyle {
  const f = level.festival && BY_FESTIVAL[level.festival];
  if (f) return f;
  const n = level.name.toLowerCase();
  if (/\b(diya|deepak|kandil)\b/.test(n)) return 'diya';
  if (/\bkolam\b/.test(n)) return 'kolam';
  if (/\bpookalam\b/.test(n)) return 'petals';
  return 'powder';
}

const GLOW = 0xffd54f;
const FLAME = 0xff9f1c;

function ensureTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists('petal')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff, 1).fillEllipse(8, 12, 10, 22);
    g.generateTexture('petal', 16, 24);
    g.destroy();
  }
  if (!scene.textures.exists('flame')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff, 1).fillCircle(6, 12, 6).fillTriangle(0, 12, 12, 12, 6, 0);
    g.generateTexture('flame', 12, 18);
    g.destroy();
  }
}

/** Draws the paint effect for one style. One per PlayScene. */
export class PaintFx {
  private emitter?: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Kolam marks, baked into a texture so a board full of them costs nothing per frame. */
  private overlay?: Phaser.GameObjects.RenderTexture;
  private brush?: Phaser.GameObjects.Graphics;

  constructor(
    private scene: Phaser.Scene,
    readonly style: PaintStyle,
    private depth: number,
  ) {
    if (style === 'powder') return;
    ensureTextures(scene);
    if (style === 'petals') {
      this.emitter = scene.add.particles(0, 0, 'petal', {
        speed: { min: 50, max: 130 },
        lifespan: { min: 200, max: 290 },
        scale: { start: 0.7, end: 0.2 },
        rotate: { min: 0, max: 360 },
        alpha: { start: 1, end: 0 },
        emitting: false,
      });
    } else if (style === 'diya') {
      this.emitter = scene.add.particles(0, 0, 'flame', {
        speedY: { min: -90, max: -50 },
        speedX: { min: -12, max: 12 },
        lifespan: { min: 180, max: 280 },
        scale: { start: 1.1, end: 0.2 },
        alpha: { start: 1, end: 0 },
        tint: [GLOW, FLAME],
        emitting: false,
      });
    } else {
      this.emitter = scene.add.particles(0, 0, 'dot', {
        speed: { min: 30, max: 90 },
        lifespan: { min: 150, max: 240 },
        scale: { start: 0.35, end: 0 },
        alpha: { start: 1, end: 0 },
        tint: 0xffffff,
        emitting: false,
      });
      // Over the cells, under the colour-blind symbols (2), clouds (5) and pichkaris (10).
      const { width, height } = scene.scale.gameSize;
      this.overlay = scene.add.renderTexture(0, 0, width, height).setOrigin(0, 0).setDepth(1);
      this.brush = scene.make.graphics({ x: 0, y: 0 }, false);
      // Off the display list, so the scene won't destroy it: do it on shutdown (each restart).
      scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.brush?.destroy());
    }
    this.emitter.setDepth(depth);
  }

  /**
   * Plays the style's effect on a freshly painted cell at (x, y), `size` px wide, in colour
   * `col`. Returns false for powder, so the caller keeps its usual splash.
   */
  burst(x: number, y: number, size: number, col: number): boolean {
    if (this.style === 'powder' || !this.emitter) return false;
    if (this.style === 'petals') {
      this.emitter.setParticleTint(col);
      this.emitter.explode(5, x, y);
    } else if (this.style === 'diya') {
      const glow = this.scene.add.circle(x, y, size * 0.6, GLOW, 0.75).setDepth(this.depth - 6).setScale(0.6);
      this.scene.tweens.add({ targets: glow, scale: 2.4, alpha: 0, duration: 280, ease: 'Quad.Out', onComplete: () => glow.destroy() });
      this.emitter.explode(3, x, y - size * 0.2);
    } else {
      this.emitter.explode(4, x, y);
      this.mark(x, y, size);
    }
    return true;
  }

  /** Draws the style's lasting mark (kolam only) on an already-painted cell, with no burst. */
  mark(x: number, y: number, size: number): void {
    if (this.style === 'kolam') this.drawKolam(x, y, size);
  }

  /** Depth of the lasting marks, for tests (they must stay under the symbols). */
  get markDepth(): number {
    return this.overlay?.depth ?? -1;
  }

  /** A kolam motif: four rice-flour dots and a loop through them. */
  private drawKolam(x: number, y: number, size: number): void {
    const g = this.brush!;
    const r = size * 0.24;
    const dot = Math.max(1.5, size * 0.06);
    g.fillStyle(0xffffff, 0.9);
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.fillCircle(x + dx * r, y + dy * r, dot);
    g.lineStyle(Math.max(1.5, size * 0.05), 0xffffff, 0.75);
    g.strokeCircle(x, y, r * 1.1);
    this.overlay!.draw(g);
    g.clear();
  }

}
