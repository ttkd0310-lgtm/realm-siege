import assert from 'node:assert/strict';
import test from 'node:test';
import { ACTORS } from '../shared/actor-catalog.ts';
import { lighterCrowd } from '../client/src/comic/figure.ts';
import { RESERVE, type ReserveModel } from '../client/src/comic/reserve/catalog.ts';
import { LOD_LEVELS } from '../client/src/geometry-lod.ts';

test('reserve entries are distinct and do not change the live roster', () => {
  assert.equal(new Set(RESERVE.map(m => m.id)).size, 50);
  assert.equal(new Set(RESERVE.map(m => m.name)).size, 50);
  const active = new Set(ACTORS.map(a => a.id));
  assert.ok(RESERVE.every(m => !active.has(m.id)));
  for (const [kind, n] of Object.entries({ monster: 20, soldier: 16, hero: 8, boss: 6 })) {
    assert.equal(RESERVE.filter(m => m.kind === kind).length, n);
  }
});

test('higher tiers add modeled detail in every lineage, including mounted troops and heroes', () => {
  const lines = new Map<string, ReserveModel[]>();
  for (const m of RESERVE) {
    const key = m.family + (m.kind === 'hero' ? '-hero' : '');
    if (!lines.has(key)) lines.set(key, []);
    lines.get(key)!.push(m);
  }
  for (const line of lines.values()) {
    let parts = 0, faces = 0, tier = 0;
    for (const m of line.sort((a, b) => a.tier - b.tier)) {
      const f = m.make(), n = f.bake().index!.count / 3;
      assert.ok(m.tier > tier && f.parts.length > parts && n > faces, m.id);
      if (m.kind === 'hero') assert.ok(f.parts.some(p => p.keepDetail && p.glow >= 1), m.id);
      tier = m.tier;
      parts = f.parts.length;
      faces = n;
    }
  }
});

test('reserve meshes work with crowd animation and all three camera detail levels', () => {
  for (const m of RESERVE) {
    const g = m.make().bake();
    g.computeBoundingBox();
    const bottom = g.boundingBox!.min.y;
    assert.ok(bottom >= -0.02 && bottom < (m.family === 'moth' ? 0.5 : 0.02), m.id);
    const levels = [g, ...lighterCrowd(g)];
    assert.equal(levels.length, LOD_LEVELS, m.id);
    for (const geo of levels) {
      const n = geo.attributes.position.count;
      assert.ok(n > 0 && geo.index?.count && geo.index.count % 3 === 0, m.id);
      assert.ok(geo.index.array.every(i => i < n), m.id);
      for (const [attr, width] of Object.entries({ position: 3, color: 3, normal: 3, glow: 1, rig: 4 })) {
        const data = geo.attributes[attr];
        assert.equal(data.count, n, m.id);
        assert.equal(data.itemSize, width, m.id);
        assert.ok(data.array.every(Number.isFinite), m.id);
      }
      assert.ok(geo.attributes.rig.array.some((v, i) => i % 4 >= 2 && v !== 0), m.id);
    }
  }
});
