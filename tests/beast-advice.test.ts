// The advice must lead every faction to a beast by the middle of the match, and gold must not pile up.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FactionId } from '../shared/actor-types.ts';
import { nextSteps } from '../shared/advice.ts';
import { Match } from '../server/sim/match.ts';
import { followAdvice, pullTraps } from './advice-player.ts';

for (const faction of ['holy', 'ivory', 'fury', 'wild'] as FactionId[]) {
  test(`${faction}: a player who follows the advice owns a beast by night 6 and spends the gold`, () => {
    const m = new Match(93), w = m.world;
    m.addPlayer('A', faction);
    m.start();
    let done = 0, owned = false;
    for (let i = 0; i < 20 * 60 * 30 && w.phase !== 'lost' && done < 7; i++) {
      if (w.phase === 'day') {
        if (done < w.night) { done = w.night; followAdvice(m, 0); }
        if (done < 7) m.command(0, { t: 'skipDay' });
      }
      if (i % 10 === 0) pullTraps(m, 0);
      m.step();
      m.drainFx();
      // A bad night may take it away again.
      owned ||= w.buildings.some(b => b.alive && b.unit?.cls === 'giant');
    }
    assert.equal(done, 7);
    assert.ok(owned);
    assert.ok(w.players[0].gold < 400, `${w.players[0].gold} gold left`);
    if (w.buildings.some(b => b.alive && b.unit?.cls === 'giant')) assert.ok(!nextSteps(m.view(0), 0).some(a => a.id === 'save' ));
  });
}