/**
 * Builds src/levels/levels.json from the level plan: for each level, try queue seeds and
 * slot counts until the solver proves it winnable and the sensible-player fail rate lands
 * in its target band (or the closest found). Run: npm run levels
 */
import { writeFileSync } from 'node:fs';
import { buildLevel } from '../src/core/levelgen';
import { solve, rateDifficulty } from '../src/core/solver';
import { levelPlan, CHAPTERS, LEVELS_PER_CHAPTER } from '../src/levels/plan';
import type { LevelData } from '../src/core/types';

const out: (LevelData & { chapter: number; failRate: number })[] = [];
const t0 = Date.now();
for (const plan of levelPlan()) {
  let best: { level: LevelData; fail: number; dist: number } | null = null;
  outer: for (const slots of plan.slots) {
    for (let seed = 1; seed <= 40; seed++) {
      const level = buildLevel(plan.picture, { ...plan, slots, seed: seed * 31 + plan.n, clouds: plan.clouds, drums: plan.drums });
      const s = solve(level, 20_000);
      if (!s.solved) continue;
      const d = rateDifficulty(level, 60, seed);
      const [lo, hi] = plan.target;
      const dist = d.failRate < lo ? lo - d.failRate : d.failRate > hi ? d.failRate - hi : 0;
      if (!best || dist < best.dist) best = { level, fail: d.failRate, dist };
      if (dist === 0) break outer;
    }
  }
  if (!best) throw new Error(`level ${plan.n}: no solvable queue found`);
  // Guided level 1: three big pichkaris so each stays on the track while the coach talks (QA2-3).
  if (plan.n === 1) {
    const total = best.level.pixels.filter((c) => c >= 0).length;
    const a = Math.ceil(total / 3);
    best.level.lanes = [[{ color: 0, shots: a }, { color: 0, shots: a }, { color: 0, shots: total - 2 * a }]];
    if (!solve(best.level).solved) throw new Error('level 1 override unsolvable');
  }
  out.push({ ...best.level, chapter: plan.chapter, failRate: best.fail });
  const l = best.level;
  console.log(
    `${String(plan.n).padStart(3)} ${l.name.padEnd(14)} ${l.width}x${l.height} slots=${l.slots} lanes=${l.lanes.length} pk=${l.lanes.flat().length}` +
      `${l.jodi ? ' jodi' : ''}${l.lanes.flat().some((p) => p.toli) ? ' toli' : ''}${l.clouds ? ` clouds=${l.clouds.length}` : ''}${l.drums ? ` drums=${l.drums.length}` : ''} fail=${best.fail.toFixed(2)} target=${plan.target.map((x) => x.toFixed(2)).join('-')}${best.dist ? ' MISS' : ''}`,
  );
}
writeFileSync(new URL('../src/levels/levels.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(`${out.length} levels, ${CHAPTERS.length} chapters of ${LEVELS_PER_CHAPTER}, ${((Date.now() - t0) / 1000).toFixed(1)}s`);
