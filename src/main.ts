import Phaser from 'phaser';
import { ChapterScene, MenuScene } from './game/MenuScene';
import { AlbumScene } from './game/AlbumScene';
import { PlayScene } from './game/PlayScene';
import { H, THEME, W } from './game/theme';
import { startSync } from './game/account';
import { initPortal } from './platform/portals';
import { platform } from './platform';
import { load } from './game/storage';
import * as sfx from './game/audio';

let game: Phaser.Game | null = null;

// On a game portal, ads pause the game and mute it, then put both back.
const portal = initPortal({
  pause() {
    sfx.setSoundEnabled(false);
    game?.pause();
  },
  resume() {
    sfx.setSoundEnabled(load().settings.sound);
    game?.resume();
  },
});

const start = () => {
  startSync();
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'app',
    width: W,
    height: H,
    backgroundColor: THEME.bgHex,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, roundPixels: false },
    scene: [MenuScene, ChapterScene, AlbumScene, PlayScene],
  });
  // Handle for automated browser tests.
  (window as unknown as { __holi: Phaser.Game }).__holi = game;
  game.events.once('ready', () => platform().loadingFinished());
};

// Wait for the web font so canvas text does not render in a fallback first.
const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
const fontsReady = fonts?.load
  ? Promise.race([
      Promise.all([fonts.load('700 32px "Baloo 2"'), fonts.load('700 32px "Baloo 2"', 'होली')]),
      new Promise((r) => setTimeout(r, 1500)),
    ]).catch(() => {})
  : Promise.resolve();
// The portal SDK (if any) loads alongside the fonts; initPortal gives up by itself if it is slow.
void Promise.all([fontsReady, portal]).finally(start);
