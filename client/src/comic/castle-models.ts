// The stonework of the castle: wall pieces and gates at three levels, corner bastions and the keep.
// Wall pieces lie along X with their outer face toward +Z, and stand on y = 0.
import { BoxGeometry, PlaneGeometry } from 'three';
import { KEEP_RADIUS, WALL_HEIGHT } from '../../../shared/game-constants.ts';
import { Figure, STILL } from './figure.ts';
import { hash } from './landscape.ts';
import { block, bone, cloth, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';

export const WALL_THICKNESS = 2.2;
const WOOD = 0x7a4e2c, IRON = 0x4c5262, GOLD = 0xe8b93c, SOOT = 0x3a3440;
/** Main stone, light stone, dark stone for each wall level: field stone, dressed stone, pale marble. */
const STONE: ReadonlyArray<readonly [number, number, number]> = [
  [0x9c958c, 0xb0a99e, 0x837c76], [0xb4b0b4, 0xcac6c8, 0x96929c], [0xdcd6cc, 0xf0ebe0, 0xbab2ae],
];

/** A rounded block swells this much past its nominal depth in the middle of each face. */
const BULGE = 1.1;
const MORTAR = [0x5f5855, 0x68636f, 0x9a8f8c];
/** A stone set in a wall, without its hidden face. Lighter copies never wear down a part of ten faces or fewer. */
function stone(w: number, h: number, d: number, front: boolean): BoxGeometry {
  const geo = new BoxGeometry(w, h, d), all = Array.from(geo.index!.array);
  geo.setIndex(front ? all.slice(0, 30) : [...all.slice(0, 24), ...all.slice(30)]);
  return geo;
}

/** Raised stones scattered over one face, so a flat wall still catches ink and light. */
function studs(fig: Figure, level: number, len: number, low: number, high: number, z: number, seed: number, count: number): void {
  const tones = STONE[level - 1];
  for (let i = 0; i < count; i++) {
    const w = 0.75 + hash(seed, i) * 0.65, h = 0.42 + hash(seed, i + 40) * 0.16;
    const x = ((i + 0.5) / count - 0.5) * (len - 1.2) + (hash(seed, i + 80) - 0.5) * 0.5;
    const y = low + (((i * 0.618) % 1) * (high - low));
    fig.add(stone(w, h, 0.16, z > 0).translate(x, y, z * BULGE), tones[i % 3 === 0 ? 2 : 1]);
  }
}

/** Glow above one half keeps the ink pass off, so that joints stay thin lines at any zoom. */
const NO_INK = 0.51;
/** Mortar lines through the whole thickness, so one set serves both faces. */
function courses(fig: Figure, len: number, seed: number, color: number): void {
  const count = Math.round((WALL_HEIGHT - 1.45) / 0.9), rows = Array.from({ length: count + 1 }, (_, i) => 1.05 + (i / count) * (WALL_HEIGHT - 1.45)), deep = WALL_THICKNESS * BULGE + 0.03;
  const line = (w: number, h: number, x: number, y: number): void => {
    fig.add(new PlaneGeometry(w, h).translate(x, y, deep / 2), color, STILL, NO_INK);
    fig.add(new PlaneGeometry(w, h).rotateY(Math.PI).translate(x, y, -deep / 2), color, STILL, NO_INK);
  };
  rows.slice(1, -1).forEach(y => line(len + 0.04, 0.09, 0, y));
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < 3; i++) {
    const x = ((i + (r % 2 ? 0.25 : 0.75)) / 3 - 0.5) * len + (hash(seed + r, i) - 0.5) * 0.5;
    line(0.09, rows[r + 1] - rows[r], x, (rows[r] + rows[r + 1]) / 2);
  }
}

function cracks(fig: Figure, len: number): void {
  for (const [x, s] of [[-len * 0.22, 1], [len * 0.27, -1]] as const) for (const z of [WALL_THICKNESS / 2, -WALL_THICKNESS / 2]) {
    fig.add(strand([[x, WALL_HEIGHT - 0.1, z], [x + s * 0.35, WALL_HEIGHT * 0.72, z], [x - s * 0.15, WALL_HEIGHT * 0.54, z], [x + s * 0.3, WALL_HEIGHT * 0.34, z]], 0.16, 0.03, 4, 6), SOOT);
    fig.add(strand([[x + s * 0.3, WALL_HEIGHT * 0.7, z], [x + s * 0.95, WALL_HEIGHT * 0.6, z]], 0.09, 0.02, 4, 3), SOOT);
  }
}

/** Short blue pennants share the diamond on the gate. */
function pennant(fig: Figure, x: number, y: number, z: number): void {
  fig.add(block(2, 0.16, 0.2).translate(x, y, z), WOOD);
  fig.add(plate([[-0.83, 0], [0.83, 0], [0.83, -2.24], [0, -2.78], [-0.83, -2.24]], 0.06).translate(x, y, z), GOLD);
  fig.add(plate([[-0.74, 0], [0.74, 0], [0.74, -2.11], [0, -2.59], [-0.74, -2.11]], 0.06).translate(x, y, z + 0.05), 0x2349a6);
  fig.add(plate([[0, 0.67], [0.39, 0], [0, -0.67], [-0.39, 0]], 0.08).translate(x, y - 1.25, z + 0.11), GOLD);
  fig.add(plate([[0, 0.31], [0.16, 0], [0, -0.31], [-0.16, 0]], 0.06).translate(x, y - 1.25, z + 0.18), 0x2349a6);
}

export function wallPiece(len: number, level: number, worn: boolean, postSide = -1): Figure {
  const fig = new Figure(), [main, light, dark] = STONE[level - 1], half = WALL_THICKNESS / 2;
  fig.add(block(len + 0.04, WALL_HEIGHT, WALL_THICKNESS, 0.02).translate(0, WALL_HEIGHT / 2, 0), main);
  fig.add(block(len + 0.04, 0.9, WALL_THICKNESS + 0.7, 0.12).translate(0, 0.45, 0), dark);
  fig.add(block(len + 0.04, 0.3, WALL_THICKNESS + 0.36, 0.15).translate(0, WALL_HEIGHT - 0.24, 0), level === 3 ? GOLD : light);
  courses(fig, len, level * 7, MORTAR[level - 1]);
  studs(fig, level, len, 1.4, WALL_HEIGHT - 0.8, half, 3 + level, 10);
  studs(fig, level, len, 1.4, WALL_HEIGHT - 0.8, -half, 13 + level, 7);
  // A buttress over each seam breaks the long run of wall and throws a shadow on it.
  fig.add(block(1.25, WALL_HEIGHT - 1.5, 0.95, 0.08).translate(-len / 2, (WALL_HEIGHT - 1.5) / 2, half + 0.3), light);
  fig.add(turned(block(1.25, 0.3, 1.2, 0.1), 0.75).translate(-len / 2, WALL_HEIGHT - 1.3, half + 0.28), dark);
  if (level === 1) for (const [x, y, k] of [[0.18, 0.95, 0.8], [-0.2, 1.15, 0.55], [0.36, 2.2, 0.4]] as const) fig.add(egg(k, k * 0.45, 0.16, 7, 3).translate(x * len, y, half + 0.12), 0x6f8a4a);
  // Teeth along the outer edge; a battered wall has lost some.
  const teeth = 4;
  for (let i = 0; i < teeth; i++) {
    if (worn && i % 2) { fig.add(block(0.9, 0.35, 0.5, 0.4).translate(((i + 0.5) / teeth - 0.5) * len + 0.2, WALL_HEIGHT + 0.1, half - 0.3), dark); continue; }
    const x = ((i + 0.5) / teeth - 0.5) * len;
    fig.add(block(1.2, 1.1, 0.62, 0.14).translate(x, WALL_HEIGHT + 0.5, half - 0.26), main);
    fig.add(block(1.34, 0.22, 0.76, 0.3).translate(x, WALL_HEIGHT + 1.1, half - 0.26), light);
  }
  fig.add(block(len + 0.04, 0.34, 0.3, 0.2).translate(0, WALL_HEIGHT + 0.1, half - 0.26), main);
  if (level >= 2) for (const s of [-1, 1]) {
    // Arrow slits, and wooden bracing on the inner face.
    fig.add(block(0.2, 1.1, 0.1, 0.3).translate(s * len * 0.24, WALL_HEIGHT * 0.6, half + 0.02), SOOT);
    fig.add(bone([s * len * 0.4, 0.4, -half - 0.5], [s * len * 0.4, WALL_HEIGHT - 1.6, -half - 0.02], 0.15, 0.15, 5), WOOD);
  }
  if (level >= 2) {
    // Each buttress belongs to its own segment and falls with it.
    const x = postSide * (len / 2 - 0.64);
    fig.add(block(0.86, WALL_HEIGHT - 0.4, 0.7, 0.05).translate(x, (WALL_HEIGHT - 0.4) / 2 + 0.01, half + 0.17), dark);
    fig.add(block(1.05, 1.1, 0.9).translate(x, 0.55, half + 0.2), dark);
    for (const y of [WALL_HEIGHT - 1.15, WALL_HEIGHT - 0.58]) fig.add(block(1.05, 0.24, 0.9).translate(x, y, half + 0.2), light);
  }
  if (level === 2 && !worn) pennant(fig, 0, WALL_HEIGHT - 0.38, half + 0.28);
  if (level === 3) {
    fig.add(cloth(1.5, 1.4, 2.7, 2, 0.05, 0.04).translate(0, WALL_HEIGHT - 0.4, half + 0.14), 0x3a5fc0);
    fig.add(plate([[0, 0.42], [0.3, 0], [0, -0.42], [-0.3, 0]], 0.08).translate(0, WALL_HEIGHT - 1.5, half + 0.27), GOLD);
    // The spikes that hurt whoever claws at a level 3 wall.
    for (let i = 0; i < 7; i++) fig.add(turned(thorn(0.13, 0.95, 5), 1.15).translate(((i + 0.5) / 7 - 0.5) * len, 0.75, half + 0.3), IRON);
  }
  if (worn) cracks(fig, len);
  return fig;
}

/** Twin turrets around a banded oak door. */
export function gatePiece(half: number, level: number, worn: boolean): Figure {
  const fig = new Figure(), [main, light, dark] = STONE[level - 1], t = WALL_THICKNESS / 2, top = WALL_HEIGHT + 2.1;
  // The door is a third taller than it is modelled, and the wall above it reaches down to its arch.
  const TALL = 1.3, sill = 3.75 * TALL;
  fig.add(block(half * 2, WALL_HEIGHT + 0.5 - sill, WALL_THICKNESS, 0.06).translate(0, (WALL_HEIGHT + 0.5 + sill) / 2, 0), main);
  for (const s of [-1, 1]) {
    const x = s * (half - 0.72);
    fig.add(loft([[0, 1.36], [0.7, 1.32], [0.9, 1.14], [top - 0.7, 1.1], [top - 0.45, 1.36], [top, 1.38], [top + 0.05, 1.2]], 10).translate(x, 0, 0), main);
    fig.add(loft([[top - 0.55, 1.3], [top - 0.5, 1.44], [top - 0.3, 1.44], [top - 0.25, 1.3]], 10).translate(x, 0, 0), level === 3 ? GOLD : light);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      if (worn && i % 2) continue;
      fig.add(block(0.62, 0.7, 0.42, 0.2).rotateY(a).translate(x + Math.sin(a) * 1.12, top + 0.32, Math.cos(a) * 1.12), light);
    }
    for (const z of [-1, 1]) {
      fig.add(block(0.2, 1, 0.12, 0.3).translate(x, WALL_HEIGHT - 1, z * 1.1), SOOT);
      for (const [dx, y] of [[-0.1, 2.2], [0.15, WALL_HEIGHT - 2.9]]) fig.add(block(0.8, 0.4, 0.2, 0.3).translate(x + dx, y, z * 1.1), dark);
    }
  }
  const door = half - 1.75;
  for (const z of [-1, 1]) {
    fig.add(loft([[0, door + 0.1, 0.1], [2.7, door + 0.1, 0.1], [3.5, door * 0.72, 0.1], [3.85, 0.3, 0.09]], 12, 0.4).translate(0, 0, z * (t - 0.25)).scale(1, TALL, 1), WOOD);
    for (const x of [-0.8, -0.27, 0.27, 0.8]) fig.add(block(0.07, 3, 0.08, 0.2).translate(x * door, 1.6, z * (t - 0.13)).scale(1, TALL, 1), 0x5a3820);
    for (const y of [0.9, 3.1]) fig.add(block(door * 2, 0.24, 0.1, 0.2).translate(0, y, z * (t - 0.1)), IRON);
    fig.add(egg(0.14, 0.14, 0.1, 6, 3).translate(0.24, 1.55, z * (t - 0.02)), GOLD);
    fig.add(cloth(1, 0.95, 1.3, 1, 0.03, 0.03).translate(0, WALL_HEIGHT + 0.2, z * (t + 0.24)), level === 1 ? 0xb0392e : level === 2 ? 0x3a5fc0 : 0x7a3ac0);
    fig.add(plate([[0, 0.3], [0.24, 0], [0, -0.3], [-0.24, 0]], 0.08).translate(0, WALL_HEIGHT - 0.35, z * (t + 0.34)), GOLD);
  }
  for (let i = -1; i <= 1; i++) fig.add(block(0.62, 0.8, 0.5, 0.16).translate(i * 1.05, WALL_HEIGHT + 0.9, t - 0.26), light);
  if (worn) for (const s of [-1, 1]) fig.add(strand([[s * 2.2, WALL_HEIGHT + 1.2, t + 0.02], [s * 1.9, WALL_HEIGHT - 0.6, t + 0.05], [s * 2.4, WALL_HEIGHT * 0.6, t + 0.05]], 0.15, 0.03, 4, 5), SOOT);
  return fig;
}

/** What is left when a piece falls. */
export function rubblePile(len: number): Figure {
  const fig = new Figure();
  for (let i = 0; i < 11; i++) {
    const k = 0.45 + hash(i, 61) * 0.75;
    fig.add(turned(block(k * 1.5, k, k * 1.1, 0.25), hash(i, 62) * 0.8, hash(i, 63) * 3, hash(i, 64) * 0.7)
      .translate((hash(i, 65) - 0.5) * len, k * 0.28, (hash(i, 66) - 0.5) * 3.2), [0x9c958c, 0x837c76, 0x6d6768][i % 3]);
  }
  for (const s of [-1, 1]) fig.add(turned(bone([0, 0, 0], [0, 2, 0], 0.13, 0.1, 5), 1.2, s * 1.1).translate(s * len * 0.2, 0.3, 0), WOOD);
  return fig;
}

/** A round bastion with an open top, where a watchtower may be built. */
export function cornerBastion(): Figure {
  const fig = new Figure(), h = WALL_HEIGHT, r = 3.3;
  fig.add(loft([[0, r + 0.7], [1, r + 0.6], [1.3, r + 0.15], [h - 0.7, r], [h - 0.3, r + 0.35], [h, r + 0.35], [h + 0.02, r - 0.4]], 14), 0xa9a29a);
  fig.add(loft([[h - 0.42, r + 0.3], [h - 0.38, r + 0.45], [h - 0.12, r + 0.45], [h - 0.08, r + 0.3]], 14), 0xc2bbb0);
  for (let y = 2.1; y < h - 1; y += 0.95) fig.add(loft([[y, r + 0.1], [y + 0.02, r + 0.16], [y + 0.09, r + 0.16], [y + 0.11, r + 0.1]], 14), MORTAR[0], STILL, NO_INK);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.15;
    fig.add(block(1.15, 1.05, 0.6, 0.15).rotateY(a).translate(Math.sin(a) * r, h + 0.5, Math.cos(a) * r), i % 2 ? 0xb6afa5 : 0xa9a29a);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, y = 1.8 + ((i * 0.618) % 1) * (h - 2.8);
    fig.add(block(0.95, 0.45, 0.2, 0.3).rotateY(a).translate(Math.sin(a) * (r + 0.04), y, Math.cos(a) * (r + 0.04)), i % 3 ? 0xbcb5aa : 0x8d8680);
  }
  return fig;
}

const windowAt = (fig: Figure, a: number, r: number, y: number, w: number, h: number): void => {
  fig.add(loft([[0, w, 0.12], [h * 0.7, w, 0.12], [h, w * 0.25, 0.1]], 8, 0.5).rotateY(a).translate(Math.sin(a) * r, y, Math.cos(a) * r), 0x7f7a86);
  fig.add(loft([[0.12, w * 0.68, 0.16], [h * 0.66, w * 0.68, 0.16], [h * 0.86, w * 0.18, 0.13]], 8, 0.5).rotateY(a).translate(Math.sin(a) * r, y, Math.cos(a) * r), 0xffd27a, STILL, 0.8);
};
/** A witch-hat roof with a flared eave. */
const spire = (fig: Figure, x: number, y: number, z: number, r: number, h: number, color: number): void => {
  fig.add(loft([[0, r * 0.9], [0.06, r * 1.18], [0.22, r * 1.16], [h * 0.3, r * 0.72], [h * 0.65, r * 0.34], [h, 0.05]], 12).translate(x, y, z), color);
  fig.add(egg(r * 0.12 + 0.05, r * 0.14 + 0.06, r * 0.12 + 0.05, 7, 4).translate(x, y + h, z), GOLD);
  fig.add(thorn(0.06, 0.8 + r * 0.2, 5).translate(x, y + h, z), GOLD);
};

/** The keep: everything the night is about. Tallest thing on the field, warm light in every window. */
export function keepTower(): Figure {
  const fig = new Figure(), r = KEEP_RADIUS, stone = 0xe2d9c6, light = 0xf6efdf, dark = 0xb5aa9c, roof = 0x3566cc, half = Math.PI / 4;
  fig.add(loft([[0, r + 1.1], [0.5, r + 1.1], [0.8, r + 0.75], [1.4, r + 0.7], [1.7, r + 0.2], [8.4, r - 0.1], [8.9, r + 0.6], [9.8, r + 0.65], [9.85, r - 0.2]], 16), stone);
  fig.add(loft([[8.75, r + 0.55], [8.8, r + 0.8], [9.1, r + 0.8], [9.15, r + 0.55]], 16), GOLD);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    fig.add(block(1.15, 1.05, 0.55, 0.16).rotateY(a).translate(Math.sin(a) * (r + 0.4), 10.2, Math.cos(a) * (r + 0.4)), light);
  }
  // Inner tower and its great roof.
  fig.add(loft([[9.6, 2.7], [13.6, 2.5], [14, 2.95], [14.5, 2.95]], 12), stone);
  fig.add(loft([[13.9, 2.9], [13.95, 3.1], [14.2, 3.1], [14.25, 2.9]], 12), GOLD);
  spire(fig, 0, 14.4, 0, 2.95, 6.4, roof);
  fig.add(bone([0, 20.6, 0], [0, 25.4, 0], 0.09, 0.07, 5), WOOD);
  fig.add(plate([[0, 0], [2.5, -0.1], [3.9, 0.18], [3.15, -0.71], [4.1, -1.57], [2.1, -1.8], [0, -1.51]], 0.08).translate(0, 25.25, 0), 0xd83a34);
  fig.add(plate([[0, 0.55], [0.4, 0], [0, -0.55], [-0.4, 0]], 0.08).translate(1.4, 24.41, 0.12), GOLD);
  for (const side of [-1, 1]) pennant(fig, side * 1.98, 8.3, r - 0.12);
  for (let i = 0; i < 4; i++) {
    const a = half + (i * Math.PI) / 2, x = Math.sin(a) * (r + 0.35), z = Math.cos(a) * (r + 0.35);
    // Corner turrets hang on corbels above the buttresses.
    fig.add(loft([[5.4, 0.2], [6.6, 1.05], [7, 1.15], [11.2, 1.1], [11.5, 1.35], [12, 1.35]], 10).translate(x, 0, z), stone);
    fig.add(loft([[11.35, 1.3], [11.4, 1.45], [11.6, 1.45], [11.65, 1.3]], 10).translate(x, 0, z), GOLD);
    spire(fig, x, 11.9, z, 1.35, 3.4, roof);
    windowAt(fig, a, r + 1.42, 8.9, 0.3, 1.1);
    fig.add(turned(loft([[0, 0.8, 0.9], [2.6, 0.62, 0.6], [4.6, 0.35, 0.3]], 8, 0.5), 0, a).translate(Math.sin(a) * (r + 0.55), 0, Math.cos(a) * (r + 0.55)), dark);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a);
    windowAt(fig, a, 2.55, 11, 0.42, 1.7);
    if (i === 0) continue;
    fig.add(cloth(1.6, 1.5, 4.2, 2, 0.06, 0.1).rotateY(a).translate(s * (r + 0.28), 7.9, c * (r + 0.28)), 0x2f56b0);
    fig.add(plate([[0, 0.6], [0.42, 0], [0, -0.6], [-0.42, 0]], 0.1).rotateY(a).translate(s * (r + 0.46), 6.2, c * (r + 0.46)), GOLD);
  }
  // The great door faces the camera.
  fig.add(loft([[0, 1.6, 0.4], [2.4, 1.6, 0.4], [3.4, 1.1, 0.36], [3.9, 0.3, 0.3]], 12, 0.45).translate(0, 0.5, r + 0.35), light);
  fig.add(loft([[0, 1.2, 0.4], [2.2, 1.2, 0.4], [3, 0.8, 0.36], [3.3, 0.2, 0.3]], 12, 0.45).translate(0, 0.5, r + 0.5), 0x6b4226);
  fig.add(block(0.08, 2.9, 0.1).translate(0, 1.9, r + 0.93), 0x4a2c18);
  for (const y of [1.3, 2.5]) fig.add(block(2.2, 0.18, 0.1, 0.2).translate(0, y, r + 0.92), IRON);
  windowAt(fig, 0, r + 0.02, 5.3, 0.85, 2.4);
  for (let i = 0; i < 3; i++) fig.add(block(4.2 - i * 0.6, 0.24, 1.1, 0.16).translate(0, 0.12 + i * 0.22, r + 1.25 - i * 0.3), i % 2 ? stone : light);
  return fig;
}
