import Phaser from 'phaser';
import { STRINGS } from './strings';
import { load, resetTutorial, save, wipeAll, type Speed } from './storage';
import * as sfx from './audio';
import { setMusic } from './music';
import { H, THEME, W, button, text } from './theme';
import { deleteMyData } from './api';
import { account, signInAvailable, signOut } from './account';
import { openSignup } from './signupSheet';
import { buzz, canVibrate, sheetIn, sheetOut } from './feel';
import { installOffer, promptInstall } from './install';

/** Bottom sheet with every setting. Calls onClose(changed) when dismissed. */
export function openSettings(scene: Phaser.Scene, onClose: (opts: { replayTutorial: boolean; redraw: boolean; symbols: boolean; wiped: boolean }) => void): void {
  const st = load().settings;
  const t = STRINGS[st.lang];
  const items: Phaser.GameObjects.GameObject[] = [];
  let replayTutorial = false;
  // Only settings that change what is drawn need the screen rebuilt (QA2-1).
  let redraw = false;
  // Symbols can be redrawn in place, so they don't restart a level (QA3-2).
  let symbols = false;
  let wiped = false;
  const scrim = scene.add.rectangle(W / 2, H / 2, W, H, THEME.scrim, 0.55).setInteractive().setDepth(60);
  const withAccount = signInAvailable();
  const sheetTop = withAccount ? 150 : 250;
  const sheet = scene.add.graphics().setDepth(61);
  sheet.fillStyle(0xffffff, 1).fillRoundedRect(0, sheetTop, W, H - sheetTop + 40, 40);
  // Taps on the white sheet itself (title, gaps between rows) must not fall through to the
  // scrim and close it (QA3-3); only the dark area above, Done or Esc close it.
  const sheetBlock = scene.add.zone(W / 2, (sheetTop + H) / 2, W, H - sheetTop).setInteractive().setDepth(61);
  items.push(scrim, sheet, sheetBlock);
  items.push(text(scene, W / 2, sheetTop + 60, t.settings, 40, THEME.inkHex, '700').setDepth(62));

  const row = (y: number, label: string) => items.push(text(scene, 60, y, label, 30, THEME.inkHex, '600').setOrigin(0, 0.5).setDepth(62));

  const segmented = (y: number, options: { label: string; value: string }[], current: string, onPick: (v: string) => void) => {
    const w = 380;
    const x0 = W - 40 - w;
    const segW = w / options.length;
    const g = scene.add.graphics().setDepth(62);
    const labels = options.map((o, i) => text(scene, x0 + segW * i + segW / 2, y, o.label, 24, THEME.inkHex, '700').setDepth(63));
    const draw = (val: string) => {
      g.clear();
      g.fillStyle(THEME.cardSunk, 1).fillRoundedRect(x0, y - 36, w, 72, 36);
      options.forEach((o, i) => {
        if (o.value !== val) return;
        g.fillStyle(0xffffff, 1).fillRoundedRect(x0 + segW * i + 4, y - 32, segW - 8, 64, 32);
        g.lineStyle(3, THEME.accent, 1).strokeRoundedRect(x0 + segW * i + 4, y - 32, segW - 8, 64, 32);
      });
      labels.forEach((l, i) => l.setColor(options[i].value === val ? THEME.brandDarkHex : THEME.inkHex));
    };
    draw(current);
    options.forEach((o, i) => {
      const z = scene.add.zone(x0 + segW * i + segW / 2, y, segW, 88).setInteractive({ useHandCursor: true }).setDepth(64);
      z.on('pointerdown', () => {
        onPick(o.value);
        draw(o.value);
      });
      items.push(z);
    });
    items.push(g, ...labels);
  };

  const toggle = (y: number, value: boolean, onFlip: (v: boolean) => void) => {
    const g = scene.add.graphics().setDepth(62);
    let v = value;
    const draw = () => {
      g.clear();
      g.fillStyle(v ? THEME.accent : THEME.trackEdge, 1).fillRoundedRect(W - 40 - 96, y - 28, 96, 56, 28);
      g.fillStyle(0xffffff, 1).fillCircle(v ? W - 40 - 28 : W - 40 - 68, y, 24);
    };
    draw();
    const z = scene.add.zone(W - 40 - 48, y, 140, 88).setInteractive({ useHandCursor: true }).setDepth(64);
    z.on('pointerdown', () => {
      v = !v;
      onFlip(v);
      draw();
    });
    items.push(g, z);
  };

  let y = sheetTop + 150;
  row(y, t.speed.normal === 'Normal' ? 'Speed' : 'गति');
  segmented(y, (['slow', 'normal', 'fast'] as Speed[]).map((v) => ({ label: t.speed[v], value: v })), st.speed, (v) => {
    st.speed = v as Speed;
    save();
  });
  // Rows sit 100 apart so the optional Vibration row still fits on a phone.
  y += 100;
  row(y, t.sound);
  // One row for both: no sound, effects only, or effects plus the dhol music loop.
  const level = !st.sound ? 'off' : st.music ? 'all' : 'fx';
  segmented(y, [{ label: t.soundOff, value: 'off' }, { label: t.soundFx, value: 'fx' }, { label: t.soundAll, value: 'all' }], level, (v) => {
    st.sound = v !== 'off';
    st.music = v === 'all';
    // Turning on: effects first (music needs the audio context). Turning off: music
    // fades on its own context either way.
    sfx.setSoundEnabled(st.sound);
    setMusic(st.sound && st.music);
    save();
  });
  if (canVibrate()) {
    y += 100;
    row(y, t.vibration);
    toggle(y, st.vibration, (v) => {
      st.vibration = v;
      save();
      buzz('deploy');
    });
  }
  y += 100;
  row(y, t.colourblind);
  toggle(y, st.symbols, (v) => {
    st.symbols = v;
    symbols = true;
    save();
  });
  y += 100;
  row(y, t.relax);
  items.push(text(scene, 60, y + 34, t.relaxSub, 22, THEME.softHex, '600').setOrigin(0, 0.5).setDepth(62));
  toggle(y, st.relax, (v) => {
    st.relax = v;
    redraw = true;
    save();
  });
  y += 120;
  row(y, 'Language / भाषा');
  segmented(y, [{ label: 'English', value: 'en' }, { label: 'हिंदी', value: 'hi' }], st.lang, (v) => {
    st.lang = v as 'en' | 'hi';
    redraw = true;
    save();
  });
  if (withAccount) {
    y += 104;
    const acc = account();
    if (acc) {
      const who = text(scene, 60, y, t.signedInAs.replace('{e}', !acc.email ? '✓' : acc.email.length > 24 ? acc.email.slice(0, 22) + '…' : acc.email), 24, THEME.inkHex, '600').setOrigin(0, 0.5).setDepth(62);
      const out = button(scene, W - 40 - 110, y, 220, 72, t.signOut, async () => {
        await signOut();
        close();
      }, { fill: THEME.cardSunk, color: THEME.inkHex, size: 24 });
      out.setDepth(62);
      items.push(who, out);
    } else {
      const sign = button(scene, W / 2, y, 640, 80, t.signIn, () => openSignup(scene, null, (ok) => ok && close()), { fill: THEME.cardSunk, color: THEME.brandDarkHex, size: 26 });
      sign.setDepth(62);
      items.push(sign);
    }
  }
  y += 116;
  // Install shows only where it can work: a browser prompt, or the iPhone Share steps.
  const offer = installOffer();
  const bw = offer ? 200 : 250;
  const bx = offer ? 215 : 135;
  const how = button(scene, W / 2 - bx, y, bw, 80, t.howToPlay, () => {
    resetTutorial();
    replayTutorial = true;
    close();
  }, { fill: THEME.cardSunk, color: THEME.inkHex, size: offer ? 22 : 26 });
  const priv = button(scene, offer ? W / 2 : W / 2 + bx, y, bw, 80, t.privacy, () => {
    window.open('./privacy.html', '_blank', 'noopener');
  }, { fill: THEME.cardSunk, color: THEME.inkHex, size: offer ? 22 : 26 });
  how.setDepth(62);
  priv.setDepth(62);
  items.push(how, priv);
  if (offer) {
    // The message shows as a card over the button row for a few seconds, so it fits
    // however many settings rows sit above.
    const rowY = y;
    const note = (msg: string) => {
      const label = text(scene, 0, 0, msg, 22, THEME.brandDarkHex, '700').setWordWrapWidth(W - 140).setAlign('center');
      const h = Math.max(88, label.height + 32);
      const bg = scene.add.graphics();
      bg.fillStyle(0xfff6c8, 1).fillRoundedRect(-(W - 80) / 2, -h / 2, W - 80, h, 28);
      bg.lineStyle(3, THEME.accent, 1).strokeRoundedRect(-(W - 80) / 2, -h / 2, W - 80, h, 28);
      const card = scene.add.container(W / 2, rowY, [bg, label]).setDepth(66).setName('installNote');
      all.add(card);
      scene.tweens.add({ targets: card, alpha: 0, delay: 5000, duration: 300, onComplete: () => card.destroy() });
    };
    const inst = button(scene, W / 2 + bx, y, bw, 80, t.installApp, async () => {
      if (offer === 'ios') {
        note(t.installIos);
        return;
      }
      if (await promptInstall()) note(t.installed);
      inst.setVisible(false);
    }, { fill: THEME.accent, color: '#ffffff', size: 22 });
    inst.setDepth(62).setName('install');
    items.push(inst);
  }
  // Delete needs a second tap to confirm (no browser dialogs).
  let armed = false;
  const signedIn = account();
  const delLabel = signedIn ? t.deleteAccount : t.deleteData;
  const del = text(scene, W / 2, y + 74, delLabel, 24, '#b90d1b', '700').setDepth(64).setInteractive({ useHandCursor: true });
  del.setPadding(80, 30, 80, 30);
  del.on('pointerdown', async () => {
    if (!armed) {
      armed = true;
      del.setText(`${delLabel}? ✓`);
      return;
    }
    del.disableInteractive();
    await deleteMyData(signedIn?.token);
    wipeAll();
    wiped = true;
    del.setText(signedIn ? t.accountDeleted : t.deleted);
    scene.time.delayedCall(1200, () => close());
  });
  items.push(del);
  const done = button(scene, W / 2, y + 160, 520, 88, t.done, () => close());
  done.setDepth(62);
  items.push(done);

  const all = scene.add.container(0, 0, items).setDepth(60);
  const enter = sheetIn(H);
  all.setPosition(0, enter.y).setAlpha(enter.alpha);
  scene.tweens.add({ targets: all, ...enter.tween });
  scrim.on('pointerdown', () => close());
  // Esc closes it too, like Done (QA3-4).
  const onEsc = () => close();
  scene.input.keyboard?.on('keydown-ESC', onEsc);
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    scene.input.keyboard?.off('keydown-ESC', onEsc);
    scene.tweens.add({ targets: all, ...sheetOut(H), onComplete: () => { all.destroy(); onClose({ replayTutorial, redraw, symbols, wiped }); } });
  }
}
