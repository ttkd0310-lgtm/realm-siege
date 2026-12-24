// Free placement in the courtyard, moving houses, and house formations.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FactionId } from '../shared/actor-types.ts';
import { formationsOf, type FormationId } from '../shared/formations.ts';
import { parseCommand } from '../shared/protocol.ts';
import type { Rotation } from '../shared/placement-rules.ts';
import { Match } from '../server/sim/match.ts';
import { castSkill } from '../server/sim/skill-casting.ts';
import { ST } from '../server/sim/sim-types.ts';
import { findActor } from '../shared/actor-catalog.ts';

function solo(faction: FactionId, ...more: FactionId[]): Match {
  const match = new Match(5);
  [faction, ...more].forEach((f, i) => match.addPlayer(`P${i}`, f));
  match.start();
  // The last age: all the ground is open and the squad cap is out of the way.
  match.world.night = 9;
  for (const p of match.world.players) { p.gold = 99999; p.techPoints = 99; }
  return match;
}
/** Unlocks every squad kind without going through the tree. */
function unlockAll(match: Match, faction: FactionId): void {
  for (let b = 0; b < 3; b++) for (const n of ['0', '1', '2a', '3', '4a', '5']) match.command(0, { t: 'tech', node: `${faction}_${b}_${n}` });
}
const squad = (match: Match, unit: string, x: number, z: number, rot: Rotation = 0, player = 0) =>
  match.command(player, { t: 'build', kind: 'squad', unit, x, z, rot });
const forms = (match: Match, i: number): FormationId[] => match.world.buildings[i].formations.map(f => f.id);

test('houses stand anywhere they fit, and nowhere else', () => {
  const m = solo('holy');
  assert.equal(squad(m, 'holy_militia', -20.3, -19.8), null);
  const b = m.world.buildings[0];
  assert.deepEqual([b.x, b.z, b.w, b.d], [-20, -20, 4, 6], 'snapped to whole metres');
  assert.notEqual(squad(m, 'holy_militia', -17, -20), null, 'overlap refused');
  assert.equal(squad(m, 'holy_militia', -16, -20), null, 'edge to edge is fine');
  assert.notEqual(squad(m, 'holy_militia', 0, 3), null, 'keep refused');
  assert.notEqual(squad(m, 'holy_militia', 0, -25), null, 'gate exit refused');
  assert.notEqual(squad(m, 'holy_militia', 27, 10), null, 'inside the wall refused');
  assert.equal(squad(m, 'holy_militia', 0, 14), null, 'the old roads are open ground now');
  assert.equal(squad(m, 'holy_militia', 15, 14, 1), null);
  const turned = m.world.buildings[3];
  assert.deepEqual([turned.w, turned.d], [6, 4], 'a quarter turn swaps the sides');
});

test('moving is free by day, refused at night, over others, and for teammates', () => {
  const m = solo('holy', 'fury');
  squad(m, 'holy_militia', -20, -20);
  squad(m, 'holy_militia', 12, -20);
  const [a, b] = m.world.buildings;
  const gold = m.world.players[0].gold;
  const move = (player: number, x: number, z: number) => m.command(player, { t: 'move', id: a.id, x, z, rot: 0 });
  assert.equal(move(0, -19, -20), null, 'may overlap its own old spot');
  assert.equal(m.world.players[0].gold, gold);
  assert.notEqual(move(0, b.x + 1, b.z), null);
  assert.notEqual(move(1, 0, 14), null);
  assert.equal(a.x, -19);
  m.world.phase = 'night';
  assert.notEqual(move(0, 0, 14), null);
});

test('malformed spots never reach the simulation', () => {
  for (const bad of [{ x: 'a', z: 0, rot: 0 }, { x: 0, z: NaN, rot: 0 }, { x: 0, z: 0, rot: 4 }, { x: 0, z: 0, rot: 0.5 }, { x: 0, z: 0 }]) {
    assert.equal(parseCommand({ t: 'build', kind: 'forge', ...bad }), null);
    assert.equal(parseCommand({ t: 'move', id: 1, ...bad }), null);
  }
});

test('lone bow and beast nest come and go with the neighbours', () => {
  const m = solo('wild');
  unlockAll(m, 'wild');
  squad(m, 'wild_hunter', -20, -20);
  m.step();
  const archer = m.world.buildings[0].members[0];
  const far = archer.range;
  assert.deepEqual(forms(m, 0), ['lone_bow']);
  squad(m, 'wild_hunter', -16, -20);
  assert.deepEqual(forms(m, 0), []);
  assert.ok(far > archer.range * 1.05, 'losing the formation shortens the range');
  m.command(0, { t: 'move', id: m.world.buildings[1].id, x: 20, z: 20, rot: 0 });
  assert.deepEqual(forms(m, 0), ['lone_bow']);
  assert.equal(archer.range, far);
  const giant = findActor('wild_treant')!;
  const nest = { id: 1, kind: 'squad' as const, unit: giant, x: 0, z: 0 };
  assert.equal(formationsOf(nest, [nest])[0].id, 'beast_nest');
  assert.equal(formationsOf(nest, [nest, { ...nest, id: 2, x: 9 }]).length, 0);
});

test('a barracks row shields the first clash of a sortie, once', () => {
  const m = solo('holy');
  for (const x of [-24, -20, -16]) squad(m, 'holy_militia', x, -20);
  assert.ok(m.world.buildings.every((_, i) => forms(m, i).includes('barracks_row')));
  m.command(0, { t: 'stance', id: -1, stance: 'sortie' });
  m.step();
  const b = m.world.buildings[0];
  const guard = b.members[0];
  for (let i = 0; i < 20; i++) m.step();
  assert.equal(guard.statusTime[ST.guard], 0, 'nothing happens before meeting the enemy');
  m.world.spawn(findActor('m_zombie')!, -1, guard.x + 3, guard.z);
  for (let i = 0; i < 12; i++) m.step();
  assert.ok(guard.statusTime[ST.guard] > 0);
  assert.equal(b.clashArmed, false);
});

test('riders near a gate form a cavalry yard', () => {
  const rider = findActor('holy_knight')!;
  const at = (x: number, z: number) => { const h = { id: 1, kind: 'squad' as const, unit: rider, x, z }; return formationsOf(h, [h]).map(f => f.id); };
  assert.deepEqual(at(7, -24), ['cavalry_yard']);
  assert.deepEqual(at(18, -18), []);
});

test('twin magic lends the neighbour school to every second cast', () => {
  const m = solo('ivory');
  squad(m, 'ivory_apprentice', -20, -20);
  unlockAll(m, 'ivory');
  assert.equal(squad(m, 'ivory_apprentice', -16, -20), null);
  assert.ok(!forms(m, 0).includes('twin_magic'), 'two novices have no second school');
  ['ivory_fire', 'ivory_frost'].forEach((unit, i) => {
    m.world.buildings[i].level = 2;
    assert.equal(m.command(0, { t: 'school', id: m.world.buildings[i].id, unit }), null);
  });
  assert.ok(forms(m, 0).includes('twin_magic'));
  m.step();
  const mage = m.world.buildings[0].members[0];
  const foe = m.world.spawn(findActor('m_ogre')!, -1, 0, -60);
  m.world.hash.rebuild(m.world.entities);
  mage.casts = 0;
  castSkill(m.world, mage, 0, foe.x, foe.z, foe);
  assert.equal(foe.statusTime[ST.slow], 0, 'first cast is plain fire');
  castSkill(m.world, mage, 0, foe.x, foe.z, foe);
  assert.ok(foe.statusTime[ST.slow] > 0, 'second cast also chills');
});

test('four kinds of houses around a mage shorten its cooldown', () => {
  const m = solo('ivory');
  squad(m, 'ivory_apprentice', -16, -16);
  m.step();
  const mage = m.world.buildings[0].members[0];
  const plain = mage.cooldownMult;
  m.command(0, { t: 'build', kind: 'forge', x: -21, z: -16, rot: 0 });
  m.command(0, { t: 'build', kind: 'academy', x: -11, z: -16, rot: 0 });
  m.command(0, { t: 'build', kind: 'catapult', x: -16, z: -22, rot: 0 });
  assert.equal(mage.cooldownMult, plain, 'three kinds are not enough');
  assert.equal(squad(m, 'ivory_militia', -16, -10), null);
  assert.ok(forms(m, 0).includes('hundred_crafts'));
  assert.ok(mage.cooldownMult < plain);
});

test("a teammate's houses neither help nor spoil a formation", () => {
  const m = solo('wild', 'wild');
  squad(m, 'wild_hunter', -20, -20);
  assert.equal(squad(m, 'wild_hunter', -16, -20, 0, 1), null);
  assert.deepEqual(forms(m, 0), ['lone_bow']);
  assert.deepEqual(forms(m, 1), ['lone_bow']);
});
