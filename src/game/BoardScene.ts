import Phaser from 'phaser';
import { STRINGS, type Strings } from './strings';
import { load } from './storage';
import { THEME, W, button, text } from './theme';
import { card } from './MenuScene';
import { boardTime, createMohalla, fetchBoard, forgetHiddenNickname, inviteLink, leaveGroup, reportName, setNickname, social, type BoardRow } from './mohalla';

/** Daily Rang leaderboard: the world, or a mohalla of friends joined by invite link. */
export class BoardScene extends Phaser.Scene {
  private day = 0;
  private tab = 'world';
  private list!: Phaser.GameObjects.Container;

  constructor() {
    super('board');
  }

  get t(): Strings {
    return STRINGS[load().settings.lang];
  }

  init(data: { day: number; tab?: string }): void {
    this.day = data.day;
    this.tab = data.tab ?? social().groups[0] ?? 'world';
  }

  create(): void {
    const t = this.t;
    this.cameras.main.setBackgroundColor(THEME.bg);
    const back = this.add.container(64, 72).setSize(88, 88).setInteractive({ useHandCursor: true });
    const bg = this.add.graphics();
    bg.fillStyle(THEME.lip, 1).fillCircle(0, 4, 32);
    bg.fillStyle(0xffffff, 1).fillCircle(0, 0, 32);
    bg.lineStyle(4, THEME.ink, 1).beginPath().moveTo(5, -12).lineTo(-7, 0).lineTo(5, 12).strokePath();
    back.add(bg);
    back.on('pointerdown', () => this.scene.start('menu'));
    text(this, W / 2, 52, `${t.daily} #${this.day}`, 24, THEME.softHex, '600');
    text(this, W / 2, 92, t.board, 38, THEME.inkHex, '700');

    // Tabs: World, then each mohalla.
    const tabs = ['world', ...social().groups];
    const tw = Math.min(200, 640 / tabs.length);
    tabs.forEach((id, i) => {
      const x = W / 2 - (tabs.length * tw) / 2 + i * tw + tw / 2;
      const on = id === this.tab;
      const g = this.add.graphics();
      g.fillStyle(on ? THEME.accent : THEME.cardSunk, 1).fillRoundedRect(x - tw / 2 + 4, 150, tw - 8, 60, 30);
      text(this, x, 180, id === 'world' ? t.world : `${t.mohalla} ${id.slice(0, 3)}`, 22, on ? '#ffffff' : THEME.inkHex, '700');
      this.add.zone(x, 180, tw, 88).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.scene.restart({ day: this.day, tab: id }));
    });

    card(this, 40, 236, 640, 640);
    this.list = this.add.container(0, 0);
    this.list.add(text(this, W / 2, 556, t.loading, 26, THEME.softHex, '600'));
    this.refresh();

    this.nicknameRow(930);
    if (this.tab === 'world') {
      button(this, W / 2, 1050, 520, 88, t.startMohalla, async () => {
        const code = await createMohalla();
        if (code) this.scene.restart({ day: this.day, tab: code });
        else this.flash(t.offline);
      }, { size: 30 });
    } else {
      const code = this.tab;
      button(this, W / 2 - 135, 1050, 250, 88, t.invite, () => void this.invite(code), { size: 28 });
      button(this, W / 2 + 135, 1050, 250, 88, t.leave, async () => {
        await leaveGroup(code);
        if (this.sys.isActive()) this.scene.restart({ day: this.day, tab: 'world' });
      }, { fill: THEME.cardSunk, color: THEME.inkHex, size: 28 });
      text(this, W / 2, 1130, t.mohallaCode.replace('{c}', code), 24, THEME.softHex, '700');
    }
    this.events.once('shutdown', () => this.unmountInput());
  }

  private refresh(): void {
    void fetchBoard(this.day, this.tab === 'world' ? undefined : this.tab).then((rows) => this.showRows(rows));
  }

  private showRows(rows: BoardRow[] | null): void {
    if (!this.sys.isActive()) return;
    this.list.removeAll(true);
    const t = this.t;
    if (!rows) {
      this.list.add(text(this, W / 2, 556, t.offline, 26, THEME.softHex, '600'));
      return;
    }
    if (!rows.length) {
      this.list.add(text(this, W / 2, 556, this.tab === 'world' ? t.boardEmpty : t.mohallaEmpty, 26, THEME.softHex, '600').setWordWrapWidth(560).setAlign('center'));
      return;
    }
    // Reports hid the name this player chose: say so once and clear the field (QA3-6).
    const hidden = rows.find((r) => r.me)?.nameHidden;
    if (hidden && forgetHiddenNickname(hidden)) {
      const field = document.getElementById('nickname') as HTMLInputElement | null;
      if (field) field.value = '';
      this.flash(t.nameHidden);
    }
    rows.slice(0, 12).forEach((r, i) => {
      const y = 276 + i * 50;
      const mine = !!r.me;
      if (mine) {
        const hl = this.add.graphics();
        hl.fillStyle(0xfde3f1, 1).fillRoundedRect(56, y - 22, 608, 44, 14);
        this.list.add(hl);
      }
      this.list.add([
        text(this, 90, y, `${r.rank}`, 24, r.rank <= 3 ? THEME.brandDarkHex : THEME.softHex, '800'),
        text(this, 130, y, r.nickname, 26, THEME.inkHex, mine ? '800' : '600').setOrigin(0, 0.5),
        text(this, r.rid ? 590 : 640, y, boardTime(r.ticks), 26, THEME.inkHex, '700').setOrigin(1, 0.5),
      ]);
      if (r.rid) this.reportFlag(y, r.nickname, r.rid);
    });
  }

  /** A small flag at the end of a named row; tapping it asks before reporting the name. */
  private reportFlag(y: number, name: string, rid: string): void {
    const g = this.add.graphics();
    g.lineStyle(3, THEME.soft, 1).beginPath().moveTo(-6, 12).lineTo(-6, -12).strokePath();
    g.fillStyle(THEME.soft, 1).fillTriangle(-6, -12, 10, -6, -6, 0);
    const flag = this.add.container(632, y, [g]).setSize(48, 48).setInteractive({ useHandCursor: true });
    flag.setName(`report-${rid}`);
    flag.on('pointerdown', () => this.confirmReport(name, rid, flag));
    this.list.add(flag);
  }

  private confirmReport(name: string, rid: string, flag: Phaser.GameObjects.Container): void {
    const t = this.t;
    const items: Phaser.GameObjects.GameObject[] = [];
    const shade = this.add.rectangle(W / 2, 640, W, 1280, 0x000000, 0.35).setInteractive().setDepth(50);
    items.push(shade, card(this, 70, 470, 580, 330).setDepth(51));
    items.push(text(this, W / 2, 560, t.reportAsk.replace('{n}', name), 28, THEME.inkHex, '700').setWordWrapWidth(500).setAlign('center').setDepth(52));
    // The nickname field is a page element above the canvas: hide it while the card is up.
    const field = document.getElementById('nickname');
    if (field) field.style.visibility = 'hidden';
    const close = () => {
      items.forEach((o) => o.destroy());
      if (field) field.style.visibility = '';
    };
    const go = button(this, W / 2 - 130, 720, 230, 84, t.report, async () => {
      close();
      const ok = await reportName(this.day, rid, this.tab === 'world' ? undefined : this.tab);
      if (!this.sys.isActive()) return;
      this.flash(ok ? t.reported : t.reportFailed);
      if (ok) flag.destroy();
    }, { size: 28 });
    const no = button(this, W / 2 + 130, 720, 230, 84, t.cancel, close, { fill: THEME.cardSunk, color: THEME.inkHex, size: 28 });
    go.setDepth(52);
    no.setDepth(52);
    items.push(go, no);
  }

  /** Nickname field: a real <input> over the canvas, so phones get their own keyboard. */
  private nicknameRow(y: number): void {
    text(this, 60, y, this.t.nickname, 26, THEME.inkHex, '600').setOrigin(0, 0.5);
    const input = document.createElement('input');
    input.id = 'nickname';
    input.maxLength = 16;
    input.value = social().nickname;
    input.placeholder = this.t.nicknameHint;
    input.setAttribute('aria-label', this.t.nickname);
    input.style.cssText = 'position:fixed;z-index:20;transform:translate(0,-50%);border:2px solid #d9c8ad;border-radius:12px;background:#fff;color:#33313b;font:600 16px "Baloo 2",system-ui,sans-serif;padding:6px 12px;box-sizing:border-box;';
    const place = () => {
      const r = this.game.canvas.getBoundingClientRect();
      const s = r.width / 720;
      input.style.left = `${r.left + 300 * s}px`;
      input.style.top = `${r.top + y * s}px`;
      input.style.width = `${360 * s}px`;
      input.style.height = `${Math.max(44, 64 * s)}px`;
    };
    place();
    window.addEventListener('resize', place);
    input.addEventListener('change', () => {
      const r = setNickname(input.value);
      input.value = r.nickname;
      if (r.blocked) this.flash(this.t.nicknameBlocked);
      // Show the new name on the board as soon as the server has it.
      void r.saved.then(() => this.refresh());
    });
    input.addEventListener('keydown', (e) => e.key === 'Enter' && input.blur());
    document.body.appendChild(input);
    this.unmountInput = () => {
      // Leaving while the field still has focus skips "change": save what was typed.
      setNickname(input.value);
      window.removeEventListener('resize', place);
      input.remove();
    };
  }

  private unmountInput: () => void = () => {};

  private async invite(code: string): Promise<void> {
    const link = inviteLink(code);
    const msg = this.t.inviteText.replace('{link}', link);
    const nav = navigator as Navigator & { share?: (d: { text: string }) => Promise<void> };
    if (nav.share) {
      try {
        await nav.share({ text: msg });
        return;
      } catch {
        /* fall back to copying */
      }
    }
    try {
      await navigator.clipboard.writeText(msg);
      this.flash(this.t.linkCopied);
    } catch {
      this.flash(link);
    }
  }

  private flash(msg: string): void {
    const tx = text(this, W / 2, 1200, msg, 24, THEME.brandDarkHex, '700').setWordWrapWidth(640).setAlign('center');
    this.tweens.add({ targets: tx, alpha: 0, delay: 2500, duration: 400, onComplete: () => tx.destroy() });
  }
}
