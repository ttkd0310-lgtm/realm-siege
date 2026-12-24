// What keeps a newcomer in the game: a hero that saves the keep when left alone, an alarm,
// gentle first nights, and a weaker horde each time a lost night is fought again.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor, squadKindsOf } from '../shared/actor-catalog.ts';
import type { FactionId } from '../shared/actor-types.ts';
import { DIFFICULTIES, difficultyDmg, difficultyHp, RETRY_EASE } from '../shared/wave-table.ts';
import { Match } from '../server/sim/match.ts';

function nightWithIntruders() {
  const m = new Match(4), w = m.world;
  m.addPlayer('A', 'holy');
  m.start();
  m.director.tick = () => undefined;
  Object.defineProperty(m.director, 'finished', { value: false });
  m.command(0, { t: 'skipDay' });
  m.step();
  m.drainFx();
  const hero = w.players[0].hero!;
  hero.x = -5; hero.z = 45;
  const foes = [0, 1, 2].map(i => w.spawn(findActor('m_skeleton')!, -1, i - 1, -6));
  return { m, w, hero, foes };
}

test('a hero left alone comes back from outside and saves the keep, and the alarm rings', () => {
  const { m, w, foes } = nightWithIntruders();
  let alarm = false;
  for (let i = 0; i < 20 * 40 && foes.some(e => e.alive); i++) {
    m.step();
    if (m.drainFx().some(e => e[0] === 'a' && e[1].startsWith('Chính điện đang bị'))) alarm = true;
  }
  assert.ok(alarm);
  assert.ok(foes.every(e => !e.alive));
  assert.ok(w.keepHp > 7000);
});

test('a hero under orders stays with its player', () => {
  const { m, hero } = nightWithIntruders();
  for (let i = 0; i < 20 * 15; i++) {
    if (i % 20 === 0) m.command(0, { t: 'hero', x: -5, z: 45 });
    m.step();
  }
  assert.ok(Math.hypot(hero.x + 5, hero.z - 45) < 3);
});

test('each difficulty is harder than the one before on every night', () => {
  for (let night = 1; night <= 10; night++) {
    for (let level = 1; level < DIFFICULTIES.length; level++) {
      assert.ok(difficultyHp(level, night) > difficultyHp(level - 1, night));
      assert.ok(difficultyDmg(level, night) > difficultyDmg(level - 1, night));
    }
  }
});

test('a night fought again meets a weaker horde, the next night a full one', () => {
  const m = new Match(9), w = m.world;
  m.addPlayer('A', 'holy');
  m.start();
  m.cheat(0, 0, 4);
  const full = w.monsterHp;
  m.command(0, { t: 'skipDay' });
  m.step();
  w.keepHp = 0;
  m.step();
  assert.equal(w.phase, 'lost');
  assert.ok(m.retry());
  assert.ok(Math.abs(w.monsterHp - full * RETRY_EASE) < 1e-9);
  m.cheat(0, 0, 5);
  assert.equal(w.retryEase, 1);
});

for (const faction of ['holy', 'ivory', 'fury', 'wild'] as FactionId[]) {
  test(`${faction}: basic squads alone, without cards, tech or hero orders, survive the first three nights`, () => {
    const m = new Match(62), w = m.world;
    m.addPlayer('A', faction);
    m.start();
    const militia = squadKindsOf(faction).find(k => k.id.endsWith('_militia'))!;
    let built = 0;
    for (let i = 0; i < 20 * 60 * 15 && w.phase !== 'lost' && w.night < 4; i++) {
      if (w.phase === 'day' && built < w.night) {
        built = w.night;
        for (let x = -24; x <= 24; x += 2) for (let z = -24; z <= 24; z += 2) m.command(0, { t: 'build', kind: 'squad', unit: militia.id, x, z, rot: 0 });
      }
      if (w.phase === 'day') m.command(0, { t: 'skipDay' });
      m.step();
      m.drainFx();
    }
    assert.equal(w.night, 4);
  });
}
