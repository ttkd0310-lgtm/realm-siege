// Strike forces: announced by day, each harming the castle its own way, each with an answer in
// troops and a measure for one night, and never enough gold for everything.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { parseCommand } from '../shared/protocol.ts';
import { baseJobsOf } from '../shared/squad-build.ts';
import { ANSWERS, matchUp, meansOf, POOR_MATCH, prepCost, STRIKES, strikeGuard, strikesFor, type StrikeId } from '../shared/strikes.ts';
import { GOLD_PER_NIGHT } from '../shared/wave-table.ts';
import { dealDamage } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';
import { marks } from '../server/sim/strike-forces.ts';
import type { Entity } from '../server/sim/sim-types.ts';

/** A quiet night with one house and one strike force of our own making. */
function stage(id: StrikeId, prepared = false, seed = 4) {
  const m = new Match(seed), w = m.world;
  m.addPlayer('A', 'holy');
  m.start();
  w.players[0].gold = 1000;
  assert.equal(m.command(0, { t: 'build', kind: 'squad', unit: 'holy_militia', x: 0, z: 12, rot: 0 }), null);
  m.director.tick = () => undefined;
  Object.defineProperty(m.director, 'finished', { value: false });
  m.command(0, { t: 'skipDay' });
  m.step();
  const house = w.buildings[0];
  house.unit = null; // Nobody at home to interfere.
  for (const e of house.members) e.alive = false;
  house.members.length = 0;
  w.players[0].hero!.alive = false;
  w.players[0].hero = null;
  w.players[0].heroRespawn = 999;
  w.strikes = [{ id, side: 2 }];
  if (prepared) w.preps.set(id, 0);
  const put = (kind: string, x: number, z: number): Entity => {
    const e = w.spawn(findActor(kind)!, -1, x, z);
    marks(w, e, id);
    return e;
  };
  const run = (seconds: number, until: () => boolean = () => false) => {
    for (let i = 0; i < seconds * 20 && !until(); i++) { m.step(); m.drainFx(); }
  };
  return { m, w, house, put, run };
}
const wallHp = (w: Match['world']): number => w.structures.reduce((sum, s) => sum + s.hp, 0);

test('the forecast names the forces by day, and more come later on', () => {
  const m = new Match(7), w = m.world;
  m.addPlayer('A', 'fury');
  m.start();
  assert.equal(m.view(0).forecast.strikes.length, 0, 'the first night is plain');
  for (const night of [2, 4, 9]) {
    m.cheat(0, 1000, night);
    while (m.command(0, { t: 'scout', what: 'strike' }) === null);
    const { strikes } = m.view(0).forecast;
    assert.equal(strikes.length, strikesFor(night, 0));
    assert.equal(new Set(strikes.map(s => s.id)).size, strikes.length);
    for (const s of strikes) { assert.ok(s.count > 0); assert.ok(w.strikes.some(x => x.id === s.id)); }
  }
});

test('one player pays for a measure, once, by day, and only against what is coming', () => {
  const m = new Match(7), w = m.world;
  m.addPlayer('A', 'fury'); m.addPlayer('B', 'holy');
  m.start();
  m.cheat(0, 0, 4);
  const id = w.strikes[0].id, other = STRIKES.find(s => !w.strikes.some(x => x.id === s.id))!.id;
  const cost = prepCost(4, 2);
  w.players[0].gold = 1000;
  assert.match(m.command(0, { t: 'prep', id })!, /Chưa dò ra/);
  while (m.command(0, { t: 'scout', what: 'strike' }) === null);
  w.players[0].gold = cost - 1;
  assert.match(m.command(0, { t: 'prep', id })!, /Không đủ vàng/);
  w.players[0].gold = cost + 5;
  assert.notEqual(m.command(0, { t: 'prep', id: other }), null);
  assert.equal(m.command(0, { t: 'prep', id }), null);
  assert.equal(w.players[0].gold, 5);
  assert.deepEqual(m.view(1).preps, [id], 'it covers everybody');
  w.players[1].gold = 5000;
  assert.notEqual(m.command(1, { t: 'prep', id }), null, 'not twice');
  assert.equal(w.players[1].gold, 5000);
  assert.deepEqual(parseCommand({ t: 'prep', id }), { t: 'prep', id });
  assert.equal(parseCommand({ t: 'prep', id: 'nonsense' }), null);
});

test('answering everything costs a large part of what a night pays', () => {
  for (let night = 4; night <= 10; night++) {
    const share = (prepCost(night, 1) * strikesFor(night, 3)) / GOLD_PER_NIGHT[night - 2];
    assert.ok(share >= 0.35 && share <= 1, `night ${night}: ${share}`);
  }
});

test('every faction can answer every force with a house it may build', () => {
  for (const s of STRIKES) {
    for (const f of ['holy', 'ivory', 'fury', 'wild'] as const) {
      const own = new Set<string>([...baseJobsOf(f).map(meansOf), 'towers', 'catapults']);
      assert.ok(ANSWERS[s.id].some(a => own.has(a)), `${s.id} ${f}`);
    }
  }
});

test('the wrong troops barely scratch a strike force, the right ones and heroes hurt it in full', () => {
  const { w, put } = stage('sappers');
  const hit = (from: string): number => {
    const e = put('m_ogre', 50, 0), src = w.spawn(findActor(from)!, 0, 45, 0);
    e.block = 0; e.physRes = 0; e.magRes = 0;
    return dealDamage(w, e, 100, 'phys', src);
  };
  assert.equal(Math.round(hit('holy_hunter')), 100);
  assert.equal(Math.round(hit('holy_hero')), 100);
  assert.equal(Math.round(hit('holy_militia')), 100 * POOR_MATCH);
  assert.equal(matchUp('sappers', 'towers'), 1);
});

test('bombers break the wall; stakes set most of them off outside', () => {
  const loss = (prepared: boolean): number => {
    const { w, put, run } = stage('sappers', prepared);
    const full = wallHp(w);
    for (let i = 0; i < 9; i++) put('m_bomber', i * 2 - 8, 55);
    run(20);
    return full - wallHp(w);
  };
  const open = loss(false), staked = loss(true);
  assert.ok(open > 2500, `${open}`);
  assert.ok(staked < open * 0.5, `${staked} of ${open}`);
});

test('firebats go straight for a house and burn it a level down; nets drop them', () => {
  const { w, house, put, run } = stage('firebats');
  house.level = 2;
  const full = wallHp(w);
  for (let i = 0; i < 6; i++) put('m_firebat', i, 50);
  run(60, () => house.level === 1);
  assert.equal(house.level, 1);
  assert.ok(house.alive);
  assert.equal(wallHp(w), full, 'the wall is none of their business');
  const net = stage('firebats', true);
  const bat = net.put('m_firebat', 0, 40);
  net.run(10, () => bat.statusTime[0] > 0);
  assert.ok(bat.statusTime[0] > 0, 'stunned in the net');
});

test('a thief carries gold away, gives it back when slain, and finds nothing in a vault', () => {
  const rob = (prepared: boolean) => {
    const s = stage('thieves', prepared);
    s.w.players[0].gold = 500;
    const thief = s.put('m_thief', 0, 45);
    return { ...s, thief, p: s.w.players[0] };
  };
  const a = rob(false);
  a.run(30, () => a.thief.loot > 0);
  assert.ok(a.thief.loot > 0);
  assert.ok(a.p.gold < 500);
  dealDamage(a.w, a.thief, 1e6, 'phys', null);
  assert.ok(a.p.gold >= 500, 'back in the purse');
  const b = rob(false);
  b.run(60, () => !b.thief.alive);
  assert.ok(!b.thief.alive, 'gone');
  assert.ok(b.p.gold < 500);
  assert.equal(b.w.monstersAlive, 0);
  const c = rob(true);
  c.run(60, () => !c.thief.alive);
  assert.equal(c.p.gold, 500);
});

test('worms come up beside a house, stone throwers reach it from outside, and both can be answered', () => {
  const a = stage('moles');
  const worm = a.put('m_burrower', 0, 50);
  a.run(30, () => a.house.hp < a.house.maxHp);
  assert.ok(a.house.hp < a.house.maxHp);
  assert.ok(Math.hypot(worm.x - a.house.x, worm.z - a.house.z) < 8);
  const b = stage('shellers');
  const engine = b.put('m_stonethrower', 0, 70);
  b.run(40, () => b.house.hp < b.house.maxHp);
  assert.ok(b.house.hp < b.house.maxHp);
  assert.ok(engine.z > 40, 'from far outside');
  const c = stage('shellers', true);
  const target = c.put('m_stonethrower', 0, 70);
  c.run(60, () => !target.alive);
  assert.ok(!target.alive, 'the castle shoots back');
});

test('a house of level one is lost for good, and a lost night brings the same forces again', () => {
  const { w, house, put, run } = stage('firebats');
  for (let i = 0; i < 6; i++) put('m_firebat', i, 50);
  run(60, () => !w.buildings.includes(house));
  assert.ok(!w.buildings.includes(house));
  const m = new Match(9);
  m.addPlayer('A', 'holy');
  m.start();
  m.cheat(0, 0, 5);
  const before = JSON.stringify(m.world.strikes);
  m.director.plan(m.world, 5, true);
  assert.equal(JSON.stringify(m.world.strikes), before);
});

test('guard counts only houses that answer the force', () => {
  const m = new Match(5);
  m.addPlayer('A', 'holy');
  m.start();
  m.world.players[0].gold = 1000;
  m.command(0, { t: 'build', kind: 'squad', unit: 'holy_militia', x: 0, z: 12, rot: 0 });
  const view = m.view(0);
  assert.equal(strikeGuard('leapers', view).have, 1);
  assert.equal(strikeGuard('sappers', view).have, 0);
  m.command(0, { t: 'tower', slot: 0 });
  assert.equal(strikeGuard('sappers', m.view(0)).have, 1);
});
