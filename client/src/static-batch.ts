// Joins models that stand still, such as houses and walls, into one mesh with one ink
// line and one shadow, so a full courtyard costs three draw calls. The mesh is put
// together again only when something is built, moved, upgraded or torn down.
import { BufferAttribute, BufferGeometry, Group, Mesh, PerspectiveCamera, Vector3 } from 'three';
import type { Color } from 'three';
import { BODY, INK, SHADE } from './comic/comic-shading.ts';
import type { Part, Passes } from './comic/figure.ts';
import { LOD_LEVELS, pickLod } from './geometry-lod.ts';
import { lighterPending, staticLevels } from './model-bake.ts';

export interface Placed {
  /** Models with the same key must have the same parts. */
  key: string;
  make: () => Part[];
  x: number;
  y: number;
  z: number;
  /** Turn around the vertical, in radians. */
  turn: number;
}

/** Height in metres of the features that must stay readable: windows, doors, battlements. */
const FEATURE_HEIGHT = 6;

interface Joined { geo: BufferGeometry; /** What the body, ink and shadow passes draw: the same corners, fewer faces each. */ drawn: BufferGeometry[]; plain: Float32Array; starts: number[]; tints: string[]; rough: boolean }

export class StaticBatch {
  readonly root = new Group();
  private pieces: ReadonlyArray<Placed> = [];
  private signature = '';
  private levels: Array<Joined | null> = [];
  private level = 0;
  private wanted = 0;
  private meshes: Mesh[];
  private eye = new Vector3();

  /** `feature` is the height in metres of what must stay readable; a smaller one brings in the lighter copies sooner. */
  constructor(feature = FEATURE_HEIGHT) {
    const empty = new BufferGeometry();
    this.meshes = [BODY, INK, SHADE].map(material => new Mesh(empty, material));
    for (const mesh of this.meshes) {
      mesh.frustumCulled = false;
      mesh.visible = false;
    }
    // The view is read as it is drawn, so the detail level is one frame old at worst.
    this.meshes[0].onBeforeRender = (renderer, _scene, camera) => {
      this.eye.setFromMatrixPosition(camera.matrixWorld);
      this.root.worldToLocal(this.eye);
      let near = Infinity;
      for (const p of this.pieces) near = Math.min(near, Math.hypot(p.x - this.eye.x, p.y - this.eye.y, p.z - this.eye.z));
      const perMetre = (camera as PerspectiveCamera).projectionMatrix.elements[5] * renderer.domElement.height / 2 / Math.max(1, near);
      this.wanted = pickLod(feature * perMetre, this.wanted);
    };
    this.root.add(...this.meshes);
  }

  /** Shows exactly these models. Cheap to call every frame: nothing happens while they stay the same. */
  show(pieces: ReadonlyArray<Placed>): void {
    const signature = pieces.map(p => `${p.key}@${p.x},${p.y},${p.z},${p.turn}`).join('|');
    if (signature !== this.signature) {
      this.signature = signature;
      this.pieces = pieces;
      this.drop();
    }
    if (this.pieces.length === 0) return;
    this.level = Math.min(this.wanted, LOD_LEVELS - 1);
    let joined = this.levels[this.level];
    // Lighter copies are still being made: use full models for now, and put it together again once they are ready.
    if (!joined || (joined.rough && !lighterPending())) {
      if (joined) discard(joined);
      joined = this.levels[this.level] = this.join(this.level);
    }
    if (this.meshes[0].geometry !== joined.geo) this.meshes.forEach((mesh, i) => { mesh.geometry = joined.drawn[i]; });
  }

  /** Colours one piece, for damage. Parts that shine keep their own colour. */
  tint(piece: number, color: Color): void {
    const joined = this.levels[this.level];
    if (!joined) return;
    const step = (v: number): number => Math.round(v * 40) / 40, r = step(color.r), g = step(color.g), b = step(color.b), name = `${r},${g},${b}`;
    if ((joined.tints[piece] ?? '1,1,1') === name) return;
    joined.tints[piece] = name;
    const attr = joined.geo.attributes.color as BufferAttribute, data = attr.array as Float32Array, glow = joined.geo.attributes.glow;
    const from = joined.starts[piece], to = joined.starts[piece + 1];
    for (let i = from; i < to; i++) {
      const lit = glow.getX(i) > 0;
      data[i * 3] = joined.plain[i * 3] * (lit ? 1 : r);
      data[i * 3 + 1] = joined.plain[i * 3 + 1] * (lit ? 1 : g);
      data[i * 3 + 2] = joined.plain[i * 3 + 2] * (lit ? 1 : b);
    }
    attr.addUpdateRange(from * 3, (to - from) * 3);
    attr.needsUpdate = true;
  }

  private drop(): void {
    for (const joined of this.levels) if (joined) discard(joined);
    this.levels = [];
    for (const mesh of this.meshes) mesh.visible = this.pieces.length > 0;
  }

  private join(level: number): Joined {
    let rough = false;
    const sources = this.pieces.map(p => {
      const ready = staticLevels(p.key, p.make);
      if (ready.length <= level) rough = true;
      return ready[Math.min(level, ready.length - 1)];
    });
    let verts = 0, corners = 0;
    for (const g of sources) { verts += g.attributes.position.count; corners += g.index!.count; }
    const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3), color = new Float32Array(verts * 3), glow = new Float32Array(verts);
    const index = new Uint32Array(corners), starts: number[] = [];
    let v = 0;
    sources.forEach((g, k) => {
      const { x, y, z, turn } = this.pieces[k], cos = Math.cos(turn), sin = Math.sin(turn), n = g.attributes.position.count;
      const p = g.attributes.position.array, q = g.attributes.normal.array;
      for (let i = 0; i < n; i++) {
        const a = i * 3, o = (v + i) * 3;
        position[o] = p[a] * cos + p[a + 2] * sin + x; position[o + 1] = p[a + 1] + y; position[o + 2] = p[a + 2] * cos - p[a] * sin + z;
        normal[o] = q[a] * cos + q[a + 2] * sin; normal[o + 1] = q[a + 1]; normal[o + 2] = q[a + 2] * cos - q[a] * sin;
      }
      color.set(g.attributes.color.array, v * 3);
      glow.set(g.attributes.glow.array, v);
      starts.push(v);
      v += n;
    });
    starts.push(v);
    // Faces that throw a shadow come first, then those with only an ink line, then bare ones.
    let c = 0;
    const ends = [0, 1, 2].map(band => {
      sources.forEach((g, k) => {
        const { shade, ink } = g.userData.passes as Passes, from = g.index!.array, bounds = [0, shade, ink, from.length];
        for (let i = bounds[band]; i < bounds[band + 1]; i++) index[c++] = from[i] + starts[k];
      });
      return c;
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(position, 3));
    geo.setAttribute('normal', new BufferAttribute(normal, 3));
    geo.setAttribute('color', new BufferAttribute(color, 3));
    geo.setAttribute('glow', new BufferAttribute(glow, 1));
    geo.setIndex(new BufferAttribute(index, 1));
    const upTo = (count: number): BufferGeometry => {
      const part = new BufferGeometry();
      for (const [name, attribute] of Object.entries(geo.attributes)) part.setAttribute(name, attribute);
      part.setIndex(geo.index).setDrawRange(0, count);
      return part;
    };
    return { geo, drawn: [geo, upTo(ends[1]), upTo(ends[0])], plain: color.slice(), starts, tints: [], rough };
  }
}

function discard(joined: Joined): void {
  for (const geo of joined.drawn) geo.dispose();
}
