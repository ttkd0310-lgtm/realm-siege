// Collects sculpted parts and fuses them into one geometry for an instanced crowd.
import { BufferAttribute, BufferGeometry, Color } from 'three';
import { lighterParts } from '../geometry-lod.ts';

/** Pivot height, pivot depth, walk swing and strike swing of a part; see comic-shading.ts. */
export type Rig = [pivotY: number, pivotZ: number, walk: number, strike: number];
export const STILL: Rig = [0, 0, 0, 0];
/** A wing that beats around a hinge at the given height. */
export const flap = (hingeY: number, reach: number): Rig => [hingeY, 0, reach, 10];

/** Pieces laid on a surface that throws their shadow for them: tiles still draw their ink line, stones do not. */
export const TILE = 1, STONE = 2;

export interface Part {
  geo: BufferGeometry; color: Color; glow: number; rig: Rig; bone: number; keepDetail?: boolean; /** Left out of the lighter copies. */ near?: boolean; finish?: 'gold' | 'cloth' | 'steel';
  /** For stones and tiles laid on a surface. From afar they lie flush with it and carry no ink of their own. */
  flush?: Flush;
  laid?: typeof TILE | typeof STONE;
}
/** The way a surface looks at a point on it. */
export type Flush = (x: number, y: number, z: number) => [number, number, number];

export class Figure {
  readonly parts: Part[] = [];

  /** Adds a small thing that only the full model shows, such as claws or single locks of fur. */
  fine(geo: BufferGeometry, color: number, rig: Rig = STILL, glow = 0): this {
    this.add(geo, color, rig, glow);
    this.parts[this.parts.length - 1].near = true;
    return this;
  }

  /** `glow` above 0 makes the part shine by itself: eyes, orbs, runes. */
  add(geo: BufferGeometry, color: number, rig: Rig = STILL, glow = 0, flush?: Flush, laid?: Part['laid']): this {
    this.parts.push({ geo, color: new Color(color), glow, rig, bone: 0, flush, laid });
    return this;
  }

  bake(): BufferGeometry {
    const geo = fuse(this.parts, 'crowd');
    figures.set(geo, this.parts);
    return geo;
  }
}

/** The parts behind each crowd model, until its lighter copies have been made. */
const figures = new WeakMap<BufferGeometry, Part[]>();
/** Lighter copies of a baked crowd model, for bodies that are small on screen. */
export function lighterCrowd(geo: BufferGeometry): BufferGeometry[] {
  const parts = figures.get(geo)?.filter(p => !p.near);
  figures.delete(geo);
  if (!parts) return [];
  // Thin emblems can disappear entirely when their edges collapse.
  const fixed = parts.filter(p => p.keepDetail);
  const reduced = lighterParts(fixed.length ? parts.filter(p => !p.keepDetail) : parts);
  return reduced.map(p => fuse(fixed.length ? p.concat(fixed) : p, 'crowd'));
}

/** Darkens the underside and the foot of a body a little, as if painted in. */
function shadeTone(y: number, ny: number, height: number): number {
  const foot = Math.min(1, 0.72 + 0.28 * Math.min(1, Math.max(0, y) / (height * 0.45)));
  return foot * (ny < -0.3 ? 0.86 : 1);
}

/** How many indices of a still model throw a shadow, and how many draw an ink line; the rest of them come after. */
export interface Passes { shade: number; ink: number }

export function fuse(given: ReadonlyArray<Part>, kind: 'crowd' | 'skinned' | 'static'): BufferGeometry {
  const parts = [...given].sort((a, b) => (a.laid ?? 0) - (b.laid ?? 0)), passes: Passes = { shade: 0, ink: 0 };
  let verts = 0, tris = 0, height = 0.1;
  for (const { geo } of parts) {
    verts += geo.attributes.position.count;
    tris += geo.index ? geo.index.count : geo.attributes.position.count;
    if (kind !== 'skinned') { geo.computeBoundingBox(); height = Math.max(height, geo.boundingBox!.max.y); }
  }
  const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3), color = new Float32Array(verts * 3);
  const glow = new Float32Array(verts), index = verts > 65535 ? new Uint32Array(tris) : new Uint16Array(tris);
  const rig = new Float32Array(kind === 'crowd' ? verts * 4 : 0);
  const skinIndex = new Uint16Array(kind === 'skinned' ? verts * 4 : 0), skinWeight = new Float32Array(kind === 'skinned' ? verts * 4 : 0);
  let v = 0, t = 0;
  for (const part of parts) {
    const p = part.geo.attributes.position, n = part.geo.attributes.normal, src = part.geo.index;
    const box = part.finish ? part.geo.boundingBox : null;
    const span = box ? Math.max(0.001, box.max.y - box.min.y) : 1;
    for (let i = 0; i < p.count; i++) {
      const k = v + i;
      position.set([p.getX(i), p.getY(i), p.getZ(i)], k * 3);
      normal.set([n.getX(i), n.getY(i), n.getZ(i)], k * 3);
      const tone = part.glow > 0 || kind === 'skinned' ? 1 : shadeTone(p.getY(i), n.getY(i), height);
      color.set([part.color.r * tone, part.color.g * tone, part.color.b * tone], k * 3);
      // Bake the painted shadow and metal glint into the existing colour buffer at each LOD.
      if (box) {
        const rise = (p.getY(i) - box.min.y) / span;
        const light = n.getY(i) * 0.74 - n.getX(i) * 0.46 + n.getZ(i) * 0.46;
        const bright = part.finish === 'cloth' ? 0 : Math.max(0, light - 0.68) * 1.55;
        const warm = part.finish === 'gold';
        color[k * 3] = color[k * 3] * (0.61 + rise * 0.56) + bright;
        color[k * 3 + 1] = color[k * 3 + 1] * ((warm ? 0.32 : 0.55) + rise * (warm ? 1 : 0.66)) + bright * 0.93;
        color[k * 3 + 2] = color[k * 3 + 2] * (0.82 + rise * 0.4) + bright * (warm ? 0.5 : 1) + 0.019 * (1 - rise);
      }
      glow[k] = part.glow;
      if (kind === 'crowd') rig.set(part.rig, k * 4);
      if (kind === 'skinned') { skinIndex[k * 4] = part.bone; skinWeight[k * 4] = 1; }
    }
    const count = src ? src.count : p.count;
    for (let i = 0; i < count; i++) index[t++] = v + (src ? src.getX(i) : i);
    v += p.count;
    if (!part.laid) passes.shade = t;
    if (part.laid !== STONE) passes.ink = t;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(position, 3));
  out.setAttribute('normal', new BufferAttribute(normal, 3));
  out.setAttribute('color', new BufferAttribute(color, 3));
  out.setAttribute('glow', new BufferAttribute(glow, 1));
  if (kind === 'crowd') out.setAttribute('rig', new BufferAttribute(rig, 4));
  if (kind === 'skinned') {
    out.setAttribute('skinIndex', new BufferAttribute(skinIndex, 4));
    out.setAttribute('skinWeight', new BufferAttribute(skinWeight, 4));
  }
  out.setIndex(new BufferAttribute(index, 1));
  if (kind === 'static') out.userData.passes = passes;
  return out;
}
