/**
 * Nickname safety for the leaderboards (owner decision: blocklist + report button). Shared by
 * the game (to tell the player straight away) and the worker (which enforces it).
 *
 * The list is small on purpose: the common English, Hindi and Hinglish swear words and slurs,
 * plus their usual disguises (f.u.c.k, fuuuck, sh1t, chut1ya). Reports catch the rest.
 * Short words that hide inside ordinary names (Gandhi, Peacock, Grape, Essex) only count as
 * whole words.
 */

/** Matched anywhere, after spaces and punctuation are taken out. */
const ROOTS = [
  'fuck', 'shit', 'bitch', 'cunt', 'pussy', 'asshole', 'ashole', 'bastard', 'slut', 'whore',
  'nigger', 'nigga', 'faggot', 'retard', 'porn', 'penis', 'vagina', 'wank', 'twat', 'boobs', 'dildo',
  'chutiya', 'chutiye', 'chootiya', 'chutia', 'chutya', 'bhenchod', 'behenchod', 'benchod', 'bhanchod',
  'madarchod', 'maderchod', 'madarchood', 'bhosdi', 'bhosda', 'bhosad', 'gandu', 'gaandu', 'lauda',
  'lavda', 'lawda', 'lodu', 'harami', 'haraami', 'jhaant', 'jhant', 'tatte', 'chinal',
];

/** Matched only as a whole word (they hide inside harmless names). */
const WORDS = ['ass', 'sex', 'bc', 'mc', 'bsdk', 'mf', 'gand', 'gaand', 'lund', 'cock', 'dick', 'chod', 'rape', 'tits', 'chut', 'kutiya', 'randi', 'loda'];

/** Devanagari, compared with the nukta removed (ड़ and ड match). */
const DEVANAGARI = ['चूतिया', 'चुतिया', 'चूत', 'भेनचोद', 'बहनचोद', 'बहेनचोद', 'मादरचोद', 'भोसडी', 'भोसडा', 'गांडू', 'गांड', 'गाँड', 'लंड', 'लौडा', 'लोडा', 'रंडी', 'हरामी', 'चोद', 'झांट', 'कुतिया'];

/** Real names that happen to contain a root (Kshitij has "shit" inside). Taken out first. */
const ALLOW = ['kshitij', 'shitij', 'shitake', 'shiitake', 'scunthorpe', 'pennistone'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', $: 's', '7': 't', '8': 'b', '9': 'g' };

/** Lower case, look-alike digits and symbols turned into letters, accents dropped (Latin only). */
function latin(s: string): string {
  return [...s.toLowerCase()].map((c) => LEET[c] ?? c).join('').normalize('NFKD').replace(/[̀-ͯ]/g, '');
}

const squeeze = (s: string) => s.replace(/(.)\1+/g, '$1');

/** True if the name contains a blocked word. */
export function nicknameBlocked(name: string): boolean {
  const l = latin(name);
  const joined = ALLOW.reduce((s, a) => s.split(a).join(''), l.replace(/[^a-z]/g, ''));
  const forms = [joined, squeeze(joined)];
  if (ROOTS.some((r) => forms.some((f) => f.includes(r)))) return true;
  const tokens = l.split(/[^a-z]+/).filter(Boolean);
  if (tokens.some((t) => WORDS.includes(t) || WORDS.includes(squeeze(t)))) return true;
  // Single letters spaced out ("b c", "m.c") read as one word.
  if (tokens.length > 1 && tokens.every((t) => t.length === 1) && WORDS.includes(tokens.join(''))) return true;
  const dev = name.normalize('NFC').replace(/[़​-‍\s._-]/g, '');
  return DEVANAGARI.some((w) => dev.includes(w.replace(/़/g, '')));
}
