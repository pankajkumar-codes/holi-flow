import Phaser from 'phaser';
import type { Game } from '../core/engine';
import type { LevelData } from '../core/types';
import { MASTER_PALETTE } from '../core/palette';
import type { Strings } from './strings';
import { reducedMotion } from './feel';
import { markTip, tipSeen } from './storage';
import { H, THEME, W, text } from './theme';

/** What the coach needs from the play screen. */
export interface CoachHost {
  sceneRef: Phaser.Scene;
  game2: Game;
  level: LevelData;
  levelIndex: number;
  keys: string[];
  t: Strings;
  boardRect(): Phaser.Geom.Rectangle;
  laneRect(lane: number): Phaser.Geom.Rectangle | null;
  slotRect(): Phaser.Geom.Rectangle;
  legendRect(): Phaser.Geom.Rectangle | null;
  balloonRect(): Phaser.Geom.Rectangle | null;
  cellRect(cell: number): Phaser.Geom.Rectangle;
  shooterRect(uid: number): Phaser.Geom.Rectangle | null;
  trackPoint(pos: number): { x: number; y: number };
  bestLane(): number;
  pulseHints(): void;
}

type Continue = 'tap' | 'action' | { auto: number } | 'event';

interface Step {
  id: string;
  msg: string;
  target?: () => Phaser.Geom.Rectangle | null;
  spotlight?: boolean;
  until: Continue;
  /** Lane the player may tap during an action step. */
  lane?: number;
  pause?: boolean;
  skippable?: boolean;
  hand?: boolean;
  onShow?: () => void;
  after?: () => void;
}

const DEPTH = 40;
/** Guided level-1 steps; these replay on demand, unlike one-time tips. */
const TUTORIAL_STEP = /^c\d+$/;

/**
 * Teaches one rule at the moment it first matters (team/design/onboarding.md).
 * Level 1 is a guided sequence; later rules get one bubble the first time they happen.
 */
export class Coach {
  paused = false;
  private host: CoachHost;
  private layer?: Phaser.GameObjects.Container;
  private current?: Step;
  private queue: Step[] = [];
  private tut = false;
  private tutStage = 0;
  private hits = 0;
  private emptied = false;
  private hand?: Phaser.GameObjects.Container;
  private idleSince = 0;
  private lastLoseCb?: () => void;

  constructor(host: CoachHost) {
    this.host = host;
  }

  private get t() {
    return this.host.t;
  }

  // ---------- events from the play screen ----------

  onStart(): void {
    const h = this.host;
    this.tut = h.levelIndex === 0 && !tipSeen('tut1');
    if (this.tut) {
      this.tutStage = 1;
      this.push({ id: 'c1', msg: this.t.c1, target: () => h.boardRect(), spotlight: true, until: 'tap', pause: true, skippable: true });
      this.push({ id: 'c2', msg: this.t.c2, target: () => h.boardRect(), spotlight: true, until: 'tap', pause: true, skippable: true, onShow: () => h.pulseHints() });
      this.push(this.tapStep('c3', this.t.c3));
      return;
    }
    if (h.level.jodi?.length && !tipSeen('jodi')) {
      const m = h.level.jodi[0];
      const name = (c: number) => MASTER_PALETTE[h.keys[c]].name[this.lang()];
      const msg = this.t.cJodi.replace('{a}', name(m.a)).replace('{b}', name(m.b)).replace('{c}', name(m.result));
      this.push({ id: 'jodi', msg, target: () => h.legendRect(), spotlight: true, until: 'tap', pause: true });
    }
    const br = h.balloonRect();
    if (br && !tipSeen('balloon')) {
      this.push({ id: 'balloon', msg: this.t.cBalloon, target: () => br, spotlight: true, until: 'tap', pause: true });
    }
    this.toliTip();
    if (h.level.drums?.length && !tipSeen('drum')) {
      const d = h.level.drums[0].cell;
      this.push({ id: 'drum', msg: this.t.cDrum, target: () => h.cellRect(d), spotlight: true, until: 'tap', pause: true });
    }
    if (h.level.clouds?.length && !tipSeen('cloud')) {
      const c = h.level.clouds[0];
      this.push({ id: 'cloud', msg: this.t.cCloud, target: () => h.cellRect(c), spotlight: true, until: 'tap', pause: true });
    }
  }

  private lang(): 'en' | 'hi' {
    return this.t.title === 'Holi Flow' ? 'en' : 'hi';
  }

  private tapStep(id: string, msg: string): Step {
    const lane = this.host.bestLane();
    return {
      id,
      msg,
      target: () => this.host.laneRect(lane),
      spotlight: true,
      until: 'action',
      lane,
      hand: true,
      skippable: true,
    };
  }

  /** May the player tap this lane right now? */
  allowsTap(lane: number): boolean {
    if (!this.current) return true;
    if (this.current.until === 'action') return this.current.lane === lane;
    // Auto and event steps leave the queue usable outside the guide.
    return !this.current.spotlight && !this.tut;
  }

  /** First time a toli pichkari reaches the front of a lane, point at it once. */
  private toliQueued = false;
  private toliTip(): void {
    if (this.toliQueued || tipSeen('toli')) return;
    const lane = this.host.game2.lanes.findIndex((l) => l[0]?.toli);
    if (lane < 0) return;
    this.toliQueued = true;
    this.push({ id: 'toli', msg: this.t.cToli, target: () => this.host.laneRect(lane), spotlight: true, until: 'tap', pause: true });
  }

  onDeploy(): void {
    this.idleSince = this.host.sceneRef.time.now;
    this.clearHand();
    const h = this.host;
    this.toliTip();
    if (this.current?.until === 'action') {
      const done = this.current;
      this.dismiss();
      if (this.tut && done.id === 'c3') {
        this.tutStage = 4;
        this.push({ id: 'c4', msg: this.t.c4, target: () => h.boardRect(), until: { auto: 1300 } });
        this.push({ id: 'c5', msg: this.t.c5, target: () => h.boardRect(), until: { auto: 2200 }, after: () => this.showShots() });
      }
      if (this.tut && done.id === 'c8') {
        markTip('tut1');
        this.tut = false;
        this.tutStage = 9;
      }
    }
  }

  onHit(): void {
    this.hits++;
  }

  /** Step 6: point at the shot badge of a pichkari still on the track. */
  private showShots(): void {
    const uid = this.host.game2.track[0]?.uid;
    this.tutStage = 6;
    this.push({
      id: 'c6', msg: this.t.c6, target: () => (uid ? this.host.shooterRect(uid) : this.host.slotRect()), spotlight: true, until: 'tap', pause: true, skippable: true,
      after: () => {
        this.tutStage = 7;
        if (this.emptied) this.showEmptied();
      },
    });
  }

  private showEmptied(): void {
    const h = this.host;
    this.tutStage = 8;
    this.push({ id: 'c7', msg: this.t.c7, target: () => h.slotRect(), until: { auto: 1600 } });
    this.push(this.tapStep('c8', this.t.c8));
  }

  onEmpty(): void {
    this.emptied = true;
    if (this.tut && this.tutStage === 7) this.showEmptied();
  }

  /** Called every game tick. Watches for first-time situations. */
  onTick(): void {
    const h = this.host;
    const g = h.game2;
    if (this.current || this.queue.length || g.status !== 'playing') return;

    if (!this.tut && h.levelIndex === 0 && g.track.length >= 2 && !tipSeen('c9')) {
      this.push({ id: 'c9', msg: this.t.c9.replace('{n}', `${g.slots}`), target: () => h.slotRect(), spotlight: true, until: 'tap', pause: true });
      return;
    }
    if (h.levelIndex >= 1 && !tipSeen('block')) {
      for (const s of g.track) {
        const blocked = this.blockedBy(s.pos, s.color);
        if (blocked) {
          this.push({
            id: 'block', msg: this.t.c10, target: () => h.cellRect(blocked.front), spotlight: true, until: 'tap', pause: true,
            onShow: () => this.drawBlockedPath(s.pos, blocked.front, blocked.hidden),
          });
          return;
        }
      }
    }
    if (h.levelIndex >= 1 && g.slots < 99 && g.queued() > 0) {
      if (g.track.length >= g.slots && !tipSeen('full')) {
        this.push({ id: 'full', msg: this.t.c11, target: () => h.slotRect(), spotlight: true, until: 'tap', pause: true });
      } else if (h.levelIndex >= 2 && g.slots >= 2 && g.track.length === g.slots - 1 && !tipSeen('last')) {
        this.push({ id: 'last', msg: this.t.c12, target: () => h.slotRect(), spotlight: true, until: 'tap', pause: true });
      }
    }
  }

  /** Before the lose sheet: explain being stuck the first time. */
  onLose(then: () => void): void {
    if (tipSeen('stuck')) return then();
    this.clearAll();
    this.lastLoseCb = then;
    this.push({ id: 'stuck', msg: this.t.c13, target: () => this.host.slotRect(), spotlight: true, until: 'tap', after: () => this.lastLoseCb?.() });
  }

  /** Level 1 idle helper and the hint button: a bare hand over the best card. */
  update(time: number): void {
    const h = this.host;
    if (h.levelIndex !== 0 || this.tut || this.current || this.hand) return;
    const g = h.game2;
    if (g.status !== 'playing' || g.queued() === 0 || g.track.length >= g.slots) return;
    if (!this.idleSince) this.idleSince = time;
    if (time - this.idleSince > 6000) this.showHand();
  }

  showHand(): void {
    this.clearHand();
    const r = this.host.laneRect(this.host.bestLane());
    if (!r) return;
    this.hand = this.makeHand(r);
    this.host.sceneRef.time.delayedCall(2600, () => this.clearHand());
  }

  // ---------- bubbles ----------

  private push(step: Step): void {
    if (!TUTORIAL_STEP.test(step.id) && tipSeen(step.id)) return;
    this.queue.push(step);
    if (!this.current) this.next();
  }

  private next(): void {
    const step = this.queue.shift();
    if (!step) return;
    this.current = step;
    if (!TUTORIAL_STEP.test(step.id) || step.id === 'c9') markTip(step.id);
    this.paused = !!step.pause;
    step.onShow?.();
    this.render(step);
    if (typeof step.until === 'object') this.host.sceneRef.time.delayedCall(step.until.auto, () => this.current === step && this.advance());
  }

  /** Keyboard: Space/Enter does what a tap on a "Tap to continue" bubble does. Returns true if it did. */
  keyContinue(): boolean {
    if (this.current?.until !== 'tap') return false;
    this.advance();
    return true;
  }

  private advance(): void {
    const step = this.current;
    this.dismiss();
    step?.after?.();
  }

  private dismiss(): void {
    this.current = undefined;
    this.paused = false;
    this.layer?.destroy();
    this.layer = undefined;
    this.clearHand();
    this.host.sceneRef.time.delayedCall(120, () => !this.current && this.next());
  }

  private clearAll(): void {
    this.queue = [];
    this.current = undefined;
    this.paused = false;
    this.layer?.destroy();
    this.layer = undefined;
    this.clearHand();
  }

  private skip(): void {
    markTip('tut1');
    for (const id of ['c9']) markTip(id);
    this.tut = false;
    this.clearAll();
  }

  private render(step: Step): void {
    const scene = this.host.sceneRef;
    const items: Phaser.GameObjects.GameObject[] = [];
    const target = step.target?.() ?? null;
    const r = target ? new Phaser.Geom.Rectangle(target.x - 12, target.y - 12, target.width + 24, target.height + 24) : null;

    if (step.spotlight && r) {
      const sc = (x: number, y: number, w: number, h: number) => {
        const rect = scene.add.rectangle(x + w / 2, y + h / 2, Math.max(0, w), Math.max(0, h), THEME.scrim, 0.55).setInteractive();
        items.push(rect);
      };
      sc(0, 0, W, r.y);
      sc(0, r.bottom, W, H - r.bottom);
      sc(0, r.y, r.x, r.height);
      sc(r.right, r.y, W - r.right, r.height);
      const ring = scene.add.graphics();
      ring.lineStyle(6, 0xffffff, 1).strokeRoundedRect(-r.width / 2, -r.height / 2, r.width, r.height, 24);
      const rc = scene.add.container(r.centerX, r.centerY, [ring]);
      // Less motion: a still ring, drawn a little thicker so it is just as easy to spot.
      if (reducedMotion()) ring.lineStyle(4, 0xffffff, 1).strokeRoundedRect(-r.width / 2 - 6, -r.height / 2 - 6, r.width + 12, r.height + 12, 28);
      else scene.tweens.add({ targets: rc, scale: 1.04, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
      items.push(rc);
    }
    if (step.until === 'tap') {
      const z = scene.add.zone(W / 2, H / 2, W, H).setInteractive();
      z.on('pointerdown', () => this.advance());
      items.push(z);
    }

    // Bubble: above the target when the target is in the lower half, else below.
    const maxW = 600;
    const body = text(scene, 0, 0, step.msg, 32, THEME.inkHex, '600').setWordWrapWidth(maxW - 60);
    const extra = step.until === 'tap' ? 34 : 0;
    const bw = Math.min(maxW, Math.max(320, body.width + 60));
    const bh = body.height + 44 + extra;
    const below = r ? r.centerY < H / 2 : false;
    let by = r ? (below ? r.bottom + 30 + bh / 2 : r.y - 30 - bh / 2) : 200;
    // A big target (the whole board): sit inside its bottom edge, clear of the slot bar (QA2-11).
    if (r && r.height > 300) by = r.bottom - bh / 2 - 24;
    by = Phaser.Math.Clamp(by, 90 + bh / 2, H - 20 - bh / 2);
    const bx = W / 2;
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.12).fillRoundedRect(-bw / 2, -bh / 2 + 6, bw, bh, 24);
    g.fillStyle(0xffffff, 1).fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 24);
    if (r) {
      const tx = Phaser.Math.Clamp(r.centerX - bx, -bw / 2 + 40, bw / 2 - 40);
      if (below) g.fillTriangle(tx - 18, -bh / 2 + 1, tx + 18, -bh / 2 + 1, tx, -bh / 2 - 20);
      else g.fillTriangle(tx - 18, bh / 2 - 1, tx + 18, bh / 2 - 1, tx, bh / 2 + 20);
    }
    body.setY(-extra / 2);
    const parts: Phaser.GameObjects.GameObject[] = [g, body];
    if (extra) parts.push(text(scene, 0, bh / 2 - 30, this.t.tapContinue, 22, THEME.softHex, '600'));
    const bubble = scene.add.container(bx, by, parts);
    items.push(bubble);

    if (step.skippable && this.tut) {
      const s = text(scene, W - 70, 150, this.t.skip, 28, '#ffffff', '700').setInteractive({ useHandCursor: true });
      s.setPadding(24, 24, 24, 24);
      s.setBackgroundColor('rgba(51,49,59,0.6)');
      s.on('pointerdown', () => this.skip());
      items.push(s);
    }

    this.layer = scene.add.container(0, 0, items).setDepth(DEPTH);
    bubble.setAlpha(0);
    scene.tweens.add({ targets: bubble, alpha: 1, duration: 180 });
    if (step.hand && r) this.hand = this.makeHand(r);
  }

  private makeHand(r: Phaser.Geom.Rectangle): Phaser.GameObjects.Container {
    const scene = this.host.sceneRef;
    const finger = text(scene, 0, 0, '👆', 64);
    const c = scene.add.container(r.centerX + 30, r.bottom - 10, [finger]).setDepth(DEPTH + 2);
    // Less motion: the finger stays still, pointing at the card.
    if (!reducedMotion()) scene.tweens.add({ targets: finger, y: -12, duration: 350, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    return c;
  }

  private clearHand(): void {
    this.hand?.destroy();
    this.hand = undefined;
  }

  // ---------- blocking ----------

  /** If a pichkari here faces another colour with a pixel of its own colour hidden behind. */
  private blockedBy(pos: number, color: number): { front: number; hidden: number } | null {
    const g = this.host.game2;
    const line = g.line(pos);
    let front = -1;
    for (const cell of line) {
      if (g.painted[cell]) continue;
      if (front < 0) {
        // wantAt: a rain drum waiting for its base coat wants the base colour.
        if (g.wantAt(cell) === color) return null;
        front = cell;
        continue;
      }
      if (g.wantAt(cell) === color && !g.clouded[cell]) return { front, hidden: cell };
    }
    return null;
  }

  private drawBlockedPath(pos: number, front: number, hidden: number): void {
    const scene = this.host.sceneRef;
    const from = this.host.trackPoint(pos);
    const to = this.host.cellRect(hidden);
    const stop = this.host.cellRect(front);
    const g = scene.add.graphics().setDepth(DEPTH + 1);
    g.lineStyle(5, 0xb90d1b, 1);
    const tx = to.centerX;
    const ty = to.centerY;
    const n = 14;
    for (let i = 0; i < n; i += 2) {
      const a = i / n;
      const b = (i + 1) / n;
      g.lineBetween(from.x + (tx - from.x) * a, from.y + (ty - from.y) * a, from.x + (tx - from.x) * b, from.y + (ty - from.y) * b);
    }
    const cx = stop.centerX;
    const cy = stop.centerY;
    const k = Math.max(8, stop.width * 0.35);
    g.lineStyle(7, 0xb90d1b, 1);
    g.lineBetween(cx - k, cy - k, cx + k, cy + k);
    g.lineBetween(cx - k, cy + k, cx + k, cy - k);
    // Lives as long as the bubble.
    this.host.sceneRef.time.delayedCall(50, () => this.layer?.add(g));
  }
}
