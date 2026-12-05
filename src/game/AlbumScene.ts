import Phaser from 'phaser';
import { LEVELS, levelName } from './levels';
import { STRINGS } from './strings';
import { load } from './storage';
import { THEME, W, text } from './theme';
import { CHAPTERS, LEVELS_PER_CHAPTER } from '../levels/plan';
import { card, drawThumb, navBar } from './MenuScene';
import type { LevelData } from '../core/types';

/** Draw a chapter poster (all 20 pictures) to a PNG and download it. */
export function posterPng(chapter: number): string {
  const levels = LEVELS.slice(chapter * LEVELS_PER_CHAPTER, (chapter + 1) * LEVELS_PER_CHAPTER);
  const c = document.createElement('canvas');
  const cols = 4;
  const tile = 300;
  c.width = cols * tile + 120;
  c.height = Math.ceil(levels.length / cols) * tile + 320;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fdf6ec';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#e0218a';
  g.font = '800 96px "Baloo 2", sans-serif';
  g.textAlign = 'center';
  g.fillText('Holi Flow', c.width / 2, 130);
  g.fillStyle = '#33313b';
  g.font = '700 56px "Baloo 2", sans-serif';
  g.fillText(CHAPTERS[chapter].en, c.width / 2, 210);
  levels.forEach((lvl: LevelData, i) => {
    const x = 60 + (i % cols) * tile;
    const y = 260 + Math.floor(i / cols) * tile;
    g.fillStyle = '#ffffff';
    g.fillRect(x + 10, y + 10, tile - 20, tile - 20);
    const cs = Math.floor((tile - 60) / Math.max(lvl.width, lvl.height));
    const ox = x + tile / 2 - (lvl.width * cs) / 2;
    const oy = y + tile / 2 - (lvl.height * cs) / 2;
    lvl.pixels.forEach((col, p) => {
      if (col < 0) return;
      g.fillStyle = lvl.palette[col];
      g.fillRect(ox + (p % lvl.width) * cs, oy + Math.floor(p / lvl.width) * cs, cs, cs);
    });
  });
  return c.toDataURL('image/png');
}

/** Every finished picture, by chapter. */
export class AlbumScene extends Phaser.Scene {
  private scrollY = 0;
  private content!: Phaser.GameObjects.Container;
  private maxScroll = 0;

  constructor() {
    super('album');
  }

  create(): void {
    const s = load();
    const t = STRINGS[s.settings.lang];
    this.cameras.main.setBackgroundColor(THEME.bg);
    this.content = this.add.container(0, 0);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.content.add(o);
      return o;
    };
    let y = 150;
    let any = false;
    CHAPTERS.forEach((ch, ci) => {
      const levels = LEVELS.slice(ci * LEVELS_PER_CHAPTER, (ci + 1) * LEVELS_PER_CHAPTER);
      const done = levels.filter((l) => s.completed[l.id]);
      if (!done.length) return;
      any = true;
      if (done.length === levels.length) {
        add(card(this, 40, y, 640, 96, 0xfff6c8));
        add(text(this, 70, y + 48, `${ch[s.settings.lang]}: ${t.chapterDone}`, 26, THEME.inkHex, '700').setOrigin(0, 0.5));
        const b = add(this.add.graphics());
        b.fillStyle(THEME.accent, 1).fillRoundedRect(500, y + 22, 160, 52, 26);
        add(text(this, 580, y + 47, t.poster, 24, '#ffffff', '700'));
        const z = add(this.add.zone(580, y + 48, 180, 88).setInteractive({ useHandCursor: true }));
        z.on('pointerdown', () => {
          const a = document.createElement('a');
          a.href = posterPng(ci);
          a.download = `holi-flow-${CHAPTERS[ci].id}.png`;
          a.click();
        });
        y += 124;
      }
      add(text(this, 40, y + 20, ch[s.settings.lang], 32, THEME.inkHex, '700').setOrigin(0, 0.5));
      add(text(this, 680, y + 20, `${done.length} / ${levels.length}`, 24, THEME.softHex, '700').setOrigin(1, 0.5));
      y += 54;
      const cols = 3;
      const tw = 200;
      const th = 230;
      levels.forEach((lvl, k) => {
        const x = 40 + (k % cols) * (tw + 20);
        const ty = y + Math.floor(k / cols) * (th + 20);
        const isDone = !!s.completed[lvl.id];
        const g = add(card(this, x, ty, tw, th, isDone ? 0xffffff : THEME.cardSunk));
        if (isDone) {
          drawThumb(g, lvl, x + tw / 2, ty + 94, 150, true);
          add(text(this, x + tw / 2, ty + th - 28, levelName(lvl, s.settings.lang), 22, THEME.inkHex, '700'));
        } else {
          g.lineStyle(3, THEME.trackEdge, 1);
          g.strokeRoundedRect(x + 30, ty + 24, tw - 60, 140, 12);
          add(text(this, x + tw / 2, ty + 94, '?', 40, THEME.softHex, '700'));
        }
      });
      y += Math.ceil(levels.length / cols) * (th + 20) + 30;
    });
    if (!any) add(text(this, W / 2, 400, t.noPictures, 30, THEME.softHex, '600'));
    this.maxScroll = Math.max(0, y - 1150);

    // Fixed header and bottom bar above the scrolling content.
    const hdr = this.add.graphics();
    hdr.fillStyle(THEME.bg, 1).fillRect(0, 0, W, 120);
    text(this, W / 2, 70, t.album, 44, THEME.inkHex, '800');
    navBar(this, 'album');

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown) return;
      this.scroll(p.prevPosition.y - p.position.y);
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => this.scroll(dy));
  }

  private scroll(dy: number): void {
    this.scrollY = Phaser.Math.Clamp(this.scrollY + dy, 0, this.maxScroll);
    this.content.y = -this.scrollY;
  }
}

