/**
 * Finds, for every Daily Rang picture, a few queue seeds the solver can win, and writes them
 * to src/levels/dailySeeds.json. dailyLevel() then only builds a level (no search at run time).
 * Run after adding or redrawing pictures: npm run daily-seeds
 */
import { writeFileSync } from 'node:fs';
import { buildLevel } from '../src/core/levelgen';
import { solve } from '../src/core/solver';
import { DAILY_PICTURES, dailyOptions } from '../src/core/daily';

const PER_PICTURE = 4;
const out: Record<string, number[]> = {};
for (const pic of DAILY_PICTURES) {
  const good: number[] = [];
  for (let seed = 1; seed <= 400 && good.length < PER_PICTURE; seed++) {
    const level = buildLevel({ ...pic, id: 'daily', name: 'Daily' }, dailyOptions(pic, seed * 7919));
    if (solve(level, 20_000).solved) good.push(seed * 7919);
  }
  if (!good.length) throw new Error(`${pic.id}: no solvable seed`);
  out[pic.id] = good;
  console.log(`${pic.id.padEnd(16)} ${good.join(' ')}`);
}
writeFileSync(new URL('../src/levels/dailySeeds.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`${Object.keys(out).length} pictures`);
