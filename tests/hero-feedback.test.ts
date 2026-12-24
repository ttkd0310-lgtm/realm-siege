// Players are told about the blows of their hero: plain, heavy and deadly, but never a flood.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import type { FxEvent } from '../shared/protocol.ts';
import { dealDamage } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';

type Hit = Extract<FxEvent, ['h', ...unknown[]]>;
function stage() {
  const m = new Match(3);
  m.addPlayer('A', 'holy');
  m.addPlayer('B', 'fury');
  m.start();
  const w = m.world;
  w.phase = 'night';
  m.director.tick = () => undefined;
  const put = (hp: number, x = 0) => { const e = w.spawn(findActor('m_skeleton')!, -1, x, 60, 1, null, hp); e.speed = 0; return e; };
  const told = (): Hit[] => { m.step(); return m.drainFx().filter((e): e is Hit => e[0] === 'h'); };
  return { w, put, told, heroes: w.players.map(p => p.hero!) };
}

test('a blow carries its owner, target and weight', () => {
  const { w, put, told, heroes: [a, b] } = stage();
  const tough = put(9999), weak = put(0.01, 5);
  told();
  dealDamage(w, tough, a.dmg, 'phys', a);
  dealDamage(w, tough, b.dmg * 4, 'magic', b);
  dealDamage(w, weak, a.dmg, 'phys', a);
  const hits = told();
  assert.deepEqual(hits.map(e => [e[1], e[2], e[6]]).sort(), [[0, tough.id, 0], [0, weak.id, 2], [1, tough.id, 1]].sort());
  assert.ok(hits.every(e => e[5] > 0));
  assert.deepEqual(told(), [], 'told once');
});

test('squads and lingering damage stay silent, and a crowd gives eight blows at most', () => {
  const { w, put, told, heroes: [a] } = stage();
  const e = put(9999), archer = w.spawn(findActor('holy_hunter')!, 0, 0, 20);
  told();
  dealDamage(w, e, 50, 'phys', archer);
  dealDamage(w, e, 50, 'phys', a, { ignoreBlock: true });
  assert.deepEqual(told(), []);
  const crowd = Array.from({ length: 30 }, (_, i) => put(9999, i));
  crowd.forEach((o, i) => dealDamage(w, o, 100 + i * 10, 'magic', a));
  const hits = told();
  assert.equal(hits.length, 8);
  assert.ok(hits.some(h => h[2] === crowd[29].id), 'the heaviest are among them');
});
