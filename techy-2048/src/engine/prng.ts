/**
 * Serializable Mulberry32 PRNG. The Daily Challenge seeds it from today's
 * UTC date (FNV-1a hash) so every player worldwide gets the same board and
 * spawn order; the numeric state can be persisted and resumed exactly.
 */
export class Mulberry32 {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  getState(): number {
    return this.state;
  }

  setState(state: number): void {
    this.state = state >>> 0;
  }

  static fromSeedString(seed: string): Mulberry32 {
    return new Mulberry32(hashSeedString(seed));
  }

  static fromState(state: number): Mulberry32 {
    return new Mulberry32(state);
  }
}

export function hashSeedString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function todayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}
