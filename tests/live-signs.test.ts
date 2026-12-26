// Signs in battle: what a player chose is told while it works, one thing at a time, and truly.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import type { FxEvent } from '../shared/protocol.ts';
import { signText, type SignEvent } from '../client/src/ui/live-sign-text.ts';
import { Match } from '../server/sim/match.ts';

function fight(unit: string, z: number, foe: string, strike: 'firebats' | 'leapers' | null = null) {
  const m = new Match(4), w = m.world;
  m.addPlayer('A', 'holy');
  m.start();
  w.players[0].gold = 5000;
  assert.equal(m.command(0, { t: 'build', kind: 'squad', unit, x: 0, z, rot: 0 }), null);
  m.director.tick = () => undefined;
  Object.defineProperty(m.director, 'finished', { get: () => false });
  const b = w.buildings.find(o => o.unit)!;
  m.command(0, { t: 'assign', id: b.id, side: 2 });
  m.command(0, { t: 'skipDay' });
  m.step();
  w.event = null;
  const e = w.spawn(findActor(foe)!, -1, 0, 36);
  e.maxHp = e.hp = 1e6; e.dmg = e.block = 0; e.speed = 0; e.strike = strike;
  w.monstersAlive++;
  const told: SignEvent[] = [], all: FxEvent[] = [];
  for (let i = 0; i < 20 * 25; i++) { m.step(); for (const ev of m.drainFx()) { all.push(ev); if (ev[0] === 'q') told.push(ev); } }
  return { m, w, b, told, all };
}

test('a squad before its own house is told to fight harder there, elsewhere it is not', () => {
  const home = fight('holy_hunter', 14, 'm_shield'), away = fight('holy_hunter', -14, 'm_shield');
  const front = home.told.filter(e => e[3] === 'place' && e[4] === 'front');
  assert.ok(front.length > 0 && front.every(e => e[2] === home.b.id && e[6] > 0));
  assert.equal(away.told.filter(e => e[4] === 'front').length, 0);
  const view = home.m.view(0), text = signText(front[0], view.players[0], view.buildings);
  assert.equal(text.name, 'Đúng mặt nhà');
  assert.match(text.worth, /sát thương/);
});

test('the right squad for a strike force is praised, the wrong one is told so', () => {
  const right = fight('holy_hunter', 14, 'm_shield', 'firebats').told.filter(e => e[3] === 'match');
  const wrong = fight('holy_hunter', 14, 'm_shield', 'leapers').told.filter(e => e[3] === 'match');
  assert.ok(right.length > 0 && right.every(e => e[6] > 0));
  assert.ok(wrong.length > 0 && wrong.every(e => e[6] < 0));
});

test('signs come one at a time and take turns', () => {
  const { told, w } = fight('holy_hunter', 14, 'm_shield', 'firebats');
  assert.ok(told.length <= Math.ceil(w.time / 2) + 1);
  assert.ok(new Set(told.slice(0, 2).map(e => e[4])).size === 2, 'not the same thing twice while another waits');
});

test('a squad that grows says so at once', () => {
  const m = new Match(4), p = m.addPlayer('A', 'holy');
  m.start();
  p.gold = 5000;
  m.command(0, { t: 'build', kind: 'squad', unit: 'holy_militia', x: 0, z: 14, rot: 0 });
  p.cardsDue = 1;
  m.step();
  p.offer = [{ t: 'sigil', squad: m.world.buildings.find(b => b.unit)!.id, sigil: 'quick' }];
  m.drainFx();
  assert.equal(m.command(0, { t: 'card', index: 0 }), null);
  assert.ok(m.drainFx().some(e => e[0] === 'gain' && e[1] === 0));
});
