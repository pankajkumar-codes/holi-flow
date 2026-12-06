import Phaser from 'phaser';
import { ChapterScene, MenuScene } from './game/MenuScene';
import { AlbumScene } from './game/AlbumScene';
import { PlayScene } from './game/PlayScene';
import { BoardScene } from './game/BoardScene';
import { FestivalScene } from './game/FestivalScene';
import { H, THEME, W } from './game/theme';
import { startSync } from './game/account';
import { initMusic, musicPlaying } from './game/music';
import { load } from './game/storage';
import { initInstall, registerOffline } from './game/install';
import { applyCvdPreview } from './game/cvdPreview';

initInstall();
registerOffline();
applyCvdPreview();

const start = () => {
  startSync();
  const st = load().settings;
  initMusic(st.sound && st.music);
  const game = new Phaser.Game({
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
};

// Wait for the web font so canvas text does not render in a fallback first.
const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
if (fonts?.load) {
  Promise.race([
    Promise.all([fonts.load('700 32px "Baloo 2"'), fonts.load('700 32px "Baloo 2"', 'होली')]),
    new Promise((r) => setTimeout(r, 1500)),
  ]).finally(start);
} else {
  start();
}
