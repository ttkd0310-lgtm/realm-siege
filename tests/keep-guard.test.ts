// The keep falls no faster than a defender can run back to it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { damageKeep, KEEP_LOSS_PER_SECOND } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';

test('a whole crowd striking the keep takes no more than its share a second, a lone one strikes in full', () => {
  const m = new Match(3), w = m.world;
  m.addPlayer('A', 'holy');
  m.start();
  w.time += 5;
  const full = w.keepHp, most = w.keepMax * KEEP_LOSS_PER_SECOND;
  damageKeep(w, 40, 'm_ghoul');
  assert.equal(Math.round(full - w.keepHp), 40);
  const from = w.keepHp;
  for (let second = 0; second < 10; second++) {
    w.time += 1;
    for (let i = 0; i < 50; i++) damageKeep(w, 60, 'm_burrower');
  }
  assert.ok(Math.abs(from - w.keepHp - 10 * most) < 1, `lost ${from - w.keepHp}`);
  // The report counts only what truly went through.
  assert.ok(Math.abs([...w.keepWounds.values()].reduce((a, b) => a + b, 0) - (full - w.keepHp)) < 1);
});
