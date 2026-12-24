// The dawn report: stars, harvest and best squad of the night that just ended.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import { BASE_REROLLS } from '../shared/game-constants.ts';
import { damageStructure, kill } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';

function fight() {
  const m = new Match(5), w = m.world;
  m.addPlayer('A', 'holy');
  m.addPlayer('B', 'wild');
  m.start();
  m.command(0, { t: 'build', kind: 'squad', unit: 'holy_hunter', x: 10, z: 10, rot: 0 });
  m.director.tick = () => undefined;
  let over = false;
  Object.defineProperty(m.director, 'finished', { get: () => over });
  for (const id of [0, 1]) m.command(id, { t: 'skipDay' });
  m.step();
  assert.equal(w.phase, 'night');
  const slay = (by: typeof w.entities[number]) => kill(w, w.spawn(findActor('m_skeleton')!, -1, 0, 100), by);
  const end = () => { over = true; w.monstersAlive = 0; m.step(); assert.equal(w.phase, 'day'); over = false; return m.view(0).report!; };
  return { m, w, slay, end };
}

test('a night without mistakes gives three stars and an extra reroll', () => {
  const { w, slay, end } = fight();
  const [a, b] = w.players, gold = a.gold;
  const archer = w.entities.find(e => e.alive && e.home?.unit?.id === 'holy_hunter')!;
  slay(a.hero!); slay(archer); slay(archer); slay(b.hero!);
  const report = end();
  assert.equal(report.night, 1);
  const [mine, theirs] = report.players;
  assert.deepEqual(mine.stars, [true, true, true]);
  assert.deepEqual([mine.kills, mine.heroKills, theirs.kills], [3, 1, 1]);
  assert.deepEqual(mine.best, { unit: 'holy_hunter', kills: 2 });
  assert.equal(theirs.best, null);
  assert.equal(mine.gold, Math.round(a.gold - gold));
  assert.equal(a.rerolls, BASE_REROLLS + 1);
  assert.equal(a.stars, 3);
});

test('a hurt keep, a broken wall and a fallen hero each cost a star, the last one only its player', () => {
  const { w, end } = fight();
  w.keepHp -= 10;
  damageStructure(w, 0, 1e6, null);
  kill(w, w.players[1].hero!, null);
  const [mine, theirs] = end().players;
  assert.deepEqual(mine.stars, [false, false, true]);
  assert.deepEqual(theirs.stars, [false, false, false]);
  assert.equal(w.players[0].rerolls, BASE_REROLLS);
});
