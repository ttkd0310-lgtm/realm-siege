// Red marks that fill up before something heavy lands. Their shape is the shape of the blow: a disc,
// a lane something will rush down, a fan in front of a swing, or a ring that spares whoever stands close.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, type Scene } from 'three';
import { CASTLE_HALF, WALL_HEIGHT } from '../../shared/game-constants.ts';
import { followTerrain } from './comic/terrain.ts';

const MAX_WARNINGS = 16;
/** Steps a filling mark grows in, and steps around half a turn. */
const FILL = 36, AROUND = 28;
/** Widths in metres of the red edge and of the ink line outside it. */
const EDGE = 0.34, INK = 0.3;
export const DISC = 0, LANE = 1, FAN = 2, RING = 3, UNMARKED = 4;

/** How far the walk of the wall is above a place aimed at it: nothing for any place not on or right at the wall. */
export const wallUnder = (x: number, z: number, reach = 1.7): number => (Math.abs(Math.max(Math.abs(x), Math.abs(z)) - CASTLE_HALF) < reach ? WALL_HEIGHT + 0.3 : 0);
const PARTS = ['ink', 'fill', 'edge'] as const;

interface Warning { id: number; edge: Mesh; ink: Mesh; fill: Mesh; left: number; total: number }
type Point = readonly [x: number, z: number];

/** A grid of quads between `rows` + 1 lines, so that the first rows can be drawn alone. */
function sheet(rows: number, columns: number, at: (row: number, column: number) => Point): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) {
    const [x, z] = at(r / rows, c / columns);
    points.push(x, 0, z);
    if (r === rows || c === columns) continue;
    const a = r * (columns + 1) + c, b = a + columns + 1;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)).setIndex(index);
}

function join(sheets: BufferGeometry[]): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (const s of sheets) {
    const base = points.length / 3;
    for (const v of s.attributes.position.array) points.push(v);
    for (const i of s.index!.array) index.push(i + base);
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)).setIndex(index);
}

export interface Outline { fill: BufferGeometry; edge: BufferGeometry; ink: BufferGeometry }

/** The area of a blow relative to its first point. See the 'm' event in protocol.ts for what the numbers mean. */
export function outline(shape: number, dx: number, dz: number, size: number): Outline {
  const long = Math.hypot(dx, dz), turn = Math.atan2(dx, dz);
  if (shape === LANE) {
    const s = Math.sin(turn), c = Math.cos(turn), half = size / 2;
    const lane = (from: number, to: number, left: number, right: number, rows: number): BufferGeometry => sheet(rows, 4, (r, k) => {
      const along = from + (to - from) * r, aside = left + (right - left) * k;
      return [s * along + c * aside, c * along - s * aside];
    });
    const frame = (w: number): BufferGeometry => join([
      lane(0, long, -half - w, -half, FILL), lane(0, long, half, half + w, FILL),
      lane(-w, 0, -half - w, half + w, 1), lane(long, long + w, -half - w, half + w, 1),
    ]);
    return { fill: lane(0, long, -half, half, FILL), edge: frame(EDGE), ink: frame(EDGE + INK) };
  }
  const open = shape === FAN ? size : Math.PI, near = shape === RING ? long : 0, far = shape === FAN ? long : size;
  const steps = Math.max(8, Math.round(AROUND * 2 * open / Math.PI)), start = shape === FAN ? turn : 0;
  const arc = (from: number, to: number, rows: number): BufferGeometry => sheet(rows, steps, (r, k) => {
    const d = from + (to - from) * r, a = start + (k * 2 - 1) * open;
    return [Math.sin(a) * d, Math.cos(a) * d];
  });
  const frame = (w: number): BufferGeometry => {
    const parts = [arc(far, far + w, 1)];
    if (near > 0) parts.push(arc(Math.max(0, near - w), near, 1));
    if (shape === FAN) for (const side of [-1, 1]) {
      const a = start + side * open, s = Math.sin(a), c = Math.cos(a);
      parts.push(sheet(FILL, 1, (r, k) => [s * (far + w) * r + c * side * w * k, c * (far + w) * r - s * side * w * k]));
    }
    return join(parts);
  };
  return { fill: arc(near, far, FILL), edge: frame(EDGE), ink: frame(EDGE + INK) };
}

export class GroundWarnings {
  private pool: Warning[] = [];

  constructor(scene: Scene) {
    const flat = (color: number, opacity: number): MeshBasicMaterial => {
      const mat = new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: DoubleSide });
      followTerrain(mat);
      return mat;
    };
    const inks = [flat(0x1c0d18, 0.85), flat(0xff3b2f, 0.36), flat(0xff3b2f, 0.95)];
    for (let i = 0; i < MAX_WARNINGS; i++) {
      const [ink, fill, edge] = inks.map((mat, order) => {
        const mesh = new Mesh(new BufferGeometry(), mat);
        mesh.frustumCulled = false;
        mesh.visible = false;
        mesh.position.y = 0.16 + order * 0.03;
        mesh.renderOrder = 2 + order;
        scene.add(mesh);
        return mesh;
      });
      this.pool.push({ id: -1, ink, fill, edge, left: 0, total: 1 });
    }
  }

  show(x: number, z: number, radius: number, seconds: number): void {
    this.mark(-1, DISC, x, z, x, z, radius, seconds);
  }

  /** Marks the area of a blow by `id`, in one of the shapes above. */
  mark(id: number, shape: number, x: number, z: number, x2: number, z2: number, size: number, seconds: number): void {
    if (shape === UNMARKED || seconds <= 0) return;
    // With every mark in use, the one closest to its end gives way.
    const w = this.pool.reduce((a, b) => (b.left < a.left ? b : a)), o = outline(shape, x2 - x, z2 - z, size);
    w.id = id;
    w.left = w.total = seconds;
    // A sweep along a whole wall runs just outside it; everything else has to be aimed right at it.
    const up = shape === LANE ? Math.min(wallUnder(x, z, 2.5), wallUnder(x2, z2, 2.5)) : shape === DISC ? wallUnder(x, z) : 0;
    PARTS.forEach((part, order) => {
      const mesh = w[part];
      mesh.geometry.dispose();
      mesh.geometry = o[part];
      mesh.position.set(x, up + 0.16 + order * 0.03, z);
      mesh.visible = true;
    });
    w.fill.geometry.setDrawRange(0, 0);
  }

  /** The blow was broken off: its marks go at once. */
  cancel(id: number): void {
    for (const w of this.pool) if (w.id === id && w.left > 0) w.left = 0.001;
  }

  update(dt: number): void {
    for (const w of this.pool) {
      if (w.left <= 0) continue;
      w.left -= dt;
      if (w.left <= 0) { w.ink.visible = w.fill.visible = w.edge.visible = false; continue; }
      const count = w.fill.geometry.index!.count, row = count / FILL;
      w.fill.geometry.setDrawRange(0, Math.min(count, Math.ceil((1 - w.left / w.total) * FILL) * row));
    }
  }
}
