import { describe, expect, it } from 'vitest';
import { nicknameBlocked } from '../src/core/nickname';

describe('nickname blocklist', () => {
  it('blocks common English, Hinglish and Hindi swear words, and their disguises', () => {
    for (const n of ['fuck', 'FuCk you', 'cunt', 'fuk', 'f*ck', 'lawde', 'f.u.c.k', 'f u c k', 'fuuuuck', 'motherfucker', 'sh1t', 'shitty', 'bullshit', 'wanker', 'b!tch', 'chutiya', 'chut1ya', 'Bhenchod', 'madarchod', 'madar chod', 'gandu123', 'BC', 'b c', 'm.c', 'bsdk', 'lund', 'randi', 'चूतिया', 'भोसड़ी', 'मादरचोद', 'गांड']) {
      expect(nicknameBlocked(n), n).toBe(true);
    }
  });

  it('leaves ordinary names alone, including common Indian names with a bad word inside', () => {
    const names = [
      'Pinky', 'Gandhi', 'Peacock', 'Grape', 'Essex', 'Classic', 'Dickens', 'Brandi', 'Mcqueen', 'Abc', 'Assam', 'Lunden', 'Chotu 3',
      'Kshitij', 'Ishita', 'Nishita', 'Akshita', 'Harshit', 'Harshita', 'Rakshit', 'Darshit', 'Shital', 'Wankhede', 'Pornima', 'Chinalakshmi',
      'Prakash Ole', 'Akash Olekar', 'Ashita', 'Lakshita', 'Mishita', 'Sushita', 'Melodu', 'Ashok', 'Shashank', 'Sukhjit', 'Anand', 'Mukund', 'Penistone', 'Scunthorpe', 'Cocktail', 'Hancock', 'Dhanush',
      'राधा', 'गांधी', 'गांडीव',
    ];
    for (const n of names) expect(nicknameBlocked(n), n).toBe(false);
  });
});
