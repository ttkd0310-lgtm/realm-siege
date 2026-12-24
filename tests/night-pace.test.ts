// A night opens at once: the first pack sets out at dusk and hurries across the open fields,
// but walks at its own pace once it is near the castle or has somebody to fight.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { Match } from '../server/sim/match.ts';
import { effectiveSpeed } from '../server/sim/movement.ts';

test('the first monsters reach the castle fields within twelve seconds of every early night', () => {
  for (const night of [1, 2, 3]) {
    const m = new Match(17), w = m.world;
    m.addPlayer('A', 'holy');
    m.start();
    if (night > 1) m.cheat(0, 0, night);
    m.command(0, { t: 'skipDay' });
    while (w.phase === 'day') m.step();
    let ticks = 0;
    while (!w.entities.some(e => e.alive && e.team === 1 && Math.hypot(e.x, e.z) < 60) && ticks < 400) { m.step(); ticks++; }
    assert.ok(ticks <= 240, `night ${night}: ${ticks / 20} seconds`);
  }
});

test('only far away monsters without a target hurry', () => {
  const m = new Match(3), w = m.world;
  m.addPlayer('A', 'holy');
  m.start();
  const far = w.spawn(findActor('m_skeleton')!, -1, 0, 90), near = w.spawn(findActor('m_skeleton')!, -1, 0, 45);
  assert.ok(effectiveSpeed(far) > far.speed);
  assert.equal(effectiveSpeed(near), near.speed);
  far.target = w.players[0].hero;
  assert.equal(effectiveSpeed(far), far.speed);
});