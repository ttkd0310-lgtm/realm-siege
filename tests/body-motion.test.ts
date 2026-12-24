import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actorById } from '../shared/actor-catalog.ts';
import { carriage, collectFallen, eachFallen, remember, tickBodies } from '../client/src/body-motion.ts';
import type { EntityTrack } from '../client/src/game-state.ts';

const at = (id: number, x: number, hp = 200): EntityTrack => ({ cur: { id, hp }, x, z: 0 }) as unknown as EntityTrack;
const runner = actorById('m_skeleton'), knight = actorById('holy_guard');

test('steps follow the ground covered, not the clock', () => {
  tickBodies(0.1);
  const start = carriage(at(1, 0), runner, 1, true, 0.1).step;
  tickBodies(0.1);
  const waited = carriage(at(1, 0), runner, 1, true, 0.1).step;
  tickBodies(0.1);
  const walked = carriage(at(1, 0.5), runner, 1, true, 0.1).step;
  assert.equal(waited, start);
  assert.ok(walked > waited);
});

test('a wound jolts the body and the jolt dies away', () => {
  tickBodies(0.02);
  carriage(at(2, 0), knight, 1, false, 0.02);
  tickBodies(1);
  carriage(at(2, 0, 150), knight, 1, false, 1);
  tickBodies(0.05);
  assert.ok(carriage(at(2, 0, 150), knight, 1, false, 0.05).flinch > 0.3);
  tickBodies(1);
  assert.equal(carriage(at(2, 0, 150), knight, 1, false, 1).flinch, 0);
});

test('the dead come to rest on the ground they stood over, high or low', () => {
  for (const [id, y, floor] of [[10, 5, 5], [11, 9, 2], [12, -1, -1]] as const) {
    tickBodies(0.02);
    carriage(at(id, 0), knight, 1, false, 0.02);
    remember(id, 0, y, 0, 0, 1, 0, floor, false, 2);
    tickBodies(0.02);
    collectFallen(true, () => {});
    tickBodies(1.3);
    const lying: number[] = [];
    eachFallen((f, pose) => { if (f.id === id) { lying.push(pose.y); assert.equal(f.look.rank, 2); } });
    assert.equal(lying.length, 1);
    assert.ok(Math.abs(lying[0] - floor) < 0.35, `rests at ${lying[0]} over ground at ${floor}`);
    tickBodies(10);
    eachFallen(() => {});
  }
});

test('by day nobody falls: sold squads simply leave', () => {
  tickBodies(0.02);
  carriage(at(20, 0), knight, 1, false, 0.02);
  tickBodies(0.02);
  let began = 0;
  collectFallen(false, () => began++);
  assert.equal(began, 0);
});
