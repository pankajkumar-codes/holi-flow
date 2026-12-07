import Phaser from 'phaser';
import { ChapterScene, MenuScene } from './game/MenuScene';
import { AlbumScene } from './game/AlbumScene';
import { PlayScene } from './game/PlayScene';
import { BoardScene } from './game/BoardScene';
import { FestivalScene } from './game/FestivalScene';
import { H, THEME, W } from './game/theme';
import { startSync } from './game/account';
import { initMusic, musicPlaying, setMusic } from './game/music';
import { load } from './game/storage';
import { initInstall, registerOffline } from './game/install';
import { applyCvdPreview } from './game/cvdPreview';
import { initPortal } from './platform/portals';
import { platform } from './platform';
import * as sfx from './game/audio';
import { pauseReasons, watchRotate } from './game/rotate';

initInstall();
registerOffline();
applyCvdPreview();

let game: Phaser.Game | null = null;
const pauses = pauseReasons(
  () => game?.pause(),
  () => game?.resume(),
);

// On a game portal, ads pause the game and mute it (effects and music), then put both back.
const portal = initPortal({
  pause() {
    sfx.setSoundEnabled(false);
    setMusic(false);
    pauses.hold('ad');
  },
  resume() {
    const st = load().settings;
    sfx.setSoundEnabled(st.sound);
    setMusic(st.sound && st.music);
    pauses.release('ad');
  },
});

const start = () => {
  startSync();
  const st = load().settings;
  initMusic(st.sound && st.music);
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'app',
    width: W,
    height: H,
    backgroundColor: THEME.bgHex,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, roundPixels: false },
    scene: [MenuScene, ChapterScene, AlbumScene, PlayScene, BoardScene, FestivalScene],
  });
  // Handle for automated browser tests.
  (window as unknown as { __holi: Phaser.Game }).__holi = game;
  (window as unknown as { __holiMusic: () => boolean }).__holiMusic = musicPlaying;
  game.events.once('ready', () => platform().loadingFinished());
  // Sideways phone: the page shows "Turn your phone upright"; the game waits under it.
  game.events.once('ready', () => watchRotate((sideways) => (sideways ? pauses.hold('rotate') : pauses.release('rotate'))));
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
