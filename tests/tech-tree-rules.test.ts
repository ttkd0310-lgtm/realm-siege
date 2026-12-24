// Shape of the tech trees and the match rules their nodes change.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACTION_IDS, type FactionId } from '../shared/actor-types.ts';
import { findActor, squadKindsOf } from '../shared/actor-catalog.ts';
import { supportDef, type BuildingKind } from '../shared/building-catalog.ts';
import { STRUCTURE_SPOTS } from '../shared/castle-layout.ts';
import { baseJobsOf, isBaseJob } from '../shared/squad-build.ts';
import { DOCTRINE_TIER, TECH_NODES, unlockNodeOf, type TechStat } from '../shared/tech-catalog.ts';
import { damageStructure, dealDamage, kill } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';
import { castSkill, slotCooldown } from '../server/sim/skill-casting.ts';
import type { Building } from '../server/sim/sim-types.ts';

function solo(faction: FactionId, night = 9): Match {
  const m = new Match(3);
  m.addPlayer('A', faction);
  m.start();
  m.world.night = night;
  m.world.players[0].techPoints = 99;
  m.world.players[0].gold = 99999;
  return m;
}
/** Learns the first node with this rule, with everything it needs before it. */
function learn(m: Match, stat: TechStat | string): void {
  const p = m.world.players[0];
  const goal = TECH_NODES.find(n => n.faction === p.faction && (n.mods.some(x => x.stat === stat) || n.unlocks.includes(stat) || (n.sigils as string[]).includes(stat)))!;
  for (let tier = 0; tier < goal.tier; tier++) {
    const steps = TECH_NODES.filter(n => n.faction === p.faction && n.branch === goal.branch && n.tier === tier);
    if (!steps.some(n => p.tech.has(n.id))) assert.equal(m.command(0, { t: 'tech', node: steps[0].id }), null, steps[0].id);
  }
  assert.equal(m.command(0, { t: 'tech', node: goal.id }), null, goal.id);
}
function squad(m: Match, unit: string, x: number, z = 14): Building {
  assert.equal(m.command(0, { t: 'build', kind: 'squad', unit, x, z, rot: 0 }), null);
  m.step();
  return m.world.buildings.at(-1)!;
}
const monster = (m: Match, x: number, z: number, id = 'm_ogre') => m.world.spawn(findActor(id)!, -1, x, z);

test('every tree has four branches of six tiers, two choices each and a doctrine at the end', () => {
  for (const faction of FACTION_IDS) {
    for (let branch = 0; branch < 4; branch++) {
      const nodes = TECH_NODES.filter(n => n.faction === faction && n.branch === branch);
      assert.equal(nodes.length, 8, `${faction} branch ${branch}`);
      assert.equal(nodes.filter(n => n.rival).length, 4);
      for (const n of nodes) {
        assert.ok(n.mods.length + n.unlocks.length + n.sigils.length > 0, `${n.id} does something`);
        for (const id of n.unlocks) assert.ok(findActor(id)?.faction === faction || supportDef(id as BuildingKind), id);
      }
      const doctrine = nodes.find(n => n.tier === DOCTRINE_TIER)!;
      assert.match(doctrine.desc, /Đổi lại/, `${doctrine.id} names its price`);
    }
    const start = squadKindsOf(faction).filter(k => k.cls !== 'giant' && !isBaseJob(k) && !unlockNodeOf(faction, k.id));
    for (const { cls } of baseJobsOf(faction)) assert.ok(start.some(k => k.cls === cls), `${faction} starts with a ${cls} school`);
    assert.ok(squadKindsOf(faction).filter(k => k.cls === 'giant').every(k => unlockNodeOf(faction, k.id)));
  }
});

test('a tier needs the one before it, a choice closes its rival, one doctrine a match', () => {
  const m = solo('fury');
  const take = (node: string) => m.command(0, { t: 'tech', node });
  assert.notEqual(take('fury_0_1'), null);
  for (const id of ['fury_0_0', 'fury_0_1', 'fury_0_2b']) assert.equal(take(id), null);
  assert.notEqual(take('fury_0_2a'), null);
  for (const id of ['fury_0_3', 'fury_0_4a', 'fury_0_5']) assert.equal(take(id), null);
  assert.notEqual(take('holy_0_0'), null);
  for (const id of ['fury_1_0', 'fury_1_1', 'fury_1_2a', 'fury_1_3', 'fury_1_4a']) assert.equal(take(id), null);
  assert.notEqual(take('fury_1_5'), null, 'the second doctrine is refused');
});

test('schools, houses and sigils wait for their node', () => {
  const m = solo('wild');
  const house = squad(m, 'wild_hunter', -14);
  house.level = 2;
  const join = () => m.command(0, { t: 'school', id: house.id, unit: 'wild_sniper' });
  assert.notEqual(join(), null);
  learn(m, 'wild_sniper');
  assert.equal(join(), null);
  const library = () => m.command(0, { t: 'build', kind: 'library', x: 14, z: 14, rot: 0 });
  assert.notEqual(library(), null);
  learn(m, 'library');
  assert.equal(library(), null);
});

test('a doctrine that lowers a cap waits until there is room', () => {
  const m = solo('ivory', 1);
  squad(m, 'ivory_apprentice', -14);
  squad(m, 'ivory_apprentice', -8);
  const p = m.world.players[0];
  for (const id of ['ivory_1_0', 'ivory_1_1', 'ivory_1_2a', 'ivory_1_3', 'ivory_1_4a']) assert.equal(m.command(0, { t: 'tech', node: id }), null);
  const points = p.techPoints;
  assert.notEqual(m.command(0, { t: 'tech', node: 'ivory_1_5' }), null);
  assert.equal(p.techPoints, points);
  assert.ok(!p.tech.has('ivory_1_5'));
});

test('the sigil forge moves a sigil between squads, by day and only so often', () => {
  const m = solo('ivory');
  learn(m, 'sigil_forge');
  assert.equal(m.command(0, { t: 'build', kind: 'sigil_forge', x: 14, z: 14, rot: 0 }), null);
  const a = squad(m, 'ivory_apprentice', -14), b = squad(m, 'ivory_apprentice', -8);
  a.build!.slots[0].sigils.push('wide', 'focus');
  const move = () => m.command(0, { t: 'sigil', from: a.id, slot: 0, index: 0, to: b.id, toSlot: 0 });
  assert.notEqual(move(), null, 'moves are handed out in the morning');
  m.world.players[0].sigilMoves = 1;
  assert.equal(move(), null);
  assert.deepEqual([a.build!.slots[0].sigils, b.build!.slots[0].sigils], [['focus'], ['wide']]);
  assert.notEqual(move(), null);
});

test('rules that act in a fight', () => {
  // Rally: a wiped-out squad is back once.
  let m = solo('holy');
  learn(m, 'rally');
  let b = squad(m, 'holy_militia', -14);
  const size = b.members.length;
  m.world.phase = 'night';
  m.director.tick = () => {};
  monster(m, 120, 120);
  for (const e of [...b.members]) kill(m.world, e, null);
  m.step();
  assert.equal(b.members.length, size);
  for (const e of [...b.members]) kill(m.world, e, null);
  m.step();
  assert.ok(b.members.length < size);

  // A falling wall takes the attackers with it.
  m = solo('ivory');
  learn(m, 'wallBlast');
  const spot = STRUCTURE_SPOTS[0];
  const brute = monster(m, spot.x, spot.z - 3);
  m.world.hash.rebuild(m.world.entities);
  const hp = brute.hp;
  damageStructure(m.world, 0, 1e6, null);
  assert.ok(brute.hp < hp && brute.statusTime[0] > 0);

  // Pain gives strength.
  m = solo('fury');
  learn(m, 'rage');
  b = squad(m, 'fury_militia', -14);
  const target = monster(m, 60, 60), man = b.members[0];
  const full = dealDamage(m.world, target, 100, 'phys', man, { ignoreBlock: true });
  man.hp = 1;
  assert.ok(dealDamage(m.world, target, 100, 'phys', man, { ignoreBlock: true }) > full * 1.4);

  // Casting another skill hurries the main one.
  m = solo('ivory');
  for (const id of ['ivory_0_0', 'ivory_0_1', 'ivory_0_2b']) assert.equal(m.command(0, { t: 'tech', node: id }), null);
  b = squad(m, 'ivory_apprentice', -14);
  b.build!.slots.push({ source: 'ivory_fire', sigils: [] });
  m.command(0, { t: 'tech', node: 'ivory_1_0' });
  const mage = b.members[0];
  mage.skillTimers = [10, 0];
  castSkill(m.world, mage, 1, 40, 0, null);
  assert.equal(slotCooldown(m.world, mage, 0), 8);
});

test('one mighty beast instead of several', () => {
  const m = solo('ivory');
  learn(m, 'soleBeast');
  const beast = squad(m, 'ivory_phoenix', -14);
  assert.ok(beast.members[0].maxHp > findActor('ivory_phoenix')!.hp * 2);
  assert.notEqual(m.command(0, { t: 'build', kind: 'squad', unit: 'ivory_dragon', x: 14, z: 14, rot: 0 }), null);
});

test('difficulty steps bite', () => {
  const m = solo('holy');
  const plain = m.world.monsterHp;
  m.world.difficulty = 5;
  assert.ok(m.world.monsterHp > plain * 1.3);
  m.director.plan(m.world, 5);
  assert.ok(m.director.forecast.event, 'boss nights get a twist too');
});
