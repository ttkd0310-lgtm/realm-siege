// Sculpting tools for the comic models: every form is a closed, smooth-skinned stack of
// rings, so it takes clean light bands and an unbroken ink line. The approach (forms
// written as code, clothes and armour as separate layers) follows GeoMeshy
// (github.com/LucasLuchetta/GeoMeshy); the code here is our own.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three';

export type V3 = [x: number, y: number, z: number];
/** One cross-section of a form: height, half-widths, and an optional offset of its centre. */
export type Ring = [y: number, rx: number, rz?: number, cx?: number, cz?: number];

const UP = new Vector3(0, 1, 0);

function fromLists(pos: number[], index: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Stitches rows of `sides` points into a closed skin, with a point closing each end. */
function skin(rows: V3[][], start: V3, end: V3): BufferGeometry {
  const sides = rows[0].length, pos: number[] = [], index: number[] = [];
  for (const row of rows) for (const p of row) pos.push(...p);
  const first = rows.length * sides, last = first + 1;
  pos.push(...start, ...end);
  for (let r = 0; r < rows.length - 1; r++) {
    for (let i = 0; i < sides; i++) {
      const a = r * sides + i, b = r * sides + ((i + 1) % sides), c = a + sides, d = b + sides;
      index.push(a, b, c, b, d, c);
    }
  }
  const top = (rows.length - 1) * sides;
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    index.push(first, j, i, last, top + i, top + j);
  }
  return fromLists(pos, index);
}

/**
 * A form built from rings stacked along +Y. `square` pushes the cross-section from an
 * ellipse (1) toward a rounded box (0.35).
 */
export function loft(rings: ReadonlyArray<Ring>, sides = 8, square = 1): BufferGeometry {
  const bend = (v: number): number => Math.sign(v) * Math.abs(v) ** square;
  const rows = rings.map(([y, rx, rz = rx, cx = 0, cz = 0]) => Array.from({ length: sides }, (_, i): V3 => {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    return [cx + bend(Math.sin(a)) * rx, y, cz + bend(Math.cos(a)) * rz];
  }));
  const a = rings[0], b = rings[rings.length - 1];
  return skin(rows, [a[3] ?? 0, a[0], a[4] ?? 0], [b[3] ?? 0, b[0], b[4] ?? 0]);
}

/** A block with softened edges, centred on the origin. */
export function block(w: number, h: number, d: number, bevel = 0.18): BufferGeometry {
  const e = Math.min(w, h, d) * bevel, x = w / 2, y = h / 2, z = d / 2;
  const k = 1 / Math.SQRT1_2 ** 0.3;
  const at = (inset: number): [number, number] => [(x - inset) * k, (z - inset) * k];
  const [ix, iz] = at(e), [ox, oz] = at(0);
  return loft([[-y, ix, iz], [-y + e, ox, oz], [y - e, ox, oz], [y, ix, iz]], w > 0.3 && d > 0.3 ? 12 : 8, 0.3);
}

/** An egg: `r` stretched along each axis. */
export function egg(rx: number, ry = rx, rz = rx, sides = 8, rows = 5): BufferGeometry {
  const rings: Ring[] = [];
  for (let i = 1; i <= rows; i++) {
    const a = (i / (rows + 1)) * Math.PI;
    rings.push([-Math.cos(a) * ry, Math.sin(a) * rx, Math.sin(a) * rz]);
  }
  const g = loft(rings, sides), p = g.attributes.position;
  p.setY(p.count - 2, -ry);
  p.setY(p.count - 1, ry);
  g.computeVertexNormals();
  return g;
}

/** A limb between two points with rounded ends. */
export function bone(a: V3, b: V3, ra: number, rb = ra, sides = 6): BufferGeometry {
  const from = new Vector3(...a), to = new Vector3(...b), len = from.distanceTo(to) || 0.001;
  const g = loft([[-ra * 0.75, ra * 0.6], [0, ra], [len, rb], [len + rb * 0.75, rb * 0.6]], sides);
  const p = g.attributes.position;
  p.setY(p.count - 2, -ra);
  p.setY(p.count - 1, len + rb);
  g.computeVertexNormals();
  return g.applyMatrix4(new Matrix4().compose(from, new Quaternion().setFromUnitVectors(UP, to.sub(from).divideScalar(len)), new Vector3(1, 1, 1)));
}

/** A tapered strand along a smooth curve: horns, tails, hair locks, roots, bows. */
export function strand(points: ReadonlyArray<V3>, r0: number, r1: number, sides = 5, steps = 6, flat = 1): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const frames = curve.computeFrenetFrames(steps, false), rows: V3[][] = [];
  for (let s = 0; s <= steps; s++) {
    const c = curve.getPointAt(s / steps), r = r0 + (r1 - r0) * (s / steps), n = frames.normals[s], b = frames.binormals[s];
    rows.push(Array.from({ length: sides }, (_, i): V3 => {
      const a = (i / sides) * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r * flat;
      return [c.x + n.x * u + b.x * v, c.y + n.y * u + b.y * v, c.z + n.z * u + b.z * v];
    }));
  }
  return skin(rows, points[0] as V3, points[points.length - 1] as V3);
}

/** A cone with a soft base, standing on the origin and pointing up. */
export function thorn(r: number, length: number, sides = 6): BufferGeometry {
  return loft([[0, r * 0.8], [length * 0.06, r], [length * 0.55, r * 0.5], [length, r * 0.04]], sides);
}

/**
 * A flat shape cut from an outline in the XY plane, thickest in the middle: blades,
 * shields, feathers, wing skins. The rim is shared by both faces, so the ink runs along it.
 */
export function plate(outline: ReadonlyArray<[x: number, y: number]>, thick: number, bulge = 0): BufferGeometry {
  const n = outline.length, pos: number[] = [], index: number[] = [];
  let cx = 0, cy = 0, area = 0;
  outline.forEach(([x, y], i) => {
    const [u, v] = outline[(i + 1) % n];
    cx += x / n; cy += y / n; area += x * v - u * y;
    pos.push(x, y, 0);
  });
  pos.push(cx, cy, thick / 2 + bulge, cx, cy, -thick / 2 + bulge * 0.6);
  for (let i = 0; i < n; i++) {
    const a = area > 0 ? i : (i + 1) % n, b = area > 0 ? (i + 1) % n : i;
    index.push(n, a, b, n + 1, b, a);
  }
  return fromLists(pos, index);
}

/** A hanging cloth with folds, closed so it has an outline from every side. Hangs down from the origin. */
export function cloth(top: number, bottom: number, length: number, folds = 3, depth = 0.05, flare = 0.12): BufferGeometry {
  const cols = folds * 2 + 1, rows = 4, pos: number[] = [], index: number[] = [];
  for (const side of [1, -1]) {
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, w = top + (bottom - top) * t;
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1) - 0.5, wave = (c % 2 ? 1 : -1) * depth * t;
        const rag = r === rows && c % 2 ? length * 0.07 : 0;
        pos.push(u * w, -length * t + rag, wave - flare * t * t + side * 0.018 + Math.abs(u) * 0.12 * w);
      }
    }
  }
  const half = (rows + 1) * cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1;
      index.push(a, d, b, b, d, e, a + half, b + half, d + half, b + half, e + half, d + half);
    }
  }
  const edge = (a: number, b: number): void => { index.push(a, b, a + half, b, b + half, a + half); };
  for (let c = 0; c < cols - 1; c++) { edge(c, c + 1); edge(rows * cols + c + 1, rows * cols + c); }
  for (let r = 0; r < rows; r++) { edge((r + 1) * cols, r * cols); edge(r * cols + cols - 1, (r + 1) * cols + cols - 1); }
  return fromLists(pos, index);
}

/** A sword-like blade along +Y from the origin. */
export function blade(width: number, length: number, thick = 0.045): BufferGeometry {
  const w = width / 2;
  return plate([[-w * 0.8, 0], [w * 0.8, 0], [w, length * 0.72], [0, length], [-w, length * 0.72]], thick);
}

export function turned(g: BufferGeometry, rx: number, ry = 0, rz = 0): BufferGeometry {
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  return g;
}

export const moved = (g: BufferGeometry, x: number, y: number, z: number): BufferGeometry => g.translate(x, y, z);

/** A plain six-sided chip: studs, slats and slabs too small to need soft edges. */
export function chip(w: number, h: number, d: number): BufferGeometry {
  const x = w / 2, y = h / 2, z = d / 2;
  return fromLists([-x, -y, z, x, -y, z, x, y, z, -x, y, z, -x, -y, -z, x, -y, -z, x, y, -z, -x, y, -z],
    [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6, 4, 0, 3, 4, 3, 7, 1, 5, 6, 1, 6, 2, 3, 2, 6, 3, 6, 7, 4, 5, 1, 4, 1, 0]);
}

/** A band around a limb that runs from `a` to `b`: straps, bracers, bindings. */
export function hoop(a: V3, b: V3, r: number, sides = 7): BufferGeometry {
  const from = new Vector3(...a), to = new Vector3(...b), len = from.distanceTo(to) || 0.001;
  return loft([[0, r], [len, r]], sides).applyMatrix4(new Matrix4().compose(from, new Quaternion().setFromUnitVectors(UP, to.sub(from).divideScalar(len)), new Vector3(1, 1, 1)));
}

/** One tier of a fir: a cone whose lower edge is cut into `n` drooping points. */
export function skirt(r: number, low: number, high: number, n: number, droop: number, top = 0.05): BufferGeometry {
  const rim: V3[] = [], neck: V3[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2, out = i % 2 ? 0.7 : 1;
    rim.push([Math.sin(a) * r * out, low + (i % 2 ? droop : 0), Math.cos(a) * r * out]);
    neck.push([Math.sin(a) * top, high, Math.cos(a) * top]);
  }
  return skin([rim, neck], [0, low + droop * 1.6, 0], [0, high + top, 0]);
}
