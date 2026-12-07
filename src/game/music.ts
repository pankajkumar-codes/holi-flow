import { audioContext } from './audio';

/**
 * Background music: a light dhol and tabla loop in keherwa taal (8 beats), synthesised
 * with Web Audio like every other sound, so it is original and needs no files. It plays
 * quietly under the effects, pauses when the tab is hidden, and has its own setting.
 */

/** Keherwa bols, one per eighth note: dha ge na ti na ka dhi na. */
export type Bol = 'dha' | 'ge' | 'na' | 'ti' | 'ka' | 'dhi';
export const KEHERWA: Bol[] = ['dha', 'ge', 'na', 'ti', 'na', 'ka', 'dhi', 'na'];

/** What each bol plays: a low dhol (bass), a tabla ring (treble) and a dry click. */
export function voicesFor(bol: Bol): { bass: number; ring: number; click: number } {
  switch (bol) {
    case 'dha':
      return { bass: 1, ring: 0.8, click: 0 };
    case 'dhi':
      return { bass: 0.8, ring: 0.6, click: 0 };
    case 'ge':
      return { bass: 0.7, ring: 0, click: 0 };
    case 'na':
      return { bass: 0, ring: 0.7, click: 0 };
    case 'ti':
      return { bass: 0, ring: 0.35, click: 0.3 };
    case 'ka':
      return { bass: 0, ring: 0, click: 0.6 };
  }
}

/** Beats per minute, and seconds per eighth note. */
export const BPM = 96;
export const STEP = 60 / BPM / 2;

/** Which steps fall in a time window, for the look-ahead scheduler. Pure, for tests. */
export function stepsBetween(startTime: number, from: number, to: number): { step: number; time: number }[] {
  const out: { step: number; time: number }[] = [];
  let k = Math.max(0, Math.ceil((from - startTime) / STEP - 1e-9));
  for (let t = startTime + k * STEP; t < to; k++, t = startTime + k * STEP) out.push({ step: k, time: t });
  return out;
}

const VOLUME = 0.22;
let wanted = false;
/** Has the player tapped or pressed a key yet? Browsers block audio until then. */
let gestured = false;
/** The context the loop runs on, kept from begin() so end() can fade even after Sound is off. */
let actx: AudioContext | null = null;
let master: GainNode | null = null;
let clickBuf: AudioBuffer | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let startTime = 0;
let scheduledTo = 0;

function play(c: AudioContext, out: AudioNode, bol: Bol, t: number, accent: number): void {
  const v = voicesFor(bol);
  if (v.bass) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(62, t + 0.08);
    g.gain.setValueAtTime(0.5 * v.bass * accent, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.45);
  }
  if (v.ring) {
    // Tabla "na": a tuned ring with a slight pitch bend and a short overtone.
    for (const [mul, vol] of [[1, 1], [2.76, 0.25]] as const) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(392 * mul * 1.02, t);
      o.frequency.exponentialRampToValueAtTime(392 * mul, t + 0.05);
      g.gain.setValueAtTime(0.18 * v.ring * vol * accent, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.3);
    }
  }
  if (v.click) {
    if (!clickBuf) {
      // One short decaying noise burst, reused for every click.
      const len = Math.floor(c.sampleRate * 0.03);
      clickBuf = c.createBuffer(1, len, c.sampleRate);
      const d = clickBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = c.createBufferSource();
    src.buffer = clickBuf;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 2500;
    const g = c.createGain();
    g.gain.value = 0.25 * v.click * accent;
    src.connect(f).connect(g).connect(out);
    src.start(t);
  }
}

function tick(): void {
  const c = actx;
  if (!c || !master) return;
  const ahead = c.currentTime + 0.25;
  for (const { step, time } of stepsBetween(startTime, Math.max(scheduledTo, c.currentTime), ahead)) {
    // Every fourth bar, the last two beats get a small flourish (doubled "na").
    const bar = Math.floor(step / 8);
    const i = step % 8;
    const accent = i === 0 ? 1.15 : 1;
    play(c, master, KEHERWA[i], time, accent);
    if (bar % 4 === 3 && i >= 6) play(c, master, 'na', time + STEP / 2, 0.7);
  }
  scheduledTo = ahead;
}

function begin(): void {
  if (timer || !wanted || !gestured || document.hidden) return;
  const c = audioContext();
  if (!c) return;
  actx = c;
  master = c.createGain();
  master.gain.setValueAtTime(0, c.currentTime);
  master.gain.linearRampToValueAtTime(VOLUME, c.currentTime + 1.5);
  master.connect(c.destination);
  startTime = c.currentTime + 0.1;
  scheduledTo = startTime;
  tick();
  timer = setInterval(tick, 100);
}

function end(): void {
  if (timer) clearInterval(timer);
  timer = null;
  const c = actx;
  const m = master;
  master = null;
  if (c && m) {
    m.gain.cancelScheduledValues(c.currentTime);
    m.gain.setValueAtTime(m.gain.value, c.currentTime);
    m.gain.linearRampToValueAtTime(0, c.currentTime + 0.3);
    setTimeout(() => m.disconnect(), 400);
  }
}

/** Tests only: reset module state between cases. */
export function resetMusicForTests(): void {
  if (timer) clearInterval(timer);
  timer = null;
  wanted = false;
  gestured = false;
  actx = null;
  master = null;
}

/** Tests only: pretend the first tap happened. */
export function markGestureForTests(): void {
  gestured = true;
}

/** Is the loop running right now? */
export function musicPlaying(): boolean {
  return timer !== null;
}

/** Turn the loop on or off (the Music setting, and Sound off silences it too). */
export function setMusic(on: boolean): void {
  wanted = on;
  if (on) begin();
  else end();
}

let wired = false;
/** Starts the loop on the first tap (browsers block audio before one) and pauses it in hidden tabs. */
export function initMusic(on: boolean): void {
  wanted = on;
  if (wired) return;
  wired = true;
  const first = () => {
    window.removeEventListener('pointerdown', first);
    window.removeEventListener('keydown', first);
    gestured = true;
    begin();
  };
  window.addEventListener('pointerdown', first);
  window.addEventListener('keydown', first);
  document.addEventListener('visibilitychange', () => (document.hidden ? end() : begin()));
}
