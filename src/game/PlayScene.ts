import Phaser from 'phaser';
import { Game } from '../core/engine';
import type { GameEvent, LevelData, PichkariSpec, Shooter } from '../core/types';
import type { Move } from '../core/solver';
import { paletteKeys } from '../core/levelgen';
import { MASTER_PALETTE } from '../core/palette';
import { spotAt } from '../core/track';
import { LEVELS, levelName } from './levels';
import { STRINGS, type Strings } from './strings';
import { openSignup, showSignedInToast, shouldAskSignup } from './signupSheet';
import { load, markCompleted, markDaily, tipSeen, markTip, spendBalloon, refundBalloon, BALLOON_FROM_LEVEL, type Speed } from './storage';
import { dailyLevel, liveStreak, shareText } from '../core/daily';
import * as sfx from './audio';
import { drawSymbol, symbolInk } from './symbols';
import { H, THEME, W, button, hexToInt, hint, text } from './theme';
import { badge, darken, drawPichkari, drawStar, edgeFor, pichkariSymbolAt, setBadge } from './draw';
import { starsFor } from '../core/stars';
import { cardFile, drawShareCard, shareFile } from './shareCard';
import { Coach, type CoachHost } from './coach';
import { online, submitDaily } from './api';
import { rewindLast } from '../core/rewind';
import { social } from './mohalla';
import { festivalLevels } from './festivalLevels';
import { FESTIVALS } from '../core/festivals';
import { track, type EventName } from './telemetry';
import { platform } from '../platform';
import { openSettings } from './settingsSheet';
import { buzz, reducedMotion, sheetIn } from './feel';
import { PaintFx, paintStyle } from './paintStyles';

const TICK_MS: Record<Speed, number> = { slow: 95, normal: 60, fast: 38 };
/** Extra slow while the guided level is teaching, so the player can watch (QA2-3). */
const TUTORIAL_TICK_MS = 250;

// Layout (logical 720x1280), per team/design/style-guide.md §5.
const BOARD_CY = 520;
const BOARD_SIZE = 540;
const LANE_GAP = 24; // grid edge to lane inner edge
const LANE_W = 64;
const SLOT_Y = 930;
const LEGEND_Y = 1000;

interface ShooterView {
  c: Phaser.GameObjects.Container;
  gun: Phaser.GameObjects.Container;
  /** The pichkari drawing, redrawn when a toli pichkari changes colour. */
  gg: Phaser.GameObjects.Graphics;
  badge: Phaser.GameObjects.Container;
  from: number;
  to: number;
}

export class PlayScene extends Phaser.Scene implements CoachHost {
  levelIndex = 0;
  level!: LevelData;
  game2!: Game;
  keys: string[] = [];
  private cs = 32;
  private gx = 0;
  private gy = 0;
  private ring = 56;
  private cells: Phaser.GameObjects.Rectangle[] = [];
  private symbolLayer!: Phaser.GameObjects.Graphics;
  private chevrons!: Phaser.GameObjects.Graphics;
  private shooters = new Map<number, ShooterView>();
  private laneLayer!: Phaser.GameObjects.Container;
  private slotLayer!: Phaser.GameObjects.Container;
  private acc = 0;
  private pending: number | null = null;
  private ended = false;
  private emitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  /** Festival paint style (lamps, kolam lines, petals) or plain powder. */
  paintFx!: PaintFx;
  private autoplay: Move[] = [];
  private cloudViews = new Map<number, Phaser.GameObjects.Container>();
  private drumViews = new Map<number, Phaser.GameObjects.Graphics>();
  private coach!: Coach;
  private queueY = 1090;
  private legendBox: Phaser.Geom.Rectangle | null = null;
  private chevronPhase = 0;
  private sheetOpen = false;
  private lastTap = new Map<number, number>();
  /** Front card per lane, for keyboard taps. */
  private laneCards: (Phaser.GameObjects.Container | null)[] = [];
  /** Main button on the end sheet (Enter / Space presses it). */
  private endPrimary: (() => void) | null = null;
  private endSecondary: (() => void) | null = null;
  /** Daily Rang number when playing the daily, else 0. */
  private daily = 0;
  /** Every deploy, for server-side replay of Daily results. */
  private moveLog: Move[] = [];
  /** True when this attempt was resumed with Undo. */
  private undone = false;
  /** After Undo the track waits for the player's next tap, so they can think. */
  held = false;
  /** Water balloon: armed means the next tap on the picture throws it. */
  balloonArmed = false;
  private aimToast?: () => void;
  private earnedBalloon = false;
  /** Most pichkaris on the track at once this attempt (for the track-space star). */
  private maxOnTrack = 0;
  private starRun: ReturnType<typeof starsFor> | null = null;
  private balloonBtn: Phaser.GameObjects.Container | null = null;
  /** A level from the developer editor: no progress is saved and there is no "next". */
  private custom: LevelData | null = null;
  /** Festival pack being played, and the picture's place in it. */
  private festival: string | null = null;
  private festivalIndex = 0;

  constructor() {
    super('play');
  }

  /** Analytics, except for editor play-tests: those are a developer's levels, not players'. */
  private log(event: EventName, props?: Record<string, string | number | boolean>): void {
    if (!this.custom) track(event, props);
  }

  init(data: { index?: number; daily?: number; festival?: string; custom?: LevelData; undo?: Move[]; relax?: boolean }): void {
    this.daily = data.daily ?? 0;
    this.custom = data.custom ?? null;
    this.festival = data.festival ?? null;
    this.festivalIndex = data.index ?? 0;
    // The daily, festival and editor levels count as late levels for coaching purposes.
    this.levelIndex = this.daily || this.custom || this.festival ? 999 : data.index ?? 0;
    this.level = this.custom ?? (this.festival ? festivalLevels(this.festival)[this.festivalIndex] : this.daily ? dailyLevel(this.daily) : LEVELS[this.levelIndex]);
    // Undo keeps the rules this attempt started with, even if Relax was switched since.
    const relax = data.undo ? !!data.relax : load().settings.relax;
    this.game2 = new Game(this.level, { relax });
    this.moveLog = [];
    this.undone = false;
    this.held = false;
    if (data.undo?.length) {
      // Undo last pichkari: pick up from the moment before the last deploy.
      try {
        const r = rewindLast(this.level, data.undo, { relax });
        if (r) {
          this.game2 = r.game;
          this.moveLog = r.moves;
          this.undone = true;
          this.held = true;
        }
      } catch {
        // Log did not fit (should not happen): fall back to a fresh start, and say so.
        this.log('undo_failed', { level: this.level.id, deploys: data.undo.length });
      }
    }
    this.keys = paletteKeys(this.level);
    this.shooters.clear();
    this.cells = [];
    this.acc = 0;
    this.pending = null;
    this.ended = false;
    this.autoplay = [];
    this.testTickMs = 0;
    this.endShown = false;
    this.cloudViews.clear();
    this.drumViews.clear();
    this.legendBox = null;
    this.sheetOpen = false;
    this.laneCards = [];
    this.endPrimary = null;
    this.endSecondary = null;
    this.balloonArmed = false;
    this.balloonBtn = null;
    this.earnedBalloon = false;
    this.maxOnTrack = 0;
    this.starRun = null;
  }

  get t(): Strings {
    return STRINGS[load().settings.lang];
  }

  get sceneRef(): Phaser.Scene {
    return this;
  }

  /** Test-only: run game ticks this many ms apart, so tests don't depend on runner speed. */
  private testTickMs = 0;
  /** True once the win/lose sheet is on screen (tests wait on this, not on a fixed delay). */
  endShown = false;

  /** Test hook: replay a solver move list through the real UI path. */
  startAutoplay(moves: Move[], opts: { tickMs?: number } = {}): void {
    this.testTickMs = opts.tickMs ?? 0;
    // Tests drive the game directly, so switch off every coaching pause.
    for (const id of ['tut1', 'c9', 'block', 'full', 'last', 'stuck', 'jodi', 'cloud', 'toli', 'drum', 'taps3', 'balloon']) markTip(id);
    this.coach.paused = false;
    this.autoplay = [...moves];
  }

  create(): void {
    this.cameras.main.setBackgroundColor(THEME.bg);
    this.layoutBoard();
    this.drawTopBar();
    showSignedInToast(this);
    this.slotLayer = this.add.container(0, 0);
    this.drawMixLegend();
    this.queueY = this.legendBox ? 1110 : 1080;
    this.laneLayer = this.add.container(0, 0);
    this.emitter = this.add.particles(0, 0, 'dot', {
      speed: { min: 40, max: 140 },
      lifespan: { min: 160, max: 260 },
      scale: { start: 0.6, end: 0 },
      alpha: { start: 1, end: 0 },
      emitting: false,
    });
    this.emitter.setDepth(20);
    this.paintFx = new PaintFx(this, paintStyle(this.level), 20);
    // After an Undo the scene restarts with pixels already painted: give them their marks too.
    this.game2.painted.forEach((p, i) => p && this.paintFx.mark(this.cells[i].x, this.cells[i].y, this.cs));
    this.renderSlots();
    this.renderLanes();
    this.syncShootersIfNew();
    this.coach = new Coach(this);
    this.maxOnTrack = this.game2.track.length;
    if (this.undone) {
      this.toast(this.t.undoneToast);
      // Any tap on the board or queue carries on; the top-bar buttons do not.
      const release = (p: Phaser.Input.Pointer) => {
        if (p.worldY < 140) return;
        this.held = false;
        this.input.off('pointerdown', release);
      };
      this.input.on('pointerdown', release);
    }
    else this.coach.onStart();
    this.bindKeys();
    if (!this.undone) this.log('level_start', { level: this.daily ? `daily-${this.daily}` : this.level.id });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      // The top bar (where the balloon button itself sits) never throws or cancels.
      if (this.balloonArmed && !this.ended && p.worldY > 140) this.throwBalloon(p.worldX, p.worldY);
    });
    platform().gameplayStart();
    this.events.once('shutdown', () => {
      if (!this.ended) this.log('level_quit', { level: this.level.id, painted: this.cells.length - this.game2.remaining });
      platform().gameplayStop();
    });
    this.cameras.main.fadeIn(160, 253, 246, 236);
  }

  // ---------- keyboard ----------

  /** True on a device with a real keyboard and no touch screen: show key labels. */
  private get keyHints(): boolean {
    return !this.sys.game.device.input.touch;
  }

  /**
   * Desktop and accessibility: 1-9 send the front pichkari of that lane, Space/Enter
   * continues a tip or presses the main end-sheet button, R tries again, H shows a hint,
   * Esc goes back.
   */
  private bindKeys(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.on('keydown', (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.sheetOpen) return;
      const k = e.key;
      if (k >= '1' && k <= '9') {
        const lane = Number(k) - 1;
        const card = this.laneCards[lane];
        if (card && !this.ended) this.onLaneTap(lane, card);
        return;
      }
      if (k === ' ' || k === 'Enter') {
        e.preventDefault();
        if (this.endShown) this.pressEnd('primary');
        else this.coach.keyContinue();
        return;
      }
      if ((k === 'r' || k === 'R') && this.endShown) this.pressEnd('secondary');
      else if ((k === 'h' || k === 'H') && !this.ended) this.coach.showHand();
      else if (k === 'Escape') this.leave();
    });
  }

  /** Each end-sheet key works once, so a held or repeated key can't skip two levels. */
  private pressEnd(which: 'primary' | 'secondary'): void {
    const f = which === 'primary' ? this.endPrimary : this.endSecondary;
    this.endPrimary = this.endSecondary = null;
    f?.();
  }

  // ---------- CoachHost ----------

  boardRect(): Phaser.Geom.Rectangle {
    const pad = this.ring + LANE_W / 2;
    return new Phaser.Geom.Rectangle(this.gx - pad, this.gy - pad, this.level.width * this.cs + pad * 2, this.level.height * this.cs + pad * 2);
  }

  laneRect(lane: number): Phaser.Geom.Rectangle | null {
    if (!this.game2.lanes[lane]?.length) return null;
    const { cx, w } = this.laneGeom(lane);
    return new Phaser.Geom.Rectangle(cx - w / 2, this.queueY - 85, w, 170);
  }

  slotRect(): Phaser.Geom.Rectangle {
    const b = this.slotBounds;
    return new Phaser.Geom.Rectangle(b.x, SLOT_Y - 36, b.w, 72);
  }

  legendRect(): Phaser.Geom.Rectangle | null {
    return this.legendBox;
  }

  cellRect(cell: number): Phaser.Geom.Rectangle {
    const r = this.cells[cell];
    return new Phaser.Geom.Rectangle(r.x - this.cs / 2, r.y - this.cs / 2, this.cs, this.cs);
  }

  balloonRect(): Phaser.Geom.Rectangle | null {
    return this.balloonBtn ? new Phaser.Geom.Rectangle(152 - 40, 72 - 40, 80, 80) : null;
  }

  shooterRect(uid: number): Phaser.Geom.Rectangle | null {
    const v = this.shooters.get(uid);
    if (!v) return null;
    return new Phaser.Geom.Rectangle(v.c.x - 50, v.c.y - 50, 100, 100);
  }

  trackPoint(pos: number): { x: number; y: number } {
    return this.posXY(pos);
  }

  bestLane(): number {
    let best = -1;
    let bestN = -1;
    this.game2.lanes.forEach((lane, i) => {
      if (!lane[0]) return;
      let n = 0;
      for (let p = 0; p < this.game2.perimeter; p++) if (this.game2.targetFor(p, lane[0].color) >= 0) n++;
      if (n > bestN) {
        bestN = n;
        best = i;
      }
    });
    return Math.max(0, best);
  }

  pulseHints(): void {
    // Less motion: the unpainted squares dim once together instead of a growing wave.
    const still = reducedMotion();
    this.cells.forEach((r, i) => {
      if (this.level.pixels[i] < 0 || this.game2.painted[i]) return;
      if (still) this.tweens.add({ targets: r, alpha: 0.45, duration: 220, yoyo: true });
      else this.tweens.add({ targets: r, scale: 1.18, duration: 220, yoyo: true, delay: (i % this.level.width) * 25 });
    });
  }

  // ---------- board ----------

  private layoutBoard(): void {
    const { width, height } = this.level;
    // Leave room for the lane around the grid inside the board box.
    const room = BOARD_SIZE - 2 * (LANE_GAP + LANE_W);
    this.cs = Math.floor(Math.min(56, room / Math.max(width, height)));
    this.ring = LANE_GAP + LANE_W / 2;
    const gw = width * this.cs;
    const gh = height * this.cs;
    this.gx = Math.round(W / 2 - gw / 2);
    this.gy = Math.round(BOARD_CY - gh / 2);

    // Track lane: edge colour, fill, then chevrons drawn per frame.
    const tg = this.add.graphics();
    const x = this.gx - LANE_GAP - LANE_W;
    const y = this.gy - LANE_GAP - LANE_W;
    const w = gw + 2 * (LANE_GAP + LANE_W);
    const h = gh + 2 * (LANE_GAP + LANE_W);
    const rad = Math.min(96, w / 4, h / 4);
    tg.fillStyle(THEME.trackEdge, 1).fillRoundedRect(x - 4, y - 4, w + 8, h + 8, rad + 4);
    tg.fillStyle(THEME.track, 1).fillRoundedRect(x, y, w, h, rad);
    const ix = this.gx - LANE_GAP;
    const iy = this.gy - LANE_GAP;
    const irad = Math.max(12, rad - LANE_W);
    tg.fillStyle(THEME.trackEdge, 1).fillRoundedRect(ix - 4, iy - 4, gw + 2 * LANE_GAP + 8, gh + 2 * LANE_GAP + 8, irad + 4);
    tg.fillStyle(THEME.board, 1).fillRoundedRect(ix, iy, gw + 2 * LANE_GAP, gh + 2 * LANE_GAP, irad);
    this.chevrons = this.add.graphics();

    const gap = this.cs >= 20 ? 2 : 1;
    this.level.pixels.forEach((c, i) => {
      const cx = this.gx + (i % width) * this.cs + this.cs / 2;
      const cy = this.gy + Math.floor(i / width) * this.cs + this.cs / 2;
      const rect = this.add.rectangle(cx, cy, this.cs - gap, this.cs - gap, THEME.board);
      if (c >= 0) {
        // A rain drum shows the colour it needs next (its base coat first).
        const hex = this.level.palette[this.game2.painted[i] ? c : this.game2.wantAt(i)];
        if (this.game2.painted[i]) {
          rect.setFillStyle(hexToInt(hex));
          rect.setStrokeStyle(2, edgeFor(hex), 1);
        } else {
          rect.setFillStyle(hint(hex, 0.3));
          rect.setStrokeStyle(2, edgeFor(hex), 0.8);
          // A drum that already has its base coat (e.g. after Undo) shows the base solid.
          const base = this.level.drums?.find((d) => d.cell === i);
          if (base && !this.game2.needsBase[i]) rect.setFillStyle(hexToInt(this.level.palette[base.base]));
        }
      }
      this.cells.push(rect);
    });
    // Colour-blind symbols stay on top of every paint mark (the kolam lines sit at depth 1).
    this.symbolLayer = this.add.graphics().setDepth(2);
    this.drawSymbols();
    this.drawDrums();
    this.drawClouds();
  }

  /** Symbols switched on or off mid-level: redraw them in place, the level carries on. */
  redrawSymbols(): void {
    this.drawSymbols();
    this.renderLanes();
    this.renderSlots();
  }

  private drawSymbols(): void {
    this.symbolLayer.clear();
    if (!load().settings.symbols) return;
    this.level.pixels.forEach((c, i) => {
      if (c < 0) return;
      const painted = !!this.game2.painted[i];
      // An unpainted rain drum shows the colour it needs next (its base coat first).
      const want = painted ? c : this.game2.wantAt(i);
      const hex = this.level.palette[want];
      const sym = MASTER_PALETTE[this.keys[want]].symbol;
      drawSymbol(this.symbolLayer, sym, this.cells[i].x, this.cells[i].y, this.cs * 0.3, painted ? symbolInk(hex) : hexToInt(hex), painted ? 0.9 : 0.6);
    });
  }

  /**
   * Rain drums: a double white frame (two coats) and a dot of the final colour. After the
   * base coat the cell fills with the base colour and the dot stays until the final coat.
   */
  private drawDrums(): void {
    for (const d of this.level.drums ?? []) {
      if (this.game2.painted[d.cell]) continue;
      const r = this.cells[d.cell];
      const cs = this.cs;
      const g = this.add.graphics().setDepth(4);
      g.lineStyle(Math.max(1.5, cs * 0.07), 0xffffff, 0.95).strokeRect(r.x - cs * 0.36, r.y - cs * 0.36, cs * 0.72, cs * 0.72);
      g.lineStyle(Math.max(1, cs * 0.05), THEME.ink, 0.55).strokeRect(r.x - cs * 0.26, r.y - cs * 0.26, cs * 0.52, cs * 0.52);
      const finHex = this.level.palette[this.level.pixels[d.cell]];
      const fin = hexToInt(finHex);
      // Dark edge (not white) so light final colours like rice-white still show.
      g.fillStyle(edgeFor(finHex), 1).fillCircle(r.x + cs * 0.24, r.y - cs * 0.24, cs * 0.17);
      g.fillStyle(fin, 1).fillCircle(r.x + cs * 0.24, r.y - cs * 0.24, cs * 0.12);
      this.drumViews.set(d.cell, g);
    }
  }

  private drawClouds(): void {
    for (const cell of this.level.clouds ?? []) {
      if (!this.game2.clouded[cell]) continue;
      const r = this.cells[cell];
      const g = this.add.graphics();
      const cs = this.cs;
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(-cs * 0.2, cs * 0.06, cs * 0.4);
      g.fillCircle(cs * 0.22, cs * 0.08, cs * 0.36);
      g.fillCircle(0, -cs * 0.16, cs * 0.38);
      g.fillStyle(0xff6bcc, 0.35);
      for (const [dx, dy] of [[-0.2, 0.1], [0.15, -0.1], [0.25, 0.2]]) g.fillCircle(cs * dx, cs * dy, cs * 0.06);
      this.cloudViews.set(cell, this.add.container(r.x, r.y, [g]).setDepth(5));
    }
  }

  private drawMixLegend(): void {
    const mixes = [...(this.level.mixes ?? []), ...(this.level.jodi ?? [])];
    if (!mixes.length) return;
    const chipW = 210;
    const gap = 16;
    const total = mixes.length * chipW + (mixes.length - 1) * gap;
    const x0 = W / 2 - total / 2;
    const g = this.add.graphics();
    mixes.forEach((m, i) => {
      const x = x0 + i * (chipW + gap);
      g.fillStyle(THEME.lip, 1).fillRoundedRect(x, LEGEND_Y - 28 + 4, chipW, 56, 24);
      g.fillStyle(0xffffff, 1).fillRoundedRect(x, LEGEND_Y - 28, chipW, 56, 24);
      const dot = (cx: number, c: number) => {
        const hex = this.level.palette[c];
        g.fillStyle(hexToInt(hex), 1).fillCircle(cx, LEGEND_Y, 16);
        g.lineStyle(2, darken(hexToInt(hex), 0.2), 1).strokeCircle(cx, LEGEND_Y, 16);
        if (load().settings.symbols) drawSymbol(g, MASTER_PALETTE[this.keys[c]].symbol, cx, LEGEND_Y, 9, symbolInk(hex), 1);
      };
      dot(x + 34, m.a);
      dot(x + 94, m.b);
      dot(x + 176, m.result);
      text(this, x + 64, LEGEND_Y - 2, '+', 28, THEME.softHex, '700');
      text(this, x + 135, LEGEND_Y - 2, '=', 28, THEME.softHex, '700');
    });
    this.legendBox = new Phaser.Geom.Rectangle(x0, LEGEND_Y - 28, total, 56);
  }

  /** Screen point for a track position (centre of the lane). */
  private posXY(pos: number): { x: number; y: number } {
    const { width, height } = this.level;
    const s = spotAt(pos, width, height);
    const gw = width * this.cs;
    const gh = height * this.cs;
    switch (s.side) {
      case 'top':
        return { x: this.gx + (s.index + 0.5) * this.cs, y: this.gy - this.ring };
      case 'right':
        return { x: this.gx + gw + this.ring, y: this.gy + (s.index + 0.5) * this.cs };
      case 'bottom':
        return { x: this.gx + (s.index + 0.5) * this.cs, y: this.gy + gh + this.ring };
      case 'left':
        return { x: this.gx - this.ring, y: this.gy + (s.index + 0.5) * this.cs };
    }
  }

  private posAngle(pos: number): number {
    const side = spotAt(pos, this.level.width, this.level.height).side;
    return { top: Math.PI / 2, right: Math.PI, bottom: -Math.PI / 2, left: 0 }[side];
  }

  /** Chevrons every ~96 px, drifting clockwise at track speed. */
  private drawChevrons(delta: number, tickMs: number): void {
    const P = this.game2.perimeter;
    const every = Math.max(2, Math.round(96 / this.cs));
    if (!this.coach.paused && !this.ended) this.chevronPhase = (this.chevronPhase + delta / tickMs) % every;
    const g = this.chevrons;
    g.clear();
    g.lineStyle(4, THEME.trackEdge, 1);
    for (let k = 0; k < P; k += every) {
      const f = (k + this.chevronPhase) % P;
      const p0 = Math.floor(f);
      const a = this.posXY(p0);
      const b = this.posXY((p0 + 1) % P);
      const frac = f - p0;
      // Skip the corner jump between sides.
      if (Math.abs(a.x - b.x) > this.cs * 1.5 || Math.abs(a.y - b.y) > this.cs * 1.5) continue;
      const x = a.x + (b.x - a.x) * frac;
      const y = a.y + (b.y - a.y) * frac;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const s = 9;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const pt = (dx: number, dy: number) => ({ x: x + dx * c - dy * sn, y: y + dx * sn + dy * c });
      const p1 = pt(-s * 0.6, -s);
      const p2 = pt(s * 0.6, 0);
      const p3 = pt(-s * 0.6, s);
      g.beginPath();
      g.moveTo(p1.x, p1.y);
      g.lineTo(p2.x, p2.y);
      g.lineTo(p3.x, p3.y);
      g.strokePath();
    }
  }

  // ---------- top bar ----------

  private iconButton(x: number, y: number, kind: 'back' | 'hint' | 'gear', onTap: () => void): void {
    const g = this.add.graphics();
    g.fillStyle(THEME.lip, 1).fillCircle(0, 4, 32);
    g.fillStyle(0xffffff, 1).fillCircle(0, 0, 32);
    g.lineStyle(4, THEME.ink, 1);
    if (kind === 'back') {
      g.beginPath();
      g.moveTo(5, -12);
      g.lineTo(-7, 0);
      g.lineTo(5, 12);
      g.strokePath();
    } else if (kind === 'hint') {
      g.strokeCircle(0, -5, 11);
      g.lineBetween(-5, 9, 5, 9);
      g.lineBetween(-4, 14, 4, 14);
    } else {
      g.strokeCircle(0, 0, 8);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        g.lineBetween(Math.cos(a) * 12, Math.sin(a) * 12, Math.cos(a) * 17, Math.sin(a) * 17);
      }
    }
    const c = this.add.container(x, y, [g]).setSize(88, 88).setInteractive({ useHandCursor: true });
    c.on('pointerdown', () => {
      this.tweens.add({ targets: c, y: y + 3, duration: 60, yoyo: true });
      onTap();
    });
  }

  private drawTopBar(): void {
    this.iconButton(64, 72, 'back', () => this.leave());
    if (this.daily) {
      text(this, W / 2, 52, this.t.dailySub, 22, THEME.softHex, '600');
      text(this, W / 2, 92, `${this.t.daily} #${this.daily}`, 38, THEME.inkHex, '700');
    } else {
      const fest = this.festival ? FESTIVALS.find((f) => f.id === this.festival) : null;
      text(this, W / 2, 52, this.custom ? 'Editor play-test' : fest ? fest.name[load().settings.lang] : `${this.t.level} ${this.levelIndex + 1}`, 24, THEME.softHex, '600');
      text(this, W / 2, 92, this.custom ? this.level.name : levelName(this.level, load().settings.lang), 38, THEME.inkHex, '700');
    }
    if (this.balloonsAllowed) this.drawBalloonButton();
    this.iconButton(568, 72, 'hint', () => {
      this.log('hint_used', { level: this.level.id });
      this.coach.showHand();
    });
    this.iconButton(656, 72, 'gear', () => {
      if (this.sheetOpen) return;
      this.sheetOpen = true;
      openSettings(this, ({ replayTutorial, redraw, symbols, wiped }) => {
        this.sheetOpen = false;
        if (wiped) this.scene.start('menu');
        else if (replayTutorial) this.scene.restart({ index: 0 });
        else if (redraw) this.restartSame();
        else if (symbols) this.redrawSymbols();
        // Speed and sound apply live; the level carries on.
      });
    });
  }

  // ---------- water balloon ----------

  /** Balloons are for normal levels after the basics; never on the Daily (fair leaderboard). */
  private get balloonsAllowed(): boolean {
    return !this.daily && !this.custom && this.levelIndex >= BALLOON_FROM_LEVEL;
  }

  private drawBalloonButton(): void {
    this.balloonBtn?.destroy();
    const n = load().balloons;
    const x = 152;
    const y = 72;
    const g = this.add.graphics();
    g.fillStyle(THEME.lip, 1).fillCircle(0, 4, 32);
    g.fillStyle(this.balloonArmed ? 0xffe3f1 : 0xffffff, 1).fillCircle(0, 0, 32);
    if (this.balloonArmed) g.lineStyle(4, THEME.accent, 1).strokeCircle(0, 0, 32);
    // Balloon: round body, small knot, curly string, shine.
    const col = n > 0 ? THEME.accent : THEME.trackEdge;
    g.fillStyle(col, 1).fillEllipse(0, -4, 26, 30);
    g.fillTriangle(-4, 13, 4, 13, 0, 8);
    g.lineStyle(2, THEME.ink, 0.7).beginPath();
    g.moveTo(0, 13);
    g.lineTo(-3, 18);
    g.lineTo(2, 22);
    g.strokePath();
    g.fillStyle(0xffffff, 0.7).fillEllipse(-5, -10, 6, 9);
    const b = badge(this, 22, -22, n, 30);
    const c = this.add.container(x, y, [g, b]).setSize(88, 88).setInteractive({ useHandCursor: true }).setDepth(25);
    c.on('pointerdown', () => {
      this.tweens.add({ targets: c, y: y + 3, duration: 60, yoyo: true });
      this.toggleBalloon();
    });
    this.balloonBtn = c;
  }

  private toggleBalloon(): void {
    if (this.ended || this.sheetOpen || this.coach.paused) return;
    if (load().balloons <= 0) {
      this.toast(this.t.balloonNone);
      return;
    }
    this.balloonArmed = !this.balloonArmed;
    if (this.balloonArmed) this.aimToast = this.toast(this.t.balloonAim);
    else this.clearAimToast();
    this.drawBalloonButton();
  }

  /** The picture cell under a screen point, or -1. */
  private cellAt(x: number, y: number): number {
    const cx = Math.floor((x - this.gx) / this.cs);
    const cy = Math.floor((y - this.gy) / this.cs);
    if (cx < 0 || cy < 0 || cx >= this.level.width || cy >= this.level.height) return -1;
    return cy * this.level.width + cx;
  }

  /** Throw the armed balloon at the tapped cell. Returns true if the tap was used. */
  private throwBalloon(x: number, y: number): boolean {
    if (!this.balloonArmed) return false;
    const cell = this.cellAt(x, y);
    const cells = cell >= 0 ? this.game2.balloonCells(cell) : [];
    if (!cells.length) {
      // Missed the picture (or a painted pixel): put the balloon away again. An uncoated rain
      // drum looks paintable, so say why nothing happened (the balloon is not spent).
      this.clearAimToast();
      if (cell >= 0 && this.game2.needsBase[cell]) this.toast(this.t.balloonDrum);
      this.balloonArmed = false;
      this.drawBalloonButton();
      return cell >= 0;
    }
    if (!spendBalloon()) return false;
    this.balloonArmed = false;
    this.clearAimToast();
    // Logged with the taps so Undo can replay (or take back) the throw.
    this.moveLog.push({ tick: this.game2.tick, lane: -1, cell });
    this.log('balloon_used', { level: this.level.id, cells: cells.length });
    this.handleEvents(this.game2.balloon(cell));
    this.renderLanes();
    this.renderSlots();
    this.drawBalloonButton();
    return true;
  }

  /** Splash a balloon's cells from its centre. */
  private burstBalloon(center: number, cells: number[], color: number): void {
    const hex = this.level.palette[color];
    const col = hexToInt(hex);
    const c = this.cells[center];
    sfx.splash(0.7);
    const ring = this.add.circle(c.x, c.y, this.cs * 0.5, col, 0.35).setDepth(15);
    this.tweens.add({ targets: ring, scale: 3.4, alpha: 0, duration: 260, ease: 'Quad.Out', onComplete: () => ring.destroy() });
    for (const i of cells) {
      const r = this.cells[i];
      r.setFillStyle(col);
      r.setStrokeStyle(2, edgeFor(hex), 1);
      r.setScale(0.6);
      this.tweens.add({ targets: r, scale: 1, duration: 240, ease: 'Back.Out' });
      this.emitter.setParticleTint(col);
      this.emitter.explode(5, r.x, r.y);
    }
    if (load().settings.symbols) this.drawSymbols();
    // Shot badges on the track may have dropped.
    for (const s of this.game2.track) {
      const v = this.shooters.get(s.uid);
      if (v) setBadge(v.badge, s.shots);
    }
  }

  // ---------- slot bar ----------

  private slotBounds = { x: 0, w: 0 };

  private renderSlots(): void {
    this.slotLayer.removeAll(true);
    const g = this.game2;
    if (g.relax) {
      this.slotBounds = { x: W / 2 - 150, w: 300 };
      this.slotLayer.add(text(this, W / 2, SLOT_Y, this.t.relax, 26, THEME.softHex, '700'));
      return;
    }
    const n = g.slots;
    const used = g.track.length;
    const r = 26;
    const step = 64;
    const label = text(this, 0, SLOT_Y, this.t.trackSpaces, 26, THEME.softHex, '700').setOrigin(0, 0.5);
    const count = text(this, 0, SLOT_Y, `${used}/${n}`, 28, THEME.inkHex, '800').setOrigin(0, 0.5);
    const total = label.width + 24 + n * step - (step - 2 * r) + 24 + count.width;
    const x0 = W / 2 - total / 2;
    label.setX(x0);
    const sx = x0 + label.width + 24 + r;
    const gr = this.add.graphics();
    const full = used >= n;
    for (let i = 0; i < n; i++) {
      const cx = sx + i * step;
      const s = g.track[i];
      if (s) {
        const hex = this.level.palette[s.color];
        if (s.toli) {
          // Toli: one wedge per colour, so it reads as a group pichkari.
          const n = s.toli.length;
          s.toli.forEach((c, k) => {
            const a0 = -Math.PI / 2 + (k * 2 * Math.PI) / n;
            gr.fillStyle(hexToInt(this.level.palette[c]), 1).slice(cx, SLOT_Y, r, a0, a0 + (2 * Math.PI) / n, false).fillPath();
          });
        } else gr.fillStyle(hexToInt(hex), 1).fillCircle(cx, SLOT_Y, r);
        gr.lineStyle(3, full ? THEME.warn : darken(hexToInt(hex), 0.2), 1).strokeCircle(cx, SLOT_Y, r);
        if (load().settings.symbols && !s.toli) drawSymbol(gr, MASTER_PALETTE[this.keys[s.color]].symbol, cx, SLOT_Y, 13, symbolInk(hex), 1);
      } else {
        // dashed empty socket
        gr.lineStyle(3, THEME.trackEdge, 1);
        for (let a = 0; a < 16; a += 2) gr.beginPath().arc(cx, SLOT_Y, r - 2, (a / 16) * Math.PI * 2, ((a + 1) / 16) * Math.PI * 2).strokePath();
      }
    }
    count.setX(sx + (n - 1) * step + r + 24);
    if (full) count.setColor('#b97800');
    this.slotLayer.add([label, gr, count]);
    this.slotBounds = { x: x0 - 12, w: total + 24 };
  }

  // ---------- queue ----------

  private laneGeom(lane: number): { cx: number; w: number } {
    const n = this.level.lanes.length;
    const w = n >= 4 ? 150 : 170;
    const gap = n >= 4 ? 14 : 30;
    const total = n * w + (n - 1) * gap;
    return { cx: W / 2 - total / 2 + lane * (w + gap) + w / 2, w };
  }

  private renderLanes(): void {
    this.laneLayer.removeAll(true);
    this.laneCards = [];
    const lanes = this.game2.lanes;
    const y = this.queueY;
    for (let li = 0; li < this.level.lanes.length; li++) {
      const lane = lanes[li];
      const { cx, w } = this.laneGeom(li);
      if (!lane[0]) {
        const g = this.add.graphics();
        g.lineStyle(3, THEME.trackEdge, 1);
        g.strokeRoundedRect(cx - w / 2, y - 85, w, 170, 32);
        this.laneLayer.add(g);
        continue;
      }
      if (lane[1]) {
        // The next pichkari peeks out underneath, smaller and faded.
        const back = this.pichkariCard(cx, y + 40, w * 0.8, 136, lane[1], false);
        back.setAlpha(0.6);
        this.laneLayer.add(back);
      }
      const front = this.pichkariCard(cx, y, w, 170, lane[0], true);
      this.laneLayer.add(front);
      this.laneCards[li] = front;
      if (this.keyHints && li < 9) {
        // Key number in the card's top-left corner (desktop only).
        const kg = this.add.graphics();
        kg.fillStyle(THEME.cardSunk, 1).fillRoundedRect(-18, -18, 36, 36, 10);
        kg.lineStyle(2, THEME.trackEdge, 1).strokeRoundedRect(-18, -18, 36, 36, 10);
        const kc = this.add.container(cx - w / 2 + 28, y - 85 + 28, [kg, text(this, 0, -1, `${li + 1}`, 22, THEME.inkHex, '800')]);
        this.laneLayer.add(kc);
      }
      if (lane.length > 2) this.laneLayer.add(text(this, cx, y + 132, `+${lane.length - 2}`, 22, THEME.softHex, '700'));
      const zone = this.add.zone(cx, y, w, 170).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => this.onLaneTap(li, front));
      this.laneLayer.add(zone);
    }
    const taps = load().tips.taps3 ? 3 : this.game2.deploys;
    if (taps < 3) {
      const msg = this.keyHints ? this.t.clickOrPress.replace('{n}', `${Math.min(9, this.level.lanes.length)}`) : this.t.tapToPlace;
      this.laneLayer.add(text(this, W / 2, y + 160, msg, 24, THEME.softHex, '700'));
    }
  }

  private pichkariCard(x: number, y: number, w: number, h: number, p: PichkariSpec, front: boolean): Phaser.GameObjects.Container {
    const hex = this.level.palette[p.color];
    const g = this.add.graphics();
    g.fillStyle(THEME.lip, 1).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 32);
    g.fillStyle(front ? 0xffffff : THEME.cardSunk, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 32);
    if (front) g.lineStyle(3, edgeFor(hex), 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 32);
    const scale = front ? Math.min(1.12, (w - 30) / 104) : 0.9;
    const gy = front ? 6 : 10;
    this.drawGun(g, gy, scale, p.color, p.toli, 0);
    const items: Phaser.GameObjects.GameObject[] = [g];
    if (front) items.push(badge(this, w / 2 - 28, -h / 2 + 28, p.shots, 44));
    else items.push(text(this, 0, h / 2 - 22, `${p.shots}`, 24, THEME.inkHex, '700'));
    return this.add.container(x, y, items);
  }

  /** A pichkari with its stripes and colour-blind symbols: plain, jodi, or toli (next stripe ringed). */
  private drawGun(g: Phaser.GameObjects.Graphics, gy: number, scale: number, color: number, toli?: number[], fired = 0): void {
    const hex = this.level.palette[color];
    const symbols = load().settings.symbols;
    if (toli) {
      const next = fired % toli.length;
      drawPichkari(g, 0, gy, scale, hex, toli.map((c) => this.level.palette[c]), next);
      if (symbols) {
        // Small symbols, one per stripe, so colour-blind players can read the order too.
        const bw = 46 / toli.length;
        toli.forEach((c, i) => {
          const bx = (-50 + 18 + bw * i + bw / 2) * scale;
          drawSymbol(g, MASTER_PALETTE[this.keys[c]].symbol, bx, gy - 4 * scale, 6 * scale, symbolInk(this.level.palette[c]), 1);
        });
      }
      return;
    }
    const pair = this.jodiOf(color);
    drawPichkari(g, 0, gy, scale, hex, pair ? [this.level.palette[pair.a], this.level.palette[pair.b]] : undefined);
    if (symbols) {
      const sp = pichkariSymbolAt(0, gy, scale);
      drawSymbol(g, MASTER_PALETTE[this.keys[color]].symbol, sp.x, sp.y, sp.r, symbolInk(hex), 1);
    }
  }

  private jodiOf(color: number) {
    return this.level.jodi?.find((m) => m.result === color);
  }

  private onLaneTap(lane: number, card: Phaser.GameObjects.Container): void {
    if (this.ended || this.sheetOpen || !this.coach.allowsTap(lane)) return;
    if (this.balloonArmed) {
      this.balloonArmed = false;
      this.drawBalloonButton();
    }
    // A double tap counts once (QA-2).
    const now = this.time.now;
    if (now - (this.lastTap.get(lane) ?? -1e9) < 300) return;
    this.held = false;
    this.lastTap.set(lane, now);
    sfx.tap();
    if (this.game2.track.length >= this.game2.slots) {
      buzz('blocked');
      if (!reducedMotion()) this.tweens.add({ targets: card, x: card.x + 10, duration: 40, yoyo: true, repeat: 2 });
      this.tweens.add({ targets: this.slotLayer, alpha: 0.3, duration: 90, yoyo: true, repeat: 1 });
      return;
    }
    if (this.game2.canDeploy(lane)) this.doDeploy(lane);
    else this.pending = lane; // entry busy: go on the next free tick
    this.tweens.add({ targets: card, scale: 0.94, duration: 70, yoyo: true });
  }

  private doDeploy(lane: number): void {
    const tick = this.game2.tick;
    const ev = this.game2.deploy(lane);
    if (!ev.length) return;
    this.moveLog.push({ tick, lane });
    this.maxOnTrack = Math.max(this.maxOnTrack, this.game2.track.length);
    buzz('deploy');
    if (this.game2.deploys >= 3 && !tipSeen('taps3')) markTip('taps3');
    this.handleEvents(ev);
    this.renderLanes();
    this.renderSlots();
    this.syncShootersIfNew();
    this.coach.onDeploy();
  }

  // ---------- track shooters ----------

  private discR(): number {
    return Phaser.Math.Clamp(this.cs * 0.75, 24, 36);
  }

  private makeShooter(s: Shooter): ShooterView {
    const r = this.discR();
    const disc = this.add.graphics();
    disc.fillStyle(0x000000, 0.12).fillCircle(0, 3, r);
    disc.fillStyle(0xffffff, 1).fillCircle(0, 0, r);
    disc.lineStyle(3, THEME.trackEdge, 1).strokeCircle(0, 0, r);
    const gg = this.add.graphics();
    const scale = (r / 36) * 0.6;
    this.drawGun(gg, 0, scale, s.toli ? s.toli[0] : s.color, s.toli, s.fired ?? 0);
    const gun = this.add.container(0, 0, [gg]);
    const b = badge(this, r * 0.78, -r * 0.78, s.shots, Math.round(r));
    const c = this.add.container(0, 0, [disc, gun, b]).setDepth(10);
    const p = this.posXY(s.pos);
    c.setPosition(p.x, p.y);
    gun.setRotation(this.posAngle(s.pos));
    c.setScale(0.3);
    this.tweens.add({ targets: c, scale: 1, duration: 220, ease: 'Back.Out' });
    return { c, gun, gg, badge: b, from: s.pos, to: s.pos };
  }

  private syncShooters(): void {
    for (const s of this.game2.track) {
      let v = this.shooters.get(s.uid);
      if (!v) {
        v = this.makeShooter(s);
        this.shooters.set(s.uid, v);
      }
      v.from = v.to;
      v.to = s.pos;
    }
  }

  private syncShootersIfNew(): void {
    for (const s of this.game2.track) if (!this.shooters.has(s.uid)) this.shooters.set(s.uid, this.makeShooter(s));
  }

  private placeShooters(alpha: number): void {
    const P = this.game2.perimeter;
    this.shooters.forEach((v) => {
      const a = this.posXY(v.from);
      let b = this.posXY(v.to);
      if (v.to !== (v.from + 1) % P) b = a;
      v.c.setPosition(a.x + (b.x - a.x) * alpha, a.y + (b.y - a.y) * alpha);
      v.gun.setRotation(this.posAngle(alpha < 0.5 ? v.from : v.to));
    });
  }

  // ---------- events ----------

  private handleEvents(events: GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'hit': {
          const cell = e.y * this.level.width + e.x;
          this.splashTo(e.fromPos, cell, e.color);
          if (!e.base) {
            // Final coat on a rain drum: the drum marks go.
            const dv = this.drumViews.get(cell);
            if (dv) this.time.delayedCall(70, () => dv.destroy());
            this.drumViews.delete(cell);
          }
          const v = this.shooters.get(e.uid);
          const s = this.game2.track.find((t) => t.uid === e.uid);
          if (v && s?.toli) {
            // A toli pichkari moves its ring to the next colour.
            v.gg.clear();
            this.drawGun(v.gg, 0, (this.discR() / 36) * 0.6, s.toli[0], s.toli, s.fired ?? 0);
          }
          if (v) {
            setBadge(v.badge, s ? s.shots : 0);
            this.tweens.add({ targets: v.badge, scale: 1.25, duration: 60, yoyo: true });
          }
          this.coach.onHit();
          break;
        }
        case 'balloon':
          this.burstBalloon(e.cell, e.cells, e.color);
          break;
        case 'cloud': {
          const c = this.cloudViews.get(e.cell);
          if (c) {
            this.cloudViews.delete(e.cell);
            this.tweens.add({ targets: c, scale: 1.3, alpha: 0, duration: 280, ease: 'Quad.Out', onComplete: () => c.destroy() });
          }
          break;
        }
        case 'empty': {
          const v = this.shooters.get(e.uid);
          if (v) {
            this.shooters.delete(e.uid);
            this.tweens.add({ targets: v.c, scale: 0, alpha: 0, y: v.c.y - 20, duration: 200, ease: 'Quad.In', onComplete: () => v.c.destroy() });
          }
          this.renderSlots();
          this.coach.onEmpty();
          break;
        }
        case 'won':
          this.onWin();
          break;
        case 'lost':
          this.onLose();
          break;
        default:
          break;
      }
    }
  }

  private splashTo(fromPos: number, cell: number, color: number): void {
    const from = this.posXY(fromPos);
    const rect = this.cells[cell];
    const hex = this.level.palette[color];
    const col = hexToInt(hex);
    // Dotted spray path, 160 ms.
    const line = this.add.graphics().setDepth(14);
    line.fillStyle(col, 0.9);
    const dist = Phaser.Math.Distance.Between(from.x, from.y, rect.x, rect.y);
    const n = Math.max(3, Math.floor(dist / 14));
    for (let i = 1; i < n; i++) line.fillCircle(from.x + ((rect.x - from.x) * i) / n, from.y + ((rect.y - from.y) * i) / n, 3);
    this.tweens.add({ targets: line, alpha: 0, duration: 160, onComplete: () => line.destroy() });
    this.time.delayedCall(70, () => {
      rect.setFillStyle(col);
      rect.setStrokeStyle(2, edgeFor(hex), 1);
      if (!reducedMotion()) {
        rect.setScale(0.6);
        this.tweens.add({ targets: rect, scale: 1, duration: 240, ease: 'Quad.Out' });
        if (!this.paintFx.burst(rect.x, rect.y, this.cs, col)) {
          this.emitter.setParticleTint(col);
          this.emitter.explode(6, rect.x, rect.y);
        }
      } else this.paintFx.mark(rect.x, rect.y, this.cs); // still pictures keep the kolam lines
      if (load().settings.symbols) this.drawSymbols();
    });
    sfx.splash(0.85 + (color % 4) * 0.1);
  }

  private leave(): void {
    if (this.festival) this.scene.start('festival', { id: this.festival });
    else if (this.daily || this.custom) this.scene.start('menu');
    else this.scene.start('chapter', { chapter: this.level.chapter ?? 0 });
  }

  /** A short message under the top bar. Returns a function that takes it down early. */
  private toast(msg: string): () => void {
    const t = text(this, W / 2, 200, msg, 26, THEME.inkHex, '700').setDepth(40);
    const bg = this.add.graphics().setDepth(39);
    bg.fillStyle(0xfff6c8, 1).fillRoundedRect(W / 2 - t.width / 2 - 24, 200 - 30, t.width + 48, 60, 24);
    const done = () => {
      this.tweens.killTweensOf([t, bg]);
      t.destroy();
      bg.destroy();
    };
    this.tweens.add({ targets: [t, bg], alpha: 0, delay: 3000, duration: 400, onComplete: done });
    return done;
  }

  /** Takes down the "tap the picture" aim toast once the balloon is thrown or put away (QA3-5). */
  private clearAimToast(): void {
    this.aimToast?.();
    this.aimToast = undefined;
  }

  /** Rewind to just before the last pichkari went on, and keep playing from there. */
  private undoLast(): void {
    if (this.daily) return; // Not on the Daily Rang: it would make undo-heavy runs rank like clean ones.
    const last = this.moveLog[this.moveLog.length - 1];
    // Undoing a throw gives the balloon back.
    if (last?.lane < 0) refundBalloon();
    this.log('undo_used', { level: this.level.id, deploys: this.moveLog.length, balloon: last?.lane < 0 });
    this.scene.restart({ ...(this.custom ? { custom: this.custom } : this.festival ? { festival: this.festival, index: this.festivalIndex } : { index: this.levelIndex }), undo: [...this.moveLog], relax: this.game2.relax });
  }

  private restartSame(): void {
    this.scene.restart(this.custom ? { custom: this.custom } : this.festival ? { festival: this.festival, index: this.festivalIndex } : this.daily ? { daily: this.daily } : { index: this.levelIndex });
  }

  private onWin(): void {
    this.ended = true;
    if (this.daily) {
      markDaily(this.daily, this.game2.tick);
      this.log('daily_complete', { day: this.daily, ticks: this.game2.tick });
      void submitDaily(this.daily, this.moveLog, social().nickname).then((r) => {
        if (r) this.events.emit('daily-rank', r.rank);
      });
    } else if (!this.custom) {
      const chapter = this.level.chapter ?? 0;
      const chapterLevels = LEVELS.filter((l) => (l.chapter ?? 0) === chapter);
      const before = chapterLevels.every((l) => load().completed[l.id]);
      // Undo and balloons both count as help; the track-space star needs a free space all the way.
      this.starRun = starsFor({ helped: this.undone || this.moveLog.some((m) => m.lane < 0), maxOnTrack: this.maxOnTrack, slots: this.game2.slots, relax: this.game2.relax });
      this.earnedBalloon = markCompleted(this.level.id, this.game2.tick, this.starRun.stars);
      // A celebration moment for portals: finishing a whole chapter, not every picture.
      if (!before && chapterLevels.every((l) => load().completed[l.id])) platform().happyTime();
    }
    this.log('level_win', { level: this.level.id, ticks: this.game2.tick, deploys: this.game2.deploys });
    platform().gameplayStop();
    sfx.bloom();
    buzz('win');
    const still = reducedMotion();
    const cx = this.gx + (this.level.width * this.cs) / 2;
    const cy = this.gy + (this.level.height * this.cs) / 2;
    // Wait for the last paint pop to finish, then bloom from full size (QA2-7).
    if (!still) this.time.delayedCall(330, () => {
      this.cells.forEach((r, i) => {
        if (this.level.pixels[i] < 0) return;
        this.tweens.killTweensOf(r);
        r.setScale(1);
        const d = Phaser.Math.Distance.Between(cx, cy, r.x, r.y) / this.cs;
        this.tweens.add({ targets: r, scale: 1.15, duration: 120, yoyo: true, delay: d * 20 });
      });
    });
    if (!still) this.time.delayedCall(500, () => {
      const pal = this.level.palette.filter((_, i) => this.level.pixels.includes(i));
      const R = (Math.max(this.level.width, this.level.height) * this.cs) / 2 + 30;
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        this.emitter.setParticleTint(hexToInt(pal[i % pal.length]));
        this.emitter.explode(4, cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      }
    });
    // The finished picture grows to fill the screen for a moment, with a second and third
    // burst of colour, then settles back for the sheet.
    if (!still) {
      const cam = this.cameras.main;
      const z = Math.min(1.45, (W - 40) / (this.level.width * this.cs), 760 / (this.level.height * this.cs));
      this.time.delayedCall(650, () => {
        cam.pan(cx, cy, 450, 'Sine.easeInOut');
        if (z > 1.02) cam.zoomTo(z, 450, 'Sine.easeInOut');
      });
      for (const [at, n] of [[1000, 6], [1300, 8]] as const) {
        this.time.delayedCall(at, () => {
          const pal = this.level.palette.filter((_, i) => this.level.pixels.includes(i));
          for (let i = 0; i < 14; i++) {
            this.emitter.setParticleTint(hexToInt(pal[i % pal.length]));
            this.emitter.explode(n, cx + Phaser.Math.Between(-160, 160), cy + Phaser.Math.Between(-160, 160));
          }
        });
      }
      this.time.delayedCall(1600, () => {
        cam.pan(W / 2, H / 2, 300, 'Sine.easeInOut');
        cam.zoomTo(1, 300, 'Sine.easeInOut');
      });
      this.time.delayedCall(1950, () => {
        cam.setZoom(1).centerOn(W / 2, H / 2);
        this.endSheet(true);
      });
    } else this.time.delayedCall(950, () => this.endSheet(true));
  }

  /** The share card, made as the win sheet opens so the tap can share at once (PR 35 review). */
  private shareReady: File | null = null;
  private sharePending: Promise<File | null> | null = null;

  private prepareShare(): void {
    const name = levelName(this.level, load().settings.lang);
    this.shareReady = null;
    this.sharePending = cardFile(drawShareCard(this.level, name, this.starRun ? this.starRun.stars : null), `holi-flow-${this.level.id}.png`).then((f) => (this.shareReady = f));
  }

  private async sharePicture(status: Phaser.GameObjects.Text): Promise<void> {
    const name = levelName(this.level, load().settings.lang);
    const file = this.shareReady ?? (await this.sharePending);
    if (!file) return;
    const res = await shareFile(file, this.t.shareLine.replace('{p}', name));
    this.log('share_picture', { level: this.level.id, how: res });
    if (status.active && res !== 'cancelled') status.setText(res === 'shared' ? this.t.sharedPic : this.t.savedPic);
  }

  /** Three stars over the top of the win sheet, each with what it was for. */
  private showStars(run: ReturnType<typeof starsFor>, top: number, add: (o: Phaser.GameObjects.GameObject & { setDepth: (d: number) => unknown }) => void): void {
    const t = this.t;
    const got = [true, run.noHelp, run.spare];
    const labels = [t.starDone, t.starNoHelp, this.game2.relax ? t.starRelax : t.starSpare];
    const still = reducedMotion();
    got.forEach((on, i) => {
      const x = W / 2 + (i - 1) * 150;
      const y = top - 92;
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 0.92).fillRoundedRect(-66, -44, 132, 104, 22);
      drawStar(g, 0, -6, 32, on);
      const c = this.add.container(x, y, [g, text(this, 0, 42, labels[i], 18, on ? THEME.inkHex : THEME.softHex, '700')]);
      add(c);
      if (!still) {
        c.setScale(0);
        this.tweens.add({ targets: c, scale: 1, duration: 260, delay: 250 + i * 220, ease: 'Back.Out', onStart: () => on && sfx.tap() });
      }
    });
  }

  private onLose(): void {
    this.ended = true;
    this.log('level_fail', { level: this.level.id, painted: this.cells.length - this.game2.remaining });
    platform().gameplayStop();
    sfx.fail();
    buzz('lose');
    // Grey ✕ on each stuck pichkari.
    this.shooters.forEach((v) => {
      const g = this.add.graphics();
      g.fillStyle(0x6b6573, 0.85).fillCircle(0, 0, this.discR());
      g.lineStyle(5, 0xffffff, 1).lineBetween(-10, -10, 10, 10).lineBetween(-10, 10, 10, -10);
      v.c.add(g);
    });
    this.time.delayedCall(600, () => this.coach.onLose(() => this.endSheet(false)));
  }

  /** Bottom sheet; the picture stays visible above it. */
  private endSheet(won: boolean): void {
    this.endShown = true;
    const t = this.t;
    // Win: a short sheet below the board so the finished picture stays in view (QA-7).
    const top = won ? 850 : 760;
    const block = this.add.rectangle(W / 2, 640, W, 1280, 0x000000, 0.001).setInteractive().setDepth(29);
    const g = this.add.graphics().setDepth(30);
    g.fillStyle(0x000000, 0.08).fillRoundedRect(0, top - 6, W, 1280 - top + 60, 48);
    g.fillStyle(0xffffff, 1).fillRoundedRect(0, top, W, 1280 - top + 60, 48);
    const items: Phaser.GameObjects.GameObject[] = [block, g];
    const add = (o: Phaser.GameObjects.GameObject & { setDepth: (d: number) => unknown }) => {
      o.setDepth(31);
      items.push(o);
    };
    const toMenu = () => this.leave();
    if (won && this.daily) {
      const secs = Math.round((this.game2.tick * TICK_MS.normal) / 1000);
      const d = load().daily;
      const streak = liveStreak(d, this.daily);
      const share = shareText(this.daily, this.level, secs, streak);
      add(text(this, W / 2, top + 52, t.won, 52, THEME.accentHex, '800'));
      add(text(this, W / 2, top + 100, `${t.daily} #${this.daily} · ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}${streak > 1 ? ' · ' + t.streak.replace('{n}', `${streak}`) : ''}`, 26, THEME.softHex, '700'));
      const status = text(this, W / 2, top + 380, '', 24, THEME.brandDarkHex, '700');
      add(status);
      this.events.on('daily-rank', (rank: number) => status.setText(t.rank.replace('{n}', `${rank}`)));
      const copy = async () => {
        try {
          await navigator.clipboard.writeText(share);
          status.setText(t.copied);
        } catch {
          status.setText(share.split('\n')[0]);
        }
      };
      add(button(this, W / 2 - 135, top + 200, 250, 96, t.share, async () => {
        const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> };
        if (nav.share) {
          try {
            await nav.share({ text: share });
            return;
          } catch {
            /* fall back to copying */
          }
        }
        await copy();
      }));
      add(button(this, W / 2 + 135, top + 200, 250, 96, t.copy, copy, { fill: THEME.cardSunk, color: THEME.inkHex, size: 30 }));
      if (online()) {
        add(button(this, W / 2 - 135, top + 316, 250, 80, t.board, () => this.scene.start('board', { day: this.daily }), { fill: THEME.cardSunk, color: THEME.brandDarkHex, size: 26 }));
        add(button(this, W / 2 + 135, top + 316, 250, 80, t.home, toMenu, { fill: THEME.cardSunk, color: THEME.inkHex, size: 26 }));
      } else {
        add(button(this, W / 2, top + 316, 520, 80, t.home, toMenu, { fill: THEME.cardSunk, color: THEME.inkHex, size: 30 }));
      }
      this.endPrimary = toMenu;
    } else if (won) {
      const secs = Math.round((this.game2.tick * TICK_MS.normal) / 1000);
      add(text(this, W / 2, top + 52, t.won, 52, THEME.accentHex, '800'));
      add(text(this, W / 2, top + 100, `${t.wonSub} · ${this.game2.deploys} ${t.pichkaris} · ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`, 24, THEME.softHex, '600'));
      if (this.earnedBalloon) add(text(this, W / 2, top + 136, t.balloonEarned, 24, THEME.brandDarkHex, '800'));
      if (this.starRun) this.showStars(this.starRun, top, add);
      const hasNext = this.custom ? false : this.festival ? this.festivalIndex + 1 < festivalLevels(this.festival).length : this.levelIndex + 1 < LEVELS.length;
      // Optional sign-up ask after the 5th (and 20th) picture, before moving on.
      const thenGo = (go: () => void) => () => {
        const ask = this.custom ? null : shouldAskSignup();
        if (ask) openSignup(this, ask, go);
        else go();
      };
      const goNext = thenGo(() => (hasNext ? this.scene.restart(this.festival ? { festival: this.festival, index: this.festivalIndex + 1 } : { index: this.levelIndex + 1 }) : toMenu()));
      add(button(this, W / 2, top + 200, 520, 96, hasNext ? t.next : t.menu, goNext));
      this.endPrimary = goNext;
      this.endSecondary = thenGo(() => this.restartSame());
      add(button(this, W / 2 - 135, top + 316, 250, 80, t.menu, thenGo(toMenu), { fill: THEME.cardSunk, color: THEME.inkHex, size: 28 }));
      // Share the finished picture as an image (not on custom editor levels).
      if (!this.custom) {
        const status = text(this, W / 2, top + 384, '', 22, THEME.brandDarkHex, '700');
        add(status);
        this.prepareShare();
        add(button(this, W / 2 + 135, top + 316, 250, 80, t.sharePic, () => void this.sharePicture(status), { fill: THEME.cardSunk, color: THEME.brandDarkHex, size: 28 }).setName('share-picture'));
      }
    } else {
      add(text(this, W / 2, top + 70, t.lost, 52, THEME.inkHex, '800'));
      add(text(this, W / 2, top + 126, t.lostSub, 26, THEME.softHex, '600').setWordWrapWidth(600));
      const tg = this.add.graphics();
      tg.fillStyle(0xfff6c8, 1).fillRoundedRect(80, top + 170, 560, 64, 20);
      add(tg);
      add(text(this, W / 2, top + 202, t.c10, 24, THEME.inkHex, '700'));
      if (this.moveLog.length && !this.daily) {
        // Undo is the gentle way back in; starting over is still one tap away.
        add(button(this, W / 2 - 135, top + 320, 250, 96, t.undo, () => this.undoLast(), { size: 30 }));
        add(button(this, W / 2 + 135, top + 320, 250, 96, t.retry, () => this.restartSame(), { fill: THEME.cardSunk, color: THEME.inkHex, size: 30 }));
        this.endPrimary = () => this.undoLast();
      } else {
        add(button(this, W / 2, top + 320, 520, 96, t.retry, () => this.restartSame()));
        this.endPrimary = () => this.restartSame();
      }
      this.endSecondary = () => this.restartSame();
      add(button(this, W / 2, top + 440, 520, 88, t.menu, toMenu, { fill: THEME.cardSunk, color: THEME.inkHex, size: 30 }));
    }
    const c = this.add.container(0, 0, items).setDepth(30);
    const enter = sheetIn(600);
    c.setPosition(0, enter.y).setAlpha(enter.alpha);
    this.tweens.add({ targets: c, ...enter.tween });
  }

  // ---------- loop ----------

  private applyAutoplay(): void {
    while (this.autoplay.length && this.autoplay[0].tick <= this.game2.tick) {
      const m = this.autoplay.shift()!;
      if (this.game2.canDeploy(m.lane)) this.doDeploy(m.lane);
    }
  }

  update(time: number, delta: number): void {
    const coachSlow = this.levelIndex === 0 && !tipSeen('tut1');
    const tickMs = this.testTickMs || (coachSlow ? TUTORIAL_TICK_MS : TICK_MS[load().settings.speed]);
    this.drawChevrons(delta, tickMs);
    if (this.game2.status !== 'playing') {
      this.placeShooters(1);
      return;
    }
    this.coach.update(time);
    if (this.coach.paused || this.sheetOpen || this.held || this.balloonArmed) {
      this.placeShooters(Math.min(1, this.acc / tickMs));
      return;
    }
    // Cap catch-up after a stall; the test fast path may catch up more per frame.
    this.acc += Math.min(delta, this.testTickMs ? 1000 : 250);
    while (this.acc >= tickMs && this.game2.status === 'playing' && !this.coach.paused) {
      this.acc -= tickMs;
      this.applyAutoplay();
      if (this.pending !== null) {
        if (this.game2.canDeploy(this.pending)) {
          const lane = this.pending;
          this.pending = null;
          this.doDeploy(lane);
        } else if (this.game2.track.length >= this.game2.slots || this.game2.lanes[this.pending].length === 0) {
          this.pending = null;
        }
      }
      if (this.game2.track.length === 0 && !this.autoplay.length) {
        this.acc = 0;
        break;
      }
      const ev = this.game2.step();
      this.syncShooters();
      this.handleEvents(ev);
      this.coach.onTick();
    }
    this.placeShooters(Math.min(1, this.acc / tickMs));
  }
}
