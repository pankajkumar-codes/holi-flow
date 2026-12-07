import { describe, expect, it } from 'vitest';
import { KEHERWA, STEP, BPM, stepsBetween, voicesFor } from '../src/game/music';

describe('dhol music loop', () => {
  it('plays keherwa: eight bols, starting on dha', () => {
    expect(KEHERWA).toHaveLength(8);
    expect(KEHERWA[0]).toBe('dha');
    expect(STEP).toBeCloseTo(60 / BPM / 2);
  });

  it('gives every bol a sound and only the heavy bols a bass', () => {
    for (const b of KEHERWA) {
      const v = voicesFor(b);
      expect(v.bass + v.ring + v.click).toBeGreaterThan(0);
    }
    expect(voicesFor('dha').bass).toBeGreaterThan(0);
    expect(voicesFor('na').bass).toBe(0);
  });

  it('schedules each step once across back-to-back windows', () => {
    const start = 10;
    const a = stepsBetween(start, 10, 10.6);
    const b = stepsBetween(start, 10.6, 11.2);
    const steps = [...a, ...b].map((s) => s.step);
    expect(steps).toEqual([...Array(steps.length).keys()]);
    for (const s of [...a, ...b]) expect(s.time).toBeCloseTo(start + s.step * STEP);
  });

  it('never schedules before the loop starts', () => {
    expect(stepsBetween(5, 0, 5)).toEqual([]);
    expect(stepsBetween(5, 0, 5.01)[0]).toEqual({ step: 0, time: 5 });
  });
});

describe('music start and stop', () => {
  it('fades out and disconnects on its own context even after Sound is switched off', async () => {
    const { setSoundEnabled } = await import('../src/game/audio');
    const music = await import('../src/game/music');
    const ramps: number[] = [];
    let disconnected = 0;
    const param = () => ({ value: 0.22, setValueAtTime() {}, linearRampToValueAtTime: (v: number) => ramps.push(v), exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
    const node = () => ({ connect: (n: unknown) => n ?? node(), disconnect: () => disconnected++, start() {}, stop() {}, frequency: param(), gain: param(), Q: param(), type: '' });
    class FakeCtx {
      currentTime = 1;
      state = 'running';
      sampleRate = 8000;
      destination = node();
      createGain = () => node();
      createOscillator = () => node();
      createBiquadFilter = () => node();
      createBufferSource = () => ({ ...node(), buffer: null });
      createBuffer = (_c: number, n: number) => ({ getChannelData: () => new Float32Array(n) });
      resume() {}
    }
    const g = globalThis as unknown as Record<string, unknown>;
    g.window = { AudioContext: FakeCtx, addEventListener() {}, removeEventListener() {} };
    g.document = { hidden: false, addEventListener() {} };
    music.resetMusicForTests();
    setSoundEnabled(true);
    music.markGestureForTests();
    music.setMusic(true);
    expect(music.musicPlaying()).toBe(true);
    // Settings switch to Off in the old order: effects off first, then music.
    setSoundEnabled(false);
    music.setMusic(false);
    expect(music.musicPlaying()).toBe(false);
    expect(ramps.at(-1)).toBe(0); // faded to silence
    await new Promise((r) => setTimeout(r, 450));
    expect(disconnected).toBeGreaterThan(0);
    music.resetMusicForTests();
  });

  it('does not start before the first tap, even when the tab becomes visible', async () => {
    const music = await import('../src/game/music');
    music.resetMusicForTests();
    music.setMusic(true);
    expect(music.musicPlaying()).toBe(false);
  });
});
