// Surface work for buildings: roof tiles laid in courses, timber framing and coursed stone.
// Tiles carry an ink line along their lower edge only and stones carry none, so a wall
// or roof reads as built from pieces without turning into a net of lines from far above.
import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STILL, STONE, TILE } from './figure.ts';
import type { Figure, Flush, Part } from './figure.ts';
import { hash } from './landscape.ts';
import { block, bone, turned } from './sculpt.ts';

const TIMBER = 0x5e3c24;

export function tint(color: number, k: number): number {
  const c = new Color(color);
  return new Color(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)).getHex();
}

export function solid(pos: number[], normal: number[], index: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  g.setIndex(index);
  return g;
}

/** One roof tile lying flat: +Y is up from the roof, +Z runs down the slope to its clipped lower edge. */
export function tile(w: number, l: number, thick: number, tip = 0.52, top = 1): BufferGeometry {
  const rim: ReadonlyArray<[number, number]> = [[-w * top / 2, -l / 2], [-w / 2, l * 0.28], [-w * tip / 2, l / 2], [w * tip / 2, l / 2], [w / 2, l * 0.28], [w * top / 2, -l / 2]];
  const pos: number[] = [], normal: number[] = [], index: number[] = [], n = rim.length, v = new Vector3();
  for (const up of [1, 0]) for (const [x, z] of rim) {
    pos.push(x, up * thick, z);
    // Only the lower edge leans outward, which is what draws the ink line there.
    v.set(Math.sign(x) * 0.06, up ? 1 : -0.4, z > 0 ? (up ? 0.25 : 1) : 0).normalize();
    normal.push(v.x, v.y, v.z);
  }
  for (let i = 1; i < n - 1; i++) index.push(0, i, i + 1, n, n + i + 1, n + i);
  // The upper edge is under the next course, so it is left open.
  for (let i = 0; i < n - 1; i++) { const j = i + 1; index.push(i, n + i, j, j, n + i, n + j); }
  return solid(pos, normal, index);
}

/** Adds pieces to the figure as one part per tone. */
export function addToned(fig: Figure, pieces: ReadonlyArray<BufferGeometry[]>, tones: ReadonlyArray<number>, flush: Flush, laid: Part['laid'] = TILE): void {
  pieces.forEach((list, i) => { if (list.length) fig.add(mergeGeometries(list)!, tones[i], STILL, 0, flush, laid); });
}

/** A tiled gable roof with its ridge along Z, open plastered ends and heavy barge boards. */
export function tiledGable(fig: Figure, w: number, d: number, y: number, h: number, color: number, plaster: number, z = 0, x = 0, rows = 4, size = 0.8): void {
  const a = w / 2, slope = Math.hypot(a, h), cols = Math.round(d / size), step = slope / rows, wide = d / cols;
  // Plastered end walls, set back under the eaves.
  const e = a - 0.5, knee = h * (1 - e / a), deep = d / 2 - 0.28, pos: number[] = [], normal: number[] = [];
  for (const s of [1, -1]) for (const [px, py] of [[-e, -0.2], [e, -0.2], [e, knee], [0, h], [-e, knee]]) { pos.push(x + px, y + py, z + s * deep); normal.push(0, 0, s); }
  fig.add(solid(pos, normal, [0, 1, 2, 0, 2, 3, 0, 3, 4, 6, 5, 7, 7, 5, 8, 8, 5, 9]), plaster);
  for (const s of [-1, 1]) {
    const down = new Vector3(s * a, -h, 0).divideScalar(slope), up = new Vector3(s * h, a, 0).divideScalar(slope), along = new Vector3(0, 0, -s), pieces: BufferGeometry[][] = [[], [], []];
    const at = (run: number, lift: number, side: number): Matrix4 =>
      new Matrix4().makeBasis(along, up, down).setPosition(x + down.x * run + up.x * lift, y + h + down.y * run + up.y * lift, z + side);
    fig.add(block(d - 0.1, 0.1, slope, 0.1).applyMatrix4(at(slope / 2, 0, 0)), tint(color, 0.5));
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const roll = hash(r * 7 + (s + 1) * 31, c + 5), tone = roll < 0.24 ? 0 : roll > 0.8 ? 2 : 1;
      const g = tile(wide * 0.97, step * 1.32, 0.1).rotateX(0.1);
      pieces[tone].push(g.applyMatrix4(at((r + 0.56) * step, 0.1 + roll * 0.03, (c + 0.5 - cols / 2) * wide)));
    }
    addToned(fig, pieces, [tint(color, 0.74), color, tint(color, 1.25)], () => [up.x, up.y, up.z]);
    for (const f of [-1, 1]) fig.add(block(0.16, 0.26, slope + 0.1, 0.2).applyMatrix4(at(slope / 2, 0.05, f * (d / 2 + 0.03))), TIMBER);
  }
  const caps = cols - 1;
  for (let i = 0; i < caps; i++) fig.add(block(0.5, 0.24, (d + 0.1) / caps * 0.98, 0.35).translate(x, y + h + 0.14, z + ((i + 0.5) / caps - 0.5) * (d + 0.1)), tint(color, i % 2 ? 0.86 : 1.02));
}

/** A slanted timber on a wall face; `turn` is the way the face looks. */
export function brace(fig: Figure, x: number, y: number, z: number, length: number, lean: number, turn = 0): void {
  fig.add(turned(block(0.15, length, 0.1, 0.15), 0, 0, lean).rotateY(turn).translate(x, y, z), TIMBER);
}

export function chimney(fig: Figure, x: number, y: number, z: number, h: number, stone: number): void {
  fig.add(block(0.56, h, 0.56, 0.08).translate(x, y + h / 2, z), stone);
  for (const [dx, dy, dz] of [[0.1, 0.3, 0.29], [-0.12, 0.62, 0.29], [0.29, 0.5, -0.08]] as const) fig.add(block(dx === 0.29 ? 0.05 : 0.26, 0.16, dx === 0.29 ? 0.26 : 0.05, 0.2).translate(x + dx, y + h * dy + 0.2, z + dz), tint(stone, 0.82));
  fig.add(block(0.74, 0.18, 0.74, 0.2).translate(x, y + h, z), tint(stone, 1.15));
  fig.add(bone([x, y + h, z], [x, y + h + 0.3, z], 0.15, 0.13, 7), 0xb5553a);
}

/** Shutters and a flower box around a window that looks along `turn`. */
export function dressWindow(fig: Figure, x: number, y: number, z: number, w: number, h: number, turn: number, color: number): void {
  const c = Math.cos(turn), s = Math.sin(turn);
  const put = (g: BufferGeometry, dx: number, dy: number, dz: number, tone: number): void => { fig.add(g.rotateY(turn).translate(x + dx * c + dz * s, y + dy, z - dx * s + dz * c), tone); };
  for (const k of [-1, 1]) put(block(w * 0.5, h + 0.1, 0.08, 0.15), k * (w * 0.78 + 0.06), 0, 0.03, color);
  put(block(w + 0.3, 0.16, 0.24, 0.2), 0, -h / 2 - 0.14, 0.12, TIMBER);
  for (const [k, tone] of [[-1, 0xe2553c], [0, 0x5f9a44], [1, 0xffd76b]] as const) put(block(0.2, 0.17, 0.2, 0.4), k * w * 0.34, -h / 2, 0.15, tone);
}

/** Stones laid in staggered courses, each just a front and a top edge, over a flat face in the XY plane, looking along +Z. */
export function coursedStone(fig: Figure, len: number, low: number, high: number, rows: number, tones: ReadonlyArray<number>, seed: number, place: Matrix4): void {
  const pieces: BufferGeometry[][] = tones.map(() => []), rise = (high - low) / rows, gap = 0.05, relief = 0.07;
  for (let r = 0; r < rows; r++) {
    const count = Math.max(2, Math.round(len / 1.6)), cuts = [0];
    for (let i = 1; i <= count; i++) cuts.push((i - (r % 2 ? 0.5 : 0) + (hash(seed + r * 3, i) - 0.5) * 0.4) * len / count);
    if (r % 2) cuts.push(len);
    cuts[cuts.length - 1] = len;
    for (let i = 0; i + 1 < cuts.length; i++) {
      const x0 = cuts[i] - len / 2 + gap, x1 = cuts[i + 1] - len / 2 - gap, y0 = low + r * rise + gap, y1 = y0 + rise - gap * 2;
      const pos = [x0, y0, relief, x1, y0, relief, x1, y1, relief, x0, y1, relief, x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y1, 0];
      const g = solid(pos, Array.from({ length: 24 }, (_, k) => (k % 3 === 2 ? 1 : 0)), [0, 1, 2, 0, 2, 3, 2, 6, 7, 2, 7, 3]);
      const roll = hash(seed + r * 11, i + 3);
      pieces[roll < 0.5 ? 0 : roll < 0.78 ? 1 : 2].push(g.applyMatrix4(place));
    }
  }
  const look = new Vector3(0, 0, 1).transformDirection(place);
  addToned(fig, pieces, tones, () => [look.x, look.y, look.z], STONE);
}

/** Upright boards over a flat face in the XY plane, looking along +Z. */
export function boards(fig: Figure, len: number, low: number, high: number, size: number, color: number, place: Matrix4): void {
  const n = Math.max(2, Math.round(len / size)), wide = len / n;
  for (let i = 0; i < n; i++) fig.add(block(wide * 0.86, high - low - hash(i, 71) * 0.08, 0.08, 0.2).translate((i + 0.5) * wide - len / 2, (low + high) / 2, 0).applyMatrix4(place), tint(color, [1, 0.84, 1.14][Math.floor(hash(i, 72) * 3)]));
}

/** Where to lay something on an upright face at (x, z) that looks along `turn`. */
export const facing = (x: number, z: number, turn: number): Matrix4 => new Matrix4().makeRotationY(turn).setPosition(x, 0, z);
