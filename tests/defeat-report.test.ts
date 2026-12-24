// After a defeat the player learns what broke the keep.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Match } from '../server/sim/match.ts';
import { describePlayers } from '../server/sim/night-report.ts';

test('a defeat names the monsters that broke the keep, and a new night starts a new count', () => {
  const m = new Match(8), w = m.world;
  m.addPlayer('A', 'fury');
  m.start();
  m.cheat(0, 0, 5);
  m.world.difficulty = 5;
  m.command(0, { t: 'skipDay' });
  for (let i = 0; i < 20 * 60 * 10 && w.phase === 'night' || i < 2; i++) { m.step(); m.drainFx(); }
  assert.equal(w.phase, 'lost');
  const { breakers } = m.view(0);
  assert.ok(breakers.length > 0 && breakers.length <= 3);
  assert.ok(breakers[0][1] >= (breakers[1]?.[1] ?? 0));
  assert.ok(breakers.reduce((sum, b) => sum + b[1], 0) <= 101);
  assert.equal(describePlayers(w).length, 1);
  w.difficulty = 0; // The hardest level allows no second try.
  assert.ok(m.retry());
  assert.deepEqual(m.view(0).breakers, []);
  m.command(0, { t: 'skipDay' });
  m.step();
  assert.equal(w.keepWounds.size, 0);
});
