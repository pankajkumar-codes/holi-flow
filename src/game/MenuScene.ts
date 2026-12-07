import Phaser from 'phaser';
import { isLevelData } from '../core/levelCheck';
import { LEVELS } from './levels';
import { STRINGS, type Strings } from './strings';
import { load } from './storage';
import * as sfx from './audio';
import { reducedMotion } from './feel';
import { THEME, W, button, hexToInt, text } from './theme';
import { CHAPTERS, LEVELS_PER_CHAPTER } from '../levels/plan';
import { openSettings } from './settingsSheet';
import { showSignedInToast } from './signupSheet';
import type { LevelData } from '../core/types';
import { currentFestival, festivalLevels } from './festivalLevels';
import { dailyLevel, dailyNumber, liveStreak, msUntilNextDaily } from '../core/daily';
import { online } from './api';
import { joinFromLink } from './mohalla';
import { drawStar } from './draw';
import { chestSteps, starTotal } from '../core/stars';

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

/** Bottom bar shared by Home and Album. */
export function navBar(scene: Phaser.Scene, active: 'home' | 'album'): void {
  const t = STRINGS[load().settings.lang];
  const g = scene.add.graphics();
  g.fillStyle(0xffffff, 1).fillRect(0, 1176, W, 104);
  g.fillStyle(THEME.lip, 1).fillRect(0, 1172, W, 4);
  const items: [string, 'home' | 'album' | 'settings', number][] = [[t.home, 'home', 120], [t.album, 'album', 360], [t.settings, 'settings', 600]];
  for (const [label, key, x] of items) {
    const on = key === active;
    const ic = scene.add.graphics();
    ic.lineStyle(4, on ? THEME.accent : THEME.ink, 1);
    if (key === 'home') {
      ic.beginPath().moveTo(x - 16, 1208).lineTo(x, 1194).lineTo(x + 16, 1208).strokePath();
      ic.strokeRect(x - 12, 1206, 24, 18);
    } else if (key === 'album') {
      ic.strokeRoundedRect(x - 16, 1194, 32, 28, 4);
      ic.beginPath().moveTo(x - 12, 1218).lineTo(x - 2, 1206).lineTo(x + 4, 1212).lineTo(x + 8, 1208).lineTo(x + 12, 1218).strokePath();
    } else {
      ic.strokeCircle(x, 1208, 7);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ic.lineBetween(x + Math.cos(a) * 11, 1208 + Math.sin(a) * 11, x + Math.cos(a) * 15, 1208 + Math.sin(a) * 15);
      }
    }
    if (on) g.fillStyle(THEME.accent, 1).fillRoundedRect(x - 24, 1178, 48, 5, 2);
    text(scene, x, 1246, label, 22, on ? THEME.brandDarkHex : THEME.inkHex, '700');
    const z = scene.add.zone(x, 1228, 200, 104).setInteractive({ useHandCursor: true });
    z.on('pointerdown', () => {
      if (key === active) return;
      if (key === 'settings') openSettings(scene, ({ replayTutorial, wiped }) => (replayTutorial ? scene.scene.start('play', { index: 0 }) : wiped ? scene.scene.start('menu') : scene.scene.restart()));
      else scene.scene.start(key === 'home' ? 'menu' : 'album');
    });
  }
}

let firstLaunchHandled = false;

/** Home: Daily Rang card, chapter list, bottom bar. */
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create(): void {
    ensureDot(this);
    const s = load();
    sfx.setSoundEnabled(s.settings.sound);
    const t = STRINGS[s.settings.lang];
    // A brand-new player goes straight into the guided first level.
    if (!firstLaunchHandled) {
      firstLaunchHandled = true;
      const custom = editorLevel();
      if (custom) {
        this.scene.start('play', { custom });
        return;
      }
      // Opened from a mohalla invite link: join, then show today's board.
      void joinFromLink().then((code) => {
        if (code && this.sys.isActive()) this.scene.start('board', { day: dailyNumber(), tab: code });
      });
      if (!Object.keys(s.completed).length && !s.tips.tut1) {
        this.scene.start('play', { index: 0 });
        return;
      }
    }
    this.cameras.main.setBackgroundColor(THEME.bg);

    const deco = this.add.graphics();
    const blobs: [number, number, number, number][] = [[80, 70, 60, 0xff6bcc], [650, 60, 50, 0xffe111], [610, 190, 34, 0x5dc3ff], [60, 200, 28, 0x30ab5f], [380, 30, 22, 0xf1a305], [700, 250, 18, 0xe0218a]];
    for (const [x, y, r, c] of blobs) deco.fillStyle(c, 0.2).fillCircle(x, y, r);
    text(this, W / 2, 110, t.title, 84, THEME.accentHex, '800');
    const fest = currentFestival();
    if (fest) {
      // Festival season: the tagline becomes a pill that opens the pack.
      const pics = festivalLevels(fest.id);
      const left = pics.filter((l) => !s.completed[l.id]).length;
      const label = (left ? t.festivalPill.replace('{n}', `${left}`) : t.festivalPillDone).replace('{f}', fest.name[s.settings.lang]);
      const lt = text(this, W / 2 + 16, 172, label, 24, '#ffffff', '800');
      const pw = lt.width + 76;
      const pg = this.add.graphics();
      pg.fillStyle(THEME.brandDark, 1).fillRoundedRect(W / 2 - pw / 2, 172 - 26 + 4, pw, 52, 26);
      pg.fillStyle(left ? THEME.accent : THEME.soft, 1).fillRoundedRect(W / 2 - pw / 2, 172 - 26, pw, 52, 26);
      // Small star-burst, a festive mark without emoji.
      const cx = W / 2 - pw / 2 + 30;
      pg.fillStyle(0xffe111, 1);
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        pg.fillTriangle(cx, 172, cx + Math.cos(a - 0.25) * 6, 172 + Math.sin(a - 0.25) * 6, cx + Math.cos(a) * 14, 172 + Math.sin(a) * 14);
      }
      lt.setDepth(1);
      this.add.zone(W / 2, 172, pw, 88).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.scene.start('festival', { id: fest.id }));
    } else {
      text(this, W / 2, 172, t.tagline, 26, THEME.softHex, '600');
    }

    // Daily Rang card
    const today = dailyNumber();
    const doneToday = s.daily.results[today] !== undefined;
    const streak = liveStreak(s.daily, today);
    card(this, 40, 214, 640, 230, 0xffffff);
    const hg = this.add.graphics();
    hg.fillStyle(0xfde3f1, 1).fillRoundedRect(40, 214, 640, 52, { tl: 28, tr: 28, bl: 0, br: 0 });
    text(this, 66, 240, `${t.daily} #${today}`, 28, THEME.brandDarkHex, '800').setOrigin(0, 0.5);
    const date = new Date().toLocaleDateString(s.settings.lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
    text(this, 656, 240, date, 24, THEME.softHex, '600').setOrigin(1, 0.5);
    hg.fillStyle(THEME.board, 1).fillRoundedRect(60, 280, 148, 148, 18);
    // The daily picture is generated on demand, only once the card is drawn.
    this.time.delayedCall(30, () => drawThumb(hg, dailyLevel(today), 134, 354, 130, doneToday));
    const flame = this.add.graphics();
    flame.fillStyle(streak > 0 ? 0xf1a305 : 0xd8c7a8, 1).fillCircle(252, 316, 18).fillTriangle(236, 312, 268, 312, 252, 280);
    flame.fillStyle(0xffe111, 1).fillCircle(252, 320, 9);
    text(this, 282, 302, streak > 0 ? t.streak.replace('{n}', `${streak}`) : t.startStreak, streak > 0 ? 30 : 26, THEME.inkHex, '800').setOrigin(0, 0.5);
    text(this, 282, 336, t.tokens.replace('{n}', `${s.daily.tokens}`), 22, THEME.softHex, '600').setOrigin(0, 0.5);
    if (doneToday && online()) {
      // Done today, with a backend: the main button opens today's board.
      const ms = msUntilNextDaily();
      const hh = Math.floor(ms / 3600000);
      const mm = Math.floor((ms % 3600000) / 60000);
      text(this, 500, 336, `✓ ${t.nextIn.replace('{t}', `${hh}:${String(mm).padStart(2, '0')}`)}`, 22, THEME.softHex, '700').setOrigin(0, 0.5);
      button(this, 444, 392, 400, 76, t.board, () => this.scene.start('board', { day: today }), { size: 30 });
    } else if (doneToday) {
      const ms = msUntilNextDaily();
      const hh = Math.floor(ms / 3600000);
      const mm = Math.floor((ms % 3600000) / 60000);
      text(this, 444, 396, `${t.doneToday} ✓  ·  ${t.nextIn.replace('{t}', `${hh}:${String(mm).padStart(2, '0')}`)}`, 24, THEME.softHex, '700');
    } else {
      button(this, 444, 392, 400, 76, t.playToday, () => this.scene.start('play', { daily: today }), { size: 30 });
    }
    if (doneToday && !online()) {
      const z = this.add.zone(360, 330, 640, 230).setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => this.scene.start('play', { daily: today }));
    }

    text(this, 40, 494, t.chapters, 36, THEME.inkHex, '700').setOrigin(0, 0.5);
    const doneTotal = LEVELS.filter((l) => s.completed[l.id]).length;
    text(this, 680, 494, `${doneTotal} / ${LEVELS.length}`, 26, THEME.softHex, '700').setOrigin(1, 0.5);

    CHAPTERS.forEach((ch, i) => {
      const y = 530 + i * 124;
      const first = i * LEVELS_PER_CHAPTER;
      const unlocked = isUnlocked(first);
      const done = LEVELS.slice(first, first + LEVELS_PER_CHAPTER).filter((l) => s.completed[l.id]).length;
      card(this, 40, y, 640, 104, unlocked ? 0xffffff : THEME.cardSunk);
      const g = this.add.graphics();
      g.fillStyle(THEME.board, 1).fillRoundedRect(56, y + 8, 88, 88, 16);
      if (unlocked) drawThumb(g, LEVELS[first], 100, y + 52, 76, done > 0);
      else lockIcon(this, 100, y + 54);
      text(this, 168, y + 36, ch[s.settings.lang], 32, unlocked ? THEME.inkHex : THEME.softHex, '700').setOrigin(0, 0.5);
      text(this, 168, y + 74, `${done} / ${LEVELS_PER_CHAPTER}`, 24, THEME.softHex, '600').setOrigin(0, 0.5);
      if (unlocked && done < LEVELS_PER_CHAPTER) {
        g.fillStyle(THEME.cardSunk, 1).fillRoundedRect(470, y + 38, 180, 28, 14);
        if (done) g.fillStyle(THEME.accent, 1).fillRoundedRect(470, y + 38, Math.max(28, (180 * done) / LEVELS_PER_CHAPTER), 28, 14);
      } else if (done === LEVELS_PER_CHAPTER) {
        g.fillStyle(0x30ab5f, 1).fillCircle(626, y + 52, 24);
        g.lineStyle(5, 0xffffff, 1).beginPath().moveTo(614, y + 52).lineTo(622, y + 60).lineTo(638, y + 44).strokePath();
      }
      const z = this.add.zone(360, y + 52, 640, 104).setInteractive({ useHandCursor: unlocked });
      z.on('pointerdown', () => {
        if (!unlocked) {
          // A locked chapter shakes "no"; with less motion it dims briefly instead.
          if (reducedMotion()) this.tweens.add({ targets: g, alpha: 0.5, duration: 120, yoyo: true });
          else this.tweens.add({ targets: g, x: 6, duration: 40, yoyo: true, repeat: 2 });
          return;
        }
        sfx.tap();
        this.scene.start('chapter', { chapter: i });
      });
    });
    navBar(this, 'home');
    showSignedInToast(this);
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
    const st = starTotal(levels.map((l) => l.id), s.completed);
    drawStar(pbar, 594, 128, 14, true);
    text(this, 614, 128, `${st.got}/${st.max}`, 22, THEME.softHex, '800').setOrigin(0, 0.5);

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
        const got = s.completed[lvl.id].stars ?? 1;
        for (let n = 0; n < 3; n++) drawStar(g, x + 22 + n * 20, y + 20, 9, n < got);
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
    this.chestStrip(1122, chapter, st.got, st.max, STRINGS[s.settings.lang]);
    showSignedInToast(this);
  }

  /** Star chests: a bar of this chapter's stars with a chest at each third. */
  private chestStrip(y: number, chapter: number, got: number, max: number, t: Strings): void {
    const g = card(this, 40, y, 640, 124, 0xfff6c8);
    text(this, 72, y + 30, t.chestTitle, 26, THEME.inkHex, '800').setOrigin(0, 0.5);
    text(this, 648, y + 30, t.chestHint, 19, THEME.softHex, '600').setOrigin(1, 0.5);
    const bx = 72;
    const bw = 520;
    const by = y + 82;
    g.fillStyle(0xffffff, 1).fillRoundedRect(bx, by - 9, bw, 18, 9);
    if (got) g.fillStyle(0xf1a305, 1).fillRoundedRect(bx, by - 9, Math.max(18, (bw * Math.min(got, max)) / max), 18, 9);
    const opened = load().chests[chapter] ?? 0;
    chestSteps(max).forEach((n, i) => {
      const cx = bx + (bw * n) / max;
      drawChest(g, cx, by, i < opened || got >= n);
      text(this, cx, by + 30, `${n}`, 16, THEME.softHex, '800');
    });
  }
}

/** A small chest: closed brown, or open and gold. */
function drawChest(g: Phaser.GameObjects.Graphics, x: number, y: number, open: boolean): void {
  g.fillStyle(open ? 0xf1a305 : 0x8e654f, 1).fillRoundedRect(x - 18, y - 12, 36, 26, 5);
  g.fillStyle(open ? 0xffe111 : 0x6d4c3a, 1).fillRoundedRect(x - 18, open ? y - 24 : y - 18, 36, 10, 4);
  g.fillStyle(open ? 0x5dc3ff : 0xffe111, 1).fillCircle(x, y, 4);
}

/** Play-test from the developer level editor (editor.html opens index.html?editor=1). */
function editorLevel(): LevelData | null {
  try {
    if (!new URLSearchParams(location.search).has('editor')) return null;
    const lvl: unknown = JSON.parse(localStorage.getItem('holiflow.editor.level') ?? 'null');
    // A broken or hand-edited level is ignored: the normal menu opens instead.
    return isLevelData(lvl) ? lvl : null;
  } catch {
    return null;
  }
}
