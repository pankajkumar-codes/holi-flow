import { afterEach, describe, expect, it, vi } from 'vitest';
import { boardTime, cleanNickname, forgetHiddenNickname, joinMohalla, leaveGroup, setNickname, social } from '../src/game/mohalla';

function fakeStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

afterEach(() => vi.unstubAllGlobals());

describe('mohalla helpers', () => {
  it('cleans nicknames like the server does, and keeps them short', () => {
    expect(cleanNickname('  Pinky <script>  ')).toBe('Pinky script');
    expect(cleanNickname('राधा 2')).toBe('राधा 2');
    expect(cleanNickname('a'.repeat(30))).toHaveLength(16);
  });

  it('formats board times on the normal-speed clock', () => {
    expect(boardTime(1000)).toBe('1:00');
    expect(boardTime(55)).toBe('0:03');
  });

  it('remembers the nickname and ignores bad saved codes', async () => {
    vi.stubGlobal('localStorage', fakeStorage());
    expect(social()).toEqual({ nickname: '', groups: [] });
    expect(setNickname('  Chotu!! ').nickname).toBe('Chotu');
    expect(social().nickname).toBe('Chotu');
    localStorage.setItem('holiflow.social', JSON.stringify({ nickname: 'Chotu', groups: ['ABC234', 'bad', 7] }));
    expect(social().groups).toEqual(['ABC234']);
    await leaveGroup('ABC234');
    expect(social().groups).toEqual([]);
  });

  it('forgets only the name that reports hid, not a newer one still to be sent (QA3-6)', () => {
    vi.stubGlobal('localStorage', fakeStorage());
    localStorage.setItem('holiflow.social', JSON.stringify({ nickname: 'Rani', groups: [] }));
    expect(forgetHiddenNickname('Pinky')).toBe(false); // picked "Rani" offline after "Pinky" was hidden
    expect(social().nickname).toBe('Rani');
    expect(forgetHiddenNickname('Rani')).toBe(true);
    expect(social().nickname).toBe('');
    expect(forgetHiddenNickname('Rani')).toBe(false); // said once
  });

  it('does not join offline or with a malformed code', async () => {
    vi.stubGlobal('localStorage', fakeStorage());
    expect(await joinMohalla('abc')).toBe(false);
    expect(await joinMohalla('ABC234')).toBe(false); // no backend in unit tests
    expect(social().groups).toEqual([]);
  });
});
