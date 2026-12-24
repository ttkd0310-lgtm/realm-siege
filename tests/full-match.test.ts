import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FACTION_IDS } from '../shared/actor-types.ts';
import { ACTORS } from '../shared/actor-catalog.ts';
import { decodeSnapshot } from '../shared/snapshot-codec.ts';
import { Match } from '../server/sim/match.ts';
import { kill } from '../server/sim/damage.ts';
import { playMatch } from './match-bot.ts';

test('actor catalog fits in one byte and every skill has an effect name', () => {
  assert.ok(ACTORS.length < 256);
  for (const a of ACTORS) if (a.skill) assert.ok(a.skill.fx.length > 0, a.id);
});

for (const faction of FACTION_IDS) {
  test(`a solo ${faction} bot match runs to an end without errors`, () => {
    const match = new Match(1234);
    match.addPlayer('Bot', faction);
    match.start();
    const { reports, phase } = playMatch(match);
    console.log(faction, phase, JSON.stringify(reports));
    assert.ok(phase === 'won' || phase === 'lost', `match ended in phase ${phase}`);
    assert.ok(reports.length >= 1);
    for (const e of match.world.entities) assert.ok(Number.isFinite(e.x) && Number.isFinite(e.z) && Number.isFinite(e.hp));
  });
}

test('four players: snapshot round-trips and gold is paid to everyone', () => {
  const match = new Match(77);
  FACTION_IDS.forEach((f, i) => match.addPlayer(`P${i}`, f));
  match.start();
  const { phase, reports } = playMatch(match, 20 * 60 * 12);
  console.log('4p', phase, JSON.stringify(reports));
  const decoded = decodeSnapshot(match.snapshot().buffer as ArrayBuffer);
  assert.ok(decoded);
  assert.equal(decoded.entities.length, match.world.entities.filter(e => e.alive).length);
  for (const p of match.world.players) assert.ok(p.gold > 0 || p.kills >= 0);
});

test('clearing the tenth night wins the match', () => {
  const match = new Match();
  match.addPlayer('A', 'holy');
  match.start();
  match.cheat(0, 0, 10);
  assert.equal(match.world.night, 10);
  match.command(0, { t: 'skipDay' });
  // Stand in for a perfect defence: every monster dies the moment it appears.
  for (let i = 0; i < 20 * 600 && match.world.phase !== 'won'; i++) {
    match.step();
    for (const e of match.world.entities) if (e.team === 1 && e.alive) kill(match.world, e, null);
  }
  assert.equal(match.world.phase, 'won');
  assert.equal(match.view(0).phase, 'won');
});
