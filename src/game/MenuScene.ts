import Phaser from 'phaser';
import { LEVELS } from './levels';
import { STRINGS } from './strings';
import { load, save } from './storage';
import * as sfx from './audio';
import { THEME, W, hexToInt, text } from './theme';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create(): void {
    if (!this.textures.exists('dot')) {
      const g = this.make.graphics({ x: 0, y: 0 }, false);
      g.fillStyle(0xffffff, 1).fillCircle(8, 8, 8);
      g.generateTexture('dot', 16, 16);
      g.destroy();
    }
    const s = load();
    sfx.setSoundEnabled(s.settings.sound);
    const t = STRINGS[s.settings.lang];
    this.cameras.main.setBackgroundColor(THEME.bg);

    // Powder splashes behind the title.
    const deco = this.add.graphics();
    const tones = [0xe0218a, 0xff9933, 0xf7c531, 0x3fa34d, 0x3f3d99, 0x4fb8e8];
    const rnd = new Phaser.Math.RandomDataGenerator(['holi']);
    for (let i = 0; i < 40; i++) {
      deco.fillStyle(tones[i % tones.length], 0.12 + rnd.frac() * 0.12);
      deco.fillCircle(rnd.between(40, 680), rnd.between(40, 250), rnd.between(8, 46));
    }
    text(this, W / 2, 120, t.title, 92, THEME.accentHex, '800');
    text(this, W / 2, 200, t.tagline, 28, THEME.softHex);
    text(this, W / 2, 290, t.chapter1, 38, THEME.inkHex, '700');

    const cols = 3;
    const tile = 196;
    const gap = 22;
    const x0 = W / 2 - ((cols - 1) * (tile + gap)) / 2;
    LEVELS.forEach((lvl, i) => {
      const cx = x0 + (i % cols) * (tile + gap);
      const cy = 430 + Math.floor(i / cols) * (tile + gap);
      const done = !!s.completed[lvl.id];
      const unlocked = i === 0 || !!s.completed[LEVELS[i - 1].id] || done;
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.06).fillRoundedRect(cx - tile / 2, cy - tile / 2 + 6, tile, tile, 28);
      g.fillStyle(unlocked ? 0xffffff : 0xf1e8db, 1).fillRoundedRect(cx - tile / 2, cy - tile / 2, tile, tile, 28);
      // Thumbnail: painted if finished, faint silhouette otherwise.
      const cs = Math.floor(140 / Math.max(lvl.width, lvl.height));
      const tx = cx - (lvl.width * cs) / 2;
      const ty = cy - 12 - (lvl.height * cs) / 2;
      lvl.pixels.forEach((c, p) => {
        if (c < 0) return;
        const col = done ? hexToInt(lvl.palette[c]) : unlocked ? 0xe4ddd3 : 0xe9dfd1;
        g.fillStyle(col, 1).fillRect(tx + (p % lvl.width) * cs, ty + Math.floor(p / lvl.width) * cs, cs, cs);
      });
      text(this, cx, cy + tile / 2 - 26, unlocked ? `${i + 1}  ${lvl.name}` : '🔒', 22, unlocked ? THEME.inkHex : THEME.softHex, '700');
      const zone = this.add.zone(cx, cy, tile, tile).setInteractive({ useHandCursor: unlocked });
      zone.on('pointerdown', () => {
        if (!unlocked) {
          this.tweens.add({ targets: g, x: 6, duration: 40, yoyo: true, repeat: 2 });
          return;
        }
        sfx.tap();
        this.scene.start('play', { index: i });
      });
    });

    const lang = text(this, W / 2, 1225, t.language, 30, THEME.accentHex, '700').setInteractive({ useHandCursor: true });
    lang.setPadding(30, 20, 30, 20);
    lang.on('pointerdown', () => {
      s.settings.lang = s.settings.lang === 'en' ? 'hi' : 'en';
      save();
      this.scene.restart();
    });
  }
}
