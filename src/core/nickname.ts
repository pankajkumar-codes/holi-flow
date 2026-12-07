/**
 * Nickname safety for the leaderboards (owner decision: blocklist + report button). Shared by
 * the game (to tell the player straight away) and the worker (which enforces it).
 *
 * The list is small on purpose: the common English, Hindi and Hinglish swear words and slurs,
 * plus their usual disguises (f.u.c.k, fuuuck, sh1t, chut1ya). Reports catch the rest.
 * Short words that hide inside ordinary names (Gandhi, Peacock, Grape, Essex) only count as
 * whole words.
 */

/**
 * Matched inside a word (each word on its own, never across spaces). Only roots that don't
 * turn up inside real names belong here.
 */
const ROOTS = [
  'fuck', 'pussy', 'bitch', 'asshole', 'bastard', 'whore', 'nigger', 'nigga', 'faggot', 'retard', 'dildo',
  'chutiya', 'chutiye', 'chootiya', 'chutia', 'chutya', 'bhenchod', 'behenchod', 'benchod', 'bhanchod',
  'madarchod', 'maderchod', 'madarchood', 'bhosdi', 'bhosda', 'bhosad', 'gandu', 'gaandu', 'lauda', 'lavda',
  'lawda', 'lawde', 'harami', 'haraami', 'jhaant',
];

/**
 * Matched only as a whole word: they hide inside ordinary names (Ishita, Harshit, Wankhede,
 * Pornima, Gandhi, Peacock, Grape, Chinalakshmi, Brandi).
 */
const WORDS = [
  'shit', 'shitty', 'bullshit', 'cunt', 'cunts', 'porn', 'porno', 'wank', 'wanker', 'twat', 'penis', 'vagina', 'boobs', 'slut',
  'chinal', 'tatte', 'jhant', 'ass', 'sex', 'bc', 'mc', 'bsdk', 'mf', 'gand', 'gaand', 'lund', 'cock', 'dick',
  'chod', 'rape', 'tits', 'chut', 'kutiya', 'randi', 'loda', 'lodu', 'fuk', 'fck',
];

/** Devanagari, compared with the nukta removed (ड़ and ड match): long ones inside a word... */
const DEV_ROOTS = ['चूतिया', 'चुतिया', 'भेनचोद', 'बहनचोद', 'बहेनचोद', 'मादरचोद', 'भोसडी', 'भोसडा', 'गांडू', 'लौडा', 'रंडी', 'हरामी', 'कुतिया'];
/** ...and short ones only as a whole word (गांडीव, the bow in the Mahabharata, is fine). */
const DEV_WORDS = ['चूत', 'गांड', 'गाँड', 'लंड', 'लोडा', 'चोद', 'झांट'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', $: 's', '7': 't', '8': 'b', '9': 'g' };

/** Lower case, look-alike digits and symbols turned into letters, accents dropped (Latin only). */
function latin(s: string): string {
  // A star stands in for a hidden letter (f*ck): drop it so the word stays whole.
  return [...s.toLowerCase().replace(/\*/g, '')].map((c) => LEET[c] ?? c).join('').normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
}

const squeeze = (s: string) => s.replace(/(.)\1+/g, '$1');

function badWord(w: string): boolean {
  const forms = [w, squeeze(w)];
  return forms.some((f) => WORDS.includes(f) || ROOTS.some((r) => f.includes(r)));
}

/** True if the name contains a blocked word. */
export function nicknameBlocked(name: string): boolean {
  const tokens = latin(name).split(/[^a-z]+/).filter(Boolean);
  if (tokens.some(badWord)) return true;
  // Letters spelled out one at a time ("f u c k", "b.c") read as one word.
  if (tokens.length > 1 && tokens.every((t) => t.length === 1) && badWord(tokens.join(''))) return true;
  const dev = name.normalize('NFC').replace(/[\u093c\u200b-\u200d]/g, '').split(/[\s._-]+/).filter(Boolean);
  const strip = (w: string) => w.replace(/\u093c/g, '');
  return dev.some((t) => DEV_WORDS.some((w) => t === strip(w)) || DEV_ROOTS.some((w) => t.includes(strip(w))));
}
