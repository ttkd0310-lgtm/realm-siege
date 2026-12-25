// The "Nên làm" panel: its advice is always possible, and following it is enough to win on the
// first difficulty. Also the right to fight a lost night again.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FactionId } from '../shared/actor-types.ts';
import { nextSteps } from '../shared/advice.ts';
import { parseCommand } from '../shared/protocol.ts';
import { Match } from '../server/sim/match.ts';
import { followAdvice, pullTraps } from './advice-player.ts';

function solo(seed: number, faction: FactionId = 'holy'): Match {
  const m = new Match(seed);
  m.addPlayer('A', faction);
  m.start();
  return m;
}

test('the first morning starts with the two squads the gold is for', () => {
  const m = solo(1);
  assert.equal(nextSteps(m.view(0), 0)[0].id, 'squad');
  assert.deepEqual(followAdvice(m, 0), []);
  assert.deepEqual(m.world.buildings.map(b => b.unit?.cls).sort(), ['melee', 'ranged']);
  assert.equal(m.world.players[0].growth.points, 0);
});

for (const [i, faction] of (['holy', 'ivory', 'fury', 'wild'] as const).entries()) {
  test(`${faction}: advice is never refused, and following it wins all ten nights with the second tries of the first difficulty`, () => {
    const m = solo(40 + i, faction), w = m.world;
    let day = 0, tries = 0;
    for (let t = 0; t < 20 * 60 * 60 && (w.phase === 'day' || w.phase === 'night'); t++) {
      if (w.phase === 'day' && day !== w.night) {
        day = w.night;
        assert.deepEqual(followAdvice(m, 0), [], `night ${day}`);
        m.command(0, { t: 'skipDay' });
      }
      if (t % 10 === 0) pullTraps(m, 0);
      m.step();
      m.drainFx();
      if (m.retry()) { tries++; day = 0; }
    }
    assert.equal(w.phase, 'won', `reached night ${w.night} after ${tries} more tries`);
  });
}

test('the panel only says what waits and where: it carries no command and names no answer', () => {
  const m = solo(3), w = m.world;
  m.cheat(0, 3000, 5);
  const steps = nextSteps(m.view(0), 0);
  assert.ok(steps.length > 3);
  assert.equal(new Set(steps.map(s => s.title)).size, steps.length);
  for (const s of steps) {
    assert.ok(s.place && s.why && !('bot' in s), s.id);
    assert.doesNotMatch(s.title, /^(Dựng|Nâng|Học|Đặt|Mua|Dời|Chọn|Chuẩn bị|Ấp|Tung) /, s.title);
  }
  assert.equal(w.buildings.length, 0);
});

test('commands without details arrive as what they are', () => {
  for (const t of ['start', 'skipDay', 'retry', 'restart']) assert.deepEqual(parseCommand({ t }), { t });
});

test('a lost night can be fought again three times on the first difficulty, once on the second, never later', () => {
  for (const [level, times] of [[0, 3], [1, 1], [2, 0]]) {
    const m = solo(9), w = m.world;
    w.difficulty = level;
    assert.equal(m.retry(), false, 'nothing is lost yet');
    m.cheat(0, 900, 4);
    m.command(0, { t: 'build', kind: 'squad', unit: 'holy_hunter', x: 10, z: 10, rot: 0 });
    for (let n = 0; n < times; n++) {
      m.command(0, { t: 'skipDay' });
      for (let i = 0; i < 200; i++) { m.step(); m.drainFx(); }
      assert.ok(w.monstersAlive > 0);
      w.keepHp = 0;
      m.step();
      // Counted after that last step, in which a monster may still fall and pay.
      const p = w.players[0], before = [p.gold, p.techPoints, p.cardsDue, w.buildings.length];
      assert.equal(w.phase, 'lost');
      assert.equal(m.view(0).retries, times - n);
      assert.equal(m.retry(), true);
      assert.deepEqual([w.phase, w.night, w.keepHp, w.monstersAlive], ['day', 4, w.keepMax, 0]);
      assert.deepEqual([p.gold, p.techPoints, p.cardsDue, w.buildings.length], before, 'nothing gained, nothing lost');
      assert.ok(p.hero?.alive);
    }
    m.command(0, { t: 'skipDay' });
    m.step();
    w.keepHp = 0;
    m.step();
    assert.equal(m.retry(), false);
    assert.equal(w.phase, 'lost');
  }
});
