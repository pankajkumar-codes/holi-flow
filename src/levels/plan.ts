import type { Picture } from '../core/levelgen';
import { makePattern, type PatternKind } from '../core/patterns';
import { CHAPTER_1 } from './pictures';
import { MORE_PICTURES } from './pictures2';
import { DRAWN } from './drawn';

export const CHAPTERS = [
  { id: 'varanasi', en: 'Varanasi Ghats', hi: 'वाराणसी घाट' },
  { id: 'jaipur', en: 'Jaipur Bazaar', hi: 'जयपुर बाज़ार' },
  { id: 'kochi', en: 'Kochi Coast', hi: 'कोच्चि तट' },
  { id: 'mumbai', en: 'Mumbai Local', hi: 'मुंबई लोकल' },
  { id: 'kutch', en: 'Rann of Kutch', hi: 'कच्छ का रण' },
] as const;

export const LEVELS_PER_CHAPTER = 20;

export interface LevelPlan {
  n: number; // 1-based level number
  picture: Picture;
  chapter: number;
  /** Target band for the sensible-player fail rate. */
  target: [number, number];
  lanes: number;
  slots: number[]; // tried in order
  minShots: number;
  maxShots: number;
  clouds: number;
  /** One toli (three-colour) pichkari in the queue. */
  toli?: boolean;
  /** Share of pixels that are rain drums (two coats). */
  drums?: number;
}

/** Where hand-drawn pictures go after chapter 1's opening ten. */
const HAND_SLOTS: Record<number, string> = {
  23: 'auto', 29: 'jharokha', 36: 'chaat', 44: 'houseboat', 51: 'lighthouse',
  57: 'sushi', 64: 'bat', 72: 'reel', 85: 'haathi', 93: 'aamped',
};

const KINDS: PatternKind[] = ['rangoli', 'mandala', 'pookalam', 'tile'];
const ACCENTS = ['O', 'V', 'L'];

/** Largest pichkari for a picture: about one per 28 pixels, never under 14. */
function shotsFor(p: Picture): number {
  const pixels = p.rows.join('').replace(/[. ]/g, '').length;
  return Math.max(14, Math.ceil(pixels / 28));
}

export function levelPlan(): LevelPlan[] {
  const plans: LevelPlan[] = [];
  const kindCount: Record<string, number> = {};
  const usedDrawn = new Set<string>();
  for (let n = 1; n <= CHAPTERS.length * LEVELS_PER_CHAPTER; n++) {
    const chapter = Math.floor((n - 1) / LEVELS_PER_CHAPTER);
    const last = n === CHAPTERS.length * LEVELS_PER_CHAPTER;
    const breather = n > 5 && n % 5 === 0 && !last;
    const ramp = Math.min(1, (n - 1) / 90);
    const target: [number, number] = breather ? [0, 0.12] : [0.05 + ramp * 0.45, 0.25 + ramp * 0.5];

    let picture: Picture;
    if (n <= 10) {
      picture = CHAPTER_1[n - 1];
      plans.push({ n, picture, chapter, target: CHAPTER_1[n - 1].target, lanes: CHAPTER_1[n - 1].lanes, slots: [CHAPTER_1[n - 1].slots], minShots: CHAPTER_1[n - 1].minShots, maxShots: CHAPTER_1[n - 1].maxShots, clouds: 0 });
      continue;
    }
    const hand = HAND_SLOTS[n] && MORE_PICTURES.find((p) => p.id === HAND_SLOTS[n]);
    // Every other slot that isn't a breather shows a drawn picture of a real thing from its
    // chapter; generated patterns are kept for breathers (and any slot the drawings run out for).
    // The finale ("Holi hai!") is kept for the last level.
    const drawn = last ? DRAWN.find((p) => p.id === 'holihai') : !hand && !breather ? DRAWN.find((p) => p.chapter === chapter && !usedDrawn.has(p.id) && p.id !== 'holihai') : undefined;
    if (hand) picture = hand;
    else if (drawn) {
      usedDrawn.add(drawn.id);
      picture = drawn;
    } else {
      const kind = KINDS[n % KINDS.length];
      const size = breather ? 11 + Math.floor(ramp * 4) : Math.min(20, 12 + Math.floor(ramp * 9));
      // Jodi (mixed) pichkaris from level 11, on about every third pattern.
      const accent = n >= 11 && n % 3 === 1 ? ACCENTS[n % ACCENTS.length] : undefined;
      picture = makePattern(`p${n}`, { kind, size, colors: n < 30 ? 3 : 4, seed: n * 7919, accent });
      kindCount[kind] = (kindCount[kind] ?? 0) + 1;
      picture = { ...picture, name: `${picture.name} ${kindCount[kind]}` };
    }
    plans.push({
      n,
      picture: { ...picture, id: `l${String(n).padStart(3, '0')}` },
      chapter,
      target,
      lanes: n <= 60 ? 3 : 4,
      slots: breather ? [4, 3] : n < 40 ? [3, 4, 2] : [3, 2, 4],
      // Bigger pictures get bigger pichkaris, so a level stays around 20-45 of them.
      minShots: breather ? 8 : Math.max(6, Math.round(shotsFor(picture) / 2)),
      maxShots: breather ? 20 : Math.max(n < 50 ? 16 : 14, shotsFor(picture)),
      // Gulaal clouds from level 26, on every other non-breather level.
      clouds: n >= 26 && !breather && n % 2 === 0 ? 0.06 + ramp * 0.06 : 0,
      // Toli pichkaris from level 41 (the next idea after clouds), on about every third level.
      toli: n >= 41 && !breather && n % 3 === 2,
      // Rain drums from level 56 (the idea after toli pichkaris), on about every third level.
      drums: n >= 56 && !breather && n % 3 === 0 ? 0.04 + ramp * 0.03 : 0,
    });
  }
  return plans;
}
