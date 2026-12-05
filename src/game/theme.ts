import Phaser from 'phaser';

export const W = 720;
export const H = 1280;

export const THEME = {
  bg: 0xfdf6ec,
  bgHex: '#fdf6ec',
  ink: 0x33313b,
  inkHex: '#33313b',
  soft: 0x6b6573,
  softHex: '#6b6573',
  unpainted: 0xefe6d8,
  board: 0xfbf3e6,
  track: 0xeadfcc,
  trackEdge: 0xd8c7a8,
  lip: 0xe4d6c0,
  cardSunk: 0xf3e9da,
  brandDark: 0xb8146f,
  brandDarkHex: '#b8146f',
  warn: 0xf1a305,
  scrim: 0x33313b,
  card: 0xffffff,
  accent: 0xe0218a,
  accentHex: '#e0218a',
  saffron: 0xff9933,
  font: '"Baloo 2", "Noto Sans Devanagari", system-ui, sans-serif',
};

export function hexToInt(hex: string): number {
  return Phaser.Display.Color.HexStringToColor(hex).color;
}

/** Mix a colour towards the unpainted grey, for the faint hint of what goes where. */
export function hint(hex: string, amount = 0.3): number {
  const a = Phaser.Display.Color.HexStringToColor(hex);
  const b = Phaser.Display.Color.IntegerToColor(THEME.unpainted);
  const mix = Phaser.Display.Color.Interpolate.ColorWithColor(b, a, 100, amount * 100);
  return Phaser.Display.Color.GetColor(mix.r, mix.g, mix.b);
}

/** Black or white, whichever reads better on this colour. */
export function contrastText(hex: string): string {
  const c = Phaser.Display.Color.HexStringToColor(hex);
  const lum = (0.299 * c.red + 0.587 * c.green + 0.114 * c.blue) / 255;
  return lum > 0.62 ? '#3a2e39' : '#ffffff';
}

export function text(
  scene: Phaser.Scene,
  x: number,
  y: number,
  str: string,
  size: number,
  color = THEME.inkHex,
  weight = '600',
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, str, { fontFamily: THEME.font, fontSize: `${size}px`, color, fontStyle: weight, align: 'center' })
    .setOrigin(0.5);
}

/** A rounded, tappable button with at least a 44px (logical 88px) target. */
export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  onTap: () => void,
  opts: { fill?: number; color?: string; size?: number } = {},
): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  const fill = opts.fill ?? THEME.accent;
  g.fillStyle(fill === THEME.accent ? THEME.brandDark : THEME.lip, 1).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, h / 2);
  g.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  const t = text(scene, 0, -2, label, opts.size ?? 36, opts.color ?? '#ffffff', '700');
  const c = scene.add.container(x, y, [g, t]);
  c.setSize(w, Math.max(h, 88));
  c.setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => {
    scene.tweens.add({ targets: c, scale: 0.94, duration: 60, yoyo: true });
    onTap();
  });
  return c;
}
