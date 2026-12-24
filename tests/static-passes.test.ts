import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keepTower, wallPiece } from '../client/src/comic/castle-models.ts';
import { fuse, STONE, type Figure, type Passes } from '../client/src/comic/figure.ts';
import { lighterParts } from '../client/src/geometry-lod.ts';

const faces = (fig: Figure, skip: (laid: number) => boolean): number => fig.parts
  .filter(p => !skip(p.laid ?? 0)).reduce((n, p) => n + (p.geo.index?.count ?? p.geo.attributes.position.count), 0);

for (const [name, make] of [['wall', () => wallPiece(8, 2, false)], ['keep', keepTower]] as const) {
  test(`stones of the ${name} are drawn once, tiles get an ink line, and only the core throws a shadow`, () => {
    const fig = make(), geo = fuse(fig.parts, 'static'), passes = geo.userData.passes as Passes;
    assert.equal(passes.shade, faces(fig, laid => laid > 0));
    assert.equal(passes.ink, faces(fig, laid => laid === STONE));
    assert.ok(passes.shade < geo.index!.count && passes.ink < geo.index!.count);
    for (const lighter of lighterParts(fig.parts)) {
      const light = fuse(lighter, 'static');
      assert.ok((light.userData.passes as Passes).shade > 0);
      assert.ok(light.index!.count < geo.index!.count * 0.4);
    }
  });
}
