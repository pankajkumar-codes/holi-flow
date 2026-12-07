import Phaser from 'phaser';
import { STRINGS } from './strings';
import { load, markTip, tipSeen } from './storage';
import { H, THEME, W, button, text } from './theme';
import { account, mountGoogleButton, signInAvailable } from './account';
import { track } from './telemetry';
import { LEVELS } from './levels';

/** Gentle asks: after 5 finished pictures, once more after 20. Never forced. */
const ASKS: [number, string][] = [[5, 'signup5'], [20, 'signup20']];

export function shouldAskSignup(): string | null {
  if (!signInAvailable() || account()) return null;
  // Count main pictures only: festival wins (fx-*) also land in completed.
  const c = load().completed;
  const done = LEVELS.filter((l) => c[l.id]).length;
  for (const [n, id] of ASKS) if (done >= n && !tipSeen(id)) return id;
  return null;
}

/** The "Saved!" confirmation shows once on the next screen after signing in. */
let signedInToast = false;
/** Shows "Saved!" on whichever screen comes next (level, home or chapter), then forgets it. */
export function showSignedInToast(scene: Phaser.Scene): void {
  if (!signedInToast) return;
  signedInToast = false;
  const toast = text(scene, W / 2, 150, STRINGS[load().settings.lang].signedIn, 26, THEME.brandDarkHex, '700').setDepth(40);
  scene.tweens.add({ targets: toast, alpha: 0, delay: 2500, duration: 400, onComplete: () => toast.destroy() });
}

/** Bottom sheet with Google's button and "Maybe later". onClose(signedIn). */
export function openSignup(scene: Phaser.Scene, askId: string | null, onClose: (signedIn: boolean) => void): void {
  const t = STRINGS[load().settings.lang];
  if (askId) {
    for (const [, id] of ASKS) {
      markTip(id);
      if (id === askId) break;
    }
    track('signup_prompt', { ask: askId });
  }
  const top = 700;
  const scrim = scene.add.rectangle(W / 2, H / 2, W, H, THEME.scrim, 0.55).setInteractive().setDepth(70);
  const g = scene.add.graphics().setDepth(71);
  g.fillStyle(0xffffff, 1).fillRoundedRect(0, top, W, H - top + 40, 40);
  const title = text(scene, W / 2, top + 70, t.signupTitle, 44, THEME.accentHex, '800').setDepth(72);
  const sub = text(scene, W / 2, top + 150, t.signupSub, 26, THEME.softHex, '600').setDepth(72).setWordWrapWidth(600).setAlign('center');
  const status = text(scene, W / 2, top + 330, '', 24, THEME.brandDarkHex, '700').setDepth(72);
  let closed = false;
  let unmount = () => {};
  const close = (ok: boolean) => {
    if (closed) return;
    closed = true;
    unmount();
    [scrim, g, title, sub, status, later].forEach((o) => o.destroy());
    if (!ok) track('signup_later');
    onClose(ok);
  };
  const later = button(scene, W / 2, top + 430, 520, 84, t.maybeLater, () => close(false), { fill: THEME.cardSunk, color: THEME.inkHex, size: 30 }).setDepth(72);
  unmount = mountGoogleButton(scene.game.canvas, W / 2, top + 260, 520, load().settings.lang, (ok) => {
    // Close straight away on success: a delayed close on the game clock was seen not to
    // fire on a very slow machine (issue #2), leaving the player stuck on the sheet.
    if (ok) {
      signedInToast = true;
      close(true);
    }
    else status.setText(t.signinFailed);
  });
}
