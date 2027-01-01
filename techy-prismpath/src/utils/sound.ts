const MUTE_KEY = 'techy-prismpath:muted';

let cachedContext: AudioContext | null = null;

function getContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!cachedContext) cachedContext = new Ctor();
    if (cachedContext.state === 'suspended') void cachedContext.resume();
    return cachedContext;
  } catch {
    return null;
  }
}

export function isSoundMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // storage unavailable; sound preference simply will not persist
  }
}

function tone(freq: number, startOffset: number, duration: number, gainPeak: number, type: OscillatorType = 'sine'): void {
  const ctx = getContext();
  if (!ctx || isSoundMuted()) return;
  try {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // audio failures must never break gameplay
  }
}

export function playTap(): void {
  tone(620, 0, 0.07, 0.05, 'triangle');
}

/** Delicate glass tink for a mirror/splitter rotation. */
export function playRotate(): void {
  tone(1568, 0, 0.14, 0.06, 'sine');
  tone(3136, 0.01, 0.07, 0.025, 'sine');
}

/** Crystalline ping; pitch rises with the number of lit targets. */
export function playPing(litCount: number): void {
  const scale = [783.99, 880, 987.77, 1046.5, 1174.66, 1318.51, 1396.91, 1567.98];
  const freq = scale[Math.min(Math.max(litCount - 1, 0), scale.length - 1)] as number;
  tone(freq, 0.07, 0.2, 0.06, 'sine');
  tone(freq * 2, 0.09, 0.1, 0.02, 'sine');
}

/** Muted tick for locked tiles. */
export function playInvalid(): void {
  tone(185, 0, 0.09, 0.04, 'square');
}

export function playChime(): void {
  tone(880, 0, 0.16, 0.05, 'sine');
  tone(1174.66, 0.09, 0.2, 0.045, 'sine');
}

export function playVictory(): void {
  tone(523.25, 0, 0.22, 0.07, 'sine');
  tone(659.25, 0.09, 0.22, 0.07, 'sine');
  tone(783.99, 0.18, 0.3, 0.08, 'sine');
  tone(1046.5, 0.27, 0.38, 0.06, 'triangle');
}
