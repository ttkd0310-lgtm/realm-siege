// Whom the horde goes for: field, wall, yard, houses, keep, and what single kinds do instead.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { sidePoint, structureAt } from '../shared/castle-layout.ts';
import { damageStructure, dealDamage } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';
import { updatePosts } from '../server/sim/squad-posts.ts';
import { pickUnitTarget, pickWall, waitsForFront } from '../server/sim/monster-targets.ts';
import type { Entity } from '../server/sim/sim-types.ts';

/** An empty night: the hero is far away and every creature is placed by hand. */
function stage() {
  const m = new Match(4);
  m.addPlayer('A', 'holy');
  m.start();
  const w = m.world;
  w.phase = 'night';
  w.players[0].hero!.alive = false;
  const put = (id: string, x: number, z: number): Entity => {
    const def = findActor(id)!, e = w.spawn(def, def.team === 1 ? -1 : 0, x, z);
    e.speed = 0;
    return e;
  };
  const look = () => w.hash.rebuild(w.entities);
  const target = (e: Entity) => { look(); w.tally.at = -1; return e.target = pickUnitTarget(w, e); };
  return { m, w, put, look, target };
}
const melee = 'holy_guard';

test('a common monster fights those outside, not those behind the wall', () => {
  const { put, target } = stage();
  const e = put('m_skeleton', 0, 34);
  const yard = put(melee, 0, 27);
  assert.equal(target(e), null, 'the wall stands between them');
  const field = put(melee, 6, 36);
  assert.equal(target(e), field);
  field.alive = false;
  e.z = 20;
  assert.equal(target(e), yard, 'inside it turns on the yard');
});

test('troops on a standing wall are only hurt by those who climb, leap, fly or throw that far', () => {
  const { w, put, target } = stage();
  const guard = put('holy_crossbow', 0, 29.4);
  guard.home = { side: 2, members: [guard], stance: 'hold', formations: [], alive: true, skills: [] } as unknown as NonNullable<Entity['home']>;
  assert.ok(guard.onWall);
  const archer = put('m_archer', 0, 38);
  assert.equal(target(archer), null);
  assert.equal(dealDamage(w, guard, 50, 'phys', archer), 0);
  assert.equal(dealDamage(w, guard, 50, 'phys', null), 0);
  for (const id of ['m_spider', 'm_gargoyle', 'm_netter']) {
    const e = put(id, 0, 34);
    assert.equal(target(e), guard, id);
    assert.ok(dealDamage(w, guard, 5, 'phys', e) > 0, id);
    e.alive = false;
  }
});

test('troops fall into the yard with their wall and climb back once it stands', () => {
  const { w, put } = stage();
  const guard = put('holy_crossbow', 0, 29.4);
  const home = { id: 999, side: 2, members: [guard], stance: 'hold', formations: [], alive: true, unit: guard.def, skills: [], slot: -1, x: 0, z: 10 } as unknown as NonNullable<Entity['home']>;
  guard.home = home;
  w.buildings.push(home);
  updatePosts(w);
  const spot = structureAt(2, guard.x);
  damageStructure(w, spot.id, 1e9, null);
  assert.equal(guard.onWall, false);
  assert.ok(guard.z < 28, 'inside the castle');
  assert.ok(dealDamage(w, guard, 5, 'phys', put('m_skeleton', 0, 26)) > 0, 'can be hurt now');
  w.structures[spot.id].hp = 100;
  updatePosts(w);
  assert.equal(guard.onWall, true);
});

test('monsters spread over several defenders', () => {
  const { w, put, target } = stage();
  const near = put(melee, 0, 50), next = put(melee, 3, 50);
  for (let i = 0; i < 8; i++) target(put('m_skeleton', -2, 52 + i * 0.1));
  const on = (o: Entity) => w.entities.filter(e => e.target === o).length;
  assert.ok(on(near) >= 2 && on(next) >= 2, `${on(near)} and ${on(next)}`);
});

test('a taunt comes before everything, also for wallbreakers', () => {
  const { put, target } = stage();
  const ogre = put('m_ogre', 0, 45), tank = put(melee, 7, 45);
  assert.equal(target(ogre), null, 'an ogre walks past');
  ogre.tauntBy = tank;
  assert.equal(target(ogre), tank);
});

test('a monster shot from afar goes for the shooter for a while', () => {
  const { w, put, target } = stage();
  const e = put('m_zombie', 0, 50), sniper = put(melee, 15, 50);
  assert.equal(target(e), null);
  e.hurtBy = sniper;
  e.hurtAt = w.time;
  assert.equal(target(e), sniper);
  w.time += 5;
  e.target = null;
  assert.equal(target(e), null, 'and forgets');
});

test('the horde works on the wall that is already cracking', () => {
  const { w, put, look } = stage();
  const e = put('m_skeleton', 14, 40);
  look();
  const ahead = structureAt(2, 14);
  assert.equal(pickWall(w, e, 2, 14).id, ahead.id);
  const beside = structureAt(2, ahead.t + ahead.halfLength + 1);
  w.structures[beside.id].hp = w.structures[beside.id].maxHp * 0.2;
  assert.equal(pickWall(w, e, 2, 14).id, beside.id);
  w.tally.walls.set(beside.id, 20);
  assert.equal(pickWall(w, e, 2, 14).id, ahead.id, 'no room left there');
});

test('a healer lets the front line go first, but not for ever', () => {
  const { w, put, look } = stage();
  const [x, z] = sidePoint(2, 0, 30);
  const priest = put('m_priest', x, z);
  look();
  assert.equal(waitsForFront(w, priest, 2, 0.05), false, 'alone it walks on');
  const front = [put('m_skeleton', x, z + 8), put('m_skeleton', x + 2, z + 8)];
  for (const f of front) f.speed = 3;
  look();
  assert.equal(waitsForFront(w, priest, 2, 0.05), true);
  for (const f of front) f.z = z - 8;
  look();
  assert.equal(waitsForFront(w, priest, 2, 0.05), false);
  for (const f of front) f.z = z + 8;
  look();
  priest.waited = 99;
  assert.equal(waitsForFront(w, priest, 2, 0.05), false);
});

test('a whole night still ends with every monster reaching a fight', () => {
  const { m, w } = stage();
  for (const id of ['m_priest', 'm_spitter', 'm_ram', 'm_skeleton', 'm_ogre', 'm_warlock']) w.spawn(findActor(id)!, -1, 5, 60);
  const whole = w.structures.reduce((s, o) => s + o.hp, 0);
  for (let i = 0; i < 60 * 20; i++) m.step();
  assert.ok(w.structures.reduce((s, o) => s + o.hp, 0) < whole);
  for (const e of w.entities) if (e.alive && e.team === 1 && ['m_priest', 'm_warlock', 'm_skeleton'].includes(e.def.id)) assert.ok(e.z < 56, `${e.def.id} stuck at ${e.z}`);
});
