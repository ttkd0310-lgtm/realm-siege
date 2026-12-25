// The rage houses: filled by the slain of the night, let loose on the ground before one side.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findActor } from '../shared/actor-catalog.ts';
import type { FactionId } from '../shared/actor-types.ts';
import { sidePoint } from '../shared/castle-layout.ts';
import type { Side } from '../shared/game-constants.ts';
import { DEPTH, frontAt, FURY_BLOWS, SWEEP, thirdOf, WIND_UP, WRATH_BOSS, WRATH_MAX, WRATH_SECONDS, WRATH_TOUGH, WRATHS } from '../shared/wrath.ts';
import { kill } from '../server/sim/damage.ts';
import { Match } from '../server/sim/match.ts';
import { ST, type Entity } from '../server/sim/sim-types.ts';

function stage(faction: FactionId) {
  const m = new Match(3), w = m.world;
  m.addPlayer('A', faction);
  m.start();
  w.players[0].gold = 5000;
  assert.equal(m.command(0, { t: 'build', kind: WRATHS[faction].kind, x: 14, z: 14, rot: 0 }), null);
  m.director.tick = () => undefined;
  Object.defineProperty(m.director, 'finished', { value: false });
  m.command(0, { t: 'skipDay' });
  m.step();
  // Keep the ranged heroes from independently killing the skeleton inside the courtyard.
  w.players[0].hero!.statusTime[ST.stun] = WRATH_SECONDS + 2;
  const put = (side: Side, t: number, out: number, kind = 'm_skeleton'): Entity => {
    const [x, z] = sidePoint(side, t, out), e = w.spawn(findActor(kind)!, -1, x, z);
    e.speed = 0;
    return e;
  };
  const run = (seconds: number) => { for (let i = 0; i < seconds * 20; i++) { m.step(); m.drainFx(); } };
  return { m, w, p: w.players[0], put, run };
}

test('the wave leaves the wall after the wind-up and runs to its full depth', () => {
  assert.equal(frontAt(WIND_UP - 0.1), 0);
  assert.equal(frontAt(WIND_UP + SWEEP), DEPTH);
  assert.deepEqual([thirdOf(0, -30), thirdOf(0, 0), thirdOf(0, 30), thirdOf(2, 30), thirdOf(3, 30), thirdOf(1, 30)], [0, 1, 2, 0, 0, 2]);
});

for (const faction of ['holy', 'ivory', 'fury', 'wild'] as const) {
  test(`${faction}: slays the common horde before one side, wounds the strong, spares the rest of the field`, () => {
    const { m, w, p, put, run } = stage(faction);
    const common = [-25, 0, 25].flatMap(t => [10, 40].map(out => put(1, t, out)));
    const other = put(3, 0, 20), inside = put(1, 0, -12), far = put(1, 0, 60);
    const tough = put(1, 5, 30), boss = put(1, -5, 30, 'm_pitlord');
    tough.strike = 'sappers';
    const hp = [tough.hp, boss.hp];
    p.wrath = WRATH_MAX;
    assert.equal(m.command(0, { t: 'wrath', side: 1 }), null);
    assert.ok(w.fx.some(e => e[0] === 'u' && e[1] === faction && e[2] === 1 && e[3] === p.id));
    run(1);
    assert.ok(common.every(e => e.alive), 'there is time to see it coming');
    run(WRATH_SECONDS);
    assert.ok(common.every(e => !e.alive));
    for (const e of [other, inside, far]) assert.equal(e.hp, e.maxHp, 'no damage outside the spell');
    assert.ok(Math.abs(tough.hp - hp[0] * (1 - WRATH_TOUGH[0])) < 60, 'half gone');
    assert.ok(boss.alive && boss.hp <= hp[1] * (1 - WRATH_BOSS[0]) + 1 && boss.hp > hp[1] * 0.7);
    assert.equal(p.wrath, 0, 'its own slain do not fill it again');
  });
}

test('the war god strikes left, middle and right in turn', () => {
  const { m, p, put, run } = stage('fury'), row = [-25, 0, 25].map(t => put(0, t, 20));
  p.wrath = WRATH_MAX;
  m.command(0, { t: 'wrath', side: 0 });
  run(FURY_BLOWS[0] + 0.5);
  assert.deepEqual(row.map(e => e.alive), [false, true, true]);
  run(1);
  assert.deepEqual(row.map(e => e.alive), [false, false, true]);
});

test('rage gathers from every kill of the night, only while the house stands', () => {
  const { m, w, p, put } = stage('wild');
  w.nightValue = put(0, 0, 40).def.gold * 10;
  assert.equal(p.wrath, 0);
  assert.match(m.command(0, { t: 'wrath', side: 0 })!, /Chưa đủ nộ/);
  kill(w, put(0, 0, 40), null);
  assert.ok(p.wrath > 5 && p.wrath < 20);
  const had = p.wrath, house = w.buildings[0];
  house.razedOn = w.night;
  kill(w, put(0, 0, 40), null);
  assert.equal(p.wrath, had);
  p.wrath = WRATH_MAX;
  assert.match(m.command(0, { t: 'wrath', side: 0 })!, /vừa bị phá/);
  assert.equal(m.view(0).players[0].wrathMax, WRATH_MAX);
  assert.equal(m.view(0).players[0].wrathBlocked, true);
  house.alive = false;
  m.step();
  assert.equal(p.wrath, 0);
  assert.equal(m.view(0).players[0].wrathMax, 0);
});
