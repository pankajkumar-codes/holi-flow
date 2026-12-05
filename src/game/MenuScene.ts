import Phaser from 'phaser';
import { LEVELS } from './levels';
import { STRINGS } from './strings';
import { load } from './storage';
import * as sfx from './audio';
import { THEME, W, hexToInt, text } from './theme';
import { CHAPTERS, LEVELS_PER_CHAPTER } from '../levels/plan';
import { openSettings } from './settingsSheet';
import type { LevelData } from '../core/types';

/** Draw a level's picture into a box: painted, or a faint silhouette. */
export function drawThumb(g: Phaser.GameObjects.Graphics, lvl: LevelData, cx: number, cy: number, box: number, painted: boolean, alpha = 1): void {
  const cs = Math.max(1, Math.floor(box / Math.max(lvl.width, lvl.height)));
  const tx = Math.round(cx - (lvl.width * cs) / 2);
  const ty = Math.round(cy - (lvl.height * cs) / 2);
  lvl.pixels.forEach((c, p) => {
    if (c < 0) return;
    g.fillStyle(painted ? hexToInt(lvl.palette[c]) : 0xe4dacb, alpha);
    g.fillRect(tx + (p % lvl.width) * cs, ty + Math.floor(p / lvl.width) * cs, cs, cs);
  });
}

export function isUnlocked(i: number): boolean {
  const s = load();
  return i === 0 || !!s.completed[LEVELS[i - 1].id] || !!s.completed[LEVELS[i].id];
}

export function ensureDot(scene: Phaser.Scene): void {
  if (scene.textures.exists('dot')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xffffff, 1).fillCircle(8, 8, 8);
  g.generateTexture('dot', 16, 16);
  g.destroy();
}

export function card(scene: Phaser.Scene, x: number, y: number, w: number, h: number, fill = 0xffffff, stroke?: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(THEME.lip, 1).fillRoundedRect(x, y + 6, w, h, 28);
  g.fillStyle(fill, 1).fillRoundedRect(x, y, w, h, 28);
  if (stroke !== undefined) g.lineStyle(4, stroke, 1).strokeRoundedRect(x, y, w, h, 28);
  return g;
}

export function lockIcon(scene: Phaser.Scene, x: number, y: number): void {
  const g = scene.add.graphics();
  g.lineStyle(4, THEME.soft, 1);
  g.beginPath().arc(x, y - 6, 9, Math.PI, 0).strokePath();
  g.fillStyle(THEME.soft, 1).fillRoundedRect(x - 13, y - 6, 26, 20, 5);
}

/** Home: logo and the chapter list. */
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create(): void {
    ensureDot(this);
    const s = load();
    sfx.setSoundEnabled(s.settings.sound);
    const t = STRINGS[s.settings.lang];
    this.cameras.main.setBackgroundColor(THEME.bg);

    // At most 6 soft powder blobs (style guide §8).
    const deco = this.add.graphics();
    const blobs: [number, number, number, number][] = [[90, 90, 70, 0xff6bcc], [640, 70, 60, 0xffe111], [600, 240, 40, 0x5dc3ff], [70, 260, 34, 0x30ab5f], [380, 40, 26, 0xf1a305], [700, 300, 22, 0xe0218a]];
    for (const [x, y, r, c] of blobs) deco.fillStyle(c, 0.2).fillCircle(x, y, r);
    text(this, W / 2, 150, t.title, 96, THEME.accentHex, '800');
    text(this, W / 2, 222, t.tagline, 28, THEME.softHex, '600');

    const gear = this.add.container(656, 72);
    const gg = this.add.graphics();
    gg.fillStyle(THEME.lip, 1).fillCircle(0, 4, 32);
    gg.fillStyle(0xffffff, 1).fillCircle(0, 0, 32);
    gg.lineStyle(4, THEME.ink, 1).strokeCircle(0, 0, 8);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      gg.lineBetween(Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(a) * 17, Math.sin(a) * 17);
    }
    gear.add(gg).setSize(88, 88).setInteractive({ useHandCursor: true });
    gear.on('pointerdown', () => openSettings(this, ({ replayTutorial }) => (replayTutorial ? this.scene.start('play', { index: 0 }) : this.scene.restart())));

    // Continue button for the next unfinished level.
    const next = LEVELS.findIndex((l) => !s.completed[l.id]);
    const nextIdx = next < 0 ? LEVELS.length - 1 : next;
    card(this, 40, 280, 640, 150, 0xffffff, THEME.accent);
    const ng = this.add.graphics();
    ng.fillStyle(THEME.board, 1).fillRoundedRect(60, 296, 118, 118, 18);
    drawThumb(ng, LEVELS[nextIdx], 119, 355, 100, false);
    text(this, 200, 330, `${t.level} ${nextIdx + 1}`, 26, THEME.softHex, '600').setOrigin(0, 0.5);
    text(this, 200, 372, LEVELS[nextIdx].name, 36, THEME.inkHex, '700').setOrigin(0, 0.5);
    const pg = this.add.graphics();
    pg.fillStyle(THEME.brandDark, 1).fillRoundedRect(500, 331, 150, 72, 36);
    pg.fillStyle(THEME.accent, 1).fillRoundedRect(500, 325, 150, 72, 36);
    text(this, 575, 359, t.play, 32, '#ffffff', '700');
    const cz = this.add.zone(360, 355, 640, 150).setInteractive({ useHandCursor: true });
    cz.on('pointerdown', () => {
      sfx.tap();
      this.scene.start('play', { index: nextIdx });
    });

    text(this, 40, 490, s.settings.lang === 'hi' ? 'अध्याय' : 'Chapters', 40, THEME.inkHex, '700').setOrigin(0, 0.5);
    const doneTotal = LEVELS.filter((l) => s.completed[l.id]).length;
    text(this, 680, 490, `${doneTotal} / ${LEVELS.length}`, 26, THEME.softHex, '700').setOrigin(1, 0.5);

    CHAPTERS.forEach((ch, i) => {
      const y = 540 + i * 128;
      const first = i * LEVELS_PER_CHAPTER;
      const unlocked = isUnlocked(first);
      const done = LEVELS.slice(first, first + LEVELS_PER_CHAPTER).filter((l) => s.completed[l.id]).length;
      card(this, 40, y, 640, 108, unlocked ? 0xffffff : THEME.cardSunk);
      const g = this.add.graphics();
      g.fillStyle(THEME.board, 1).fillRoundedRect(56, y + 10, 88, 88, 16);
      if (unlocked) drawThumb(g, LEVELS[first], 100, y + 54, 76, done > 0);
      else lockIcon(this, 100, y + 56);
      text(this, 168, y + 38, ch[s.settings.lang], 32, unlocked ? THEME.inkHex : THEME.softHex, '700').setOrigin(0, 0.5);
      text(this, 168, y + 76, `${done} / ${LEVELS_PER_CHAPTER}`, 24, THEME.softHex, '600').setOrigin(0, 0.5);
      if (unlocked && done < LEVELS_PER_CHAPTER) {
        g.fillStyle(THEME.cardSunk, 1).fillRoundedRect(470, y + 40, 180, 28, 14);
        if (done) g.fillStyle(THEME.accent, 1).fillRoundedRect(470, y + 40, Math.max(28, (180 * done) / LEVELS_PER_CHAPTER), 28, 14);
      } else if (done === LEVELS_PER_CHAPTER) {
        g.fillStyle(0x30ab5f, 1).fillCircle(626, y + 54, 24);
        g.lineStyle(5, 0xffffff, 1).beginPath().moveTo(614, y + 54).lineTo(622, y + 62).lineTo(638, y + 46).strokePath();
      }
      const z = this.add.zone(360, y + 54, 640, 108).setInteractive({ useHandCursor: unlocked });
      z.on('pointerdown', () => {
        if (!unlocked) {
          this.tweens.add({ targets: g, x: 6, duration: 40, yoyo: true, repeat: 2 });
          return;
        }
        sfx.tap();
        this.scene.start('chapter', { chapter: i });
      });
    });
  }
}

/** One chapter's 20 pictures. */
export class ChapterScene extends Phaser.Scene {
  constructor() {
    super('chapter');
  }

  create(data: { chapter?: number }): void {
    ensureDot(this);
    const chapter = data.chapter ?? 0;
    const s = load();
    const ch = CHAPTERS[chapter];
    this.cameras.main.setBackgroundColor(THEME.bg);
    const back = this.add.container(64, 72);
    const bg = this.add.graphics();
    bg.fillStyle(THEME.lip, 1).fillCircle(0, 4, 32);
    bg.fillStyle(0xffffff, 1).fillCircle(0, 0, 32);
    bg.lineStyle(4, THEME.ink, 1).beginPath().moveTo(5, -12).lineTo(-7, 0).lineTo(5, 12).strokePath();
    back.add(bg).setSize(88, 88).setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => this.scene.start('menu'));

    const first = chapter * LEVELS_PER_CHAPTER;
    const levels = LEVELS.slice(first, first + LEVELS_PER_CHAPTER);
    const done = levels.filter((l) => s.completed[l.id]).length;
    text(this, W / 2, 72, ch[s.settings.lang], 40, THEME.inkHex, '700');
    const pbar = this.add.graphics();
    pbar.fillStyle(THEME.cardSunk, 1).fillRoundedRect(160, 120, 400, 16, 8);
    if (done) pbar.fillStyle(THEME.accent, 1).fillRoundedRect(160, 120, Math.max(16, (400 * done) / levels.length), 16, 8);

    const cols = 4;
    const tw = 152;
    const th = 172;
    const gap = 16;
    const x0 = W / 2 - (cols * tw + (cols - 1) * gap) / 2;
    const nextIdx = levels.findIndex((l) => !s.completed[l.id]);
    levels.forEach((lvl, k) => {
      const i = first + k;
      const x = x0 + (k % cols) * (tw + gap);
      const y = 166 + Math.floor(k / cols) * (th + gap);
      const isDone = !!s.completed[lvl.id];
      const unlocked = isUnlocked(i);
      const cur = k === nextIdx && unlocked;
      const g = card(this, x, y, tw, th, isDone || cur ? 0xffffff : THEME.cardSunk, cur ? THEME.accent : undefined);
      drawThumb(g, lvl, x + tw / 2, y + 70, 112, isDone, unlocked ? 1 : 0.4);
      if (cur) {
        g.fillStyle(THEME.accent, 1).fillRoundedRect(x + 30, y + th - 44, tw - 60, 34, 17);
        text(this, x + tw / 2, y + th - 28, STRINGS[s.settings.lang].play, 22, '#ffffff', '700');
      } else {
        text(this, x + tw / 2, y + th - 24, `${i + 1}`, 24, unlocked ? THEME.inkHex : THEME.softHex, '700');
      }
      if (!unlocked) lockIcon(this, x + tw - 30, y + th - 26);
      if (isDone) {
        g.fillStyle(0x30ab5f, 1).fillCircle(x + tw - 22, y + 22, 16);
        g.lineStyle(4, 0xffffff, 1).beginPath().moveTo(x + tw - 30, y + 22).lineTo(x + tw - 24, y + 28).lineTo(x + tw - 13, y + 17).strokePath();
      }
      const z = this.add.zone(x + tw / 2, y + th / 2, tw, th).setInteractive({ useHandCursor: unlocked });
      z.on('pointerdown', () => {
        if (!unlocked) return;
        sfx.tap();
        this.scene.start('play', { index: i });
      });
    });
  }
}
