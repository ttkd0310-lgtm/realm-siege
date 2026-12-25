// Picking cards blindly must never leave a squad unable to rise to an advanced job.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import type { FactionId } from '../shared/actor-types.ts';
import { SCHOOLS } from '../shared/job-schools.ts';
import { cardsFor, cardsTaken, newBuild, RISE_CARDS, risesFor, squadRules, type SquadRef } from '../shared/squad-build.ts';

test('whatever three cards are taken, both advanced jobs are open', () => {
  for (const school of SCHOOLS) {
    const unit = findActor(school.id)!;
    for (let round = 0; round < 40; round++) {
      const s: SquadRef = { id: 1, unit, level: 3, rules: squadRules(unit.faction as FactionId, []), build: { ...newBuild(unit.id), tier: 1 } };
      while (cardsTaken(s.build) < RISE_CARDS) {
        assert.deepEqual(risesFor(s, [s], 9), [], 'not before');
        const cards = cardsFor(s), c = cards[(round * 7 + cardsTaken(s.build) * 3) % cards.length];
        assert.ok(c, school.id);
        if (c.t === 'sigil') s.build.sigils.push(c.sigil);
        else if (c.t === 'skill') s.build.slots.push({ source: c.source });
      }
      assert.deepEqual(risesFor(s, [s], 1).map(r => r.t === 'rise' && r.use), ['branch0', 'branch1'], school.id);
      s.build.tier = 0;
      assert.deepEqual(risesFor(s, [s], 9), [], 'a school comes first');
    }
  }
});
