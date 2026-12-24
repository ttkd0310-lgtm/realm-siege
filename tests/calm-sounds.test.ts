// The game must stay easy on the ears: few sounds at a time in a crowded fight, and none of them high.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameSounds, skillFamily } from '../client/src/audio/game-sounds.ts';
import type { NoiseOptions, SoundSynth, ToneOptions } from '../client/src/audio/sound-synth.ts';

/** Stands in for the synthesiser: keeps what would have been played, on a clock the test moves. */
function listen(run: (sounds: GameSounds, wait: (ms: number) => void) => void): { tones: ToneOptions[]; noises: NoiseOptions[]; cues: number } {
  const tones: ToneOptions[] = [], noises: NoiseOptions[] = [], last = new Map<string, number>(), moments = new Set<number>();
  const real = performance.now;
  let clock = 1000;
  performance.now = () => clock;
  const synth = {
    allow: (key: string, gap: number) => {
      if (clock - (last.get(key) ?? -1e9) < gap) return false;
      last.set(key, clock);
      return true;
    },
    tone: (o: ToneOptions) => { tones.push(o); moments.add(clock); },
    noise: (o: NoiseOptions) => { noises.push(o); moments.add(clock); },
    murmur: () => {},
  };
  try { run(new GameSounds(synth as unknown as SoundSynth), ms => { clock += ms; }); } finally { performance.now = real; }
  return { tones, noises, cues: moments.size };
}

test('a crowded fight plays only a few sounds a second', () => {
  const { cues } = listen((s, wait) => {
    for (let i = 0; i < 200; i++) {
      for (let n = 0; n < 5; n++) { s.shot(0); s.shot(1); s.death(1); }
      s.clash();
      wait(50);
    }
  });
  assert.ok(cues >= 10, `${cues} moments with a sound in 10 s: the fight fell silent`);
  assert.ok(cues <= 45, `${cues} moments with a sound in 10 s`);
});

test('a hero cutting through a crowd does not ring', () => {
  const { tones } = listen((s, wait) => { for (let i = 0; i < 100; i++) { s.heroKill(i); wait(70); } });
  const notes = tones.filter(o => (o.to ?? o.from) >= 200 && o.gain >= 0.02);
  assert.ok(notes.length <= 3, `${notes.length} notes in 100 kills`);
});

test('no cue is high pitched', () => {
  const effects = ['fireExplosion', 'frostNova', 'holySmite', 'lightningStrike', 'groundSlam', 'tornado', 'poisonCloud', 'slash', 'warCry', 'arcaneBurst'];
  const { tones } = listen((s, wait) => {
    const cues = [
      ...[0, 1, 2, 3].map(k => () => s.shot(k)), ...effects.map(e => () => s.skill(e, 6)), () => s.boom(8), () => s.death(1), () => s.death(4),
      () => s.wallBreak(), () => s.horn(196, 185), () => s.roar(), () => s.dawn(), () => s.reward(false), () => s.reward(true), () => s.ultimateReady(),
      () => s.victory(), () => s.defeat(), () => s.click(), () => s.place(), () => s.error(), () => s.heroHit(false), () => s.heroHit(true),
      () => s.heroKill(4), () => s.heroHurt(), () => s.clash(),
    ];
    for (const cue of cues) { cue(); wait(2000); }
  });
  for (const o of tones) assert.ok(Math.max(o.from, o.to ?? 0) <= 900, `a tone of ${o.from} Hz`);
});

test('lightning is thunder, not a holy chime', () => {
  assert.equal(skillFamily('lightningStrike'), 'storm');
  assert.equal(skillFamily('holySmite'), 'holy');
});

test('the commonest effects of a big fight are not spell chimes', () => {
  for (const name of ['slash', 'arrowRain', 'heavyShot', 'warCry', 'summon']) assert.notEqual(skillFamily(name), 'arcane', name);
});
