import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Mesh } from 'three';
import { AGES } from '../shared/ages.ts';
import { gateIdOf } from '../shared/castle-layout.ts';
import { CASTLE_HALF, ROAD_WIDTH } from '../shared/game-constants.ts';
import { LAIR_SPOTS, STONE_DISTANCE, STONE_REACH } from '../shared/wilds.ts';
import { gatePost } from '../client/src/comic/courtyard.ts';
import { groveLayout } from '../client/src/comic/living-world.ts';
import { BreachHistory } from '../client/src/comic/siege-marks.ts';
import { makeScenery } from '../client/src/comic/war-scenery.ts';
import { makeLair, makeSongStone } from '../client/src/comic/wild-models.ts';

test('each grove is repeatable and clears the approaches, stone ring and both caves', () => {
  const groups = groveLayout();
  assert.deepEqual(groups, groveLayout());
  assert.equal(groups.length, 4);
  for (const trees of groups) {
    assert.ok(trees.length > 0);
    for (const { x, z, size } of trees) {
      const r = 3.8 * size;
      assert.ok(Math.max(Math.abs(x), Math.abs(z)) - r > CASTLE_HALF);
      assert.ok(Math.min(Math.abs(x), Math.abs(z)) - r > ROAD_WIDTH / 2);
      assert.ok(Math.abs(Math.hypot(x, z) - STONE_DISTANCE) - r > STONE_REACH);
      for (const [u, v] of LAIR_SPOTS) assert.ok(Math.hypot(x - u, z - v) - r >= 12);
    }
  }
});

test('wind moves the field and sails without replacing meshes or changing the map', () => {
  const scene = makeScenery(27.6);
  function pose(time: number, wind: number) {
    scene.wind(time, wind);
    scene.root.updateMatrixWorld(true);
    const transforms: number[][] = [];
    scene.root.traverse(o => {
      if (!(o instanceof Mesh)) return;
      transforms.push([...o.matrixWorld.elements]);
      assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    });
    return transforms;
  }
  const still = pose(0, 0), breeze = pose(2, 1);
  assert.equal(breeze.length, still.length);
  assert.notDeepEqual(breeze, still);
  assert.deepEqual(pose(5, 0), still);
  const box = new Box3().setFromObject(scene.root);
  assert.ok(box.min.x < -60 && box.max.x > 60 && box.min.z < -50 && box.max.z > 50);
});

test('gate posts grow with all five ages and cave lights go out when cleared', () => {
  let previous = 0;
  for (let age = 0; age < AGES.length; age++) {
    const geo = gatePost(age).bake();
    geo.computeBoundingBox();
    assert.ok(geo.boundingBox!.max.y > previous);
    previous = geo.boundingBox!.max.y;
  }
  const lair = makeLair();
  const lit = () => {
    let total = 0;
    lair.root.traverseVisible(o => {
      if (o instanceof Mesh && o.geometry.attributes.glow) {
        for (const v of o.geometry.attributes.glow.array) if (v > 1) total++;
      }
    });
    return total;
  };
  const on = lit();
  assert.ok(on > 0);
  lair.setCleared(true);
  assert.equal(lit(), 0);
  lair.setCleared(false);
  assert.equal(lit(), on);
  const stone = new Box3().setFromObject(makeSongStone());
  assert.ok(stone.max.x < STONE_REACH && stone.min.x > -STONE_REACH);
});

test('broken wall marks survive repairs but reset on a retry or new match', () => {
  const history = new BreachHistory(), id = gateIdOf(2);
  const hp: number[] = [];
  hp[id] = 0;
  assert.ok(history.update({ phase: 'night', night: 6, structureHp: hp }));
  assert.equal(history.burns[id], 6);
  assert.equal(history.update({ phase: 'night', night: 6, structureHp: hp }), false);
  hp[id] = 200;
  history.update({ phase: 'day', night: 7, structureHp: hp });
  assert.equal(history.burns[id], 6);
  history.update({ phase: 'lost', night: 7, structureHp: hp });
  history.update({ phase: 'day', night: 7, structureHp: hp });
  assert.equal(history.burns[id], 0);
  hp[id] = 0;
  history.update({ phase: 'night', night: 8, structureHp: hp });
  history.update({ phase: 'lobby', night: 1, structureHp: [] });
  assert.equal(history.burns[id], 0);
});
