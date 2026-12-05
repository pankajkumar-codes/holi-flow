/**
 * Builds src/levels/levels.json from the pictures: for each picture, try seeds until the
 * solver proves the level winnable and the random-player fail rate lands in its target band.
 * Run: npx vite-node scripts/build-levels.ts
 */
import { writeFileSync } from 'node:fs';
import { buildLevel } from '../src/core/levelgen';
import { solve, rateDifficulty } from '../src/core/solver';
import { CHAPTER_1 } from '../src/levels/pictures';
import type { LevelData } from '../src/core/types';

const out: LevelData[] = [];
for (const spec of CHAPTER_1) {
  let best: { level: LevelData; fail: number; dist: number } | null = null;
  for (let seed = 1; seed <= 300; seed++) {
    const level = buildLevel(spec, { ...spec, seed });
    const s = solve(level, 50_000);
    if (!s.solved) continue;
    const d = rateDifficulty(level, 120, seed);
    const [lo, hi] = spec.target;
    const dist = d.failRate < lo ? lo - d.failRate : d.failRate > hi ? d.failRate - hi : 0;
    if (!best || dist < best.dist) best = { level, fail: d.failRate, dist };
    if (dist === 0) break;
  }
  if (!best) throw new Error(`${spec.id}: no solvable seed found`);
  out.push(best.level);
  console.log(`${spec.id} ${spec.name.padEnd(14)} ${best.level.width}x${best.level.height} fail=${best.fail.toFixed(2)} pichkaris=${best.level.lanes.flat().length}${best.dist ? ' (outside target)' : ''}`);
}
writeFileSync(new URL('../src/levels/levels.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
