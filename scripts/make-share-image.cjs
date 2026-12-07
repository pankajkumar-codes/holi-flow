/**
 * Draws public/share.png (1200x630), the picture WhatsApp and social apps show next to a
 * shared link. Uses the game's own level pictures and font. Run: node scripts/make-share-image.cjs [levelId ...]
 */
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const root = join(__dirname, '..');
const levels = JSON.parse(readFileSync(join(root, 'src/levels/levels.json'), 'utf8'));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['c1-02', 'c1-06', 'l023', 'c1-08', 'l029'];
const font = readFileSync(join(root, 'node_modules/@fontsource-variable/baloo-2/files/baloo-2-latin-wght-normal.woff2')).toString('base64');

const picture = (id) => {
  const l = levels.find((x) => x.id === id);
  if (!l) throw new Error(`no level ${id}`);
  const cs = Math.floor(200 / Math.max(l.width, l.height));
  let cells = '';
  l.pixels.forEach((c, i) => {
    if (c >= 0) cells += `<rect x="${(i % l.width) * cs}" y="${Math.floor(i / l.width) * cs}" width="${cs - 1}" height="${cs - 1}" rx="2" fill="${l.palette[c]}"/>`;
  });
  return `<div class="card"><svg width="${l.width * cs}" height="${l.height * cs}">${cells}</svg></div>`;
};

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: B; font-weight: 400 800; src: url(data:font/woff2;base64,${font}) format('woff2'); }
body { margin: 0; width: 1200px; height: 630px; background: #fdf6ec; font-family: B; color: #33313b; overflow: hidden; position: relative; }
.blob { position: absolute; border-radius: 50%; opacity: .9; }
h1 { position: absolute; left: 0; right: 0; top: 34px; margin: 0; text-align: center; font-size: 132px; font-weight: 800; color: #e0218a; letter-spacing: -2px; }
p { position: absolute; left: 0; right: 0; top: 196px; margin: 0; text-align: center; font-size: 44px; font-weight: 700; }
.row { position: absolute; left: 0; right: 0; bottom: 48px; display: flex; justify-content: center; gap: 22px; }
.card { width: 204px; height: 204px; background: #fff; border-radius: 28px; box-shadow: 0 8px 0 #eadfcc; display: flex; align-items: center; justify-content: center; }
</style>
<div class="blob" style="width:300px;height:300px;left:-110px;top:-120px;background:#ffe111"></div>
<div class="blob" style="width:240px;height:240px;right:-80px;top:-90px;background:#5dc3ff"></div>
<div class="blob" style="width:200px;height:200px;left:-70px;bottom:-90px;background:#30ab5f"></div>
<div class="blob" style="width:260px;height:260px;right:-100px;bottom:-120px;background:#f1a305"></div>
<h1>Holi Flow</h1><p>Paint India, one pichkari at a time</p>
<div class="row">${ids.map(picture).join('')}</div>`;

(async () => {
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.setContent(html);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: join(root, 'public/share.png') });
  await b.close();
})();
