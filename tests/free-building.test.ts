// Free placement in the courtyard, moving houses, and house formations.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FactionId } from '../shared/actor-types.ts';
import { formationsOf, type FormationId } from '../shared/formations.ts';
import { parseCommand } from '../shared/protocol.ts';
import type { Rotation } from '../shared/placement-rules.ts';
import { Match } from '../server/sim/match.ts';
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

test('a house built today moves at will; never at night, over others, or by teammates', () => {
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

test("a teammate's houses neither help nor spoil a formation", () => {
  const m = solo('wild', 'wild');
  squad(m, 'wild_hunter', -20, -20);
  assert.equal(squad(m, 'wild_hunter', -16, -20, 0, 1), null);
  assert.deepEqual(forms(m, 0), ['lone_bow']);
  assert.deepEqual(forms(m, 1), ['lone_bow']);
});
