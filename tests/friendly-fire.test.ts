import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import type { FactionId } from '../shared/actor-types.ts';
import { gateIdOf } from '../shared/castle-layout.ts';
import { WRATH_MAX, WRATH_SECONDS, WRATHS } from '../shared/wrath.ts';
import { tickBolts } from '../server/sim/bolts.ts';
import { Match } from '../server/sim/match.ts';
import { ST } from '../server/sim/sim-types.ts';
import { castSkill } from '../server/sim/skill-casting.ts';
import { tickWrath } from '../server/sim/wrath.ts';

function setup(faction: FactionId, slot = 0) {
  const m = new Match(3), w = m.world;
  m.addPlayer('An', faction);
  m.addPlayer('Bình', 'holy');
  m.start();
  const p = w.players[0], hero = p.hero!, friend = w.players[1].hero!, gate = w.structures[gateIdOf(1)];
  p.gold = 5000;
  assert.equal(m.command(0, { t: 'build', kind: WRATHS[faction].kind, x: 14, z: 14, rot: 0 }), null);
  assert.equal(m.command(0, { t: 'learn', slot }), null);
  w.phase = 'night';
  hero.x = 25;
  friend.x = 29;
  hero.z = friend.z = 0;
  const cast = (x = 30, z = 0) => {
    w.hash.rebuild(w.entities);
    assert.equal(m.command(0, { t: 'cast', id: -1, slot, x, z }), null);
  };
  const events = () => w.fx.filter(e => e[0] === 'misfire');
  const fly = (n: number) => { for (let i = 0; i < n; i++) tickBolts(w, 0.05); };
  return { m, w, p, hero, friend, gate, cast, events, fly };
}

test('a bad slash names the caster, wounds an ally and chips just the gate in the arc', () => {
  const { w, hero, friend, gate, cast, events } = setup('holy');
  const behind = w.spawn(findActor('holy_guard')!, 0, 22, 0);
  cast();
  assert.equal(hero.hp, hero.maxHp);
  assert.equal(behind.hp, behind.maxHp);
  assert.equal(friend.hp, friend.maxHp - Math.round(friend.maxHp * 0.08));
  assert.equal(gate.hp, gate.maxHp - Math.round(gate.maxHp * 0.04));
  assert.deepEqual(w.structures.filter(s => s.hp < s.maxHp), [gate]);
  assert.deepEqual(events(), [['misfire', 0, 'Trảm thánh', friend.id, 1, gateIdOf(1), gate.maxHp - gate.hp]]);
});

test('hitting a monster, casting by day, automatic skills and healing are safe', () => {
  for (const mode of ['hit', 'day', 'auto', 'heal', 'away']) {
    const { w, hero, friend, gate, cast, events } = setup('holy', mode === 'heal' ? 1 : 0);
    if (mode === 'hit') w.spawn(findActor('m_ogre')!, -1, 28, 0);
    if (mode === 'day') w.phase = 'day';
    if (mode === 'auto') { w.hash.rebuild(w.entities); castSkill(w, hero, 0, 30, 0, null); }
    else cast(mode === 'away' ? 20 : 30);
    assert.equal(friend.hp, friend.maxHp, mode);
    assert.equal(gate.hp, gate.maxHp, mode);
    assert.equal(events().length, 0, mode);
  }
});

test('the ice nova respects invulnerability and never kills or breaches on a miss', () => {
  const { w, friend, gate, cast, events } = setup('ivory', 1);
  const guard = w.spawn(findActor('holy_guard')!, 0, 31, 0);
  guard.statusTime[ST.invuln] = 1;
  friend.hp = gate.hp = 2;
  cast();
  assert.equal(guard.hp, guard.maxHp);
  assert.equal(friend.hp, 1);
  assert.equal(gate.hp, 1);
  assert.equal(events().length, 1);
});

test('an axe crossing the same friend twice only backfires once, and only after the return', () => {
  for (const saved of [false, true]) {
    const { w, friend, gate, cast, events, fly } = setup('fury');
    cast();
    fly(15);
    assert.equal(events().length, 0);
    if (saved) { w.spawn(findActor('m_ogre')!, -1, 33, 0); w.hash.rebuild(w.entities); }
    fly(15);
    assert.equal(events().length, saved ? 0 : 1);
    assert.equal(friend.hp, saved ? friend.maxHp : friend.maxHp - Math.round(friend.maxHp * 0.08));
    assert.equal(gate.hp < gate.maxHp, !saved);
  }
});

test('a parallel arrow does not clip the wall, and a clear miss still gets the original quip', () => {
  const { w, hero, friend, cast, events, fly } = setup('wild');
  hero.x = 28;
  hero.z = -15;
  friend.x = 10;
  cast(28, 17);
  fly(15);
  assert.equal(events().length, 0);
  assert.deepEqual(w.fx.filter(e => e[0] === 'quip'), [['quip', 'miss', hero.id]]);
});

test('a late hit on an elite saves the gate even without a kill, an empty wrath rebounds on that side', () => {
  for (const saved of [false, true]) {
    const { w, p, hero, m, friend, gate, events } = setup('ivory');
    p.wrath = WRATH_MAX;
    assert.equal(m.command(0, { t: 'wrath', side: 1 }), null);
    w.time += WRATH_SECONDS - 0.5;
    tickWrath(w);
    assert.equal(events().length, 0);
    if (saved) w.spawn(findActor('m_ogre')!, -1, 68, 0).strike = 'sappers';
    w.time += 0.5;
    tickWrath(w);
    tickWrath(w);
    assert.equal(events().length, saved ? 0 : 1);
    assert.equal(hero.hp, hero.maxHp);
    assert.equal(friend.hp, saved ? friend.maxHp : friend.maxHp - Math.round(friend.maxHp * 0.15));
    assert.equal(gate.hp, saved ? gate.maxHp : gate.maxHp - Math.round(gate.maxHp * 0.1));
    assert.equal(p.kills, 0);
  }
});
