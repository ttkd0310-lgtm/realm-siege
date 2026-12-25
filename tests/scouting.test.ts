// The coming night is a rumour until somebody pays scouts, or until it is at the gates.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextSteps } from '../shared/advice.ts';
import { frontOf } from '../shared/house-place.ts';
import { parseCommand } from '../shared/protocol.ts';
import { scoutCost } from '../shared/scouting.ts';
import { Match } from '../server/sim/match.ts';

function day(night: number, players = 1): Match {
  const m = new Match(7);
  for (let i = 0; i < players; i++) m.addPlayer('P' + i, 'holy');
  m.start();
  if (night > 1) m.cheat(0, 0, night);
  for (const p of m.world.players) p.gold = 5000;
  return m;
}

test('the first night is told for free, later ones only by number', () => {
  const first = day(1).view(0);
  assert.ok(first.forecast.scouted && first.attackSides.length > 0 && first.forecast.kinds.length > 0);
  const m = day(4), v = m.view(0);
  assert.equal(v.forecast.scouted, false);
  assert.deepEqual([v.attackSides, v.forecast.kinds, v.forecast.strikes, v.forecast.elites], [[], [], [], 0]);
  assert.equal(v.forecast.hidden, m.world.strikes.length);
  // Nothing else in the view gives the sides away.
  assert.ok(!nextSteps(v, 0).some(a => ['stray', 'moveHouse', 'wall', 'prep'].includes(a.id)));
});

test('squads guard the side of their own house until the attack is known, and go there at nightfall', () => {
  const m = day(4), w = m.world, quiet = ([0, 1, 2, 3] as const).find(s => !m.director.attackSides.includes(s))!;
  const [x, z] = [[0, -14], [14, 0], [0, 14], [-14, 0]][quiet];
  assert.equal(m.command(0, { t: 'build', kind: 'squad', unit: 'holy_militia', x, z, rot: 0 }), null);
  const [b] = w.buildings;
  assert.deepEqual(frontOf(b.x, b.z).sides, [quiet]);
  assert.equal(b.side, quiet);
  m.command(0, { t: 'skipDay' });
  m.step();
  assert.deepEqual(m.view(0).attackSides, m.director.attackSides);
  assert.ok(m.director.attackSides.includes(b.side));
});

test('scouts cost gold once for the whole team and tell one strike force at a time', () => {
  const m = day(4, 2), w = m.world, total = w.strikes.length;
  assert.equal(m.command(0, { t: 'scout', what: 'horde' }), null);
  assert.equal(w.players[0].gold, 5000 - scoutCost('horde', 4, 2));
  assert.notEqual(m.command(1, { t: 'scout', what: 'horde' }), null);
  assert.equal(w.players[1].gold, 5000);
  assert.deepEqual(m.view(1).attackSides, m.director.attackSides);
  for (let n = 1; n <= total; n++) {
    assert.equal(m.command(1, { t: 'scout', what: 'strike' }), null);
    assert.equal(m.view(0).forecast.strikes.length, n);
    assert.equal(m.view(0).forecast.hidden, total - n);
  }
  assert.notEqual(m.command(1, { t: 'scout', what: 'strike' }), null);
  assert.equal(parseCommand({ t: 'scout', what: 'all' }), null);
});

test('at night a strike force shows itself when it sets out, not before', () => {
  const m = day(4), w = m.world;
  m.command(0, { t: 'skipDay' });
  m.step();
  const v = m.view(0);
  assert.ok(v.forecast.scouted && v.forecast.kinds.length > 0);
  assert.equal(v.forecast.strikes.length, 0);
  for (let i = 0; i < 20 * 30 && m.view(0).forecast.strikes.length === 0; i++) { w.keepHp = w.keepMax; m.step(); m.drainFx(); }
  assert.equal(m.view(0).forecast.strikes[0]?.id, w.strikes[0].id);
});
