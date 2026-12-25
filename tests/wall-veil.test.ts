import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hiddenBy } from '../client/src/wall-veil.ts';
import { CASTLE_HALF, WALL_HEIGHT } from '../shared/game-constants.ts';

const eye = { x: 0, y: 72, z: 78 };

test('a wall between the eye and a body hides it, near the wall only', () => {
  assert.ok(hiddenBy(5, 0, CASTLE_HALF - 2, eye) >= 0, 'just inside the south wall');
  assert.ok(hiddenBy(5, 0, -CASTLE_HALF - 2, eye) >= 0, 'just outside the north wall');
  assert.equal(hiddenBy(5, 0, 10, eye), -1, 'in the open yard');
  assert.equal(hiddenBy(5, 0, CASTLE_HALF + 4, eye), -1, 'in front of the south wall');
});

test('those on the wall and above it are never hidden', () => {
  assert.equal(hiddenBy(5, WALL_HEIGHT, CASTLE_HALF - 0.6, eye), -1);
  assert.equal(hiddenBy(5, WALL_HEIGHT + 2, -CASTLE_HALF - 3, eye), -1);
});
