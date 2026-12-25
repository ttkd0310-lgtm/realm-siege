// Armies, elites, bosses, night events and the pace of the five ages.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AGES, ageOf } from '../shared/ages.ts';
import { findActor } from '../shared/actor-catalog.ts';
import { isInsideCastle } from '../shared/castle-layout.ts';
import { TOTAL_NIGHTS } from '../shared/game-constants.ts';
import { HERO_PATHS } from '../shared/hero-paths.ts';
import { decodeSnapshot } from '../shared/snapshot-codec.ts';
import { HORDE_IDS, HORDES, waveFor } from '../shared/wave-table.ts';
import { dealDamage, kill } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';
import { addClimb, makeElite } from '../server/sim/monster-tricks.ts';
import { ST, type Entity } from '../server/sim/sim-types.ts';

function field(night = 6, players = 1): Match {
  const m = new Match(3);
  for (let i = 0; i < players; i++) m.addPlayer(`P${i}`, 'holy');
  m.start();
  m.world.night = night;
  // A night with nothing marching in: the test places its own monsters.
  m.world.phase = 'night';
  m.world.event = null;
  m.director.tick = () => {};
  for (const p of m.world.players) { if (p.hero) p.hero.alive = false; p.hero = null; p.heroRespawn = 0; }
  m.world.spawn(findActor('m_phylactery')!, -1, 130, 130);
  return m;
}
const put = (m: Match, id: string, x: number, z: number): Entity => m.world.spawn(findActor(id)!, -1, x, z, 1, null, m.world.monsterHp);
const run = (m: Match, seconds: number): void => { for (let i = 0; i < seconds * 20; i++) m.step(); };

test('every pairing of armies names real monsters and shows at most two new kinds a night', () => {
  for (const a of HORDE_IDS) for (const b of HORDE_IDS) {
    if (a === b) continue;
    const seen = new Set<string>();
    for (let night = 1; night <= TOTAL_NIGHTS; night++) {
      const wave = waveFor(night, a, b);
      for (const [id, n] of wave.groups) assert.ok(findActor(id) && n > 0, id);
      for (const id of wave.bosses) assert.ok(findActor(id), id);
      const fresh = wave.groups.filter(([id]) => !seen.has(id));
      assert.ok(fresh.length <= (night === 3 ? 3 : 2), `${a}+${b} night ${night}: ${fresh.length} new`);
      fresh.forEach(([id]) => seen.add(id));
    }
    assert.deepEqual(waveFor(10, a, b).bosses, [HORDES[a].bosses.at(-1), HORDES[b].bosses.at(-1)]);
  }
});

test('leapers and climbers get over an intact wall, ordinary monsters do not', () => {
  const m = field();
  const leaper = put(m, 'm_leaper', 12, -36), spider = put(m, 'm_spider', -12, -36), plain = put(m, 'm_raider', 20, -36);
  run(m, 6);
  assert.ok(isInsideCastle(leaper.x, leaper.z));
  assert.ok(isInsideCastle(spider.x, spider.z));
  assert.ok(!isInsideCastle(plain.x, plain.z));
});

test('the last few monsters flee instead of holding up the dawn, a boss never does', () => {
  const m = field();
  Object.defineProperty(m.director, 'finished', { value: true });
  put(m, 'm_raider', 110, 110);
  run(m, 20);
  assert.equal(m.world.phase, 'night');
  run(m, 8);
  assert.equal(m.world.phase, 'day');
  const b = field();
  Object.defineProperty(b.director, 'finished', { value: true });
  put(b, waveFor(5, 'undead', 'savage').bosses[0] ?? 'm_lich', 110, 110);
  run(b, 40);
  assert.equal(b.world.phase, 'night');
});

test('a ladder lets the horde in until it is broken', () => {
  const m = field();
  put(m, 'm_ladder', 12, -34);
  run(m, 3);
  const prop = m.world.entities.find(e => e.def.id === 'm_ladderprop');
  assert.ok(prop, 'the carrier sets up a ladder');
  const a = put(m, 'm_raider', 14, -36);
  run(m, 5);
  assert.ok(isInsideCastle(a.x, a.z));
  kill(m.world, prop, null);
  const b = put(m, 'm_raider', 14, -36);
  run(m, 5);
  assert.ok(!isInsideCastle(b.x, b.z));
});

test('a worm warns three seconds before it surfaces in the yard', () => {
  const m = field();
  const worm = put(m, 'm_burrower', 0, -50);
  run(m, 0.5);
  assert.ok(m.drainFx().some(e => e[0] === 'g'));
  assert.ok(!isInsideCastle(worm.x, worm.z));
  run(m, 3);
  assert.ok(isInsideCastle(worm.x, worm.z));
});

test('coffins spill skeletons that pay no gold', () => {
  const m = field();
  const p = m.world.players[0];
  kill(m.world, put(m, 'm_pallbearer', 0, -60), null);
  const spilled = m.world.entities.filter(e => e.alive && e.def.id === 'm_skeleton');
  assert.equal(spilled.length, 6);
  const gold = p.gold;
  spilled.forEach(e => kill(m.world, e, null));
  assert.equal(p.gold, gold);
});

test('elites: one death refused, two halves left, and a reward only for a boss', () => {
  const m = field();
  const src = put(m, 'm_ogre', 100, 100);
  const e = put(m, 'm_boneknight', 0, -60);
  makeElite(m.world, e, ['undying', 'splitting']);
  m.world.xpPerValue = 0;
  dealDamage(m.world, e, 1e6, 'phys', src);
  assert.ok(e.alive && e.hp === Math.round(e.maxHp * 0.5));
  dealDamage(m.world, e, 1e6, 'phys', src);
  assert.ok(!e.alive);
  assert.equal(m.world.entities.filter(o => o.alive && o.def.id === 'm_boneknight').length, 2);
  const p = m.world.players[0], due = p.cardsDue;
  const second = put(m, 'm_boneknight', 0, -60);
  makeElite(m.world, second, ['plated']);
  kill(m.world, second, null);
  assert.equal(p.cardsDue, due, 'an elite is only worth its experience');
  kill(m.world, put(m, 'm_lichking', 0, -60), null);
  assert.equal(p.cardsDue, due + 1);
});

test('bosses go through three phases; the lich cannot be hurt while a jar stands', () => {
  for (const id of new Set(HORDE_IDS.flatMap(h => HORDES[h].bosses))) {
    const m = field(10);
    const boss = put(m, id, 0, -40);
    boss.hp = boss.maxHp * 0.6;
    run(m, 1);
    assert.equal(boss.phase, 1, id);
    boss.hp = boss.maxHp * 0.3;
    run(m, 1);
    assert.equal(boss.phase, 2, id);
    if (id !== 'm_lichking') continue;
    const hp = boss.hp;
    dealDamage(m.world, boss, 500, 'phys', null);
    assert.equal(boss.hp, hp);
    for (const o of m.world.entities) if (o.def.id === 'm_phylactery') kill(m.world, o, null);
    boss.statusTime[ST.invuln] = 0;
    dealDamage(m.world, boss, 500, 'phys', null);
    assert.ok(boss.hp < hp);
  }
});

test('a climb disappears with its prop', () => {
  const m = field();
  const king = put(m, 'm_giantking', 5, -33);
  addClimb(m.world, king, 10);
  kill(m.world, king, null);
  const r = put(m, 'm_raider', 6, -34);
  run(m, 3);
  assert.ok(!isInsideCastle(r.x, r.z));
});

test('the castle grows: squads, ground and beasts open with the ages', () => {
  const m = new Match(4);
  m.addPlayer('A', 'fury');
  m.start();
  const w = m.world;
  w.players[0].gold = 99999;
  const build = (x: number, z: number, unit = 'fury_militia') => m.command(0, { t: 'build', kind: 'squad', unit, x, z, rot: 0 });
  assert.notEqual(build(-22, -10), null, 'ruins outside the first ring');
  assert.equal(build(-14, -10), null);
  assert.equal(build(-10, -10), null);
  assert.notEqual(build(10, -10), null, 'two squads in the first age');
  w.night = 3;
  assert.equal(build(10, -10), null);
  assert.ok(AGES.every((a, i) => i === 0 || (a.squads > AGES[i - 1].squads && a.yard > AGES[i - 1].yard)));
  assert.equal(ageOf(10), 4);
});

test('a hero takes one path at level 6, and with it an ultimate', () => {
  const m = new Match(4);
  m.addPlayer('A', 'ivory');
  m.start();
  assert.notEqual(m.command(0, { t: 'path', index: 0 }), null);
  m.cheat(0, 0, 4);
  assert.equal(m.command(0, { t: 'path', index: 2 }), null);
  assert.notEqual(m.command(0, { t: 'path', index: 1 }), null);
  const last = m.world.players[0].hero!.skills[3];
  assert.equal(last.def.name, HERO_PATHS.ivory[2].ultimate.name);
  assert.ok(!last.closed);
  assert.equal(m.view(0).players[0].heroCooldowns.length, 4);
});

test('rank travels beside the level', () => {
  const m = field();
  const e = put(m, 'm_boneknight', 0, -60);
  makeElite(m.world, e, ['plated', 'leeching']);
  const back = decodeSnapshot(m.snapshot().buffer as ArrayBuffer)!.entities.find(o => o.id === e.id)!;
  assert.deepEqual([back.level, back.rank], [1, 2]);
});
