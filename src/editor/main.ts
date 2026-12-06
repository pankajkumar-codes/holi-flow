/**
 * Developer level editor (editor.html). Served by `npm run dev` only; the production build
 * contains just the game. Draw on the grid, check with the solver, play-test in the real
 * game, and paste the generated entry into src/levels/pictures.ts.
 */
import { MASTER_PALETTE } from '../core/palette';
import { buildAndCheck, gridToRows, pictureSpecSource, rowsToGrid, type BuildOptions } from '../core/editorTools';

export const EDITOR_KEY = 'holiflow.editor.level';
const DRAFT_KEY = 'holiflow.editor.draft';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const num = (id: string) => Number(($<HTMLInputElement>(id)).value);
const canvas = $<HTMLCanvasElement>('grid');
const ctx = canvas.getContext('2d')!;
const report = $('report');
const out = $<HTMLTextAreaElement>('out');

// Every master colour; mixed ones (like orange) become two-colour jodi pichkaris.
const keys = Object.keys(MASTER_PALETTE);
let brush = keys[0];
let grid: string[][] = rowsToGrid([], num('w'), num('h'));
const history: string[][][] = [];

function saveDraft(): void {
  localStorage.setItem(DRAFT_KEY, JSON.stringify({ rows: gridToRows(grid), id: $<HTMLInputElement>('id').value, name: $<HTMLInputElement>('name').value }));
}

function draw(): void {
  const w = grid[0].length;
  const h = grid.length;
  const cs = Math.floor(Math.min(canvas.width / w, canvas.height / h));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = grid[y][x];
      ctx.fillStyle = k === '.' ? '#fbf3e6' : MASTER_PALETTE[k].hex;
      ctx.fillRect(x * cs + 1, y * cs + 1, cs - 2, cs - 2);
    }
  }
}

function swatches(): void {
  const box = $('swatches');
  box.innerHTML = '';
  for (const k of [...keys, '.']) {
    const b = document.createElement('button');
    b.className = 'swatch';
    b.title = k === '.' ? 'Eraser' : `${MASTER_PALETTE[k].name.en} (${k})`;
    b.style.background = k === '.' ? '#fbf3e6' : MASTER_PALETTE[k].hex;
    b.textContent = k === '.' ? '⌫' : k;
    b.style.color = k === '.' ? '#33313b' : 'transparent';
    b.setAttribute('aria-pressed', String(k === brush));
    b.onclick = () => {
      brush = k;
      swatches();
    };
    box.appendChild(b);
  }
}

function cellFrom(e: PointerEvent): [number, number] | null {
  const r = canvas.getBoundingClientRect();
  const w = grid[0].length;
  const h = grid.length;
  const cs = Math.floor(Math.min(canvas.width / w, canvas.height / h));
  const x = Math.floor(((e.clientX - r.left) * (canvas.width / r.width)) / cs);
  const y = Math.floor(((e.clientY - r.top) * (canvas.height / r.height)) / cs);
  return x >= 0 && y >= 0 && x < w && y < h ? [x, y] : null;
}

let painting = false;
canvas.addEventListener('pointerdown', (e) => {
  history.push(grid.map((r) => [...r]));
  painting = true;
  canvas.setPointerCapture(e.pointerId);
  paint(e);
});
canvas.addEventListener('pointermove', (e) => painting && paint(e));
canvas.addEventListener('pointerup', () => {
  painting = false;
  saveDraft();
});
function paint(e: PointerEvent): void {
  const c = cellFrom(e);
  if (!c) return;
  grid[c[1]][c[0]] = brush;
  draw();
}

function resize(): void {
  grid = rowsToGrid(gridToRows(grid), Math.max(4, Math.min(24, num('w'))), Math.max(4, Math.min(24, num('h'))));
  draw();
}
$('w').addEventListener('change', resize);
$('h').addEventListener('change', resize);
$('clear').onclick = () => {
  history.push(grid.map((r) => [...r]));
  grid = rowsToGrid([], grid[0].length, grid.length);
  draw();
  saveDraft();
};
$('undo').onclick = () => {
  const prev = history.pop();
  if (prev) grid = prev;
  draw();
  saveDraft();
};

function options(): BuildOptions {
  return { lanes: num('lanes'), slots: num('slots'), minShots: num('min'), maxShots: Math.max(num('min'), num('max')), clouds: num('clouds'), seed: num('seed'), tries: 40 };
}

function picture() {
  return { id: $<HTMLInputElement>('id').value.trim() || 'custom', name: $<HTMLInputElement>('name').value.trim() || 'Custom', rows: gridToRows(grid) };
}

function check() {
  report.className = '';
  report.textContent = 'Checking…';
  const o = options();
  const r = buildAndCheck(picture(), o);
  if (r.error) {
    report.className = 'bad';
    report.textContent = r.error;
    return null;
  }
  report.className = r.solved ? 'ok' : 'bad';
  report.textContent = r.solved
    ? `Solvable with seed ${r.seed} (${r.moves} taps).\n${r.pixels} pixels, ${r.pichkaris} pichkaris.\nRandom players lose ${(r.failRate * 100).toFixed(0)}% of the time.`
    : `No winnable queue in seeds ${o.seed}-${o.seed + o.tries - 1}.\nTry more track spaces, more lanes or bigger pichkaris.`;
  if (r.solved) out.value = pictureSpecSource(picture(), { ...o, seed: r.seed }, r.failRate);
  return r;
}
$('check').onclick = () => setTimeout(check, 10);
$('play').onclick = () => {
  const r = check();
  if (!r?.solved || !r.level) return;
  localStorage.setItem(EDITOR_KEY, JSON.stringify(r.level));
  window.open('./index.html?editor=1', '_blank');
};
$('copy').onclick = () => void navigator.clipboard.writeText(out.value);
$('load').onclick = () => {
  const rows = [...out.value.matchAll(/'([A-Z.]+)'/g)].map((m) => m[1]).filter((r) => r.length > 0 && !/^c\d/.test(r));
  if (!rows.length) return;
  $<HTMLInputElement>('w').value = String(Math.max(...rows.map((r) => r.length)));
  $<HTMLInputElement>('h').value = String(rows.length);
  history.push(grid.map((r) => [...r]));
  grid = rowsToGrid(rows, Math.max(...rows.map((r) => r.length)), rows.length);
  draw();
  saveDraft();
};

try {
  const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
  if (d?.rows?.length) {
    grid = rowsToGrid(d.rows, Math.max(num('w'), ...d.rows.map((r: string) => r.length)), Math.max(num('h'), d.rows.length));
    $<HTMLInputElement>('w').value = String(grid[0].length);
    $<HTMLInputElement>('h').value = String(grid.length);
    if (d.id) $<HTMLInputElement>('id').value = d.id;
    if (d.name) $<HTMLInputElement>('name').value = d.name;
  }
} catch {
  /* no draft */
}
swatches();
draw();
