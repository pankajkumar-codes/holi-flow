import type { LevelData } from '../core/types';

/**
 * A square picture to share after a win: the finished pixel picture on the game's cream
 * background, its name, the stars and the game's name. Drawn on a plain canvas so it works
 * the same in every browser, and small enough (about 30-60 KB) for WhatsApp.
 */
/** `stars` is null where a picture earns none (the Daily Rang): the card then shows no stars. */
export function drawShareCard(level: LevelData, title: string, stars: number | null, size = 1080): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const u = size / 1080;
  g.fillStyle = '#fdf6ec';
  g.fillRect(0, 0, size, size);
  // Soft colour blobs in the corners, as on the home screen.
  for (const [x, y, r, col] of [[60, 70, 150, '#ff6bcc'], [1010, 60, 120, '#ffe111'], [40, 1020, 110, '#30ab5f'], [1030, 1010, 140, '#5dc3ff']] as const) {
    g.globalAlpha = 0.22;
    g.fillStyle = col;
    g.beginPath();
    g.arc(x * u, y * u, r * u, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  // White card with the picture.
  const box = 720 * u;
  const bx = (size - box) / 2;
  const by = 150 * u;
  g.fillStyle = '#eadfcc';
  roundRect(g, bx, by + 10 * u, box, box, 48 * u);
  g.fillStyle = '#ffffff';
  roundRect(g, bx, by, box, box, 48 * u);
  const cell = Math.floor((box - 80 * u) / Math.max(level.width, level.height));
  const ox = bx + (box - cell * level.width) / 2;
  const oy = by + (box - cell * level.height) / 2;
  const gap = Math.max(1, Math.round(cell * 0.08));
  level.pixels.forEach((p, i) => {
    if (p < 0) return;
    g.fillStyle = level.palette[p];
    g.fillRect(ox + (i % level.width) * cell, oy + Math.floor(i / level.width) * cell, cell - gap, cell - gap);
  });
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#33313b';
  g.font = `800 ${64 * u}px "Baloo 2", sans-serif`;
  g.fillText(title, size / 2, 84 * u);
  if (stars !== null) for (let i = 0; i < 3; i++) star(g, size / 2 + (i - 1) * 84 * u, 940 * u, 34 * u, i < stars);
  g.fillStyle = '#e0218a';
  g.font = `800 ${52 * u}px "Baloo 2", sans-serif`;
  g.fillText('Holi Flow', size / 2, 1026 * u);
  return c;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fill();
}

function star(g: CanvasRenderingContext2D, x: number, y: number, r: number, on: boolean): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = on ? '#ffe111' : '#eadfcc';
  g.fill();
  if (on) {
    g.strokeStyle = '#f1a305';
    g.lineWidth = r * 0.12;
    g.stroke();
  }
}

/**
 * Shares the card through the phone's share sheet when it can take files (Android Chrome,
 * iOS Safari), else downloads it. Resolves to what happened, for the status line.
 */
/** Turns the card into a PNG file. Done ahead of the tap (see shareFile). */
export async function cardFile(canvas: HTMLCanvasElement, fileName: string): Promise<File | null> {
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
  return blob ? new File([blob], fileName, { type: 'image/png' }) : null;
}

/**
 * Shares a ready file with the system share sheet, or downloads it where there is none.
 * Call it straight from the tap with no await before it: browsers (iOS Safari above all)
 * only open the share sheet while the tap still counts as fresh.
 */
export async function shareFile(file: File, text: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean; share?: (d: { files: File[]; text: string }) => Promise<void> };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      // Closing the sheet is a choice; any other refusal (e.g. NotAllowedError) falls back to a download.
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'saved';
}
