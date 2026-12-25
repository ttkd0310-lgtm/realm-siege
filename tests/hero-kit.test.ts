// The hero's kit: ranks, evolutions, energy, passives, and skills that fly, charge and gather strength.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { FACTION_IDS, type FactionId } from '../shared/actor-types.ts';
import { HERO_KITS, heroSkill, SKILL_MAX_RANK } from '../shared/hero-kits.ts';
import { HERO_PATHS } from '../shared/hero-paths.ts';
import { parseCommand } from '../shared/protocol.ts';
import { liftHero } from '../server/sim/hero-control.ts';
import { Match } from '../server/sim/match.ts';
import { ST } from '../server/sim/sim-types.ts';

/** A hero standing on open ground far from the castle, with skills learned on demand. */
function field(faction: FactionId, level = 1) {
  const m = new Match(3);
  m.addPlayer('A', faction);
  m.start();
  const w = m.world, p = w.players[0], hero = p.hero!;
  liftHero(w, p, level);
  hero.x = 60;
  hero.z = 0;
  p.growth.ownSkillsUntil = p.growth.handsOnUntil = 1e9;
  const run = (seconds: number) => { for (let i = 0; i < Math.round(seconds * 20); i++) m.step(); };
  const foe = (x: number, z = 0) => {
    const e = w.spawn(findActor('m_ogre')!, -1, x, z, 1, null, 50);
    e.maxHp = e.hp = 1e6;
    e.speed = 0;
    e.dmg = 0;
    return e;
  };
  const learn = (slot: number, evolution = -1) => {
    p.growth.skills[slot] = evolution < 0 ? 1 : 3;
    if (evolution >= 0) assert.equal(m.command(0, { t: 'evolve', slot, index: evolution }), null);
    else { p.growth.skills[slot] = 0; p.growth.points++; assert.equal(m.command(0, { t: 'learn', slot }), null); }
    p.growth.energy = 100;
  };
  const cast = (slot: number, x: number, z = 0) => m.command(0, { t: 'cast', id: -1, slot, x, z });
  const lost = (e: { maxHp: number; hp: number }) => e.maxHp - e.hp;
  run(0.05);
  return { m, w, p, hero, run, foe, learn, cast, lost };
}

test('every hero has three skills with three evolutions, and ranks make them stronger', () => {
  const names = new Set<string>();
  for (const f of FACTION_IDS) for (const [slot, s] of HERO_KITS[f].skills.entries()) {
    names.add(s.base.name);
    assert.equal(new Set(s.evolutions.map(e => e.name)).size, 3);
    const at = (rank: number, evolution = -1) => heroSkill(f, slot, { ranks: [rank, rank, rank, 0], evolutions: [evolution, evolution, evolution], path: -1 })!;
    assert.ok(at(SKILL_MAX_RANK).cooldown < at(1).cooldown);
    for (const e of [0, 1, 2]) assert.notDeepEqual(at(3, e), at(3), `${s.base.name} ${e} changes something`);
  }
  assert.equal(names.size, 12);
});

test('skills are learned with points, gated by level, and the path is free', () => {
  const { m, w, p } = field('holy');
  assert.ok(m.command(0, { t: 'cast', id: -1, slot: 0, x: 65, z: 0 }), 'nothing learned yet');
  assert.equal(m.command(0, { t: 'learn', slot: 0 }), null);
  assert.ok(m.command(0, { t: 'learn', slot: 1 }), 'no points left');
  liftHero(w, p, 2);
  assert.ok(m.command(0, { t: 'learn', slot: 0 }), 'rank 2 needs level 3');
  assert.ok(m.command(0, { t: 'path', index: 1 }), 'the path needs level 6');
  assert.ok(m.command(0, { t: 'evolve', slot: 0, index: 0 }), 'evolution needs rank 3');
  liftHero(w, p, 6);
  p.growth.points = 0;
  assert.equal(m.command(0, { t: 'path', index: 1 }), null);
  p.growth.points = 5;
  assert.equal(p.hero!.skills[3].def.name, HERO_PATHS.holy[1].ultimate.name);
  assert.equal(m.command(0, { t: 'learn', slot: 0 }), null);
  assert.equal(m.command(0, { t: 'learn', slot: 0 }), null);
  assert.equal(m.command(0, { t: 'evolve', slot: 0, index: 1 }), null);
  assert.ok(m.command(0, { t: 'evolve', slot: 0, index: 2 }), 'only once');
});

test('only a bolt that misses gives its caster a warning-shot line', () => {
  const { m, hero, learn, cast, run } = field('ivory');
  learn(0);
  assert.equal(cast(0, 80), null);
  run(1.2);
  assert.deepEqual(m.drainFx().filter(e => e[0] === 'quip'), [['quip', 'miss', hero.id]]);
});

test('a bolt stops at the first body and can miss', () => {
  const { m, run, foe, learn, cast, lost } = field('ivory');
  learn(0);
  const near = foe(68), far = foe(80), aside = foe(68, 12);
  assert.equal(cast(0, 80), null);
  run(1.2);
  assert.ok(lost(near) > 0);
  assert.equal(lost(far), 0, 'shielded by the first');
  assert.equal(lost(aside), 0, 'not on the line');
  assert.ok(!m.drainFx().some(e => e[0] === 'quip'));
});

test('the axe goes through everyone and strikes again on its way back', () => {
  const { run, foe, learn, cast, lost } = field('fury');
  learn(0);
  const a = foe(68), b = foe(74);
  assert.equal(cast(0, 80), null);
  run(0.62);
  const once = [lost(a), lost(b)];
  assert.ok(once[0] > 0 && once[1] > 0);
  run(1.2);
  assert.ok(Math.abs(lost(a) - once[0] * 2) < 2 && Math.abs(lost(b) - once[1] * 2) < 2, `${lost(a)} ${once[0]}`);
});

test('the holy charge carries the hero, hits those in the way and stuns at the end', () => {
  const { hero, run, foe, learn, cast, lost } = field('holy');
  learn(2);
  const passed = foe(65, 1.5), last = foe(74.5);
  assert.equal(cast(2, 72), null);
  run(0.6);
  assert.ok(hero.x > 70 && hero.x < 74, `at ${hero.x}`);
  assert.ok(lost(passed) > 0);
  assert.ok(last.statusTime[ST.stun] > 0);
});

test('a sweep reaches only what stands before the hero', () => {
  const { p, run, foe, learn, cast, lost } = field('holy');
  learn(0);
  const front = foe(64), behind = foe(56);
  p.hero!.attackTimer = 1e9;
  run(0.05);
  assert.equal(cast(0, 70), null);
  run(0.05);
  assert.ok(lost(front) > 0);
  assert.equal(lost(behind), 0);
});

test('a drawn arrow is stronger the longer it is held', () => {
  const shot = (held: number): number => {
    const { m, run, foe, learn, cast, lost } = field('wild');
    learn(0);
    const e = foe(76);
    if (held > 0) m.command(0, { t: 'gather', slot: 0 });
    run(held);
    assert.equal(cast(0, 76), null);
    run(0.6);
    return lost(e);
  };
  const quick = shot(0), full = shot(1.2);
  assert.ok(full > quick * 2 && full < quick * 2.8, `${quick} ${full}`);
});

test('ice shatters: a bolt hits harder on frozen monsters', () => {
  const { hero, run, foe, learn, cast, lost } = field('ivory');
  learn(0);
  hero.attackTimer = 1e9;
  const plain = foe(68);
  cast(0, 68);
  run(4.5);
  const before = lost(plain);
  plain.statusTime[ST.stun] = 5;
  assert.equal(cast(0, 68), null);
  run(0.6);
  assert.ok(lost(plain) - before > before * 1.4);
});

test('energy is spent on skills, refuses a poor hero and comes back', () => {
  const { p, run, foe, learn, cast } = field('ivory');
  learn(0);
  foe(68);
  assert.equal(cast(0, 68), null);
  assert.ok(p.growth.energy < 90);
  p.growth.energy = 3;
  p.hero!.skillTimers[0] = 0;
  assert.match(cast(0, 68)!, /năng lượng/);
  run(3);
  assert.ok(p.growth.energy > 15);
});

test('the hero chases the monster it was pointed at until told to stop or move', () => {
  const { m, p, hero, run, foe, lost } = field('holy');
  const near = foe(63, 4), chosen = foe(75);
  assert.equal(m.command(0, { t: 'focus', id: chosen.id }), null);
  run(4);
  assert.ok(lost(chosen) > 0, 'walked over and struck');
  assert.equal(lost(near), 0);
  m.command(0, { t: 'hero', x: 60, z: 0 });
  assert.equal(p.growth.focus, null);
  run(3);
  assert.ok(Math.hypot(hero.x - 60, hero.z) < 2, 'walked back without stopping to fight');
});

test('an attack move stops for monsters on the way', () => {
  const { m, hero, run, foe, lost } = field('holy');
  const e = foe(70);
  m.command(0, { t: 'hero', x: 85, z: 0, attack: true });
  run(4);
  assert.ok(lost(e) > 0);
  assert.ok(hero.x < 72);
});

test('kit commands are checked', () => {
  assert.deepEqual(parseCommand({ t: 'learn', slot: 3 }), { t: 'learn', slot: 3 });
  assert.equal(parseCommand({ t: 'learn', slot: 4 }), null);
  assert.equal(parseCommand({ t: 'evolve', slot: 3, index: 0 }), null);
  assert.equal(parseCommand({ t: 'evolve', slot: 0, index: 3 }), null);
  assert.equal(parseCommand({ t: 'focus', id: -1 }), null);
  assert.deepEqual(parseCommand({ t: 'halt' }), { t: 'halt' });
});
