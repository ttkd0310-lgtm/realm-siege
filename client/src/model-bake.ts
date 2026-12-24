// Turns models made of many small parts into one mesh each, plus the ink line and the
// shadow that go with it. Colour and glow move into vertex attributes so parts can share
// a mesh; moving joints survive as bones that each carry their parts rigidly.
import { BufferGeometry, Color, Group, Matrix4, Mesh, MeshLambertMaterial, Skeleton, SkinnedMesh, Sphere } from 'three';
import type { Bone, Material, Object3D } from 'three';
import { BODY, INK, SHADE } from './comic/comic-shading.ts';
import { fuse, STILL } from './comic/figure.ts';
import type { Part } from './comic/figure.ts';
import { block } from './comic/sculpt.ts';
import { lighterParts } from './geometry-lod.ts';

export interface ModelPart {
  geometry: BufferGeometry;
  /** Placement relative to the joint, or to the model root when static. */
  matrix: Matrix4;
  color: Color;
  /** Emissive strength; 0 for ordinary surfaces. */
  glow: number;
  /** Index into the bone list; 0 for static models. */
  bone: number;
}

const toParts = (parts: ReadonlyArray<ModelPart>): Part[] =>
  parts.map(p => ({ geo: p.geometry.clone().applyMatrix4(p.matrix), color: p.color, glow: p.glow, rig: STILL, bone: p.bone }));

const geometryCache = new Map<string, BufferGeometry>();
function cached(key: string, make: () => Part[], skinned: boolean): BufferGeometry {
  let g = geometryCache.get(key);
  if (!g) { g = fuse(make(), skinned ? 'skinned' : 'static'); geometryCache.set(key, g); }
  return g;
}

/** Tiny stand-ins for the baked materials, for building their shaders before a model needs them. */
export function shaderSamples(): Object3D {
  const part: ModelPart = { geometry: block(1, 1, 1), matrix: new Matrix4(), color: new Color(), glow: 0, bone: 0 };
  const root = new Group();
  root.add(comicMesh('sample:static', () => toParts([part])));
  return root;
}

/** One skinned mesh for a jointed model. Models with the same key must have the same parts and joints. */
export function bakeJointed(key: string, parts: ReadonlyArray<ModelPart>, joints: ReadonlyArray<Object3D>): SkinnedMesh {
  const geometry = cached(key, () => toParts(parts), true);
  const skeleton = new Skeleton(joints as Bone[], joints.map(() => new Matrix4()));
  const make = (material: Material): SkinnedMesh => {
    const mesh = new SkinnedMesh(geometry, material);
    // Parts are stored in joint space already, so every bone starts from the identity.
    mesh.bind(skeleton, new Matrix4());
    mesh.frustumCulled = false;
    // Without this three would walk every vertex on the CPU to find a sphere that culling never uses.
    mesh.boundingSphere = new Sphere();
    return mesh;
  };
  const body = make(BODY);
  body.add(make(INK), make(SHADE));
  return body;
}

/** The full geometry of a jointed model, with each part in the space of its joint. */
export function jointedGeometry(key: string, parts: ReadonlyArray<ModelPart>): BufferGeometry {
  return cached(key, () => toParts(parts), true);
}

/** Lighter copies of a jointed model, lightest last. Slow for big models, so do it before a battle. */
export function lighterJointed(parts: ReadonlyArray<ModelPart>): BufferGeometry[] {
  return lighterParts(toParts(parts)).map(p => fuse(p, 'skinned'));
}

const staticCache = new Map<string, BufferGeometry[]>();
const waiting: Array<() => void> = [];
/** Whether some static models still lack their lighter copies. */
export const lighterPending = (): boolean => waiting.length > 0;

/** Makes the lighter copies of one waiting model; call it once per frame. */
export function bakeNextLighter(): void {
  waiting.shift()?.();
}

/** The detail levels of a model that stands still, full first; the lighter ones follow within a few frames. */
export function staticLevels(key: string, make: () => Part[]): ReadonlyArray<BufferGeometry> {
  let levels = staticCache.get(key);
  if (!levels) {
    const made: BufferGeometry[] = levels = [cached(key, make, false)];
    staticCache.set(key, made);
    waiting.push(() => { for (const parts of lighterParts(make())) made.push(fuse(parts, 'static')); });
  }
  return levels;
}

/** One mesh with ink and shadow for sculpted parts that never move against each other. */
export function comicMesh(key: string, make: () => Part[]): Mesh {
  const geometry = cached(key, make, false), body = new Mesh(geometry, BODY), shade = new Mesh(geometry, SHADE);
  // The shadow reaches outside the body's own bounds.
  shade.frustumCulled = false;
  body.add(new Mesh(geometry, INK), shade);
  return body;
}

/** Same, for a model given as a tree of plain meshes. */
export function bakeStatic(key: string, root: Object3D): Mesh {
  root.updateMatrixWorld(true);
  const parts: ModelPart[] = [];
  root.traverse(o => {
    const mesh = o as Mesh<BufferGeometry, MeshLambertMaterial>;
    if (!mesh.isMesh) return;
    const m = mesh.material;
    parts.push({ geometry: mesh.geometry, matrix: mesh.matrixWorld.clone(), color: m.color.clone(), glow: m.emissive.getHex() ? m.emissiveIntensity : 0, bone: 0 });
  });
  return comicMesh(key, () => toParts(parts));
}
