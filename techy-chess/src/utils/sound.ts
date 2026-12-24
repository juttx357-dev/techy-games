/**
 * Synthesised UI sound via the Web Audio API — no .mp3 assets to 404.
 * Wooden tap (move), deeper thud (capture), bell tick (check),
 * crisp double-tone (lesson pass / game end). Mute persists in localStorage.
 */

const MUTE_KEY = 'chess-studio:sound-muted';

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
  if (ctx.state === 'suspended') {
    void ctx.resume();
  }
  return ctx;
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

function ready(): AudioContext | null {
  if (isSoundMuted()) return null;
  return getContext();
}

/** Soft wooden tap — a normal move or select. */
export function playMove(): void {
  const ac = ready();
  if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 210, 110, t, 0.09, 0.16, 'sine');
  noiseBurst(ac, t, 0.045, 0.1, 1400);
}

/** Slightly deeper thud — a capture. */
export function playCapture(): void {
  const ac = ready();
  if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 150, 70, t, 0.14, 0.22, 'sine');
  tone(ac, 320, 140, t, 0.07, 0.08, 'triangle');
  noiseBurst(ac, t, 0.07, 0.12, 900);
}

/** Subtle bell tick — the opposing king is in check. */
export function playCheck(): void {
  const ac = ready();
  if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 880, 880, t, 0.22, 0.07, 'sine');
  tone(ac, 1318, 1318, t, 0.12, 0.03, 'sine');
}

/** Neutral UI tap. */
export function playTap(): void {
  const ac = ready();
  if (!ac) return;
  tone(ac, 620, 520, ac.currentTime, 0.05, 0.05, 'sine');
}

/** Gentle low tick for a wrong attempt in the trainer. */
export function playSoftError(): void {
  const ac = ready();
  if (!ac) return;
  tone(ac, 196, 170, ac.currentTime, 0.1, 0.07, 'triangle');
}

/** Crisp double tone — lesson step passed. */
export function playSuccess(): void {
  const ac = ready();
  if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 659, 659, t, 0.12, 0.08, 'sine');
  tone(ac, 880, 880, t + 0.1, 0.18, 0.08, 'sine');
}

/** Settling two-tone — game over / lesson complete. */
export function playGameEnd(): void {
  const ac = ready();
  if (!ac) return;
  const t = ac.currentTime;
  tone(ac, 523, 523, t, 0.16, 0.08, 'sine');
  tone(ac, 392, 392, t + 0.14, 0.26, 0.08, 'sine');
}
