import Phaser from 'phaser';
import type { Symbol } from '../core/palette';

const P = (x: number, y: number) => new Phaser.Geom.Point(x, y);

/** Draw a colourblind-mode symbol centred at (x, y); r is about half its size. */
export function drawSymbol(g: Phaser.GameObjects.Graphics, symbol: Symbol, x: number, y: number, r: number, color: number, alpha = 0.9): void {
  g.fillStyle(color, alpha);
  g.lineStyle(Math.max(2, r * 0.28), color, alpha);
  switch (symbol) {
    case 'dot':
      g.fillCircle(x, y, r * 0.5);
      break;
    case 'heart':
      g.fillCircle(x - r * 0.3, y - r * 0.15, r * 0.35);
      g.fillCircle(x + r * 0.3, y - r * 0.15, r * 0.35);
      g.fillTriangle(x - r * 0.64, y - r * 0.02, x + r * 0.64, y - r * 0.02, x, y + r * 0.7);
      break;
    case 'triangle':
      g.fillTriangle(x, y - r * 0.7, x - r * 0.68, y + r * 0.5, x + r * 0.68, y + r * 0.5);
      break;
    case 'star': {
      const pts: Phaser.Geom.Point[] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.32 : r * 0.78;
        pts.push(P(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
      }
      g.fillPoints(pts, true);
      break;
    }
    case 'flower':
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        g.fillCircle(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.3);
      }
      break;
    case 'diamond':
      g.fillPoints([P(x, y - r * 0.75), P(x + r * 0.6, y), P(x, y + r * 0.75), P(x - r * 0.6, y)], true);
      break;
    case 'drop':
      g.fillCircle(x, y + r * 0.2, r * 0.45);
      g.fillTriangle(x - r * 0.4, y, x + r * 0.4, y, x, y - r * 0.75);
      break;
    case 'square':
      g.fillRect(x - r * 0.52, y - r * 0.52, r * 1.04, r * 1.04);
      break;
    case 'hex': {
      const pts: Phaser.Geom.Point[] = [];
      for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + (i * Math.PI) / 3;
        pts.push(P(x + Math.cos(a) * r * 0.65, y + Math.sin(a) * r * 0.65));
      }
      g.fillPoints(pts, true);
      break;
    }
    case 'plus':
      g.fillRect(x - r * 0.68, y - r * 0.18, r * 1.36, r * 0.36);
      g.fillRect(x - r * 0.18, y - r * 0.68, r * 0.36, r * 1.36);
      break;
    case 'ring':
      g.strokeCircle(x, y, r * 0.52);
      break;
    case 'moon':
      g.slice(x, y, r * 0.62, Math.PI * 0.35, Math.PI * 1.65, false);
      g.fillPath();
      break;
    case 'cross':
      g.lineBetween(x - r * 0.55, y - r * 0.55, x + r * 0.55, y + r * 0.55);
      g.lineBetween(x - r * 0.55, y + r * 0.55, x + r * 0.55, y - r * 0.55);
      break;
    case 'stripes':
      for (const dy of [-0.45, 0, 0.45]) g.fillRect(x - r * 0.62, y + dy * r - r * 0.11, r * 1.24, r * 0.22);
      break;
    case 'chevron':
      g.beginPath();
      g.moveTo(x - r * 0.3, y - r * 0.6);
      g.lineTo(x + r * 0.35, y);
      g.lineTo(x - r * 0.3, y + r * 0.6);
      g.strokePath();
      break;
  }
}

/** Charcoal or white symbol ink for a colour, per the style guide. */
const WHITE_INK = new Set(['#e0218a', '#052884', '#b90d1b', '#8e654f', '#33313b', '#8a45d9']);
export function symbolInk(hex: string): number {
  return WHITE_INK.has(hex.toLowerCase()) ? 0xffffff : 0x33313b;
}
