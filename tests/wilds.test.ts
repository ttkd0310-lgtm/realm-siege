// Hero elements, the lairs with their artifacts, and the tree woken by the singing stones.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { HERO_ELEMENTS, infuse } from '../shared/hero-elements.ts';
import { RELICS, type RelicId } from '../shared/hero-relics.ts';
import { HERO_KITS } from '../shared/hero-kits.ts';
import { parseCommand } from '../shared/protocol.ts';
import { STONE_COUNT } from '../shared/wilds.ts';
import { refreshHeroSkills, refreshPlayer } from '../server/sim/buildings.ts';
import { dealDamage, kill } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';
import { ST } from '../server/sim/sim-types.ts';

function onDay(night: number) {
  const m = new Match(7);
  m.addPlayer('A', 'ivory');
  m.start();
  if (night > 1) m.cheat(0, 0, night);
  const w = m.world, p = w.players[0];
  const at = (x: number, z: number) => { p.hero!.x = x; p.hero!.z = z; };
  const run = (seconds: number) => { for (let i = 0; i < seconds * 20; i++) m.step(); };
  const give = (id: RelicId) => { p.growth.relics.push(id); refreshPlayer(w, p); refreshHeroSkills(w, p); };
  const monster = (x: number, z: number, id = 'm_zombie') => { const e = w.spawn(findActor(id)!, -1, x, z, 1, null, 50); e.lair = false; return e; };
  return { m, w, p, at, run, give, monster };
}

test('elements open on nights 2 and 6, once each, and rework every skill', () => {
  const { m, p } = onDay(1);
  assert.ok(m.command(0, { t: 'element', element: 'frost' }));
  m.cheat(0, 0, 2);
  assert.equal(m.command(0, { t: 'element', element: 'frost' }), null);
  assert.ok(m.command(0, { t: 'element', element: 'fire' }), 'one only until night 6');
  assert.ok(p.hero!.skills[0].def.ops.some(op => op.op === 'status' && op.status === 'slow'), 'quick skills only slow');
  m.cheat(0, 0, 6);
  assert.ok(m.command(0, { t: 'element', element: 'frost' }), 'not the same twice');
  assert.equal(m.command(0, { t: 'element', element: 'storm' }), null);
  assert.equal(p.growth.elements.length, 2);
  const shield = HERO_KITS.holy.skills[1].base;
  for (const e of HERO_ELEMENTS) assert.ok(infuse(shield, [e.id]).ops.length > shield.ops.length);
  assert.ok(infuse(shield, ['frost']).ops.some(op => op.op === 'status' && op.status === 'stun'));
});

test('a frost hero slows what its skill hits', () => {
  const { m, w, p, at, run, monster } = onDay(2);
  m.command(0, { t: 'element', element: 'frost' });
  at(60, 0);
  const e = monster(66, 0);
  run(0.1);
  assert.equal(m.command(0, { t: 'learn', slot: 0 }), null);
  assert.equal(m.command(0, { t: 'cast', id: -1, slot: 0, x: 66, z: 0 }), null);
  run(0.4);
  assert.ok(e.statusTime[ST.slow] > 0);
  assert.equal(w.phase, 'day');
});

test('the lair opens on day 3, stays out of the horde count and pays with a choice of artifacts', () => {
  const { m, w, p, run } = onDay(3);
  const lair = w.lair!;
  assert.ok(lair && lair.lord.alive);
  assert.equal(w.monstersAlive, 0);
  const gold = p.gold;
  kill(w, lair.lord, p.hero);
  assert.equal(w.monstersAlive, 0);
  assert.equal(p.gold, gold);
  assert.equal(p.growth.relicOffer.length, 3);
  assert.equal(new Set(p.growth.relicOffer).size, 3);
  run(1);
  assert.ok(m.view(0).lair!.cleared);
  const id = p.growth.relicOffer[1];
  assert.equal(m.command(0, { t: 'relic', index: 1 }), null);
  assert.deepEqual(p.growth.relics, [id]);
  assert.ok(m.command(0, { t: 'relic', index: 0 }), 'one per win');
});

test('dusk closes a lair nobody won', () => {
  const { m, w, run } = onDay(3);
  m.command(0, { t: 'skipDay' });
  run(0.2);
  assert.equal(w.phase, 'night');
  assert.equal(w.lair, null);
  assert.ok(!w.entities.some(e => e.alive && e.lair));
});

test('the lord fights whoever comes near and heals when left alone', () => {
  const { w, p, at, run } = onDay(3);
  const lair = w.lair!, lord = lair.lord;
  p.growth.ownSkillsUntil = 1e9;
  at(lair.x + 4, lair.z);
  run(6);
  assert.ok(!p.hero || p.hero.hp < p.hero.maxHp, 'the hero was hurt');
  if (p.hero) at(0, 12);
  lord.hp = lord.maxHp * 0.5;
  run(6);
  assert.ok(lord.hp > lord.maxHp * 0.9);
});

test('artifacts act: feather, hourglass, comet, mirror', () => {
  const { m, w, p, at, run, give, monster } = onDay(2);
  give('phoenix');
  kill(w, p.hero!, null);
  assert.ok(p.hero && p.hero.hp > 0, 'risen once');
  p.hero.statusTime[ST.invuln] = 0;
  give('hourglass');
  p.hero.skillTimers = [5];
  kill(w, monster(50, 50), p.hero);
  assert.ok(Math.abs(p.hero.skillTimers[0] - 4.6) < 1e-6);
  give('comet');
  at(60, 0);
  const e = monster(61, 0);
  run(0.05);
  const before = e.hp;
  m.command(0, { t: 'dash', x: 1, z: 0 });
  assert.ok(e.hp < before);
  give('mirror');
  assert.ok(p.hero.skills.every(s => s.echo));
  dealDamage(w, p.hero, 1e9, 'phys', null);
  p.hero && (p.hero.statusTime[ST.invuln] = 0);
  if (p.hero) kill(w, p.hero, null);
  assert.equal(p.hero, null, 'the feather works once a night');
});

test('gathering every stone wakes the tree, which returns each morning', () => {
  const { m, w, p, at, run } = onDay(4);
  assert.equal(w.stones.length, STONE_COUNT);
  for (let i = 0; i < STONE_COUNT; i++) {
    at(...w.stones[0]);
    run(0.1);
  }
  assert.equal(w.stones.length, 0);
  assert.ok(w.ally?.alive);
  const hp = w.ally.maxHp;
  kill(w, w.ally, null);
  m.cheat(0, 0, 5);
  assert.ok(w.ally.alive && w.ally.maxHp > hp);
  assert.ok(p.hero);
});

test('commands for elements and artifacts are checked', () => {
  assert.deepEqual(parseCommand({ t: 'element', element: 'fire' }), { t: 'element', element: 'fire' });
  assert.equal(parseCommand({ t: 'element', element: 'mud' }), null);
  assert.deepEqual(parseCommand({ t: 'relic', index: 2 }), { t: 'relic', index: 2 });
  assert.equal(parseCommand({ t: 'relic', index: 3 }), null);
  assert.equal(new Set(RELICS.map(r => r.id)).size, RELICS.length);
});
