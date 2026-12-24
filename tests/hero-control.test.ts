// The hero in the player's hands: steering, gates, dashing, levels and upgrades.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import type { FactionId } from '../shared/actor-types.ts';
import { DASH_COOLDOWN, HERO_MAX_LEVEL, HERO_MAX_RANK } from '../shared/hero-growth.ts';
import { HERO_KITS } from '../shared/hero-kits.ts';
import { parseCommand } from '../shared/protocol.ts';
import { heroLearns } from '../server/sim/hero-control.ts';
import { Match } from '../server/sim/match.ts';

function solo(faction: FactionId = 'holy') {
  const m = new Match(5);
  m.addPlayer('A', faction);
  m.start();
  const p = m.world.players[0];
  const at = (x: number, z: number) => { p.hero!.x = x; p.hero!.z = z; };
  const run = (seconds: number) => { for (let i = 0; i < seconds * 20; i++) m.step(); };
  return { m, p, at, run };
}

test('holding a direction moves the hero and letting go stops it', () => {
  const { m, p, at, run } = solo();
  at(-15, 15);
  m.command(0, { t: 'steer', x: 1, z: 0 });
  run(1);
  const moved = p.hero!.x + 15;
  assert.ok(moved > 5 && moved < 9, `moved ${moved}`);
  m.command(0, { t: 'steer', x: 0, z: 0 });
  const x = p.hero!.x;
  run(1);
  assert.equal(p.hero!.x, x);
});

test('the hero cannot walk or dash through a wall, but passes gates and breaches', () => {
  const { m, p, at, run } = solo();
  at(15, 26);
  m.command(0, { t: 'steer', x: 0, z: 1 });
  run(2);
  assert.ok(p.hero!.z < 30, 'stopped by the wall');
  m.command(0, { t: 'dash', x: 0, z: 1 });
  run(1);
  assert.ok(p.hero!.z < 30, 'dash stopped by the wall');
  at(0, 26);
  run(2);
  assert.ok(p.hero!.z > 32, 'walked out of the gate');
  at(15, 26);
  for (const s of m.world.structures) s.hp = 0;
  run(2);
  assert.ok(p.hero!.z > 32, 'walked out of the breach');
});

test('a dash is quick, untouchable and needs a rest', () => {
  const { m, p, at, run } = solo();
  at(-15, 15);
  m.command(0, { t: 'dash', x: 1, z: 0 });
  run(0.4);
  const first = p.hero!.x + 15;
  assert.ok(first > 7, `dashed ${first}`);
  m.command(0, { t: 'dash', x: 1, z: 0 });
  run(0.4);
  assert.ok(p.hero!.x + 15 < first + 0.01, 'second dash refused');
  run(DASH_COOLDOWN);
  m.command(0, { t: 'dash', x: -1, z: 0 });
  run(0.4);
  assert.ok(p.hero!.x + 15 < first - 5);
});

test('a hero whose player left does not keep running', () => {
  const { m, p, at, run } = solo();
  at(-15, 15);
  m.command(0, { t: 'steer', x: 1, z: 0 });
  p.connected = false;
  run(1);
  assert.equal(p.hero!.x, -15);
});

test('kills teach the hero, more so near it, and levels bring points', () => {
  const { m, p, at } = solo();
  at(0, 20);
  heroLearns(m.world, 0.2, 100, 100, null);
  const far = p.growth.xp;
  heroLearns(m.world, 0.2, 0, 22, null);
  assert.ok(p.growth.xp - far > far);
  for (let i = 0; i < 60; i++) heroLearns(m.world, 1, 0, 22, p.hero);
  assert.equal(p.growth.level, HERO_MAX_LEVEL);
  assert.equal(p.growth.points, HERO_MAX_LEVEL);
});

test('points raise traits and engrave sigils, and survive death', () => {
  const { m, p, run } = solo();
  p.growth.mastery = 30;
  assert.equal(m.command(0, { t: 'learn', slot: 0 }), null);
  const before = { dmg: p.hero!.dmg, hp: p.hero!.maxHp, speed: p.hero!.speed, cd: p.hero!.cooldownMult };
  for (const trait of ['power', 'vigor', 'haste', 'focus'] as const) assert.equal(m.command(0, { t: 'trait', trait }), null);
  const hero = p.hero!;
  assert.ok(hero.dmg > before.dmg && hero.maxHp > before.hp && hero.speed > before.speed && hero.cooldownMult < before.cd);
  for (let i = 1; i < HERO_MAX_RANK; i++) m.command(0, { t: 'trait', trait: 'power' });
  assert.notEqual(m.command(0, { t: 'trait', trait: 'power' }), null);
  assert.equal(m.command(0, { t: 'engrave', slot: 0, sigil: 'wide' }), null);
  assert.notEqual(m.command(0, { t: 'engrave', slot: 0, sigil: 'wide' }), null, 'no sigil twice');
  assert.notEqual(m.command(0, { t: 'engrave', slot: 1, sigil: 'quick' }), null, 'not learned yet');
  const plain = HERO_KITS.holy.skills[0].base.radius;
  assert.ok(p.hero!.skills[0].def.radius > plain);
  const dmg = p.hero!.dmg;
  p.hero!.alive = false;
  p.hero = null;
  p.heroRespawn = 0.1;
  run(0.3);
  assert.equal(p.hero!.dmg, dmg);
  assert.ok(p.hero!.skills[0].def.radius > plain);
  assert.ok(!p.hero!.skills[0].closed);
});

test('a steered hero leaves its skills to the player; a hero left alone casts again', () => {
  const { m, p, at, run } = solo('ivory');
  const w = m.world;
  w.phase = 'night';
  at(0, 20);
  const foe = w.spawn(findActor('m_ogre')!, -1, 10, 20);
  foe.maxHp = foe.hp = 1e7;
  m.command(0, { t: 'learn', slot: 0 });
  m.command(0, { t: 'steer', x: 0, z: 0 });
  run(3);
  assert.ok(p.hero!.skillTimers[0] <= 0, 'waited for the player');
  p.growth.ownSkillsUntil = 0;
  run(2);
  assert.ok(p.hero!.skillTimers[0] > 0, 'cast by itself');
});

test('malformed hero commands are refused', () => {
  assert.equal(parseCommand({ t: 'steer', x: 5, z: 0 }), null);
  assert.equal(parseCommand({ t: 'dash', x: NaN, z: 0 }), null);
  assert.equal(parseCommand({ t: 'trait', trait: 'gold' }), null);
  assert.equal(parseCommand({ t: 'engrave', slot: 4, sigil: 'wide' }), null);
  assert.equal(parseCommand({ t: 'engrave', slot: 0, sigil: 'own' }), null);
});
