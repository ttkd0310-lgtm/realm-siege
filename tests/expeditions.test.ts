import assert from 'node:assert/strict';
import { test } from 'node:test';
import { REGIONS, SITES, visitPoint, VISIT_SECONDS, type Site } from '../shared/expeditions.ts';
import { TICK_RATE } from '../shared/game-constants.ts';
import { outwardOf, tangentOf } from '../shared/castle-layout.ts';
import { prepCost } from '../shared/strikes.ts';
import { Match } from '../server/sim/match.ts';
import { damageBuilding, kill } from '../server/sim/damage.ts';
import { refreshPlayer } from '../server/sim/buildings.ts';

function game(n = 1, day = 4) {
  const m = new Match(44), w = m.world;
  for (let id = 0; id < n; id++) m.addPlayer('P' + id, 'holy');
  m.start();
  if (day !== 1) m.cheat(0, 0, day);
  for (const p of w.players) p.gold = 5000;
  function run(ticks: number) {
    for (let i = 0; i < ticks; i++) { m.step(); m.drainFx(); }
  }
  function visit(site: Site, id = 0) {
    const e = w.players[id].hero!;
    [e.x, e.z] = REGIONS[SITES.findIndex(s => s.id === site)];
    e.x += id * 2; // Two heroes cannot stand on top of one another.
    e.hasOrder = false;
    run(TICK_RATE * VISIT_SECONDS);
  }
  function night() {
    for (const p of w.players) m.command(p.id, { t: 'skipDay' });
    run(1);
    assert.equal(w.phase, 'night');
  }
  return { m, w, p: w.players[0], run, visit, night };
}

for (const [i, s] of SITES.entries()) test('hero walks from the courtyard to ' + s.id, () => {
  const { m, p, run } = game();
  const [x, z] = visitPoint(i);
  assert.equal(m.command(0, { t: 'hero', x, z }), null);
  run(2);
  assert.equal(m.view(0).players[0].visit.destination, s.id);
  assert.equal(p.visit.progress, 0);
  run(TICK_RATE * 25);
  assert.equal(p.visit.site, s.id);
  assert.equal(p.gold, 5000);
  assert.equal(m.command(0, { t: 'hero', x: 0, z: 8 }), null);
  run(TICK_RATE * 25);
  assert.ok(Math.hypot(p.hero!.x, p.hero!.z - 8) < 1);
});

test('a visit needs two uninterrupted seconds, including after a pause, movement or a disconnect', () => {
  const { m, p, run, w } = game();
  const h = p.hero!;
  [h.x, h.z] = REGIONS[3];
  run(20);
  assert.equal(p.visit.progress, 50);
  w.paused = true;
  run(40);
  assert.equal(p.visit.progress, 50);
  w.paused = false;
  m.command(0, { t: 'steer', x: 1, z: 0 });
  run(1);
  assert.equal(p.visit.progress, 0);
  m.command(0, { t: 'steer', x: 0, z: 0 });
  run(20);
  p.connected = false;
  run(1);
  p.connected = true;
  run(39);
  assert.equal(p.visit.site, null);
  assert.equal(w.intel.horde, false);
  run(1);
  assert.equal(p.visit.site, 'farm');
});

test('visits reveal shared intel without gold and each teammate gets a personal reward', () => {
  const { m, w, visit } = game(2);
  const hidden = w.strikes.length;
  w.players[0].gold = 0;
  visit('village');
  assert.deepEqual(m.view(1).attackSides, w.plannedSides);
  assert.equal(m.view(1).forecast.hidden, hidden - 1);
  assert.equal(w.players[0].gold, 0);
  visit('farm');
  assert.equal(w.players[0].visit.site, 'village');
  assert.equal(m.view(1).forecast.hidden, hidden - 1);
  visit('farm', 1);
  assert.equal(m.view(0).forecast.hidden, hidden - 2);
  assert.equal(w.players[1].visit.site, 'farm');
});

test('a hero displaced inside one site must hold again, and dusk cancels a partial visit', () => {
  const { p, run, night } = game();
  const h = p.hero!;
  [h.x, h.z] = REGIONS[0];
  run(25);
  h.x += 2;
  run(20);
  assert.equal(p.visit.progress, 50);
  night();
  run(30);
  assert.equal(p.visit.site, null);
  assert.equal(p.visit.progress, 0);
  assert.equal(p.ghosts.length, 0);
});

test('four heroes can reach the same site and keep their own guards', () => {
  const { m, w, run, night } = game(4);
  const [x, z] = visitPoint(0);
  for (const p of w.players) assert.equal(m.command(p.id, { t: 'hero', x, z }), null);
  run(25 * TICK_RATE);
  for (const p of w.players) assert.equal(p.visit.site, 'graveyard', JSON.stringify([p.id, p.hero!.x, p.hero!.z, p.visit]));
  assert.equal(w.intel.strikes.size, w.strikes.length);
  night();
  const guards = w.players.flatMap(p => p.ghosts);
  assert.equal(guards.length, 20);
  assert.equal(new Set(guards.map(e => [e.postX, e.postZ].join())).size, 20);
});

test('the village reduces only its owner’s building damage at night', () => {
  const { m, w, visit, night } = game(2);
  for (const id of [0, 1]) assert.equal(m.command(id, { t: 'build', kind: 'forge', x: id ? 14 : -14, z: 14, rot: 0 }), null);
  visit('village');
  const [a, b] = w.buildings;
  damageBuilding(w, a, 100);
  assert.equal(a.maxHp - a.hp, 100);
  night();
  for (const house of [a, b]) damageBuilding(w, house, 100);
  assert.equal(a.maxHp - a.hp, 160);
  assert.equal(b.maxHp - b.hp, 100);
});

test('graveyard guards hold one attacked gate and leave on retry and at dawn', () => {
  const { m, p, w, visit, night, run } = game();
  visit('graveyard');
  night();
  const guards = [...p.ghosts], gate = p.visit.gate!;
  assert.ok(w.attackSides.includes(gate));
  assert.equal(guards.length, 5);
  for (const e of guards) {
    assert.ok(e.alive && outwardOf(gate, e.x, e.z) > 0 && Math.abs(tangentOf(gate, e.x, e.z)) < 5);
  }
  w.keepHp = 0;
  run(1);
  assert.ok(m.retry());
  assert.equal(p.visit.site, null);
  assert.equal(p.visit.previous, null);
  assert.ok(guards.every(e => !w.entities.includes(e)));
  visit('graveyard');
  night();
  assert.equal(p.ghosts.length, 5);
  m.cheat(0, 0, 5);
  assert.equal(p.ghosts.length, 0);
  visit('graveyard');
  assert.equal(p.visit.site, null);
  visit('village');
  assert.equal(p.visit.site, 'village');
  m.cheat(0, 0, 6);
  visit('graveyard');
  assert.equal(p.visit.site, 'graveyard');
});

test('battlefield pays for the next valid preparation only, never a duplicate or an unknown one', () => {
  const { m, w, visit, p, night } = game(2);
  visit('battlefield');
  const [a, b, c] = w.strikes;
  assert.ok(m.command(0, { t: 'prep', id: b.id }));
  assert.equal(m.command(1, { t: 'prep', id: a.id }), null);
  assert.ok(m.command(0, { t: 'prep', id: a.id }));
  assert.ok(p.visit.freePrep);
  const cost = prepCost(4, 2);
  assert.equal(w.players[1].gold, 5000 - cost);
  for (let i = 0; i < 2; i++) assert.equal(m.command(1, { t: 'scout', what: 'strike' }), null);
  p.gold = 0;
  assert.equal(m.command(0, { t: 'prep', id: b.id }), null);
  assert.equal(p.gold, 0);
  assert.equal(p.visit.freePrep, false);
  assert.ok(m.command(0, { t: 'prep', id: c.id }));
  p.gold = cost;
  assert.equal(m.command(0, { t: 'prep', id: c.id }), null);
  assert.equal(p.gold, 0);
  night();
  assert.equal(p.visit.freePrep, false);
});

test('waiting at a site with no available preparation does not waste the daily visit', () => {
  const { p, visit, m, night, run } = game(1, 1);
  visit('battlefield');
  assert.equal(p.visit.site, null);
  visit('farm');
  assert.equal(p.visit.site, 'farm');
  m.cheat(0, 0, 2);
  night();
  visit('village');
  run(1);
  assert.equal(p.visit.site, null);
});

test('farm scales squad health once, including reinforcements and excluding the hero', () => {
  const { m, w, p, visit, run, night } = game();
  assert.equal(m.command(0, { t: 'build', kind: 'squad', unit: 'holy_militia', x: -14, z: 14, rot: 0 }), null);
  run(2);
  const house = w.buildings[0], unit = house.members[0], base = unit.maxHp, heroHp = p.hero!.maxHp;
  visit('farm');
  assert.equal(unit.maxHp, base);
  night();
  const fed = Math.round(base * 1.25);
  assert.equal(unit.maxHp, fed);
  assert.equal(p.hero!.maxHp, heroHp);
  refreshPlayer(w, p);
  assert.equal(unit.maxHp, fed);
  kill(w, unit, null);
  house.reviveNow = true;
  run(2);
  assert.ok(house.members.length && house.members.every(e => e.maxHp === fed));
  m.cheat(0, 0, 5);
  assert.equal(house.members[0].maxHp, base);
});
