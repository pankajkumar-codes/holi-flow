import { describe, expect, it } from 'vitest';
import { Game, shotsByColor } from '../src/core/engine';
import type { LevelData } from '../src/core/types';
import levels from '../src/levels/levels.json';

const L = levels as LevelData[];

/** Shots left per colour (queue + track) must equal unpainted pixels per colour. */
function balanced(g: Game): boolean {
  const need = new Map<number, number>();
  g.level.pixels.forEach((c, i) => c >= 0 && !g.painted[i] && need.set(c, (need.get(c) ?? 0) + 1));
  const have = new Map<number, number>();
  const add = (c: number, n: number) => have.set(c, (have.get(c) ?? 0) + n);
  for (const lane of g.lanes) for (const p of lane) for (const [c, n] of shotsByColor(p)) add(c, n);
  // A toli on the track continues its rounds from the colour it fires next.
  for (const s of g.track) {
    if (!s.toli) add(s.color, s.shots);
    else for (let i = 0; i < s.shots; i++) add(s.toli[((s.fired ?? 0) + i) % s.toli.length], 1);
  }
  for (const [c, n] of need) if (have.get(c) !== n) return false;
  for (const [c, n] of have) if (n !== (need.get(c) ?? 0)) return false;
  return true;
}

describe('water balloon', () => {
  const lvl: LevelData = {
    id: 'b', name: 'b', palette: ['#f00', '#00f'], slots: 2, width: 4, height: 3,
    pixels: [0, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1],
    lanes: [[{ color: 0, shots: 3 }, { color: 1, shots: 4 }], [{ color: 0, shots: 2 }, { color: 1, shots: 3 }]],
    clouds: [9],
  };

  it('paints matching cells in the 3x3 and takes the same shots from the back of the queue', () => {
    const g = new Game(lvl);
    const ev = g.balloon(1); // centre (1,0): reds at 0,1,4,5
    const b = ev.find((e) => e.type === 'balloon');
    expect(b && b.type === 'balloon' && [...b.cells].sort()).toEqual([0, 1, 4, 5]);
    expect(g.remaining).toBe(12 - 4);
    // 4 red shots, back of the lanes first: lane 2's red 2 goes, then 2 of lane 1's red 3.
    expect(balanced(g)).toBe(true);
    expect(g.lanes[0].map((p) => p.shots)).toEqual([1, 4]);
    expect(g.lanes[1].map((p) => p.color)).toEqual([1]);
  });

  it('bursts clouds it lands on and next to', () => {
    const g = new Game(lvl);
    const ev = g.balloon(10); // blues around (2,2): 6, 7, 9 (clouded), 10, 11
    expect(g.clouded[9]).toBe(0);
    expect(g.painted[9]).toBe(1);
    expect(g.remaining).toBe(12 - 5);
    expect(ev.some((e) => e.type === 'balloon')).toBe(true);
    expect(balanced(g)).toBe(true);
  });

  it('takes shots from pichkaris on the track when the queue has none left', () => {
    const g = new Game(lvl);
    g.deploy(0); // red 3 on track
    g.step();
    g.deploy(1); // red 2 on track; no reds left in queue
    const before = g.track.length;
    const ev = g.balloon(8); // reds left near (0,2)
    expect(balanced(g)).toBe(true);
    if (ev.some((e) => e.type === 'empty')) expect(g.track.length).toBeLessThan(before);
  });

  it('does nothing on painted, empty or mixed cells', () => {
    const g = new Game(lvl);
    g.balloon(0);
    expect(g.balloon(0)).toEqual([]);
    const mixed: LevelData = { ...lvl, palette: ['#f00', '#00f', '#808'], pixels: lvl.pixels.map((c, i) => (i === 3 ? 2 : c)), mixes: [{ a: 0, b: 1, result: 2 }],
      lanes: [[{ color: 0, shots: 6 }], [{ color: 1, shots: 7 }]], clouds: [] };
    expect(new Game(mixed).balloon(3)).toEqual([]);
  });

  it('can finish the picture', () => {
    const tiny: LevelData = { id: 't', name: 't', palette: ['#f00'], slots: 1, width: 2, height: 2, pixels: [0, 0, 0, -1], lanes: [[{ color: 0, shots: 3 }]] };
    const g = new Game(tiny);
    const ev = g.balloon(0);
    expect(g.status).toBe('won');
    expect(ev.at(-1)).toEqual({ type: 'won' });
    expect(g.queued()).toBe(0);
  });

  it('never takes shots from a toli pichkari, and paints only as many cells as plain shots allow', () => {
    // 3x1: colours 0 0 1. Colour 0 has one plain shot and one inside a toli [1, 0].
    const t: LevelData = { id: 't', name: 't', width: 3, height: 1, palette: ['#e0218a', '#ff9933'], pixels: [0, 0, 1], slots: 2, lanes: [[{ color: 0, shots: 1 }], [{ color: 1, shots: 2, toli: [1, 0] }]] };
    const g = new Game(t);
    expect(g.balloonCells(0)).toEqual([0]);
    g.balloon(0);
    expect(g.lanes[1][0]).toMatchObject({ shots: 2, toli: [1, 0] });
    expect(balanced(g)).toBe(true);
    expect(g.balloonCells(1)).toEqual([]); // the only colour-0 shot left is in the toli
  });

  it('keeps shot counts exact on real levels at any point', () => {
    // Includes the toli levels from 41 on.
    for (const level of [...L.slice(5, 40), ...L.filter((l) => l.lanes.flat().some((p) => p.toli))]) {
      if (level.mixes?.length) continue;
      const g = new Game(level);
      let i = 0;
      while (g.status === 'playing' && i++ < 400) {
        for (let lane = 0; lane < g.lanes.length; lane++) if (g.canDeploy(lane)) { g.deploy(lane); break; }
        g.step();
        if (i % 37 === 0) {
          const cell = level.pixels.findIndex((c, k) => c >= 0 && !g.painted[k]);
          if (cell >= 0) g.balloon(cell);
          expect(balanced(g), level.id).toBe(true);
        }
      }
    }
  });
});

describe('earning balloons', () => {
  it('starts with a few, earns one every 3 new pictures, caps out, and spends one at a time', async () => {
    const st = await import('../src/game/storage');
    const d = st.load();
    d.completed = {};
    d.balloons = st.BALLOON_START;
    const earned = [1, 2, 3, 4, 5, 6].map((n) => st.markCompleted(`lvl-${n}`, 100));
    expect(earned).toEqual([false, false, true, false, false, true]);
    expect(d.balloons).toBe(st.BALLOON_START + 2);
    // Replaying a finished picture earns nothing.
    expect(st.markCompleted('lvl-3', 50)).toBe(false);
    d.balloons = st.BALLOON_MAX;
    for (let n = 7; n <= 9; n++) st.markCompleted(`lvl-${n}`, 100);
    expect(d.balloons).toBe(st.BALLOON_MAX);
    d.balloons = 1;
    expect(st.spendBalloon()).toBe(true);
    expect(st.spendBalloon()).toBe(false);
    expect(d.balloons).toBe(0);
  });
});

describe('water balloon and rain drums', () => {
  // 3x1 strip of colour 0; the middle cell is a drum that needs a colour-1 base coat first.
  const lvl: LevelData = {
    id: 'bd', name: 'bd', palette: ['#e0218a', '#ff9933'], slots: 2, width: 3, height: 1,
    pixels: [0, 0, 0],
    lanes: [[{ color: 0, shots: 3 }], [{ color: 1, shots: 1 }]],
    drums: [{ cell: 1, base: 1 }],
  };
  const shots = (g: Game, c: number) => g.lanes.flat().filter((p) => p.color === c).reduce((n, p) => n + p.shots, 0);

  it('skips an uncoated drum next to the throw: it keeps needing its base, and its shots are untouched', () => {
    const g = new Game(lvl);
    expect(g.balloonCells(0)).toEqual([0]);
    g.balloon(0);
    expect(g.painted[0]).toBe(1);
    expect(g.painted[1]).toBe(0);
    expect(g.needsBase[1]).toBeTruthy();
    expect(shots(g, 0)).toBe(2);
    expect(shots(g, 1)).toBe(1);
  });

  it('a throw aimed at an uncoated drum paints nothing', () => {
    const g = new Game(lvl);
    expect(g.balloonCells(1)).toEqual([]);
    expect(g.balloon(1)).toEqual([]);
    expect(shots(g, 0)).toBe(3);
  });
});
