// Every monster must say what harm it does and what stops it, and the forecast must tell the truth
// about what a player owns.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACTORS, findActor } from '../shared/actor-catalog.ts';
import { answerReady, ANSWERS, HARMS, STRIKE_HARM, THREATS, threatsTonight } from '../shared/threats.ts';
import { HORDES } from '../shared/wave-table.ts';
import { STRIKES } from '../shared/strikes.ts';
import { ICON_NAMES } from '../client/src/ui/icon-set.ts';
import { Match } from '../server/sim/match.ts';

test('every kind that can come has its harm and an answer', () => {
  const kinds = new Set([...Object.values(HORDES).flatMap(h => h.kinds.map(k => k.id)), ...STRIKES.flatMap(s => s.units.map(u => u[0]))]);
  for (const id of kinds) {
    assert.ok(THREATS[id], `${id} has no line in THREATS`);
    assert.ok(THREATS[id].answers.length >= 1 && THREATS[id].answers.every(a => ANSWERS[a]), id);
  }
  for (const id of Object.keys(THREATS)) assert.ok(findActor(id), `${id} is not a monster`);
});

test('every harm and every preparation has a picture', () => {
  const drawn = new Set(ICON_NAMES);
  for (const id of Object.keys(HARMS)) assert.ok(drawn.has(`harm-${id}`), id);
  for (const s of STRIKES) { assert.ok(drawn.has(`prep-${s.id}`), s.id); assert.ok(HARMS[STRIKE_HARM[s.id]], s.id); }
});

test('an answer counts only once the player owns it', () => {
  const match = new Match();
  match.addPlayer('a', 'holy');
  match.start();
  match.cheat(0, 5000, 4);
  const read = () => JSON.parse(JSON.stringify(match.view(0)));
  assert.equal(answerReady('ranged', read(), 0).by, null);
  assert.equal(match.command(0, { t: 'build', kind: 'squad', unit: 'holy_hunter', x: -8, z: 12, rot: 0 }), null);
  assert.ok(answerReady('ranged', read(), 0).by);
  assert.equal(answerReady('magic', read(), 0).by, null);
  assert.equal(answerReady('tower', read(), 0).by, null);
});

test('kinds without an answer are listed first and rank and file stays out', () => {
  const match = new Match();
  match.addPlayer('a', 'holy');
  match.start();
  const view = JSON.parse(JSON.stringify(match.view(0)));
  view.forecast.kinds = ACTORS.filter(a => THREATS[a.id]).map(a => [a.id, 5]);
  const rows = threatsTonight(view, 0), first = rows.findIndex(r => r.ready);
  assert.ok(rows.length > 10);
  assert.ok(first < 0 || rows.slice(first).every(r => r.ready));
  assert.ok(rows.every(r => r.threat.harm !== 'swarm'));
});
