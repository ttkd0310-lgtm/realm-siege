// Joins the props of one place into a single body, ink line and shadow, and swaps in a lighter copy
// of the whole place while it is small on screen.
import { BufferGeometry, Group, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pickLod } from '../geometry-lod.ts';
import { lighterPending, staticLevels } from '../model-bake.ts';
import { BODY, INK, SHADE } from './comic-shading.ts';
import type { Figure } from './figure.ts';

export type Prop = [make: () => Figure, x: number, z: number, turn?: number, size?: number];

/** Height in metres of the features that must stay readable: doors, windows, wheels. */
const FEATURE_HEIGHT = 2.5;

const keys = new Map<() => Figure, string>();
/** Props made by the same function share one set of detail levels. */
function keyOf(make: () => Figure): string {
  let key = keys.get(make);
  if (!key) keys.set(make, key = `scenery:${keys.size}`);
  return key;
}

function join(props: ReadonlyArray<Prop>, level: number): BufferGeometry {
  return mergeGeometries(props.map(([make, x, z, turn = 0, size = 1]) => {
    const levels = staticLevels(keyOf(make), () => make().parts);
    return levels[Math.min(level, levels.length - 1)].clone().scale(size, size, size).rotateY(turn).translate(x, 0, z);
  }))!;
}

/** One place, standing at the origin of the returned group. */
export function assemble(props: ReadonlyArray<Prop>): Group {
  const levels: BufferGeometry[] = [join(props, 0)], eye = new Vector3();
  const root = new Group(), body = new Mesh(levels[0], BODY), meshes = [body, new Mesh(levels[0], INK), new Mesh(levels[0], SHADE)];
  meshes[2].frustumCulled = false;
  let level = 0;
  // The view is read as it is drawn, so the detail level is one frame old at worst.
  body.onBeforeRender = (renderer, _scene, camera) => {
    if (lighterPending()) return;
    root.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    let near = Infinity;
    for (const [, x, z] of props) near = Math.min(near, Math.hypot(x - eye.x, eye.y, z - eye.z));
    const perMetre = (camera as PerspectiveCamera).projectionMatrix.elements[5] * renderer.domElement.height / 2 / Math.max(1, near);
    level = pickLod(FEATURE_HEIGHT * perMetre, level);
    const geo = levels[level] ??= join(props, level);
    if (body.geometry !== geo) for (const mesh of meshes) mesh.geometry = geo;
  };
  return root.add(...meshes);
}
