// The tech tree tells a newcomer where to begin, and leaves the real choices alone.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACTION_IDS } from '../shared/actor-types.ts';
import { botSteps } from '../shared/advice.ts';
import { DOCTRINE_TIER, techHint, techReason } from '../shared/tech-catalog.ts';
import { Match } from '../server/sim/match.ts';

test('every faction is led to new jobs first, then to its beasts, then left to choose', () => {
  for (const f of FACTION_IDS) {
    const owned = new Set<string>(), branches: number[] = [];
    for (let n = techHint(f, owned, 9); n; n = techHint(f, owned, 9)) {
      assert.ok(!n.rival && n.tier < DOCTRINE_TIER);
      if (branches.length === 0) assert.match(techReason(n), /Ô kế tiếp mở/);
      branches.push(n.branch);
      owned.add(n.id);
    }
    assert.deepEqual(branches, [0, 0, 3, 3], f);
  }
});

test('nothing is suggested that cannot be paid for', () => {
  assert.equal(techHint('holy', new Set(), 0), undefined);
});

test('on the first day the player made of code takes the hinted node', () => {
  const m = new Match(3);
  m.addPlayer('A', 'holy');
  m.start();
  const step = botSteps(m.view(0), 0).find(s => s.id === 'tech');
  assert.ok(step?.bot);
  assert.equal(m.command(0, step.bot), null);
  assert.equal(m.view(0).players[0].tech.length, 1);
});
