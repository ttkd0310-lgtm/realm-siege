// A team is stretched, not only outnumbered; a lone player meets exactly what the tables say.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Match } from '../server/sim/match.ts';
import { FACTION_IDS } from '../shared/actor-types.ts';
import { TOTAL_NIGHTS } from '../shared/game-constants.ts';
import { strikesFor } from '../shared/strikes.ts';
import { bossHpScale, elitesFor, extraTrouble, frontsFor, hordeScale, teamDmgScale, teamGold, teamHpScale } from '../shared/wave-table.ts';

test('every friend makes the night harder, and one player is the measure', () => {
  assert.deepEqual([teamHpScale(1), teamDmgScale(1), extraTrouble(10, 1)], [1, 1, 0]);
  for (let night = 1; night <= TOTAL_NIGHTS; night++) for (let n = 2; n <= 4; n++) {
    for (const grows of [frontsFor, elitesFor, extraTrouble, bossHpScale]) assert.ok(grows(night, n) >= grows(night, n - 1), `${grows.name} night ${night}, ${n} players`);
    assert.ok(teamHpScale(n) > teamHpScale(n - 1) && teamDmgScale(n) > teamDmgScale(n - 1));
    assert.ok(frontsFor(night, n) <= 4);
    // More bodies would only slow weak machines down.
    assert.ok(hordeScale(n) / hordeScale(1) < n && teamGold(n) < teamGold(n - 1));
  }
  assert.deepEqual([1, 2, 3, 4].map(n => frontsFor(2, n)), [1, 2, 2, 2]);
  assert.deepEqual([1, 2, 3, 4].map(n => frontsFor(5, n)), [2, 3, 3, 4]);
});

test('a full castle really meets the wider attack', () => {
  const m = new Match(5), w = m.world;
  FACTION_IDS.forEach((f, i) => m.addPlayer(`P${i}`, f));
  m.start();
  m.cheat(0, 0, 7);
  assert.equal(m.director.attackSides.length, 4);
  assert.equal(w.strikes.length, strikesFor(7, 0, 4));
  assert.equal(strikesFor(7, 0, 4), strikesFor(7, 0) + 1);
  assert.equal(new Set(w.strikes.map(s => s.id)).size, w.strikes.length);
  assert.equal(w.plots.length, 3);
  assert.equal(new Set(w.plots.map(p => p.side)).size, 3);
});
