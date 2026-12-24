// Picking cards blindly must never leave a squad unable to rise to an advanced job.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import type { FactionId } from '../shared/actor-types.ts';
import { SCHOOLS } from '../shared/job-schools.ts';
import { cardsFor, readyBranches, squadRules, type SquadRef } from '../shared/squad-build.ts';

test('whatever cards are taken, a full main skill opens an advanced job', () => {
  for (const school of SCHOOLS) {
    const unit = findActor(school.id)!;
    for (let round = 0; round < 40; round++) {
      const s: SquadRef = { id: 1, unit, level: 3, rules: squadRules(unit.faction as FactionId, []), build: { tier: 1, slots: [{ source: unit.id, sigils: [] }] } as never };
      for (;;) {
        const cards = cardsFor(s).filter(c => c.t === 'sigil' && c.slot === 0);
        if (cards.length === 0) break;
        const c = cards[(round * 7 + s.build.slots[0].sigils.length * 3) % cards.length];
        if (c.t === 'sigil') s.build.slots[0].sigils.push(c.sigil);
      }
      assert.ok(readyBranches(s).length > 0, `${school.id}: ${s.build.slots[0].sigils}`);
    }
  }
});