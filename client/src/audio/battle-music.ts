// Generated background music: slow pads with a stray soft note by day, a low drone with
// a far drum by night. The drum moves a little more as more monsters are on the field.
import type { SoundSynth } from './sound-synth.ts';

const STEP = 0.15;          // one sixteenth note at 100 beats per minute
const LOOKAHEAD = 0.3;
const BAR = 16;
/** Bass note of each bar: D, B flat, C, D. */
const ROOTS = [73.42, 58.27, 65.41, 73.42];
const DRUMS: ReadonlyArray<ReadonlyArray<number>> = [
  [0],
  [0, 8],
  [0, 8, 14],
  [0, 6, 8, 14],
];
const DAY_CHORDS = [[146.83, 220, 293.66], [123.47, 185, 293.66], [98, 196, 293.66], [110, 220, 329.63]];
const DAY_NOTES = [220, 293.66, 329.63, 369.99, 440];
/** How often a slot of two beats holds a note by day. */
const DAY_NOTE_CHANCE = 0.4;
const NIGHT_MELODY = [146.83, 174.61, 164.81, 130.81, 146.83, 174.61, 196, 220];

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
      s.tone({ from: root, duration: STEP * BAR * 1.25, gain: 0.17, type: 'triangle', cutoff: 260, attack: 0.6, delay, music: true });
      s.tone({ from: root * 1.498, duration: STEP * BAR * 1.25, gain: 0.08, type: 'triangle', cutoff: 320, attack: 0.8, delay, music: true });
    }
    if (DRUMS[this.intensity].includes(at)) {
      const accent = at === 0 || at === 8 ? 1 : 0.5;
      s.tone({ from: 82, to: 42, duration: 0.38, gain: 0.3 * accent, attack: 0.015, delay, music: true });
      s.noise({ filter: 'lowpass', from: 240, to: 80, duration: 0.18, gain: 0.08 * accent, delay, music: true });
    }
    if (this.intensity >= 1 && at % 8 === 0) {
      const note = NIGHT_MELODY[(bar * 2 + at / 8) % NIGHT_MELODY.length] * (root / ROOTS[0] > 0.85 ? 1 : 0.89);
      s.tone({ from: note, duration: STEP * 9, gain: 0.05 + this.intensity * 0.008, type: 'triangle', cutoff: 500, attack: 0.2, delay, music: true });
    }
  }

  private calmStep(delay: number): void {
    const s = this.synth;
    const at = this.step % (BAR * 2);
    if (at === 0) {
      const chord = DAY_CHORDS[Math.floor(this.step / (BAR * 2)) % DAY_CHORDS.length];
      for (const f of chord) s.tone({ from: f, duration: STEP * BAR * 2.5, gain: 0.05, attack: 1.8, delay, music: true });
    }
    if (at % 8 === 0 && Math.random() < DAY_NOTE_CHANCE) {
      const note = DAY_NOTES[Math.floor(Math.random() * DAY_NOTES.length)];
      s.tone({ from: note, duration: 2, gain: 0.05, attack: 0.04, delay, music: true });
    }
  }
}
