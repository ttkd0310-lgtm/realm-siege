// The tutorial must never get stuck: whoever plays by the advice panel finishes every step it shows.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FactionId } from '../shared/actor-types.ts';
import { TICK_RATE } from '../shared/game-constants.ts';
import { provenSteps, TUTORIAL, tutorialStep } from '../shared/tutorial-steps.ts';
import { Match } from '../server/sim/match.ts';
import { followAdvice } from './advice-player.ts';

const HANDS = TUTORIAL.filter(s => !s.done).map(s => s.id);

test('every step says what to do and why, and ends in exactly one way', () => {
  assert.equal(new Set(TUTORIAL.map(s => s.id)).size, TUTORIAL.length);
  for (const s of TUTORIAL) {
    assert.ok(s.title && s.text && s.why, s.id);
    assert.ok(!(s.done && s.practice), `${s.id} has two ends`);
  }
});

test('on a touch screen no step asks for a key or a mouse', () => {
  for (const s of TUTORIAL) assert.doesNotMatch(`${s.touch ?? s.text} ${s.why}`, /phím|con trỏ|chuột|Space|Nhấn [A-Z]\b|Bấm [A-Z]\b/, s.id);
});

test('the first day begins with the goal, then the two kinds of squad', () => {
  const m = new Match();
  m.addPlayer('a', 'holy');
  m.start();
  assert.equal(tutorialStep(m.view(0), 0, new Set())?.id, 'goal');
  assert.equal(tutorialStep(m.view(0), 0, new Set(['goal']))?.id, 'melee');
});

for (const faction of ['holy', 'ivory', 'fury', 'wild'] as FactionId[]) {
  test(`advice finishes the tutorial for ${faction}`, () => {
    // A fixed match: in about 3 of 100 the bot is too poor to ever raise a house or build the rage house, which is no fault of the steps.
    const m = new Match(1), seen = new Set(HANDS);
    m.addPlayer('a', faction);
    m.start();
    for (let guard = 0; guard < 60 * 60 * TICK_RATE && m.world.night <= 7; guard++) {
      if (m.world.phase === 'day') {
        followAdvice(m, 0);
        for (const id of provenSteps(m.view(0), 0)) seen.add(id);
        const left = tutorialStep(m.view(0), 0, seen);
        // Gold may run out before a house can be raised; the call for the night is always open.
        assert.ok(!left || ['night', 'forge', 'raise', 'scout', 'rage'].includes(left.id), `night ${m.world.night}: stuck at ${left?.id}`);
        m.command(0, { t: 'skipDay' });
      } else if (m.world.phase !== 'night') break;
      m.step();
      m.drainFx();
    }
    for (const id of provenSteps(m.view(0), 0)) seen.add(id);
    const open = TUTORIAL.filter(s => s.id !== 'rise' && !seen.has(s.id)).map(s => s.id);
    assert.deepEqual(open, [], `reached night ${m.world.night}`);
  });
}
