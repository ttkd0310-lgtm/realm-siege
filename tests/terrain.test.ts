import assert from 'node:assert/strict';
import test from 'node:test';
import { Ray, Raycaster, Vector3, Mesh } from 'three';
import { SPAWN_RADIUS } from '../shared/game-constants.ts';
import { LAIR_SPOTS, STONE_DISTANCE } from '../shared/wilds.ts';
import { landGeometry } from '../client/src/comic/landscape.ts';
import { makeRivers } from '../client/src/comic/riverland.ts';
import { CROSSING, groundY, pickTerrain, PONDS, REGIONS, SPAN, stream, surfaceY, WATER } from '../client/src/comic/terrain.ts';

test('the courtyard, gates, quest sites and settlements stay level, cliffs clear all four spawn zones', () => {
  for (let x = -41; x <= 41; x++) for (let z = -41; z <= 41; z++) assert.equal(surfaceY(x, z), 0);
  for (let a = 0; a < Math.PI * 2; a += 0.07) {
    for (const [x, z] of [...REGIONS, ...LAIR_SPOTS]) {
      assert.equal(groundY(x + 14 * Math.cos(a), z + 14 * Math.sin(a)), 0);
    }
    assert.equal(groundY(STONE_DISTANCE * Math.cos(a), STONE_DISTANCE * Math.sin(a)), 0);
  }
  for (const side of [-1, 1]) for (let u = SPAWN_RADIUS; u <= SPAWN_RADIUS + 14; u++) {
    for (let v = -48; v <= 48; v++) {
      assert.ok(groundY(side * u, v) < 7);
      assert.ok(groundY(v, side * u) < 7);
    }
  }
});

test('footing matches the actual triangles in both halves of each slope', () => {
  const geo = landGeometry(), p = geo.attributes.position, index = geo.index!;
  let peak = 0;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    const x = (p.getX(a) + p.getX(b) + p.getX(c)) / 3, z = (p.getZ(a) + p.getZ(b) + p.getZ(c)) / 3;
    const y = (p.getY(a) + p.getY(b) + p.getY(c)) / 3;
    assert.ok(Math.abs(y - groundY(x, z)) < 0.0001);
    peak = Math.max(peak, y);
  }
  assert.ok(peak > 18);
});

test('both streams reach their ponds and the walkable arches match the timber decks', () => {
  for (const [x, z] of PONDS) assert.equal(surfaceY(x, z), WATER);
  const { root } = makeRivers();
  root.updateMatrixWorld(true);
  const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  for (const side of [-1, 1]) {
    const zs = PONDS.filter(([x]) => Math.sign(x) === side).map(([, z]) => z);
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.25) {
      assert.ok(groundY(stream(side, z), z) < WATER);
    }
    let last = 0;
    for (let i = -SPAN; i <= SPAN; i += 0.25) {
      const x = side * CROSSING + i, y = surfaceY(x, 0);
      assert.ok(Math.abs(y - last) < 0.09);
      last = y;
      if (!Number.isInteger(i)) continue;
      down.ray.origin.set(x, 10, 0);
      const top = down.intersectObject(root)[0];
      assert.ok(Math.abs(top.point.y - y) < 0.025);
    }
  }
});

test('oblique clicks find the visible hillside, water or bridge before the old ground plane', () => {
  const ground = new Mesh(landGeometry());
  for (const [x, z] of [[0, 0], [25, 75], [CROSSING, 1.5], [-CROSSING, 0], [88, -70], [-90, 66]]) {
    const target = new Vector3(x, surfaceY(x, z), z);
    const origin = target.clone().add(new Vector3(0, 33, 13));
    const ray = new Ray(origin, target.clone().sub(origin).normalize());
    const hit = pickTerrain(ray, new Vector3());
    assert.ok(hit && hit.distanceTo(target) < 0.001);
  }
  const ray = new Raycaster(new Vector3(-66, 58, 0), new Vector3(0, -0.4, -1).normalize());
  const first = ray.intersectObject(ground)[0].point;
  const hit = pickTerrain(ray.ray, new Vector3());
  assert.ok(hit && first.distanceTo(hit) < 0.001);
  const low = new Raycaster(new Vector3(-67, 8, -68), new Vector3(0, 0.04, -1).normalize());
  const ridge = pickTerrain(low.ray, new Vector3());
  assert.ok(ridge && ridge.distanceTo(low.intersectObject(ground)[0].point) < 0.001);
  assert.equal(pickTerrain(new Ray(new Vector3(0, 40, 0), new Vector3(0, 1, 0)), new Vector3()), null);
});
