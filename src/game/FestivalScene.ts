import Phaser from 'phaser';
import { STRINGS, type Strings } from './strings';
import { load } from './storage';
import * as sfx from './audio';
import { THEME, W, text } from './theme';
import { card, drawThumb, ensureDot, lockIcon } from './MenuScene';
import { currentFestival, festivalLevels, packState, today } from './festivalLevels';
import { festivalDays } from './storage';
import { seasonKey, WEEK_DAYS } from '../core/festivalWeek';
import { online } from './api';
import { fetchFestivalBoard, social } from './mohalla';
import { FESTIVALS } from '../core/festivals';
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
    const { y, m, d } = today();
    const live = fest.id === currentFestival()?.id;
    const until = fest.until(y, m, d);
    const date = new Date(Date.UTC(2000, until.m - 1, until.d)).toLocaleDateString(s.settings.lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    text(this, W / 2, 72, t.festivalPack.replace('{f}', fest.name[s.settings.lang]), 40, THEME.inkHex, '700');
    text(this, W / 2, 122, live ? t.festivalUntil.replace('{d}', date) : t.festivalOver, 24, THEME.softHex, '600');

    const levels = festivalLevels(fest.id);
    const lang = s.settings.lang;
    const days = festivalDays(fest, y, m, d);
    const state = packState(fest, days);
    const short = (on: { m: number; d: number }) => new Date(Date.UTC(2000, on.m - 1, on.d)).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    // Small packs keep two big tiles a row; the Holi pack (13) uses four smaller ones.
    const big = levels.length <= 4;
    const cols = big ? 2 : 4;
    const tw = big ? 300 : 152;
    const th = big ? 300 : 186;
    const gap = big ? 24 : 16;
    const x0 = W / 2 - (cols * tw + (cols - 1) * gap) / 2;
    let top = 170;
    if (live && levels.some((l) => l.reward)) top = this.weekStrip(fest.name[lang], days.length, t) + 24;
    levels.forEach((lvl, k) => {
      const x = x0 + (k % cols) * (tw + gap);
      const yy = top + Math.floor(k / cols) * (th + gap);
      const isDone = !!s.completed[lvl.id];
      const st = state[k];
      const playable = live && (isDone || st.open);
      const g = card(this, x, yy, tw, th, playable || isDone ? 0xffffff : THEME.cardSunk, playable && !isDone ? THEME.accent : undefined);
      const thumbY = yy + (big ? 130 : 78);
      if (playable || isDone) drawThumb(g, lvl, x + tw / 2, thumbY, big ? 200 : 110, isDone, live || isDone ? 1 : 0.4);
      else {
        lockIcon(this, x + tw / 2, thumbY - 8);
        if (live && !st.open) {
          const note = st.reason === 'day' ? t.weekOpen.replace('{d}', short(st.on)) : st.daysLeft === 1 ? t.weekLockedOne : t.weekLocked.replace('{n}', `${st.daysLeft}`);
          text(this, x + tw / 2, thumbY + 34, note, big ? 22 : 18, THEME.softHex, '700').setWordWrapWidth(tw - 20).setAlign('center');
        }
      }
      if (lvl.reward) this.rewardMark(x + 22, yy + 22);
      if (playable || isDone) text(this, x + tw / 2, yy + th - (big ? 40 : 28), levelName(lvl, lang), big ? 26 : 19, THEME.inkHex, '700');
      if (isDone) {
        const cx = x + tw - (big ? 30 : 22);
        const cy = yy + (big ? 30 : 22);
        g.fillStyle(0x30ab5f, 1).fillCircle(cx, cy, big ? 18 : 14);
        g.lineStyle(4, 0xffffff, 1).beginPath().moveTo(cx - 9, cy).lineTo(cx - 2, cy + 7).lineTo(cx + 10, cy - 6).strokePath();
      }
      if (!playable) return;
      const z = this.add.zone(x + tw / 2, yy + th / 2, tw, th).setInteractive({ useHandCursor: true });
      z.setName(`fest-${lvl.id}`);
      z.on('pointerdown', () => {
        sfx.tap();
        this.scene.start('play', { festival: fest.id, index: k });
      });
    });
    const group = social().groups[0];
    if (live && online() && group) this.mohallaCard(top + Math.ceil(levels.length / cols) * (th + gap) + 8, fest.name[lang], seasonKey(fest, y, m, d), group, t);
  }

  /** Mohalla challenge card: the mohalla's pictures this season against its goal, top three names. */
  private mohallaCard(y: number, name: string, season: string, group: string, t: Strings): void {
    const h = 150;
    const g = card(this, 40, y, 640, h, 0xffffff);
    text(this, 72, y + 32, t.mohallaFest.replace('{f}', name), 26, THEME.inkHex, '800').setOrigin(0, 0.5);
    const status = text(this, 648, y + 32, '…', 22, THEME.softHex, '700').setOrigin(1, 0.5);
    const names = text(this, 72, y + 116, '', 20, THEME.softHex, '600').setOrigin(0, 0.5).setWordWrapWidth(576).setAlign('left');
    g.fillStyle(THEME.cardSunk, 1).fillRoundedRect(72, y + 62, 576, 24, 12);
    void fetchFestivalBoard(season, group).then((b) => {
      if (!this.sys.isActive() || !status.active) return;
      if (!b) {
        status.setText(t.mohallaFestOffline);
        return;
      }
      status.setText(t.mohallaFestCount.replace('{n}', `${b.total}`).replace('{g}', `${b.goal}`));
      const f = Math.min(1, b.total / b.goal);
      if (f > 0) g.fillStyle(b.total >= b.goal ? 0x30ab5f : THEME.accent, 1).fillRoundedRect(72, y + 62, Math.max(24, 576 * f), 24, 12);
      names.setText(b.rows.length ? b.rows.slice(0, 3).map((r) => `${r.me ? t.you : r.nickname} ${r.pictures}`).join('   ') : t.mohallaFestEmpty);
    });
  }

  /** "Holi week": seven marks, one per day played this season. Returns the strip's bottom. */
  private weekStrip(name: string, played: number, t: Strings): number {
    const y = 160;
    const g = card(this, 40, y, 640, 120, 0xfff6c8);
    text(this, 72, y + 34, t.weekTitle.replace('{f}', name), 28, THEME.inkHex, '800').setOrigin(0, 0.5);
    text(this, 72, y + 84, t.weekHint.replace('{w}', `${WEEK_DAYS}`), 19, THEME.softHex, '600').setOrigin(0, 0.5).setWordWrapWidth(380).setAlign('left');
    for (let i = 0; i < WEEK_DAYS; i++) {
      const cx = 470 + (i % 4) * 50 + (i >= 4 ? 25 : 0);
      const cy = y + 36 + (i >= 4 ? 48 : 0);
      const on = i < played;
      g.fillStyle(on ? [0xe0218a, 0xf1a305, 0xffe111, 0x30ab5f, 0x5dc3ff, 0x052884, 0x8a45d9][i] : 0xffffff, 1).fillCircle(cx, cy, 18);
      g.lineStyle(3, on ? 0xffffff : THEME.soft, 1).strokeCircle(cx, cy, 18);
    }
    return y + 120;
  }

  /** A gold star on the reward picture's tile. */
  private rewardMark(x: number, y: number): void {
    const g = this.add.graphics().setDepth(2);
    g.fillStyle(0xf1a305, 1);
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 6 : 14;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * r, y + Math.sin(a) * r));
    }
    g.fillPoints(pts, true);
  }
}
