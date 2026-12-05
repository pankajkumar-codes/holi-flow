import Phaser from 'phaser';
import type { PaletteColor } from '../core/palette';

/** Draw a colourblind-mode symbol centred at (x, y) with radius r. */
export function drawSymbol(
  g: Phaser.GameObjects.Graphics,
  symbol: PaletteColor['symbol'],
  x: number,
  y: number,
  r: number,
  color: number,
  alpha = 0.9,
): void {
  g.fillStyle(color, alpha);
  g.lineStyle(Math.max(1.5, r * 0.32), color, alpha);
  switch (symbol) {
    case 'dot':
      g.fillCircle(x, y, r * 0.45);
      break;
    case 'ring':
      g.strokeCircle(x, y, r * 0.55);
      break;
    case 'cross':
      g.lineBetween(x - r * 0.6, y - r * 0.6, x + r * 0.6, y + r * 0.6);
      g.lineBetween(x - r * 0.6, y + r * 0.6, x + r * 0.6, y - r * 0.6);
      break;
    case 'plus':
      g.lineBetween(x - r * 0.65, y, x + r * 0.65, y);
      g.lineBetween(x, y - r * 0.65, x, y + r * 0.65);
      break;
    case 'triangle':
      g.fillTriangle(x, y - r * 0.7, x - r * 0.65, y + r * 0.5, x + r * 0.65, y + r * 0.5);
      break;
    case 'square':
      g.fillRect(x - r * 0.5, y - r * 0.5, r, r);
      break;
    case 'diamond':
      g.fillPoints([
        new Phaser.Geom.Point(x, y - r * 0.7),
        new Phaser.Geom.Point(x + r * 0.6, y),
        new Phaser.Geom.Point(x, y + r * 0.7),
        new Phaser.Geom.Point(x - r * 0.6, y),
      ], true);
      break;
    case 'star': {
      const pts: Phaser.Geom.Point[] = [];
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.32 : r * 0.75;
        pts.push(new Phaser.Geom.Point(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
      }
      g.fillPoints(pts, true);
      break;
    }
    case 'bar':
      g.fillRect(x - r * 0.7, y - r * 0.2, r * 1.4, r * 0.4);
      break;
    case 'slash':
      g.lineBetween(x - r * 0.6, y + r * 0.6, x + r * 0.6, y - r * 0.6);
      break;
    case 'chevron':
      g.beginPath();
      g.moveTo(x - r * 0.6, y + r * 0.3);
      g.lineTo(x, y - r * 0.35);
      g.lineTo(x + r * 0.6, y + r * 0.3);
      g.strokePath();
      break;
    case 'hex': {
      const pts: Phaser.Geom.Point[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        pts.push(new Phaser.Geom.Point(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6));
      }
      g.fillPoints(pts, true);
      break;
    }
    case 'half':
      g.slice(x, y, r * 0.6, Math.PI / 2, (3 * Math.PI) / 2, false);
      g.fillPath();
      g.strokeCircle(x, y, r * 0.6);
      break;
    case 'arrow':
      g.fillTriangle(x, y - r * 0.7, x - r * 0.55, y, x + r * 0.55, y);
      g.fillRect(x - r * 0.18, y, r * 0.36, r * 0.65);
      break;
    case 'wave':
      g.beginPath();
      g.moveTo(x - r * 0.7, y);
      for (let i = 1; i <= 8; i++) g.lineTo(x - r * 0.7 + (i * r * 1.4) / 8, y + Math.sin((i / 8) * Math.PI * 2) * r * 0.35);
      g.strokePath();
      break;
  }
}
