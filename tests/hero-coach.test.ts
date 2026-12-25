// What the coach counts as learned, and which sides the red signs name.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { threatsOf } from '../client/src/threat-signs.ts';
import { lessonOf } from '../client/src/ui/hero-coach.ts';

test('only real orders to the hero count as a lesson', () => {
  assert.equal(lessonOf({ t: 'steer', x: 0, z: 0 }), null);
  assert.equal(lessonOf({ t: 'steer', x: 1, z: 0 }), 'move');
  assert.equal(lessonOf({ t: 'hero', x: 1, z: 1, attack: false }), 'move');
  assert.equal(lessonOf({ t: 'wrath', side: 2 }), 'wrath');
  assert.equal(lessonOf({ t: 'focus', id: 3 }), 'fight');
  assert.equal(lessonOf({ t: 'cast', id: 7, slot: 0, x: 0, z: 0 }), null);
  assert.equal(lessonOf({ t: 'cast', id: -1, slot: 0, x: 0, z: 0 }), 'skill');
});

test('monsters are counted by side and the nearest one marks the spot', () => {
  const t = threatsOf([{ x: -60, z: 5 }, { x: -35, z: 2 }, { x: 0, z: 40 }, { x: 0, z: -150 }]);
  assert.deepEqual(t, [{ side: 2, count: 1, x: 0, z: 40 }, { side: 3, count: 2, x: -35, z: 2 }]);
});
