// Named sound cues for the game, built on the synthesiser.
import type { SoundSynth } from './sound-synth.ts';

/** Which family of sound a skill effect belongs to, picked from the effect's name. */
function skillFamily(effect: string): 'fire' | 'ice' | 'holy' | 'storm' | 'earth' | 'wind' | 'dark' | 'arcane' {
  const n = effect.toLowerCase();
  if (/fire|meteor|flame|explosion|lava|burn/.test(n)) return 'fire';
  if (/frost|ice|shatter|blizzard|snow|freeze/.test(n)) return 'ice';
  if (/holy|heal|light|smite|bless|shield|aura/.test(n)) return 'holy';
  if (/lightning|thunder|storm|shock|chain/.test(n)) return 'storm';
  if (/slam|boulder|crater|quake|rock|root|stomp/.test(n)) return 'earth';
  if (/tornado|wind|gust/.test(n)) return 'wind';
  if (/poison|dark|curse|shadow|void|hex|drain/.test(n)) return 'dark';
  return 'arcane';
}

export class GameSounds {
  private s: SoundSynth;

  constructor(synth: SoundSynth) {
    this.s = synth;
  }

  /** `kind` follows the projectile kinds of the protocol: 0 arrow, 1 magic bolt, 2 catapult stone, 3 lightning. */
  shot(kind: number): void {
    const s = this.s;
    if (kind === 3) { this.lightning(0.5); return; }
    if (kind === 2) {
      if (!s.allow('catapult', 120)) return;
      s.tone({ from: 150, to: 60, duration: 0.25, gain: 0.3, type: 'triangle' });
      s.noise({ filter: 'bandpass', from: 500, to: 1800, duration: 0.5, gain: 0.12, attack: 0.1 });
    } else if (kind === 1) {
      if (!s.allow('bolt', 70)) return;
      s.tone({ from: 520 + Math.random() * 200, to: 1500, duration: 0.13, gain: 0.07, type: 'triangle' });
    } else {
      if (!s.allow('arrow', 55)) return;
      s.noise({ filter: 'bandpass', from: 2600 + Math.random() * 900, to: 900, q: 2.5, duration: 0.11, gain: 0.07 });
    }
  }

  private lightning(gain: number): void {
    if (!this.s.allow('lightning', 110)) return;
    this.s.noise({ filter: 'highpass', from: 1800, to: 500, duration: 0.18, gain: gain * 0.5 });
    this.s.noise({ filter: 'lowpass', from: 420, to: 60, duration: 0.9, gain: gain * 0.6, delay: 0.04 });
  }

  boom(size: number): void {
    const s = this.s;
    if (!s.allow('boom', 90)) return;
    const g = Math.min(0.75, 0.2 + size * 0.05);
    s.tone({ from: 110, to: 32, duration: 0.5 + size * 0.04, gain: g, type: 'sine' });
    s.noise({ filter: 'lowpass', from: 2200, to: 90, duration: 0.6 + size * 0.05, gain: g * 0.8 });
  }

  skill(effect: string, radius: number): void {
    const s = this.s;
    const family = skillFamily(effect);
    if (!s.allow(`skill:${family}`, 140)) return;
    switch (family) {
      case 'fire': this.boom(radius); break;
      case 'earth':
        s.tone({ from: 85, to: 28, duration: 0.6, gain: 0.6 });
        s.noise({ filter: 'lowpass', from: 900, to: 70, duration: 0.7, gain: 0.4 });
        break;
      case 'ice':
        for (let i = 0; i < 5; i++) s.tone({ from: 2400 - i * 260, duration: 0.3, gain: 0.07, type: 'triangle', delay: i * 0.035 });
        s.noise({ filter: 'highpass', from: 5000, to: 2500, duration: 0.45, gain: 0.1 });
        break;
      case 'holy':
        for (const [i, f] of [523, 659, 784, 1047].entries()) s.tone({ from: f, duration: 1.1, gain: 0.09, attack: 0.08, delay: i * 0.05 });
        break;
      case 'storm': this.lightning(0.9); break;
      case 'wind': s.noise({ filter: 'bandpass', from: 300, to: 1600, q: 1.5, duration: 1.6, gain: 0.3, attack: 0.5 }); break;
      case 'dark':
        s.tone({ from: 140, to: 62, duration: 0.9, gain: 0.2, type: 'sawtooth', cutoff: 700 });
        s.tone({ from: 147, to: 58, duration: 0.9, gain: 0.2, type: 'sawtooth', cutoff: 700 });
        break;
      default:
        s.tone({ from: 440, to: 1320, duration: 0.3, gain: 0.12, type: 'triangle' });
        s.tone({ from: 660, to: 1980, duration: 0.3, gain: 0.06, delay: 0.04 });
    }
  }

  death(scale: number): void {
    const s = this.s;
    if (scale >= 3) {
      // A boss or a mythical beast goes down with a long falling roar.
      s.tone({ from: 190, to: 38, duration: 1.8, gain: 0.5, type: 'sawtooth', cutoff: 900 });
      s.tone({ from: 127, to: 30, duration: 1.8, gain: 0.4, type: 'square', cutoff: 600 });
      this.boom(9);
      return;
    }
    if (!s.allow('death', 45)) return;
    s.noise({ filter: 'lowpass', from: 700 + Math.random() * 500, to: 140, duration: 0.14, gain: 0.07 + scale * 0.03 });
  }

  wallBreak(): void {
    const s = this.s;
    s.noise({ filter: 'lowpass', from: 3000, to: 80, duration: 1.4, gain: 0.7 });
    s.tone({ from: 70, to: 24, duration: 1.1, gain: 0.7 });
    for (let i = 0; i < 6; i++) s.noise({ filter: 'bandpass', from: 500 + Math.random() * 900, q: 3, duration: 0.12, gain: 0.25, delay: 0.25 + i * 0.13 });
  }

  /** A war horn: two stacked saws through a low-pass that opens as the note swells. */
  horn(pitch = 110, second = 146.8): void {
    const s = this.s;
    for (const [i, f] of [pitch, second].entries()) {
      s.tone({ from: f, to: f * 1.01, duration: 1.3, gain: 0.3, type: 'sawtooth', cutoff: 520, attack: 0.25, delay: i * 0.75 });
      s.tone({ from: f * 1.5, duration: 1.3, gain: 0.1, type: 'sawtooth', cutoff: 700, attack: 0.3, delay: i * 0.75 });
    }
  }

  roar(): void {
    const s = this.s;
    s.tone({ from: 62, to: 118, duration: 0.7, gain: 0.55, type: 'sawtooth', cutoff: 480, attack: 0.15 });
    s.tone({ from: 118, to: 44, duration: 1.5, gain: 0.55, type: 'sawtooth', cutoff: 420, delay: 0.6 });
    s.noise({ filter: 'bandpass', from: 240, to: 900, q: 1.2, duration: 2, gain: 0.35, attack: 0.3 });
  }

  dawn(): void {
    for (const [i, f] of [659, 784, 988, 1319].entries()) this.s.tone({ from: f, duration: 1.4, gain: 0.1, attack: 0.02, delay: i * 0.16 });
  }

  /** A card taken: two bright notes. A new job: a drum and a rising fanfare. */
  reward(grand: boolean): void {
    if (!grand) {
      for (const [i, f] of [784, 1175].entries()) this.s.tone({ from: f, duration: 0.35, gain: 0.1, type: 'triangle', attack: 0.005, delay: i * 0.07 });
      return;
    }
    this.s.tone({ from: 120, to: 48, duration: 0.5, gain: 0.4, type: 'triangle', attack: 0.004 });
    for (const [i, f] of [392, 523, 659, 1047].entries()) {
      this.s.tone({ from: f, duration: i === 3 ? 1.5 : 0.3, gain: 0.15, type: 'sawtooth', cutoff: 1800, attack: 0.015, delay: 0.06 + i * 0.11 });
    }
  }

  /** Two rising bells over a low swell: the biggest skill is back. */
  ultimateReady(): void {
    this.s.tone({ from: 98, to: 196, duration: 0.5, gain: 0.16, type: 'sawtooth', cutoff: 700, attack: 0.12 });
    for (const [i, f] of [659, 988].entries()) this.s.tone({ from: f, duration: 0.7, gain: 0.12, type: 'triangle', attack: 0.005, delay: 0.16 + i * 0.12 });
  }

  victory(): void {
    for (const [i, f] of [392, 523, 659, 784, 1047].entries()) {
      this.s.tone({ from: f, duration: i === 4 ? 2.4 : 0.5, gain: 0.2, type: 'sawtooth', cutoff: 1400, attack: 0.03, delay: i * 0.2 });
    }
  }

  defeat(): void {
    for (const [i, f] of [330, 311, 262, 196, 131].entries()) {
      this.s.tone({ from: f, duration: i === 4 ? 2.6 : 0.7, gain: 0.22, type: 'sawtooth', cutoff: 700, attack: 0.05, delay: i * 0.45 });
    }
  }

  click(): void {
    if (this.s.allow('click', 40)) this.s.tone({ from: 880, to: 660, duration: 0.05, gain: 0.08, type: 'triangle' });
  }

  place(): void {
    this.s.tone({ from: 190, to: 95, duration: 0.14, gain: 0.3, type: 'triangle' });
    this.s.noise({ filter: 'bandpass', from: 1300, q: 2, duration: 0.07, gain: 0.14 });
  }

  error(): void {
    if (this.s.allow('error', 200)) this.s.tone({ from: 150, to: 110, duration: 0.2, gain: 0.16, type: 'square', cutoff: 800 });
  }

  /** The hero's own blow: a dull body under a short crack, louder than the battle around it. */
  heroHit(heavy: boolean): void {
    const s = this.s;
    if (!s.allow('heroHit', 60)) return;
    const f = (heavy ? 120 : 175) * (0.94 + Math.random() * 0.12);
    s.tone({ from: f, to: f * 0.45, duration: heavy ? 0.22 : 0.12, gain: heavy ? 0.42 : 0.24, type: 'triangle', attack: 0.004 });
    s.noise({ filter: 'bandpass', from: heavy ? 1500 : 2300, to: 700, q: 1.2, duration: heavy ? 0.12 : 0.06, gain: heavy ? 0.24 : 0.14, attack: 0.003 });
  }

  /** A kill rings on top of the blow, a step higher for each one in quick succession. */
  heroKill(streak: number): void {
    const s = this.s;
    if (!s.allow('heroKill', 70)) return;
    const f = 440 * 2 ** ([0, 2, 4, 7, 9, 12][Math.min(5, streak)] / 12);
    s.tone({ from: 150, to: 55, duration: 0.16, gain: 0.32, type: 'triangle', attack: 0.004 });
    s.tone({ from: f, duration: 0.2, gain: 0.1, type: 'triangle', attack: 0.005, delay: 0.02 });
    s.tone({ from: f * 2, duration: 0.12, gain: 0.04, attack: 0.005, delay: 0.02 });
  }

  heroHurt(): void {
    const s = this.s;
    if (!s.allow('heroHurt', 350)) return;
    s.tone({ from: 130, to: 62, duration: 0.24, gain: 0.36, type: 'sawtooth', cutoff: 520, attack: 0.005 });
    s.noise({ filter: 'lowpass', from: 900, to: 200, duration: 0.14, gain: 0.2 });
  }

  /** A short metallic clash, played now and then while a melee is on screen. */
  clash(): void {
    const s = this.s;
    if (!s.allow('clash', 90)) return;
    const f = 1500 + Math.random() * 1800;
    s.tone({ from: f, to: f * 0.97, duration: 0.09, gain: 0.035, type: 'square', cutoff: 5000 });
    s.noise({ filter: 'bandpass', from: f * 1.6, q: 4, duration: 0.05, gain: 0.04 });
  }
}
