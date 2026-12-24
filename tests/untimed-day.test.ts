// On the learner level nobody is pushed into a night by a clock.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAY_SECONDS } from '../shared/game-constants.ts';
import { Match } from '../server/sim/match.ts';

const run = (m: Match, seconds: number): void => { for (let i = 0; i < seconds * 20; i++) { m.step(); m.drainFx(); } };

test('a learner alone has all the time in the world, and starts the night at will', () => {
  const m = new Match(3);
  m.addPlayer('A', 'holy');
  m.start();
  run(m, 300);
  assert.equal(m.world.phase, 'day');
  assert.equal(m.view(0).timer, -1);
  m.command(0, { t: 'skipDay' });
  run(m, 1);
  assert.equal(m.world.phase, 'night');
});

test('with friends, the first one ready starts the clock for the others', () => {
  const m = new Match(3);
  m.addPlayer('A', 'holy');
  m.addPlayer('B', 'wild');
  m.start();
  run(m, 200);
  m.command(0, { t: 'skipDay' });
  run(m, DAY_SECONDS - 5);
  assert.equal(m.world.phase, 'day');
  assert.ok(m.view(0).timer > 0);
  run(m, 6);
  assert.equal(m.world.phase, 'night');
});

test('harder levels keep the clock', () => {
  const m = new Match(3);
  m.addPlayer('A', 'holy');
  m.world.difficulty = 2;
  m.start();
  assert.ok(m.view(0).timer > 0);
  run(m, 90);
  assert.equal(m.world.phase, 'night');
});
