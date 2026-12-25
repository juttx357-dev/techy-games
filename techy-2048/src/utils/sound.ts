/**
 * Synthesised sound via the Web Audio API — no .mp3 assets.
 * Wooden slide tick, harmonic merge pop (pitch rises with tile value),
 * soft bump for a dead swipe, gentle new-best chord. Mute persists.
 */

const MUTE_KEY = 'techy-2048:sound-muted';

export function isSoundMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    /* ignore */
  }
}

let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function ready(): AudioContext | null {
  if (isSoundMuted()) return null;
  return getContext();
}

function tone(
  ac: AudioContext,
  freqFrom: number,
  freqTo: number,
  startAt: number,
  duration: number,
  peak: number,
  type: OscillatorType,
): void {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, startAt);
  osc.frequency.exponentialRampToValueAtTime(Math.max(freqTo, 1), startAt + duration);
  gain.gain.setValueAtTime(peak, startAt);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

function noiseBurst(ac: AudioContext, startAt: number, duration: number, peak: number, cutoff: number): void {
  const length = Math.max(1, Math.floor(ac.sampleRate * duration));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(peak, startAt);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  source.connect(filter).connect(gain).connect(ac.destination);
  source.start(startAt);
}

/** Subtle wooden tick as tiles slide. */
export function playSlide(): void {
  const ac = ready();
  if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 200, 115, t, 0.08, 0.1, 'sine');
  noiseBurst(ac, t, 0.04, 0.06, 1300);
}

/** Soft harmonic pop; pitch rises gently with the merged tile's value. */
export function playMerge(value: number): void {
  const ac = ready();
  if (!ac) return;
  const t = ac.currentTime;
  const steps = Math.max(0, Math.min(11, Math.round(Math.log2(Math.max(2, value))) - 1));
  const base = 392 * Math.pow(2, steps / 12);
  tone(ac, base, base * 0.94, t, 0.12, 0.11, 'sine');
  tone(ac, base * 2, base * 2, t, 0.07, 0.035, 'sine');
}

/** Soft bump when a swipe changes nothing. */
export function playBump(): void {
  const ac = ready();
  if (!ac) return;
  tone(ac, 165, 120, ac.currentTime, 0.09, 0.07, 'triangle');
}

/** Neutral UI tap. */
export function playTap(): void {
  const ac = ready();
  if (!ac) return;
  tone(ac, 620, 520, ac.currentTime, 0.05, 0.05, 'sine');
}

/** Gentle three-note chord when the run passes your previous best. */
export function playNewBest(): void {
  const ac = ready();
  if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 523, 523, t, 0.22, 0.06, 'sine');
  tone(ac, 659, 659, t + 0.07, 0.22, 0.06, 'sine');
  tone(ac, 784, 784, t + 0.14, 0.3, 0.06, 'sine');
}

/** Crisp double tone — a trainer step passed. */
export function playSuccess(): void {
  const ac = ready();
  if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 659, 659, t, 0.12, 0.08, 'sine');
  tone(ac, 880, 880, t + 0.1, 0.18, 0.08, 'sine');
}

/** Settling two-tone — game over. */
export function playGameEnd(): void {
  const ac = ready();
  if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 523, 523, t, 0.16, 0.07, 'sine');
  tone(ac, 392, 392, t + 0.14, 0.26, 0.07, 'sine');
}
