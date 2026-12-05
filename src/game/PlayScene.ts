import Phaser from 'phaser';
import { Game } from '../core/engine';
import type { GameEvent, LevelData, PichkariSpec, Shooter } from '../core/types';
import type { Move } from '../core/solver';
import { paletteKeys } from '../core/levelgen';
import { MASTER_PALETTE } from '../core/palette';
import { spotAt } from '../core/track';
import { LEVELS } from './levels';
import { STRINGS } from './strings';
import { load, markCompleted, save, type Speed } from './storage';
import * as sfx from './audio';
import { drawSymbol } from './symbols';
import { THEME, W, button, contrastText, hexToInt, hint, text } from './theme';

const TICK_MS: Record<Speed, number> = { slow: 95, normal: 60, fast: 38 };
const SPEEDS: Speed[] = ['slow', 'normal', 'fast'];

interface ShooterView {
  c: Phaser.GameObjects.Container;
  label: Phaser.GameObjects.Text;
  from: number;
  to: number;
}

export class PlayScene extends Phaser.Scene {
  private index = 0;
  private level!: LevelData;
  private game2!: Game;
  private keys: string[] = [];
  private cs = 32;
  private gx = 0;
  private gy = 0;
  private ring = 40;
  private cells: Phaser.GameObjects.Rectangle[] = [];
  private symbolLayer!: Phaser.GameObjects.Graphics;
  private shooters = new Map<number, ShooterView>();
  private laneLayer!: Phaser.GameObjects.Container;
  private slotDots!: Phaser.GameObjects.Graphics;
  private acc = 0;
  private pending: number | null = null;
  private ended = false;
  private emitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hintText?: Phaser.GameObjects.Text;
  private autoplay: Move[] = [];
  private cloudViews = new Map<number, Phaser.GameObjects.Container>();

  constructor() {
    super('play');
  }

  init(data: { index?: number }): void {
    this.index = data.index ?? 0;
    this.level = LEVELS[this.index];
    this.game2 = new Game(this.level);
    this.keys = paletteKeys(this.level);
    this.shooters.clear();
    this.cells = [];
    this.acc = 0;
    this.pending = null;
    this.ended = false;
    this.hintText = undefined;
    this.autoplay = [];
    this.cloudViews.clear();
  }

  /** Test hook: replay a solver move list in real time through the real UI path. */
  startAutoplay(moves: Move[]): void {
    this.autoplay = [...moves];
  }

  private applyAutoplay(): void {
    while (this.autoplay.length && this.autoplay[0].tick <= this.game2.tick) {
      const m = this.autoplay.shift()!;
      if (this.game2.canDeploy(m.lane)) this.doDeploy(m.lane);
    }
  }

  private get t() {
    return STRINGS[load().settings.lang];
  }

  create(): void {
    this.cameras.main.setBackgroundColor(THEME.bg);
    this.layoutBoard();
    this.drawTopBar();
    this.slotDots = this.add.graphics();
    this.laneLayer = this.add.container(0, 0);
    this.emitter = this.add.particles(0, 0, 'dot', {
      speed: { min: 60, max: 220 },
      lifespan: { min: 180, max: 320 },
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      emitting: false,
    });
    this.emitter.setDepth(20);
    this.renderSlots();
    this.renderLanes();
    if (this.index === 0 && !load().completed[this.level.id]) {
      this.hintText = text(this, W / 2, 870, this.t.tapHint, 30, THEME.accentHex, '700');
      this.tweens.add({ targets: this.hintText, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
    }
    this.cameras.main.fadeIn(180, 253, 246, 236);
  }

  // ---------- layout ----------

  private layoutBoard(): void {
    const { width, height } = this.level;
    const areaTop = 130;
    const areaH = 690;
    const areaW = 680;
    this.cs = Math.floor(Math.min(46, areaW / (width + 3), areaH / (height + 3)));
    this.ring = this.cs * 1.3;
    const gw = width * this.cs;
    const gh = height * this.cs;
    this.gx = Math.round(W / 2 - gw / 2);
    this.gy = Math.round(areaTop + areaH / 2 - gh / 2);

    // Track ring
    const tg = this.add.graphics();
    const pad = this.ring;
    const r = this.cs * 0.9;
    tg.lineStyle(this.cs * 1.15, THEME.trackEdge, 1);
    tg.strokeRoundedRect(this.gx - pad, this.gy - pad, gw + pad * 2, gh + pad * 2, r);
    tg.lineStyle(this.cs * 0.95, THEME.track, 1);
    tg.strokeRoundedRect(this.gx - pad, this.gy - pad, gw + pad * 2, gh + pad * 2, r);
    // Entry marker at position 0
    const p0 = this.posXY(0);
    tg.fillStyle(THEME.accent, 0.9);
    tg.fillTriangle(p0.x - this.cs * 0.9, p0.y - this.cs * 0.35, p0.x - this.cs * 0.9, p0.y + this.cs * 0.35, p0.x - this.cs * 0.45, p0.y);

    // Picture backing card
    const card = this.add.graphics();
    card.fillStyle(0xffffff, 1).fillRoundedRect(this.gx - 6, this.gy - 6, gw + 12, gh + 12, 8);

    const gap = this.cs >= 20 ? 2 : 1;
    this.level.pixels.forEach((c, i) => {
      const x = this.gx + (i % width) * this.cs + this.cs / 2;
      const y = this.gy + Math.floor(i / width) * this.cs + this.cs / 2;
      const fill = c < 0 ? 0xffffff : hint(this.level.palette[c]);
      const rect = this.add.rectangle(x, y, this.cs - gap, this.cs - gap, fill);
      if (c < 0) rect.setAlpha(0);
      this.cells.push(rect);
    });
    this.symbolLayer = this.add.graphics();
    this.drawSymbols();
    this.drawClouds();
    this.drawMixLegend();
  }

  private drawClouds(): void {
    for (const cell of this.level.clouds ?? []) {
      const r = this.cells[cell];
      const g = this.add.graphics();
      const cs = this.cs;
      g.fillStyle(0xfff7fb, 0.97);
      g.fillCircle(-cs * 0.18, cs * 0.05, cs * 0.36);
      g.fillCircle(cs * 0.2, cs * 0.08, cs * 0.32);
      g.fillCircle(0, -cs * 0.15, cs * 0.34);
      g.fillStyle(0xf3c6dc, 0.55).fillCircle(cs * 0.1, cs * 0.18, cs * 0.12);
      const c = this.add.container(r.x, r.y, [g]).setDepth(5);
      this.cloudViews.set(cell, c);
    }
  }

  private drawMixLegend(): void {
    const mixes = this.level.mixes ?? [];
    if (!mixes.length) return;
    const g = this.add.graphics();
    const y = 122;
    const chip = 22;
    const itemW = 150;
    const x0 = W / 2 - ((mixes.length - 1) * itemW) / 2;
    mixes.forEach((m, i) => {
      const cx = x0 + i * itemW;
      const cols = [m.a, m.b, m.result].map((c) => hexToInt(this.level.palette[c]));
      g.fillStyle(cols[0], 1).fillRoundedRect(cx - 62, y - chip / 2, chip, chip, 6);
      g.fillStyle(cols[1], 1).fillRoundedRect(cx - 20, y - chip / 2, chip, chip, 6);
      g.fillStyle(cols[2], 1).fillRoundedRect(cx + 30, y - chip / 2, chip + 6, chip, 6);
      text(this, cx - 30, y - 2, '+', 22, THEME.softHex, '700');
      text(this, cx + 16, y - 2, '=', 22, THEME.softHex, '700');
    });
  }

  private drawSymbols(): void {
    this.symbolLayer.clear();
    if (!load().settings.symbols) return;
    this.level.pixels.forEach((c, i) => {
      if (c < 0 || this.game2.painted[i]) return;
      const sym = MASTER_PALETTE[this.keys[c]].symbol;
      drawSymbol(this.symbolLayer, sym, this.cells[i].x, this.cells[i].y, this.cs * 0.32, hexToInt(this.level.palette[c]), 0.75);
    });
  }

  /** Screen point for a track position. */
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

  private drawTopBar(): void {
    const s = load().settings;
    const back = text(this, 50, 62, '‹', 64, THEME.inkHex, '700').setInteractive({ useHandCursor: true });
    back.setPadding(20, 0, 20, 10);
    back.on('pointerdown', () => this.scene.start('menu'));
    text(this, W / 2, 50, `${this.t.level} ${this.index + 1}`, 26, THEME.softHex);
    text(this, W / 2, 84, this.level.name, 36, THEME.inkHex, '700');

    const speedBtn = text(this, 560, 62, this.t.speed[s.speed], 24, THEME.inkHex, '700').setInteractive({ useHandCursor: true });
    speedBtn.setPadding(10, 24, 10, 24);
    speedBtn.on('pointerdown', () => {
      const st = load().settings;
      st.speed = SPEEDS[(SPEEDS.indexOf(st.speed) + 1) % SPEEDS.length];
      save();
      speedBtn.setText(this.t.speed[st.speed]);
    });
    const symBtn = text(this, 650, 40, '◆', 34, s.symbols ? THEME.accentHex : THEME.softHex, '700').setInteractive({ useHandCursor: true });
    symBtn.setPadding(14, 6, 14, 6);
    symBtn.on('pointerdown', () => {
      const st = load().settings;
      st.symbols = !st.symbols;
      save();
      symBtn.setColor(st.symbols ? THEME.accentHex : THEME.softHex);
      this.drawSymbols();
      this.renderLanes();
      this.shooters.forEach((v, uid) => this.redrawShooter(uid, v));
    });
    const sndBtn = text(this, 650, 88, '♪', 34, s.sound ? THEME.accentHex : THEME.softHex, '700').setInteractive({ useHandCursor: true });
    sndBtn.setPadding(14, 6, 14, 6);
    sndBtn.on('pointerdown', () => {
      const st = load().settings;
      st.sound = !st.sound;
      sfx.setSoundEnabled(st.sound);
      save();
      sndBtn.setColor(st.sound ? THEME.accentHex : THEME.softHex);
    });
  }

  // ---------- queue lanes ----------

  private renderSlots(): void {
    const g = this.slotDots;
    g.clear();
    const n = this.level.slots;
    const used = this.game2.track.length;
    const y = 845;
    const r = 13;
    const step = 40;
    const x0 = W / 2 - ((n - 1) * step) / 2;
    for (let i = 0; i < n; i++) {
      g.fillStyle(i < used ? THEME.accent : THEME.trackEdge, 1);
      g.fillCircle(x0 + i * step, y, r);
    }
  }

  private renderLanes(): void {
    this.laneLayer.removeAll(true);
    const lanes = this.game2.lanes;
    const n = this.level.lanes.length;
    const laneW = 680 / n;
    for (let li = 0; li < n; li++) {
      const cx = 20 + laneW * li + laneW / 2;
      const lane = lanes[li];
      const cardW = Math.min(200, laneW - 24);
      // Peek at the next few, smallest at the back.
      const peek = lane.slice(1, 4);
      peek.reverse().forEach((p, k) => {
        const depth = peek.length - k; // 1 = right behind the front
        const y = 980 + depth * 82;
        this.laneLayer.add(this.pichkariCard(cx, y, cardW * (1 - depth * 0.1), 70, p, false));
      });
      if (lane.length > 4) {
        this.laneLayer.add(text(this, cx, 1250, `+${lane.length - 4}`, 26, THEME.softHex));
      }
      if (lane[0]) {
        const front = this.pichkariCard(cx, 960, cardW, 120, lane[0], true);
        const zone = this.add.zone(cx, 960, cardW, 130).setInteractive({ useHandCursor: true });
        zone.on('pointerdown', () => this.onLaneTap(li, front));
        this.laneLayer.add(front);
        this.laneLayer.add(zone);
      }
    }
  }

  private pichkariCard(x: number, y: number, w: number, h: number, p: PichkariSpec, front: boolean): Phaser.GameObjects.Container {
    const hex = this.level.palette[p.color];
    const col = hexToInt(hex);
    const g = this.add.graphics();
    g.fillStyle(0x000000, front ? 0.1 : 0.05).fillRoundedRect(-w / 2, -h / 2 + 6, w, h, 22);
    g.fillStyle(front ? 0xffffff : 0xf6efe4, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    // Pichkari silhouette: tank, barrel, nozzle, handle.
    const s = h / 120;
    const bx = -w / 2 + 26 * s + 10;
    g.fillStyle(col, 1);
    g.fillRoundedRect(bx, -22 * s, 70 * s, 34 * s, 12 * s);
    g.fillRect(bx + 70 * s, -12 * s, 26 * s, 12 * s);
    g.fillRect(bx + 96 * s, -9 * s, 10 * s, 6 * s);
    g.fillRoundedRect(bx + 8 * s, 8 * s, 16 * s, 32 * s, 5 * s);
    g.fillStyle(0xffffff, 0.45).fillRoundedRect(bx + 8 * s, -16 * s, 40 * s, 8 * s, 4 * s);
    const items: Phaser.GameObjects.GameObject[] = [g];
    if (load().settings.symbols) {
      const sg = this.add.graphics();
      drawSymbol(sg, MASTER_PALETTE[this.keys[p.color]].symbol, bx + 35 * s, -5 * s, 11 * s, hexToInt(contrastText(hex)), 0.95);
      items.push(sg);
    }
    items.push(text(this, w / 2 - 38 * Math.max(s, 0.7), 0, `${p.shots}`, front ? 40 : 28, THEME.inkHex, '800'));
    return this.add.container(x, y, items);
  }

  private onLaneTap(lane: number, card: Phaser.GameObjects.Container): void {
    if (this.ended) return;
    sfx.tap();
    this.hintText?.destroy();
    this.hintText = undefined;
    if (this.game2.track.length >= this.level.slots) {
      this.tweens.add({ targets: card, x: card.x + 10, duration: 40, yoyo: true, repeat: 2 });
      this.tweens.add({ targets: this.slotDots, alpha: 0.3, duration: 90, yoyo: true, repeat: 1 });
      return;
    }
    if (this.game2.canDeploy(lane)) this.doDeploy(lane);
    else this.pending = lane; // entry busy: go on the next free tick
    this.tweens.add({ targets: card, scale: 0.92, duration: 70, yoyo: true });
  }

  private doDeploy(lane: number): void {
    const ev = this.game2.deploy(lane);
    this.handleEvents(ev);
    this.renderLanes();
    this.renderSlots();
  }

  // ---------- track shooters ----------

  private makeShooter(s: Shooter): ShooterView {
    const label = text(this, 0, 0, `${s.shots}`, Math.max(16, this.cs * 0.62), '#ffffff', '800');
    const c = this.add.container(0, 0).setDepth(10);
    const view: ShooterView = { c, label, from: s.pos, to: s.pos };
    this.redrawShooter(s.uid, view, s);
    const p = this.posXY(s.pos);
    c.setPosition(p.x, p.y);
    c.setScale(0.2);
    this.tweens.add({ targets: c, scale: 1, duration: 160, ease: 'Back.Out' });
    return view;
  }

  private redrawShooter(uid: number, view: ShooterView, s?: Shooter): void {
    const sh = s ?? this.game2.track.find((t) => t.uid === uid);
    if (!sh) return;
    const hex = this.level.palette[sh.color];
    const r = Math.max(15, this.cs * 0.62);
    view.c.removeAll(false);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.15).fillCircle(0, 3, r);
    g.fillStyle(hexToInt(hex), 1).fillCircle(0, 0, r);
    g.lineStyle(3, 0xffffff, 0.9).strokeCircle(0, 0, r);
    // Nozzle drawn pointing along +x; the container rotates to face the picture.
    const nozzle = this.add.graphics();
    nozzle.fillStyle(hexToInt(hex), 1).fillTriangle(r * 0.7, -r * 0.45, r * 0.7, r * 0.45, r * 1.35, 0);
    nozzle.setName('nozzle');
    view.c.add([nozzle, g]);
    if (load().settings.symbols) {
      const sg = this.add.graphics();
      drawSymbol(sg, MASTER_PALETTE[this.keys[sh.color]].symbol, 0, -r * 0.35, r * 0.3, hexToInt(contrastText(hex)), 0.95);
      view.c.add(sg);
      view.label.setY(r * 0.25).setFontSize(Math.max(13, r * 0.75));
    } else {
      view.label.setY(0).setFontSize(Math.max(16, r));
    }
    view.label.setColor(contrastText(hex));
    view.c.add(view.label);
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
      v.label.setText(`${s.shots}`);
    }
  }

  private placeShooters(alpha: number): void {
    const P = this.game2.perimeter;
    this.shooters.forEach((v) => {
      const a = this.posXY(v.from);
      let b = this.posXY(v.to);
      if (v.to !== (v.from + 1) % P) b = a; // fresh or stationary
      v.c.setPosition(a.x + (b.x - a.x) * alpha, a.y + (b.y - a.y) * alpha);
      const nozzle = v.c.getByName('nozzle') as Phaser.GameObjects.Graphics | null;
      nozzle?.setRotation(this.posAngle(alpha < 0.5 ? v.from : v.to));
    });
  }

  // ---------- events ----------

  private handleEvents(events: GameEvent[]): void {
    for (const e of events) {
      switch (e.type) {
        case 'hit':
          this.splashTo(e.fromPos, e.y * this.level.width + e.x, e.color);
          break;
        case 'cloud': {
          const c = this.cloudViews.get(e.cell);
          if (c) {
            this.cloudViews.delete(e.cell);
            this.tweens.add({ targets: c, scale: 1.6, alpha: 0, duration: 260, onComplete: () => c.destroy() });
          }
          break;
        }
        case 'empty': {
          const v = this.shooters.get(e.uid);
          if (v) {
            this.shooters.delete(e.uid);
            this.tweens.add({ targets: v.c, scale: 0, alpha: 0, duration: 200, onComplete: () => v.c.destroy() });
          }
          this.renderSlots();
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
    const col = hexToInt(this.level.palette[color]);
    const drop = this.add.circle(from.x, from.y, Math.max(4, this.cs * 0.2), col).setDepth(15);
    this.tweens.add({
      targets: drop,
      x: rect.x,
      y: rect.y,
      duration: 90,
      onComplete: () => {
        drop.destroy();
        rect.setFillStyle(col);
        rect.setScale(1.35);
        this.tweens.add({ targets: rect, scale: 1, duration: 160, ease: 'Back.Out' });
        this.emitter.setParticleTint(col);
        this.emitter.explode(5, rect.x, rect.y);
        if (load().settings.symbols) this.drawSymbols();
      },
    });
    sfx.splash(0.8 + (color % 4) * 0.15);
  }

  private onWin(): void {
    this.ended = true;
    markCompleted(this.level.id, this.game2.tick);
    this.time.delayedCall(250, () => {
      sfx.bloom();
      const cx = this.gx + (this.level.width * this.cs) / 2;
      const cy = this.gy + (this.level.height * this.cs) / 2;
      this.cells.forEach((r) => {
        if (r.alpha === 0) return;
        const d = Phaser.Math.Distance.Between(cx, cy, r.x, r.y);
        this.tweens.add({ targets: r, scale: 1.3, duration: 140, yoyo: true, delay: d * 1.6 });
      });
      for (let i = 0; i < 6; i++) {
        this.time.delayedCall(i * 90, () => {
          this.emitter.setParticleTint(hexToInt(this.level.palette[i % this.level.palette.length]));
          this.emitter.explode(26, cx + Phaser.Math.Between(-120, 120), cy + Phaser.Math.Between(-120, 120));
        });
      }
    });
    this.time.delayedCall(1300, () => this.overlay(true));
  }

  private onLose(): void {
    this.ended = true;
    sfx.fail();
    this.cameras.main.shake(180, 0.006);
    this.time.delayedCall(500, () => this.overlay(false));
  }

  private overlay(won: boolean): void {
    const t = this.t;
    const shade = this.add.rectangle(W / 2, 640, W, 1280, 0x3a2e39, 0.35).setDepth(30).setInteractive();
    const g = this.add.graphics().setDepth(31);
    g.fillStyle(0xffffff, 1).fillRoundedRect(60, 760, 600, 420, 36);
    const items: Phaser.GameObjects.GameObject[] = [shade, g];
    items.push(text(this, W / 2, 830, won ? t.won : t.lost, 52, won ? THEME.accentHex : THEME.inkHex, '800').setDepth(32));
    items.push(text(this, W / 2, 895, won ? t.wonSub : t.lostSub, 26, THEME.softHex).setDepth(32).setWordWrapWidth(520));
    const hasNext = this.index + 1 < LEVELS.length;
    if (won && hasNext) {
      items.push(button(this, W / 2, 1000, 420, 96, t.next, () => this.scene.restart({ index: this.index + 1 })).setDepth(32));
      items.push(button(this, W / 2, 1110, 420, 80, t.menu, () => this.scene.start('menu'), { fill: 0xf3e9da, color: THEME.inkHex, size: 30 }).setDepth(32));
    } else if (won) {
      items.push(button(this, W / 2, 1040, 420, 96, t.menu, () => this.scene.start('menu')).setDepth(32));
    } else {
      items.push(button(this, W / 2, 1000, 420, 96, t.retry, () => this.scene.restart({ index: this.index })).setDepth(32));
      items.push(button(this, W / 2, 1110, 420, 80, t.menu, () => this.scene.start('menu'), { fill: 0xf3e9da, color: THEME.inkHex, size: 30 }).setDepth(32));
    }
  }

  // ---------- loop ----------

  update(_time: number, delta: number): void {
    if (this.game2.status !== 'playing') {
      this.placeShooters(1);
      return;
    }
    const tickMs = TICK_MS[load().settings.speed];
    this.acc += Math.min(delta, 250);
    while (this.acc >= tickMs && this.game2.status === 'playing') {
      this.acc -= tickMs;
      this.applyAutoplay();
      if (this.pending !== null) {
        if (this.game2.canDeploy(this.pending)) {
          const lane = this.pending;
          this.pending = null;
          this.doDeploy(lane);
        } else if (this.game2.track.length >= this.level.slots || this.game2.lanes[this.pending].length === 0) {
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
    }
    this.syncShootersIfNew();
    this.placeShooters(Math.min(1, this.acc / tickMs));
  }

  /** Make sure a just-deployed pichkari shows up before its first tick. */
  private syncShootersIfNew(): void {
    for (const s of this.game2.track) {
      if (!this.shooters.has(s.uid)) {
        const v = this.makeShooter(s);
        this.shooters.set(s.uid, v);
      }
    }
  }
}
