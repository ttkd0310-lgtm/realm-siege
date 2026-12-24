// Named sound cues for the game, built on the synthesiser. The palette is quiet on purpose: low,
// rounded sounds, few at a time. A crowd fighting is one far murmur, not hundreds of small hits.
import type { SoundSynth } from './sound-synth.ts';

type Family = 'fire' | 'ice' | 'holy' | 'storm' | 'earth' | 'wind' | 'dark' | 'blade' | 'call' | 'arcane';

/** Which family of sound a skill effect belongs to, picked from the effect's name. */
export function skillFamily(effect: string): Family {
  const n = effect.toLowerCase();
  if (/fire|meteor|flame|explosion|lava|burn/.test(n)) return 'fire';
  if (/frost|ice|shatter|blizzard|snow|freeze/.test(n)) return 'ice';
  // Before 'holy', whose "light" would also catch "lightning".
  if (/lightning|thunder|storm|shock|chain/.test(n)) return 'storm';
  if (/holy|heal|light|smite|bless|shield|aura/.test(n)) return 'holy';
  if (/slam|boulder|crater|quake|rock|root|stomp/.test(n)) return 'earth';
  if (/tornado|wind|gust/.test(n)) return 'wind';
  if (/poison|dark|curse|shadow|void|hex|drain/.test(n)) return 'dark';
  if (/slash|arrow|shot|blade|cleave/.test(n)) return 'blade';
  if (/cry|summon|rally/.test(n)) return 'call';
  return 'arcane';
}

/** Notes that sit well over both the day and the night music: D, A, D, E, A. */
const D3 = 146.83, A3 = 220, D4 = 293.66, E4 = 329.63, A4 = 440;

/** Small battle sounds share this allowance; the rest only feed the murmur. */
const CROWD_PER_SECOND = 4, CROWD_BURST = 2;
const MURMUR_GAIN = 0.16, MURMUR_FULL = 30;
/** Kills in one streak that earn a soft note. */
const STREAK_NOTES = new Map([[4, D4], [9, E4], [19, A4]]);

export class GameSounds {
  private s: SoundSynth;
  private tokens = CROWD_BURST;
  private tokensAt = 0;
  private bustle = 0;
  private bustleAt = 0;

  constructor(synth: SoundSynth) {
    this.s = synth;
  }

  /** Counts one small battle sound. False when the crowd has made enough of them lately. */
  private crowd(key: string, gapMs: number): boolean {
    const now = performance.now();
    this.bustle = this.bustle * 0.5 ** ((now - this.bustleAt) / 1000) + 1;
    this.bustleAt = now;
    if (this.s.allow('murmur', 200)) this.s.murmur(MURMUR_GAIN * Math.min(1, this.bustle / MURMUR_FULL));
    this.tokens = Math.min(CROWD_BURST, this.tokens + ((now - this.tokensAt) / 1000) * CROWD_PER_SECOND);
    this.tokensAt = now;
    if (this.tokens < 1 || !this.s.allow(key, gapMs * (0.8 + Math.random() * 0.6))) return false;
    this.tokens--;
    return true;
  }

  /** A felt mallet on wood: a round note without a ringing edge. */
  private mallet(pitch: number, gain: number, delay = 0, duration = 1): void {
    this.s.tone({ from: pitch, duration, gain, attack: 0.018, delay });
    this.s.tone({ from: pitch * 2, duration: duration * 0.3, gain: gain * 0.12, attack: 0.018, delay });
  }

  private pad(notes: readonly number[], gain: number, duration: number, attack: number): void {
    for (const f of notes) this.s.tone({ from: f, duration, gain, attack, type: 'triangle', cutoff: 700 });
  }

  /** `kind` follows the projectile kinds of the protocol: 0 arrow, 1 magic bolt, 2 catapult stone, 3 lightning. */
  shot(kind: number): void {
    const s = this.s;
    if (kind === 3) { this.thunder(0.5); return; }
    if (kind === 2) {
      if (!this.crowd('catapult', 400)) return;
      s.tone({ from: 105, to: 52, duration: 0.3, gain: 0.16 });
      s.noise({ filter: 'lowpass', from: 300, to: 600, duration: 0.5, gain: 0.05, attack: 0.15 });
    } else if (kind === 1) {
      if (this.crowd('bolt', 350)) s.tone({ from: 250 + Math.random() * 50, to: 190, duration: 0.24, gain: 0.035, attack: 0.05 });
    } else if (this.crowd('arrow', 280)) {
      s.noise({ filter: 'bandpass', from: 850 + Math.random() * 250, to: 420, q: 0.8, duration: 0.15, gain: 0.05, attack: 0.03 });
    }
  }

  /** Thunder far away: the roll without the crack. */
  private thunder(gain: number): void {
    if (!this.s.allow('thunder', 700)) return;
    this.s.noise({ filter: 'lowpass', from: 700, to: 70, duration: 1.3, gain: gain * 0.4, attack: 0.05 });
  }

  boom(size: number): void {
    const s = this.s;
    if (!s.allow('boom', 280)) return;
    const g = Math.min(0.36, 0.14 + size * 0.022);
    s.tone({ from: 82, to: 36, duration: 0.6 + size * 0.03, gain: g, attack: 0.015 });
    s.noise({ filter: 'lowpass', from: 650, to: 70, duration: 0.7 + size * 0.04, gain: g * 0.6, attack: 0.03 });
  }

  skill(effect: string, radius: number): void {
    const s = this.s;
    const family = skillFamily(effect);
    if (!s.allow('skill', 220) || !s.allow(`skill:${family}`, 900)) return;
    switch (family) {
      case 'fire': this.boom(radius * 0.8); break;
      case 'earth':
        s.tone({ from: 72, to: 32, duration: 0.6, gain: 0.28, attack: 0.015 });
        s.noise({ filter: 'lowpass', from: 420, to: 70, duration: 0.7, gain: 0.16, attack: 0.03 });
        break;
      case 'ice':
        this.mallet(E4, 0.03);
        s.noise({ filter: 'bandpass', from: 1500, to: 700, q: 0.6, duration: 0.8, gain: 0.05, attack: 0.2 });
        break;
      case 'holy': this.pad([D3, A3, D4], 0.035, 1.8, 0.35); break;
      case 'storm': this.thunder(0.7); break;
      case 'wind': s.noise({ filter: 'bandpass', from: 220, to: 620, q: 0.9, duration: 1.8, gain: 0.16, attack: 0.6 }); break;
      case 'dark': this.pad([73.42, 77.78], 0.1, 1.2, 0.25); break;
      // The commonest effects of all, several a second in a big fight: a soft swish and a low call.
      case 'blade': s.noise({ filter: 'bandpass', from: 750, to: 320, q: 0.8, duration: 0.28, gain: 0.07, attack: 0.07 }); break;
      case 'call': this.pad([110, 164.81], 0.05, 1.1, 0.3); break;
      default: s.tone({ from: A3, to: E4, duration: 0.6, gain: 0.04, attack: 0.15 });
    }
  }

  death(scale: number): void {
    const s = this.s;
    if (scale >= 3) {
      // A boss or a mythical beast goes down with a long falling sigh.
      s.tone({ from: 125, to: 36, duration: 2.2, gain: 0.3, type: 'triangle', cutoff: 400, attack: 0.08 });
      this.boom(8);
      return;
    }
    if (this.crowd('death', 300)) s.noise({ filter: 'lowpass', from: 330, to: 110, duration: 0.18, gain: 0.05 + scale * 0.015 });
  }

  wallBreak(): void {
    const s = this.s;
    s.noise({ filter: 'lowpass', from: 1000, to: 70, duration: 1.6, gain: 0.4, attack: 0.02 });
    s.tone({ from: 66, to: 28, duration: 1.2, gain: 0.4, attack: 0.02 });
    for (let i = 0; i < 4; i++) s.noise({ filter: 'lowpass', from: 350 + Math.random() * 250, duration: 0.18, gain: 0.12, delay: 0.35 + i * 0.2 });
  }

  /** A far war horn: warm, swelling slowly. */
  horn(pitch = 110, second = 146.8): void {
    for (const [i, f] of [pitch, second].entries()) {
      this.s.tone({ from: f, to: f * 1.005, duration: 1.7, gain: 0.2, type: 'sawtooth', cutoff: 300, attack: 0.4, delay: i * 0.85 });
      this.s.tone({ from: f * 1.5, duration: 1.7, gain: 0.05, type: 'triangle', attack: 0.45, delay: i * 0.85 });
    }
  }

  roar(): void {
    const s = this.s;
    s.tone({ from: 58, to: 92, duration: 0.9, gain: 0.3, type: 'sawtooth', cutoff: 260, attack: 0.25 });
    s.tone({ from: 92, to: 42, duration: 1.7, gain: 0.3, type: 'sawtooth', cutoff: 240, attack: 0.1, delay: 0.7 });
    s.noise({ filter: 'lowpass', from: 220, to: 420, duration: 2.2, gain: 0.16, attack: 0.5 });
  }

  dawn(): void {
    for (const [i, f] of [D3, A3, D4, E4].entries()) this.mallet(f, 0.09, i * 0.32, 1.8);
  }

  /** A card taken: two soft notes. A new job: a warm chord that opens up. */
  reward(grand: boolean): void {
    if (!grand) {
      this.mallet(A3, 0.055);
      this.mallet(D4, 0.05, 0.12);
      return;
    }
    this.pad([D3, A3], 0.06, 2.2, 0.2);
    for (const [i, f] of [A3, D4, A4].entries()) this.mallet(f, 0.065, 0.15 + i * 0.2, 1.6);
  }

  /** A low swell and one note: the biggest skill is back. */
  ultimateReady(): void {
    this.s.tone({ from: 110, to: D3, duration: 0.8, gain: 0.1, attack: 0.25 });
    this.mallet(D4, 0.1, 0.3, 1.4);
  }

  victory(): void {
    this.pad([73.42, D3, A3], 0.06, 4.5, 0.6);
    for (const [i, f] of [D3, A3, D4, 369.99, A4].entries()) this.mallet(f, 0.085, 0.2 + i * 0.32, i === 4 ? 3 : 1.6);
  }

  defeat(): void {
    for (const [i, f] of [A3, 196, 174.61, D3, 110].entries()) {
      this.s.tone({ from: f, duration: i === 4 ? 3 : 1.3, gain: 0.13, type: 'triangle', cutoff: 500, attack: 0.12, delay: i * 0.55 });
    }
  }

  click(): void {
    if (this.s.allow('click', 60)) this.s.tone({ from: 300, to: 210, duration: 0.07, gain: 0.05, attack: 0.006 });
  }

  place(): void {
    this.s.tone({ from: 140, to: 78, duration: 0.18, gain: 0.22, attack: 0.008 });
    this.s.noise({ filter: 'lowpass', from: 480, to: 200, duration: 0.1, gain: 0.07 });
  }

  error(): void {
    if (this.s.allow('error', 400)) this.s.tone({ from: 150, to: 118, duration: 0.24, gain: 0.13, type: 'triangle', cutoff: 500 });
  }

  /** The hero's own blow: a soft, round thud. */
  heroHit(heavy: boolean): void {
    const s = this.s;
    if (!s.allow('heroHit', heavy ? 130 : 200)) return;
    const f = (heavy ? 92 : 118) * (0.94 + Math.random() * 0.12);
    s.tone({ from: f, to: f * 0.5, duration: heavy ? 0.26 : 0.16, gain: heavy ? 0.24 : 0.14, attack: 0.008 });
    s.noise({ filter: 'lowpass', from: heavy ? 800 : 600, to: 220, duration: heavy ? 0.12 : 0.08, gain: heavy ? 0.09 : 0.05, attack: 0.008 });
  }

  /** A kill is a slightly deeper thud. Only a long streak earns a note, so killing a crowd never rings. */
  heroKill(streak: number): void {
    const s = this.s;
    const note = STREAK_NOTES.get(streak);
    if (note && s.allow('streak', 1500)) this.mallet(note, 0.06, 0.04, 1.2);
    if (!s.allow('heroKill', 220)) return;
    s.tone({ from: 105 * (0.94 + Math.random() * 0.12), to: 48, duration: 0.24, gain: 0.18, attack: 0.008 });
  }

  heroHurt(): void {
    const s = this.s;
    if (!s.allow('heroHurt', 800)) return;
    s.tone({ from: 98, to: 55, duration: 0.32, gain: 0.24, attack: 0.012 });
    s.noise({ filter: 'lowpass', from: 420, to: 150, duration: 0.2, gain: 0.08 });
  }

  /** Melee on screen: a muffled knock now and then. */
  clash(): void {
    if (this.crowd('clash', 700)) this.s.noise({ filter: 'bandpass', from: 380 + Math.random() * 260, q: 1.1, duration: 0.1, gain: 0.06 });
  }
}
