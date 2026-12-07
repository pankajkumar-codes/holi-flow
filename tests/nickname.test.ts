import { describe, expect, it } from 'vitest';
import { nicknameBlocked } from '../src/core/nickname';

describe('nickname blocklist', () => {
  it('blocks common English, Hinglish and Hindi swear words, and their disguises', () => {
    for (const n of ['fuck', 'FuCk you', 'f.u.c.k', 'fuuuuck', 'sh1t', 'b!tch', 'chutiya', 'chut1ya', 'Bhenchod', 'madar chod', 'gandu123', 'BC', 'b c', 'm.c', 'bsdk', 'lund', 'चूतिया', 'भोसड़ी', 'मादरचोद', 'randi']) {
      expect(nicknameBlocked(n), n).toBe(true);
    }
  });

  it('leaves ordinary names alone, including ones with a short bad word inside', () => {
    for (const n of ['Pinky', 'Gandhi', 'Peacock', 'Grape', 'Essex', 'Classic', 'Dickens', 'Brandi', 'Mcqueen', 'Abc', 'राधा', 'गांधी', 'Chotu 3', 'Assam', 'Shitij', 'Kshitij', 'Lunden']) {
      expect(nicknameBlocked(n), n).toBe(false);
    }
  });
});
