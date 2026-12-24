// Generated background music: a calm plucked figure by day, war drums and a low
// drone by night. The drums thicken as more monsters are on the field.
import type { SoundSynth } from './sound-synth.ts';

const STEP = 0.15;          // one sixteenth note at 100 beats per minute
const LOOKAHEAD = 0.3;
const BAR = 16;
/** Bass note of each bar: D, B flat, C, D. */
const ROOTS = [73.42, 58.27, 65.41, 73.42];
const DRUMS: ReadonlyArray<ReadonlyArray<number>> = [
  [0, 8],
  [0, 6, 8, 14],
  [0, 3, 6, 8, 11, 14],
  [0, 3, 6, 8, 10, 11, 14, 15],
];
const DAY_NOTES = [293.66, 369.99, 440, 587.33, 440, 369.99, 329.63, 440];
const NIGHT_MELODY = [293.66, 349.23, 329.63, 261.63, 293.66, 349.23, 392, 440];

export type MusicScene = 'calm' | 'battle' | 'silent';

export class BattleMusic {
  private synth: SoundSynth;
  private step = 0;
  private nextAt = -1;
  private scene: MusicScene = 'calm';
  private intensity = 0;

  constructor(synth: SoundSynth) {
    this.synth = synth;
  }

  /** `enemies` is the number of monsters still to come or alive; `boss` is true while a boss night is on. */
  setScene(scene: MusicScene, enemies = 0, boss = false): void {
    this.scene = scene;
    this.intensity = boss || enemies >= 400 ? 3 : enemies >= 150 ? 2 : enemies >= 30 ? 1 : 0;
  }

  /** Call every frame; schedules the notes that fall inside the look-ahead window. */
  update(): void {
    const now = this.synth.now;
    if (now < 0) return;
    // After a pause (a hidden tab) pick the beat up from now instead of replaying the gap.
    if (this.nextAt < now - 0.5) this.nextAt = now + 0.05;
    while (this.nextAt < now + LOOKAHEAD) {
      if (this.scene === 'battle') this.battleStep(this.nextAt - now);
      else if (this.scene === 'calm') this.calmStep(this.nextAt - now);
      this.nextAt += STEP;
      this.step++;
    }
  }

  private battleStep(delay: number): void {
    const s = this.synth;
    const at = this.step % BAR, bar = Math.floor(this.step / BAR);
    const root = ROOTS[bar % ROOTS.length];
    if (at === 0) {
      s.tone({ from: root, duration: STEP * BAR * 1.05, gain: 0.16, type: 'sawtooth', cutoff: 260, attack: 0.3, delay, music: true });
      s.tone({ from: root * 1.498, duration: STEP * BAR * 1.05, gain: 0.08, type: 'sawtooth', cutoff: 320, attack: 0.4, delay, music: true });
    }
    if (DRUMS[this.intensity].includes(at)) {
      const accent = at === 0 || at === 8 ? 1 : 0.6;
      s.tone({ from: 120, to: 44, duration: 0.3, gain: 0.5 * accent, delay, music: true });
      s.noise({ filter: 'lowpass', from: 500, to: 90, duration: 0.16, gain: 0.2 * accent, delay, music: true });
    }
    if (this.intensity >= 2 && (at === 4 || at === 12)) {
      s.noise({ filter: 'bandpass', from: 1700, q: 0.9, duration: 0.14, gain: 0.16, delay, music: true });
      s.tone({ from: 220, to: 160, duration: 0.1, gain: 0.14, type: 'triangle', delay, music: true });
    }
    if (this.intensity >= 3 && at % 2 === 1) s.noise({ filter: 'highpass', from: 6000, duration: 0.04, gain: 0.05, delay, music: true });
    if (this.intensity >= 1 && at % 4 === 0) {
      const note = NIGHT_MELODY[(bar * 4 + at / 4) % NIGHT_MELODY.length] * (root / ROOTS[0] > 0.85 ? 1 : 0.89);
      s.tone({ from: note / 2, duration: STEP * 3.6, gain: 0.07 + this.intensity * 0.015, type: 'sawtooth', cutoff: 900, attack: 0.06, delay, music: true });
    }
  }

  private calmStep(delay: number): void {
    const s = this.synth;
    const at = this.step % (BAR * 2);
    if (at === 0) {
      for (const f of [146.83, 220, 293.66]) s.tone({ from: f, duration: STEP * BAR * 2, gain: 0.035, attack: 1.2, delay, music: true });
    }
    if (at % 4 === 0) {
      const note = DAY_NOTES[(this.step / 4) % DAY_NOTES.length];
      s.tone({ from: note, duration: 0.9, gain: 0.05, type: 'triangle', attack: 0.005, delay, music: true });
    }
  }
}
