import assert from 'node:assert/strict';
import test from 'node:test';
import { lighterCrowd } from '../client/src/comic/figure.ts';
import { troopGeometry } from '../client/src/comic/troop-catalog.ts';
import { LOD_LEVELS } from '../client/src/geometry-lod.ts';

test('Holy commander keeps its walk, sword swing and complete halo at every zoom', () => {
  const full = troopGeometry({ id: 'holy_hero', shape: 'soldier', color: 0xffd700 });
  const levels = [full, ...lighterCrowd(full)];
  assert.equal(levels.length, LOD_LEVELS);
  let triangles = Infinity;
  for (const geo of levels) {
    assert.ok(geo.index && geo.index.count / 3 < triangles);
    triangles = geo.index.count / 3;
    const { position, rig, glow } = geo.attributes;
    const sectors = new Set<number>();
    let left = false, right = false, sword = false;
    for (let i = 0; i < position.count; i++) {
      left ||= rig.getZ(i) < -0.5;
      right ||= rig.getZ(i) > 0.5;
      sword ||= rig.getW(i) === 1 && position.getY(i) > 2;
      if (position.getY(i) < 0.12 && glow.getX(i) > 1) {
        const angle = Math.atan2(position.getZ(i), position.getX(i));
        sectors.add((Math.round(angle * 12 / Math.PI) + 24) % 24);
      }
    }
    assert.ok(left && right && sword);
    assert.equal(sectors.size, 24);
  }
});
