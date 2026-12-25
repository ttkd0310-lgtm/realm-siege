// Where a house stands must matter: the side it faces, who lives next door, and who burns with it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextSteps } from '../shared/advice.ts';
import { findActor } from '../shared/actor-catalog.ts';
import type { FactionId } from '../shared/actor-types.ts';
import { sideFacing } from '../shared/castle-layout.ts';
import { BURN_SHARE, burnsWith, CORNER_POWER, FRONT_POWER, frontOf, placed, placeNotes } from '../shared/house-place.ts';
import { damageBuilding, dealDamage } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';

function yard(faction: FactionId, ...houses: Array<[unit: string, x: number, z: number]>) {
  const m = new Match(5), w = m.world;
  m.addPlayer('A', faction);
  m.start();
  w.night = 9;
  w.players[0].gold = 99999;
  for (const [unit, x, z] of houses) assert.equal(m.command(0, { t: 'build', kind: 'squad', unit, x, z, rot: 0 }), null, unit);
  m.step();
  return { m, w, houses: w.buildings };
}
const near = (a: number, b: number): void => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, b), `${a} is not ${b}`);

test('a house faces one side in full, or two from a corner at half', () => {
  assert.deepEqual(frontOf(3, -20), { sides: [0], power: FRONT_POWER });
  assert.deepEqual(frontOf(-20, 4), { sides: [3], power: FRONT_POWER });
  assert.deepEqual(frontOf(18, 16), { sides: [2, 1], power: CORNER_POWER });
  // The small yard of the first nights has corners too.
  assert.equal(frontOf(-14, -12).sides.length, 2);
});

test('a squad hits harder on the side its house faces and nowhere else', () => {
  const { w, houses: [b] } = yard('holy', ['holy_militia', 20, 0]), e = b.members[0];
  const blow = (x: number, z: number): number => {
    [e.x, e.z] = [x, z];
    const foe = w.spawn(findActor('m_zombie')!, -1, x + 1, z);
    foe.block = 0; foe.physRes = 0; foe.hp = foe.maxHp = 1e6;
    return dealDamage(w, foe, 100, 'phys', e);
  };
  near(blow(36, 0) / blow(0, 36), 1 + FRONT_POWER);
});

test('the fallen come back twice as fast to a squad on its own side', () => {
  const { m, w, houses: [b] } = yard('holy', ['holy_militia', 20, 0]);
  const wait = (side: 1 | 3): number => {
    m.command(0, { t: 'assign', id: b.id, side });
    while (b.members.length < 5) m.step();
    b.refillTimer = 0;
    b.members.splice(0, 2).forEach(e => { e.alive = false; });
    m.step();
    const from = w.time;
    while (b.members.length < 5) m.step();
    return w.time - from;
  };
  near(Math.round(wait(3) / wait(1)), 2);
});

test('each kind of squad has its own formation: melee and mages in company, archers apart', () => {
  const row = yard('holy', ['holy_militia', -20, -20], ['holy_militia', -12, -20]);
  assert.ok(row.houses.every(b => b.formations[0]?.id === 'barracks_row'));
  const e = row.houses[0].members[0], hp = e.hp;
  dealDamage(row.w, e, 10, 'phys', null, { ignoreBlock: true });
  near(hp - e.hp, 8 * (1 - e.physRes));

  const mages = yard('ivory', ['ivory_apprentice', -20, -20]), plain = mages.houses[0].members[0].cooldownMult;
  assert.equal(mages.m.command(0, { t: 'build', kind: 'squad', unit: 'ivory_apprentice', x: -12, z: -20, rot: 0 }), null);
  assert.ok(mages.houses[0].members[0].cooldownMult < plain * 0.9);
});

test('houses wall to wall share the harm of a hit, those with a lane between them do not', () => {
  const { w, houses: [a, b, c] } = yard('holy', ['holy_militia', -20, -20], ['holy_militia', -16, -20], ['holy_militia', -9, -20]);
  assert.ok(burnsWith(a, b) && !burnsWith(b, c));
  const full = a.hp;
  damageBuilding(w, a, 100);
  assert.deepEqual([full - a.hp, full - b.hp, full - c.hp], [100, 100 * BURN_SHARE, 0], 'the neighbour passes nothing on');
});

test('one settled house moves a day, a new one as often as it takes to get it right', () => {
  const { m, w, houses: [a, b] } = yard('holy', ['holy_militia', -20, -20], ['holy_hunter', 12, -20]);
  const move = (id: number, x: number, z: number) => m.command(0, { t: 'move', id, x, z, rot: 0 });
  assert.equal(move(a.id, -20, 14), null);
  assert.equal(move(a.id, -20, -20), null, 'built today');
  w.night = 10;
  assert.equal(move(a.id, -20, 14), null);
  assert.equal(move(a.id, 20, 14), null, 'the same house may be corrected');
  assert.match(move(b.id, 14, -20) ?? '', /Mỗi ngày/);
  assert.equal(b.x, 12);
  assert.equal(m.view(0).players[0].houseMoves, 0);
});

test('left to itself a squad guards the attacked side its house faces, and no attacked side stays empty', () => {
  const { m, w, houses } = yard('holy', ['holy_militia', 20, 4], ['holy_militia', 20, -8]);
  w.attackSides = [0, 1];
  for (const b of houses) m.command(0, { t: 'assign', id: b.id, side: -1 });
  assert.deepEqual(houses.map(b => b.side).sort(), [0, 1]);
  w.attackSides = [1, 3];
  m.command(0, { t: 'assign', id: houses[1].id, side: 3 });
  m.command(0, { t: 'assign', id: houses[0].id, side: -1 });
  assert.equal(houses[0].side, 1);
});

test('archers on the wall change places so that each stands on the side of its house', () => {
  const { m, w, houses: [north, south] } = yard('holy', ['holy_hunter', -8, -20], ['holy_hunter', 8, 20]);
  m.director.tick = () => undefined;
  m.command(0, { t: 'skipDay' });
  m.step();
  w.event = null;
  for (const z of [-60, 60]) for (let i = 0; i < 4; i++) { const e = w.spawn(findActor('m_shield')!, -1, i, z); e.speed = 0; e.dmg = 0; e.hp = e.maxHp = 1e6; w.monstersAlive++; }
  for (let i = 0; i < 20 * 20; i++) { m.step(); m.drainFx(); }
  assert.ok(north.members.every(e => sideFacing(e.postX, e.postZ) === 0), 'north');
  assert.ok(south.members.every(e => sideFacing(e.postX, e.postZ) === 2), 'south');
});

test('the notes name gains and risks before the house is down', () => {
  const { m, w } = yard('holy', ['holy_militia', -20, -20]);
  const all = m.view(0).buildings.map(placed);
  const notes = placeNotes({ id: -1, kind: 'squad', unit: findActor('holy_militia')!, x: -16, z: -20, w: 4, d: 6 }, all, all, [0]);
  assert.deepEqual(notes.map(n => [n.about, n.tone]), [['front', 'good'], ['formation', 'good'], ['burn', 'bad']]);
  const forge = placeNotes({ id: -1, kind: 'forge', unit: null, x: 20, z: 20, w: 5, d: 5 }, all, all, [0]);
  assert.deepEqual(forge.map(n => [n.about, n.tone]), [['help', 'bad']]);
  assert.equal(w.buildings.length, 1);
});

test('advice puts a new house where it faces the attack and moves a stray one there', () => {
  const m = new Match(5), w = m.world;
  m.addPlayer('A', 'holy');
  m.start();
  const step = nextSteps(m.view(0), 0).find(a => a.id === 'squad')!;
  assert.equal(m.command(0, step.run!), null);
  const [b] = w.buildings, faces = () => frontOf(b.x, b.z).sides.some(s => m.director.attackSides.includes(s));
  assert.ok(faces());
  w.night = 2;
  m.director.attackSides = [((frontOf(b.x, b.z).sides[0] + 2) % 4) as 0 | 1 | 2 | 3];
  if (faces()) m.director.attackSides = [((m.director.attackSides[0] + 1) % 4) as 0 | 1 | 2 | 3];
  w.attackSides = m.director.attackSides; // As if scouts had told.
  const move = nextSteps(m.view(0), 0).find(a => a.id === 'moveHouse');
  assert.ok(move);
  assert.equal(m.command(0, move.run!), null);
  assert.ok(faces());
  assert.equal(nextSteps(m.view(0), 0).find(a => a.id === 'moveHouse'), undefined);
});
