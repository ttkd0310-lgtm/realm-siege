// Orders to one squad: it goes where the player points, also in the middle of a fight, and a
// night order never leaves a squad forgotten on the wrong side the next day.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { botSteps } from '../shared/advice.ts';
import { findActor } from '../shared/actor-catalog.ts';
import { isInsideCastle, outwardOf, sideFacing, tangentOf } from '../shared/castle-layout.ts';
import { parseCommand } from '../shared/protocol.ts';
import { m as mod } from '../shared/tech-types.ts';
import { Match } from '../server/sim/match.ts';
import { withMods } from '../server/sim/stat-modifiers.ts';

function stage(...units: string[]) {
  const m = new Match(4), w = m.world;
  m.addPlayer('A', 'holy');
  m.start();
  w.players[0].gold = 5000;
  units.forEach((unit, i) => assert.equal(m.command(0, { t: 'build', kind: 'squad', unit, x: i * 10 - 10, z: 12, rot: 0 }), null));
  m.director.tick = () => undefined;
  let over = false;
  Object.defineProperty(m.director, 'finished', { get: () => over });
  const night = () => { m.command(0, { t: 'skipDay' }); m.step(); w.event = null; w.strikes = []; };
  const run = (seconds: number) => { for (let i = 0; i < seconds * 20; i++) { m.step(); m.drainFx(); } };
  const dawn = () => { over = true; for (const e of w.entities) if (e.team === 1) e.alive = false; w.monstersAlive = 0; m.step(); over = false; };
  const foe = (x: number, z: number) => { const e = w.spawn(findActor('m_shield')!, -1, x, z); e.maxHp = e.hp = 1e6; e.dmg = 0; e.speed = 0; w.monstersAlive++; return e; };
  return { m, w, squads: w.buildings.filter(b => b.unit), night, run, dawn, foe };
}

test('the wire takes the two new orders and nothing malformed', () => {
  assert.deepEqual(parseCommand({ t: 'post', id: 3, x: 1.5, z: -4 }), { t: 'post', id: 3, x: 1.5, z: -4 });
  assert.equal(parseCommand({ t: 'post', id: 3, x: Infinity, z: 0 }), null);
  assert.deepEqual(parseCommand({ t: 'horn', on: true, x: 2, z: 3 }), { t: 'horn', on: true, x: 2, z: 3 });
  assert.equal(parseCommand({ t: 'horn', on: 1, x: 2, z: 3 }), null);
  assert.equal(parseCommand({ t: 'horn', on: true, x: NaN, z: 3 }), null);
});

test('a melee squad guards a point in the yard and fights at a point outside', () => {
  const s = stage('holy_militia'), [b] = s.squads;
  s.night();
  assert.equal(s.m.command(0, { t: 'post', id: b.id, x: -15, z: -12 }), null);
  s.run(15);
  assert.equal(b.stance, 'hold');
  for (const e of b.members) assert.ok(Math.hypot(e.x + 15, e.z + 12) < 5, 'at the point');
  assert.equal(s.m.view(0).buildings.find(v => v.id === b.id)!.doing, 'guard');
  s.m.command(0, { t: 'post', id: b.id, x: 5, z: 90 });
  assert.equal(s.m.view(0).buildings.find(v => v.id === b.id)!.doing, 'move');
  s.run(20);
  assert.equal(b.stance, 'sortie');
  for (const e of b.members) assert.ok(outwardOf(2, e.x, e.z) > 15 && outwardOf(2, e.x, e.z) < 32, 'outside, but not lost in the fields');
  assert.equal(s.m.view(0).buildings.find(v => v.id === b.id)!.doing, 'out');
});

test('a squad on the wall goes to the stretch nearest the point and stays there', () => {
  const s = stage('holy_hunter', 'holy_hunter'), [a, b] = s.squads;
  s.night();
  s.foe(0, 45);
  s.m.command(0, { t: 'post', id: a.id, x: 28, z: 12 });
  s.run(20);
  for (const e of a.members) {
    assert.ok(e.onWall && sideFacing(e.x, e.z) === 1);
    assert.ok(Math.abs(tangentOf(1, e.x, e.z) - 12) < 6);
  }
  assert.ok(b.members.every(e => sideFacing(e.x, e.z) === 2), 'the other squad still minds itself');
  assert.equal(s.m.command(0, { t: 'assign', id: a.id, side: -1 }), null);
  s.run(20);
  assert.ok(a.members.some(e => sideFacing(e.x, e.z) === 2), 'free again');
});

test('two squads sent to the same stretch of wall do not stand inside one another', () => {
  const s = stage('holy_hunter', 'holy_hunter');
  s.night();
  for (const b of s.squads) s.m.command(0, { t: 'post', id: b.id, x: 30, z: 10 });
  const at = s.squads.flatMap(b => b.members.map(e => e.postZ)).sort((p, q) => p - q);
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] > 0.3, String(at));
});

test('an order pulls a squad out of a fight', () => {
  const s = stage('holy_militia'), [b] = s.squads;
  s.night();
  s.foe(b.members[0].x, b.members[0].z);
  s.run(4);
  assert.equal(s.m.view(0).buildings.find(v => v.id === b.id)!.doing, 'fight');
  const [x, z] = [-b.members[0].x, -b.members[0].z];
  s.m.command(0, { t: 'post', id: b.id, x, z });
  s.run(6);
  assert.ok(b.members.every(e => Math.hypot(e.postX - e.x, e.postZ - e.z) < Math.hypot(e.postX + x, e.postZ + z)), 'on the way');
});

test('the horn sends every melee squad out side by side and calls them home again', () => {
  const s = stage('holy_militia', 'holy_militia'), [a, b] = s.squads, p = s.w.players[0];
  s.m.command(0, { t: 'assign', id: a.id, side: 0 });
  s.night();
  assert.equal(s.m.command(0, { t: 'horn', on: true, x: 5, z: 45 }), null);
  assert.deepEqual(s.m.view(0).players[0].horn, [5, 45]);
  assert.deepEqual([a.stance, b.stance], ['sortie', 'sortie']);
  assert.ok(Math.hypot(a.rally![0] - b.rally![0], a.rally![1] - b.rally![1]) > 4, 'room for both');
  s.run(25);
  for (const e of [...a.members, ...b.members]) assert.ok(outwardOf(2, e.x, e.z) > 3, 'out there');
  assert.equal(s.m.command(0, { t: 'horn', on: false, x: 0, z: 0 }), null);
  assert.equal(p.horn, null);
  assert.deepEqual([a.stance, a.rally, a.pinned], ['hold', null, false]);
  s.run(25);
  for (const e of [...a.members, ...b.members]) assert.ok(isInsideCastle(e.x, e.z), 'home again');
});

test('a horn left blowing falls silent at dawn, and there is nobody to call without a melee squad', () => {
  const s = stage('holy_militia', 'holy_hunter'), wall = s.squads[1];
  s.night();
  const before = [wall.side, wall.rally, wall.pinned];
  s.m.command(0, { t: 'horn', on: true, x: 0, z: 45 });
  assert.deepEqual([wall.side, wall.rally, wall.pinned], before, 'the shooters mind themselves');
  s.dawn();
  assert.equal(s.w.players[0].horn, null);
  assert.equal(s.squads[0].stance, 'hold');
  const t = stage('holy_hunter');
  assert.match(t.m.command(0, { t: 'horn', on: true, x: 0, z: 45 })!, /Chưa có đội/);
});

test('a horn refused by a doctrine leaves the plans of the day alone', () => {
  const s = stage('holy_militia'), [b] = s.squads, p = s.w.players[0];
  s.m.command(0, { t: 'post', id: b.id, x: 12, z: -12 });
  s.night();
  p.mods = withMods(p.mods, [mod('bulwark', 0.5)]);
  assert.match(s.m.command(0, { t: 'horn', on: true, x: 0, z: 45 })!, /Tử thủ/);
  assert.equal(p.horn, null);
  s.dawn();
  assert.deepEqual([b.pinned, b.rally], [true, [12, -12]]);
});

test('what was ordered at night ends at dawn, what was planned by day stays', () => {
  const s = stage('holy_militia', 'holy_militia'), [a, b] = s.squads;
  s.m.command(0, { t: 'post', id: a.id, x: 12, z: -12 });
  s.night();
  s.m.command(0, { t: 'post', id: b.id, x: 0, z: 50 });
  assert.equal(b.stance, 'sortie');
  s.dawn();
  assert.equal(s.w.phase, 'day');
  assert.deepEqual([a.pinned, a.rally], [true, [12, -12]]);
  assert.deepEqual([b.pinned, b.rally, b.stance], [false, null, 'hold']);
});

test('by day the advice points out a squad left on a quiet side, and following it frees the squad', () => {
  const s = stage('holy_militia'), [b] = s.squads, quiet = ([0, 1, 2, 3] as const).find(x => !s.w.attackSides.includes(x))!;
  const stray = () => botSteps(s.m.view(0), 0).find(a => a.id === 'stray');
  assert.equal(stray(), undefined);
  s.m.command(0, { t: 'assign', id: b.id, side: quiet });
  assert.equal(s.m.command(0, stray()!.bot!), null);
  assert.equal(stray(), undefined);
  assert.ok(s.w.attackSides.includes(b.side));
});

test('nobody commands the squad of a friend', () => {
  const s = stage('holy_militia');
  s.m.addPlayer('B', 'wild');
  assert.match(s.m.command(1, { t: 'post', id: s.squads[0].id, x: 0, z: 0 }) ?? '', /Không phải/);
  assert.ok(isInsideCastle(s.squads[0].members[0]?.x ?? 0, 0));
});
