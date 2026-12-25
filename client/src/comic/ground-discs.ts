// Flat marks that lie on the ground wherever it rises or falls.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshBasicMaterial } from 'three';
import { followTerrain } from './terrain.ts';

/** Flat ground marks: a disc of quads, drawn as far as the hero has come. */
export function disc(from: number, to: number): BufferGeometry {
  const points: number[] = [], index: number[] = [], n = 48;
  for (let i = 0; i <= n; i++) {
    const a = -(i / n) * Math.PI * 2 + Math.PI;
    for (const r of [from, (from + to) / 2, to]) points.push(Math.sin(a) * r, 0, Math.cos(a) * r);
    if (i < n) for (const j of [0, 1]) { const k = i * 3 + j; index.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); }
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)).setIndex(index);
}
export function flat(color: number, opacity: number): MeshBasicMaterial {
  const mat = new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: DoubleSide });
  followTerrain(mat);
  return mat;
}
