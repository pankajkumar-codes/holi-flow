import Phaser from 'phaser';
import { STRINGS } from './strings';
import { load } from './storage';
import * as sfx from './audio';
import { THEME, W, text } from './theme';
import { card, drawThumb, ensureDot } from './MenuScene';
import { currentFestival, festivalLevels } from './festivalLevels';
import { FESTIVALS, istDate } from '../core/festivals';
import { levelName } from './levels';

/** A festival season's picture pack. Playable while the season is on. */
export class FestivalScene extends Phaser.Scene {
  constructor() {
    super('festival');
  }

  create(data: { id?: string }): void {
    ensureDot(this);
    const s = load();
    const t = STRINGS[s.settings.lang];
    const fest = FESTIVALS.find((f) => f.id === data.id) ?? currentFestival();
    this.cameras.main.setBackgroundColor(THEME.bg);
    const back = this.add.container(64, 72);
    const bg = this.add.graphics();
    bg.fillStyle(THEME.lip, 1).fillCircle(0, 4, 32);
    bg.fillStyle(0xffffff, 1).fillCircle(0, 0, 32);
    bg.lineStyle(4, THEME.ink, 1).beginPath().moveTo(5, -12).lineTo(-7, 0).lineTo(5, 12).strokePath();
    back.add(bg).setSize(88, 88).setInteractive({ useHandCursor: true });
    back.on('pointerdown', () => this.scene.start('menu'));
    if (!fest) {
      text(this, W / 2, 400, t.festivalOver, 30, THEME.softHex, '600');
      return;
    }
    const { y, m, d } = istDate();
    const live = fest.id === currentFestival()?.id;
    const until = fest.until(y, m, d);
    const date = new Date(Date.UTC(2000, until.m - 1, until.d)).toLocaleDateString(s.settings.lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    text(this, W / 2, 72, t.festivalPack.replace('{f}', fest.name[s.settings.lang]), 40, THEME.inkHex, '700');
    text(this, W / 2, 122, live ? t.festivalUntil.replace('{d}', date) : t.festivalOver, 24, THEME.softHex, '600');

    const levels = festivalLevels(fest.id);
    const cols = 2;
    const tw = 300;
    const th = 300;
    const gap = 24;
    const x0 = W / 2 - (cols * tw + gap) / 2;
    levels.forEach((lvl, k) => {
      const x = x0 + (k % cols) * (tw + gap);
      const yy = 170 + Math.floor(k / cols) * (th + gap);
      const isDone = !!s.completed[lvl.id];
      const g = card(this, x, yy, tw, th, 0xffffff, !isDone && live ? THEME.accent : undefined);
      drawThumb(g, lvl, x + tw / 2, yy + 130, 200, isDone, live || isDone ? 1 : 0.4);
      text(this, x + tw / 2, yy + th - 40, levelName(lvl, s.settings.lang), 26, THEME.inkHex, '700');
      if (isDone) {
        g.fillStyle(0x30ab5f, 1).fillCircle(x + tw - 30, yy + 30, 18);
        g.lineStyle(4, 0xffffff, 1).beginPath().moveTo(x + tw - 39, yy + 30).lineTo(x + tw - 32, yy + 37).lineTo(x + tw - 20, yy + 24).strokePath();
      }
      if (!live) return;
      const z = this.add.zone(x + tw / 2, yy + th / 2, tw, th).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => {
        sfx.tap();
        this.scene.start('play', { festival: fest.id, index: k });
      });
    });
  }
}
