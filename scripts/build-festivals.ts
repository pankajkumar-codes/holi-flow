/**
 * Builds src/levels/festivals.json from src/levels/festivalPictures.ts: each picture gets
 * the first seed (and slot count) the solver can win, aiming for a gentle fail rate.
 * Run: npm run festivals
 */
import { writeFileSync } from 'node:fs';
import { buildLevel } from '../src/core/levelgen';
import { rateDifficulty, solve } from '../src/core/solver';
import { FESTIVAL_PICTURES } from '../src/levels/festivalPictures';
import type { LevelData } from '../src/core/types';

/** Bigger pictures get bigger pichkaris, as in src/levels/plan.ts. */
const pixels = (rows: string[]) => rows.join('').replace(/\./g, '').length;

const out: (LevelData & { festival: string; reward?: true })[] = [];
for (const [festival, pics] of Object.entries(FESTIVAL_PICTURES)) {
  pics.forEach((pic, i) => {
    let best: { level: LevelData; fail: number } | null = null;
    outer: for (const slots of [3, 4]) {
      for (let seed = 1; seed <= 40; seed++) {
        const big = Math.ceil(pixels(pic.rows) / 28);
        const shots = big > 10 ? { minShots: Math.round(big / 2), maxShots: big } : { minShots: 4, maxShots: 10 };
        const level = buildLevel(pic, { lanes: 3, slots, ...shots, seed: seed * 17 + i });
        if (!solve(level, 20_000).solved) continue;
        const fail = rateDifficulty(level, 60, seed).failRate;
        if (!best || Math.abs(fail - 0.2) < Math.abs(best.fail - 0.2)) best = { level, fail };
        if (fail >= 0.05 && fail <= 0.35) break outer;
      }
    }
    if (!best) throw new Error(`${pic.id}: no solvable queue`);
    out.push({ ...best.level, festival, ...('reward' in pic && pic.reward ? { reward: true as const } : {}) });
    console.log(`${festival.padEnd(10)} ${pic.name.padEnd(16)} ${best.level.width}x${best.level.height} slots=${best.level.slots} fail=${best.fail.toFixed(2)}`);
  });
}
writeFileSync(new URL('../src/levels/festivals.json', import.meta.url), JSON.stringify(out) + '\n');
console.log(`${out.length} festival levels`);
