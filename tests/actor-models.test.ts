import assert from 'node:assert/strict';
import test from 'node:test';
import type { BufferGeometry } from 'three';
import { ACTORS } from '../shared/actor-catalog.ts';
import { rankGear, TROOP_IDS, troopGeometry } from '../client/src/comic/troop-catalog.ts';
import { isBaseJob } from '../shared/squad-build.ts';
import { BEAST_STAGES } from '../shared/ages.ts';
import { CREATURE_IDS, spawnCreature } from '../client/src/creatures/creature-renderer.ts';
import { lighterCrowd } from '../client/src/comic/figure.ts';
import { lighterJointed } from '../client/src/model-bake.ts';
import { LOD_LEVELS } from '../client/src/geometry-lod.ts';

function checkMesh(geo: BufferGeometry, id: string): void {
  const vertices = geo.attributes.position.count;
  assert.ok(vertices && geo.index?.count && geo.index.count % 3 === 0, id);
  assert.ok(geo.index.array.every(n => n < vertices), id);
  for (const [key, attr] of Object.entries(geo.attributes)) {
    assert.equal(attr.count, vertices, id + '/' + key);
    assert.ok(attr.array.every(Number.isFinite), id + '/' + key);
  }
}

test('every actor has exactly one model and valid geometry at all zoom levels', () => {
  assert.deepEqual([...TROOP_IDS, ...CREATURE_IDS].sort(), ACTORS.map(a => a.id).sort());
  for (const def of ACTORS) {
    const models: BufferGeometry[] = [];
    if (CREATURE_IDS.includes(def.id)) {
      let count = 0;
      for (let stage = 0; stage < (def.cls === 'giant' ? BEAST_STAGES.length : 1); stage++) {
        const { rig, mesh } = spawnCreature(def, stage);
        assert.ok(mesh.geometry.index!.count > count, def.id);
        count = mesh.geometry.index!.count;
        const levels = [mesh.geometry, ...lighterJointed(rig.parts)];
        assert.equal(levels.length, LOD_LEVELS);
        for (const geo of levels) {
          checkMesh(geo, def.id);
          assert.ok(geo.attributes.skinIndex.array.every(n => n < rig.joints.length), def.id);
        }
        for (const beat of [-1, 0, 1]) {
          for (const animate of rig.animators) animate({ time: 2, moving: true, attacking: true, airborne: def.flying, beat, weight: 1 });
          rig.root.updateMatrixWorld(true);
          assert.ok(rig.joints.every(j => j.matrixWorld.elements.every(Number.isFinite)), def.id);
        }
      }
      continue;
    } else {
      const full = troopGeometry(def);
      models.push(full, ...lighterCrowd(full));
      for (const geo of models) {
        assert.equal(geo.attributes.rig.itemSize, 4, def.id);
        if (def.cls === 'hero') {
          const { position, glow } = geo.attributes;
          const sectors = new Set<number>();
          for (let i = 0; i < position.count; i++) {
            if (glow.getX(i) < 1 || position.getY(i) > 0.12) continue;
            const angle = Math.atan2(position.getZ(i), position.getX(i));
            sectors.add((Math.round(angle * 12 / Math.PI) + 24) % 24);
          }
          assert.equal(sectors.size, 24, def.id);
        }
      }
    }
    assert.equal(models.length, LOD_LEVELS, def.id);
    for (const geo of models) checkMesh(geo, def.id);
  }
});

test('promotions and elite traits add equipment without modifying the shared base or heroes', () => {
  for (const def of ACTORS) {
    if (!TROOP_IDS.includes(def.id)) continue;
    const base = troopGeometry(def), original = base.index!.count;
    const fighter = ['normal', 'climber', 'leaper'].includes(def.behavior) && def.hp < 1000;
    const school = ['melee', 'ranged', 'mage'].includes(def.cls) && !isBaseJob(def);
    let count = 0;
    for (let rank = 0; rank <= 4; rank++) {
      const extra = rankGear(def, rank);
      const expected = def.cls === 'monster' ? fighter && rank > 0 : school && (rank === 2 || rank === 3);
      assert.equal(!!extra, expected, def.id + '/' + rank);
      if (!extra) continue;
      assert.equal(rankGear(def, rank), extra);
      assert.ok(extra.index!.count > count, def.id);
      count = extra.index!.count;
      const levels = [extra, ...lighterCrowd(extra)];
      assert.equal(levels.length, LOD_LEVELS, def.id);
      for (const geo of levels) checkMesh(geo, def.id);
    }
    assert.equal(troopGeometry(def), base);
    assert.equal(base.index!.count, original);
  }
});
