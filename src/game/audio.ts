/**
 * All sounds are synthesised with Web Audio at runtime, so every sound is original and
 * there are no files to license or download.
 */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean): void {
  enabled = on;
}

/** The shared audio context, created on first use (after a tap, so browsers allow it). */
export function audioContext(): AudioContext | null {
  return ac();
}

function ac(): AudioContext | null {
  if (!enabled) return null;
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

let noiseBuf: AudioBuffer | null = null;
function noise(c: AudioContext): AudioBuffer {
  if (noiseBuf) return noiseBuf;
  noiseBuf = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

let lastSplash = 0;
/** Short powder/water splash. Rate-limited so a busy track does not get noisy. */
export function splash(pitch = 1): void {
  const c = ac();
  if (!c) return;
  const now = c.currentTime;
  if (now - lastSplash < 0.045) return;
  lastSplash = now;
  const src = c.createBufferSource();
  src.buffer = noise(c);
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1400 * pitch;
  f.Q.value = 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(0.12, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  src.connect(f).connect(g).connect(c.destination);
  src.start(now, Math.random() * 0.2, 0.1);
}

function drum(c: AudioContext, t: number, freq: number, vol: number): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(freq * 1.8, t);
  o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.4);
}

export function tap(): void {
  const c = ac();
  if (!c) return;
  drum(c, c.currentTime, 220, 0.15);
}

/** Dhol sting plus temple bell for a finished picture. */
export function bloom(): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  [0, 0.14, 0.28, 0.36].forEach((d, i) => drum(c, t + d, i % 2 ? 140 : 80, 0.4));
  for (const [f, v] of [[880, 0.12], [1320, 0.06], [2210, 0.03]] as const) {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t + 0.45);
    g.gain.linearRampToValueAtTime(v, t + 0.47);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    o.connect(g).connect(c.destination);
    o.start(t + 0.45);
    o.stop(t + 2.3);
  }
}

export function fail(): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  drum(c, t, 90, 0.35);
  drum(c, t + 0.22, 70, 0.35);
}
