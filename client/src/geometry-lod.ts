// Makes lighter copies of a sculpted model for bodies that are small on screen. Edges
// are collapsed in order of how little they change the surface (quadric error), across
// all parts at once, so flat and tiny places give way first and silhouettes last longest.
import { BufferAttribute, BufferGeometry } from 'three';
import type { Part } from './comic/figure.ts';

/**
 * How much of the full model each lighter level keeps, the smallest part (metres) it still shows, and the
 * angle (radians) above which its edges stay hard. The lightest is all smooth: shared corners cost the least.
 */
const LIGHTER = [{ keep: 0.35, detail: 0.05, crease: 1.5 }, { keep: 0.2, detail: 0.1, crease: Math.PI }];
export const LOD_LEVELS = LIGHTER.length + 1;

/** On-screen height in pixels below which each lighter level takes over. */
const LOD_PIXELS = [80, 34];
/** Keeps a body on its level until it is clearly past the border, so it does not flicker between two. */
const SLACK = 0.12;

/** Detail level (0 = full) for a body `pixels` tall that was drawn at `current` last frame. */
export function pickLod(pixels: number, current: number): number {
  let level = 0;
  for (let i = 0; i < LOD_PIXELS.length; i++) {
    if (pixels < LOD_PIXELS[i] * (current > i ? 1 + SLACK : 1 - SLACK)) level = i + 1;
  }
  return level;
}

const BORDER_WEIGHT = 0.4;
/** A collapse may not turn a face by more than about 75 degrees. */
const MIN_TURN = 0.25;
/** No part is worn down below this many faces; it would turn into a flat scrap. */
const MIN_FACES = 10;
/** How squarely a face of a laid stone must look outward (cosine) to be kept from afar. */
const OUTER = 0.5;

interface Candidate { cost: number; a: number; b: number; stamp: number; x: number; y: number; z: number }

/** Cheapest-first queue. */
class Heap {
  private items: Candidate[] = [];
  get size(): number { return this.items.length; }
  push(c: Candidate): void {
    const h = this.items;
    let i = h.push(c) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (h[p].cost <= c.cost) break;
      h[i] = h[p];
      i = p;
    }
    h[i] = c;
  }
  pop(): Candidate {
    const h = this.items, top = h[0], last = h.pop()!;
    if (h.length === 0) return top;
    let i = 0;
    for (;;) {
      let k = i * 2 + 1;
      if (k >= h.length) break;
      if (k + 1 < h.length && h[k + 1].cost < h[k].cost) k++;
      if (h[k].cost >= last.cost) break;
      h[i] = h[k];
      i = k;
    }
    h[i] = last;
    return top;
  }
}

/** The lighter copies of a model, lightest last. Parts keep their colour, glow, rig and bone. */
export function lighterParts(parts: ReadonlyArray<Part>): Part[][] {
  const mesh = new Welded(parts);
  const full = mesh.faces;
  return LIGHTER.map(({ keep, detail, crease }) => {
    mesh.dropSmall(detail);
    mesh.reduce(Math.round(full * keep));
    return mesh.parts(crease);
  });
}

class Welded {
  faces = 0;
  private source: ReadonlyArray<Part>;
  private corner: number[] = [];
  private partOf: number[] = [];
  private alive: Uint8Array;
  private facesOf: number[][] = [];
  private inPart: number[];
  private px: number[] = [];
  private py: number[] = [];
  private pz: number[] = [];
  /** One symmetric 4x4 quadric per vertex, stored as its ten distinct numbers. */
  private q: Float64Array;
  private stamp: Int32Array;
  private gone: Uint8Array;
  private heap = new Heap();
  private nx = 0;
  private ny = 0;
  private nz = 0;
  private area = 0;

  constructor(parts: ReadonlyArray<Part>) {
    this.source = parts;
    this.inPart = parts.map(() => 0);
    parts.forEach((part, k) => this.weld(part.geo, k));
    this.faces = this.partOf.length;
    this.alive = new Uint8Array(this.faces).fill(1);
    const n = this.px.length;
    this.q = new Float64Array(n * 10);
    this.stamp = new Int32Array(n);
    this.gone = new Uint8Array(n);
    this.measure();
  }

  /** Corners at the same spot of the same part become one vertex. */
  private weld(geo: BufferGeometry, part: number): void {
    const { px, py, pz, corner } = this;
    const pos = geo.attributes.position, index = geo.index, ids = new Map<string, number>();
    const at = (i: number): number => {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const key = `${Math.round(x * 5000)},${Math.round(y * 5000)},${Math.round(z * 5000)}`;
      let id = ids.get(key);
      if (id === undefined) {
        id = px.length;
        ids.set(key, id);
        px.push(x); py.push(y); pz.push(z);
        this.facesOf.push([]);
      }
      return id;
    };
    const own = Array.from({ length: pos.count }, (_, i) => at(i));
    const count = index ? index.count : pos.count;
    for (let i = 0; i + 2 < count; i += 3) {
      const a = own[index ? index.getX(i) : i], b = own[index ? index.getX(i + 1) : i + 1], c = own[index ? index.getX(i + 2) : i + 2];
      if (a === b || b === c || a === c) continue;
      const f = this.partOf.length;
      corner.push(a, b, c);
      this.partOf.push(part);
      this.facesOf[a].push(f); this.facesOf[b].push(f); this.facesOf[c].push(f);
      this.inPart[part]++;
    }
  }

  /** Leaves the unit normal and area of a triangle in nx, ny, nz and area. */
  private normal(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number): void {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z);
    const s = l > 1e-12 ? 1 / l : 0;
    this.nx = x * s; this.ny = y * s; this.nz = z * s; this.area = l / 2;
  }

  private faceNormal(f: number): void {
    const { px, py, pz, corner } = this, a = corner[f * 3], b = corner[f * 3 + 1], c = corner[f * 3 + 2];
    this.normal(px[a], py[a], pz[a], px[b], py[b], pz[b], px[c], py[c], pz[c]);
  }

  private addPlane(v: number, a: number, b: number, c: number, d: number, w: number): void {
    const q = this.q, o = v * 10;
    q[o] += w * a * a; q[o + 1] += w * a * b; q[o + 2] += w * a * c; q[o + 3] += w * a * d; q[o + 4] += w * b * b;
    q[o + 5] += w * b * c; q[o + 6] += w * b * d; q[o + 7] += w * c * c; q[o + 8] += w * c * d; q[o + 9] += w * d * d;
  }

  /** Gives every vertex its error quadric and offers every edge for collapse. */
  private measure(): void {
    const { px, py, pz, corner } = this, n = px.length, edges = new Map<number, number>();
    for (let f = 0; f < this.faces; f++) {
      this.faceNormal(f);
      const a = corner[f * 3], d = -(this.nx * px[a] + this.ny * py[a] + this.nz * pz[a]);
      for (let k = 0; k < 3; k++) {
        const i = corner[f * 3 + k], j = corner[f * 3 + (k + 1) % 3], key = Math.min(i, j) * n + Math.max(i, j);
        this.addPlane(i, this.nx, this.ny, this.nz, d, this.area);
        edges.set(key, edges.has(key) ? -1 : f);
      }
    }
    for (const [key, f] of edges) {
      const i = Math.floor(key / n), j = key % n;
      if (f >= 0) {
        // An open rim, such as the hem of a cape: resist pulling it inwards.
        this.faceNormal(f);
        const ex = px[j] - px[i], ey = py[j] - py[i], ez = pz[j] - pz[i];
        const x = ey * this.nz - ez * this.ny, y = ez * this.nx - ex * this.nz, z = ex * this.ny - ey * this.nx, l = Math.hypot(x, y, z);
        if (l > 1e-12) {
          const d = -(x * px[i] + y * py[i] + z * pz[i]) / l, w = (ex * ex + ey * ey + ez * ez) * BORDER_WEIGHT;
          this.addPlane(i, x / l, y / l, z / l, d, w);
          this.addPlane(j, x / l, y / l, z / l, d, w);
        }
      }
    }
    for (const key of edges.keys()) this.offer(Math.floor(key / n), key % n);
  }

  /** The point with the least error for two joined vertices; it keeps round shapes from shrinking. */
  private solve(i: number, j: number): [number, number, number] | null {
    const s = (k: number): number => this.q[i + k] + this.q[j + k];
    const a = s(0), b = s(1), c = s(2), d = s(4), e = s(5), f = s(7), x = -s(3), y = -s(6), z = -s(8);
    const A = d * f - e * e, B = c * e - b * f, C = b * e - c * d, det = a * A + b * B + c * C;
    // Flat or straight places have no single best point.
    if (Math.abs(det) < 1e-4 * (a + d + f) ** 3) return null;
    return [(A * x + B * y + C * z) / det, (B * x + (a * f - c * c) * y + (b * c - a * e) * z) / det,
      (C * x + (b * c - a * e) * y + (a * d - b * b) * z) / det];
  }

  private offer(a: number, b: number): void {
    const { px, py, pz, q } = this, i = a * 10, j = b * 10;
    let cost = Infinity, bx = 0, by = 0, bz = 0;
    const best = this.solve(i, j), far = 0.6 * Math.hypot(px[a] - px[b], py[a] - py[b], pz[a] - pz[b]);
    const mx = (px[a] + px[b]) / 2, my = (py[a] + py[b]) / 2, mz = (pz[a] + pz[b]) / 2;
    const useBest = best !== null && Math.hypot(best[0] - mx, best[1] - my, best[2] - mz) < far;
    for (let k = useBest ? -1 : 0; k < 3; k++) {
      const t = k / 2;
      const x = k < 0 ? best![0] : px[a] + (px[b] - px[a]) * t;
      const y = k < 0 ? best![1] : py[a] + (py[b] - py[a]) * t;
      const z = k < 0 ? best![2] : pz[a] + (pz[b] - pz[a]) * t;
      const e = (q[i] + q[j]) * x * x + (q[i + 4] + q[j + 4]) * y * y + (q[i + 7] + q[j + 7]) * z * z + q[i + 9] + q[j + 9]
        + 2 * ((q[i + 1] + q[j + 1]) * x * y + (q[i + 2] + q[j + 2]) * x * z + (q[i + 5] + q[j + 5]) * y * z
          + (q[i + 3] + q[j + 3]) * x + (q[i + 6] + q[j + 6]) * y + (q[i + 8] + q[j + 8]) * z);
      if (e < cost) { cost = e; bx = x; by = y; bz = z; }
    }
    // A touch of edge length breaks ties on flat ground in favour of short edges.
    cost = Math.max(0, cost) + 1e-7 * Math.hypot(px[a] - px[b], py[a] - py[b], pz[a] - pz[b]);
    this.heap.push({ cost, a, b, stamp: this.stamp[a] + this.stamp[b], x: bx, y: by, z: bz });
  }

  /** Whether moving `v` to the point would fold one of its faces over; faces shared with `other` vanish anyway. */
  private folds(v: number, other: number, x: number, y: number, z: number): boolean {
    const { px, py, pz, corner } = this;
    for (const f of this.facesOf[v]) {
      if (!this.alive[f]) continue;
      const a = corner[f * 3], b = corner[f * 3 + 1], c = corner[f * 3 + 2];
      if (a === other || b === other || c === other) continue;
      this.faceNormal(f);
      const nx = this.nx, ny = this.ny, nz = this.nz;
      this.normal(a === v ? x : px[a], a === v ? y : py[a], a === v ? z : pz[a], b === v ? x : px[b], b === v ? y : py[b], b === v ? z : pz[b],
        c === v ? x : px[c], c === v ? y : py[c], c === v ? z : pz[c]);
      if (this.area < 1e-10 || nx * this.nx + ny * this.ny + nz * this.nz < MIN_TURN) return true;
    }
    return false;
  }

  private kill(f: number): void {
    this.alive[f] = 0;
    this.faces--;
    this.inPart[this.partOf[f]]--;
  }

  reduce(target: number): void {
    const { corner, facesOf, alive, stamp, gone, q } = this;
    while (this.faces > target && this.heap.size > 0) {
      const c = this.heap.pop(), { a, b } = c;
      // Stamps only grow, so a sum that still matches means neither end has moved.
      if (gone[a] || gone[b] || c.stamp !== stamp[a] + stamp[b] || facesOf[a].length === 0) continue;
      if (this.inPart[this.partOf[facesOf[a][0]]] <= MIN_FACES) continue;
      if (this.folds(a, b, c.x, c.y, c.z) || this.folds(b, a, c.x, c.y, c.z)) continue;
      this.px[a] = c.x; this.py[a] = c.y; this.pz[a] = c.z;
      gone[b] = 1;
      stamp[a]++;
      for (let k = 0; k < 10; k++) q[a * 10 + k] += q[b * 10 + k];
      for (const f of facesOf[b]) {
        if (!alive[f]) continue;
        for (let k = 0; k < 3; k++) if (corner[f * 3 + k] === b) corner[f * 3 + k] = a;
        if (corner[f * 3] === corner[f * 3 + 1] || corner[f * 3 + 1] === corner[f * 3 + 2] || corner[f * 3] === corner[f * 3 + 2]) this.kill(f);
        else facesOf[a].push(f);
      }
      facesOf[b] = [];
      facesOf[a] = facesOf[a].filter(f => alive[f]);
      const near = new Set<number>();
      for (const f of facesOf[a]) for (let k = 0; k < 3; k++) near.add(corner[f * 3 + k]);
      near.delete(a);
      for (const v of near) this.offer(a, v);
    }
  }

  /** Leaves out parts too small to see, such as eyes and buckles. */
  dropSmall(limit: number): void {
    const small = this.source.map(({ geo }) => {
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox!;
      return Math.max(max.x - min.x, max.y - min.y, max.z - min.z) < limit;
    });
    for (let f = 0; f < this.partOf.length; f++) if (this.alive[f] && small[this.partOf[f]]) this.kill(f);
    for (let v = 0; v < this.facesOf.length; v++) this.facesOf[v] = this.facesOf[v].filter(f => this.alive[f]);
  }

  parts(crease: number): Part[] {
    const own = this.source.map(() => [] as number[]), sharp = Math.cos(crease);
    for (let f = 0; f < this.partOf.length; f++) if (this.alive[f] && this.outer(f)) own[this.partOf[f]].push(f);
    return this.source.flatMap((part, i) => own[i].length ? [{ ...part, geo: this.surface(own[i], sharp, part.flush), laid: part.flush ? 2 : part.laid }] : []);
  }

  /**
   * Of a stone or tile laid on a surface only the outer face is kept. From afar the ink line is wider than the
   * tile is thick, so the ink of its back would come out on top and turn the whole roof black.
   */
  private outer(f: number): boolean {
    const flush = this.source[this.partOf[f]].flush;
    if (!flush) return true;
    const { corner, px, py, pz } = this, a = corner[f * 3], b = corner[f * 3 + 1], c = corner[f * 3 + 2];
    this.faceNormal(f);
    const [x, y, z] = flush((px[a] + px[b] + px[c]) / 3, (py[a] + py[b] + py[c]) / 3, (pz[a] + pz[b] + pz[c]) / 3);
    return x * this.nx + y * this.ny + z * this.nz > OUTER;
  }

  /**
   * The faces of one part as an indexed mesh. A corner is lit by the faces around it that turn less than
   * the crease, and corners that end up alike are shared: each one is animated once for three passes.
   */
  private surface(faces: ReadonlyArray<number>, sharp: number, flush: Part['flush']): BufferGeometry {
    const { corner, facesOf, alive, px, py, pz } = this;
    const flat = new Map<number, [number, number, number]>(), made = new Map<number, number[]>();
    const pos: number[] = [], nor: number[] = [], index: number[] = [];
    for (const f of faces) { this.faceNormal(f); flat.set(f, [this.nx, this.ny, this.nz]); }
    for (const f of faces) {
      const [fx, fy, fz] = flat.get(f)!;
      for (let k = 0; k < 3; k++) {
        const v = corner[f * 3 + k];
        let x = 0, y = 0, z = 0;
        if (flush) [x, y, z] = flush(px[v], py[v], pz[v]);
        else {
          for (const g of facesOf[v]) {
            if (!alive[g]) continue;
            const n = flat.get(g)!;
            if (g === f || n[0] * fx + n[1] * fy + n[2] * fz > sharp) { x += n[0]; y += n[1]; z += n[2]; }
          }
          const l = Math.hypot(x, y, z) || 1;
          x /= l; y /= l; z /= l;
        }
        let shared = made.get(v);
        if (!shared) made.set(v, shared = []);
        let id = shared.find(s => Math.abs(nor[s * 3] - x) + Math.abs(nor[s * 3 + 1] - y) + Math.abs(nor[s * 3 + 2] - z) < 1e-3);
        if (id === undefined) {
          id = pos.length / 3;
          shared.push(id);
          pos.push(px[v], py[v], pz[v]);
          nor.push(x, y, z);
        }
        index.push(id);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    geo.setIndex(index);
    return geo;
  }
}
