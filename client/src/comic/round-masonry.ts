// Tiles, leaves and stones laid around something round: spires, domes, towers and tree trunks.
import { BufferGeometry, Matrix4, Vector3 } from 'three';
import type { Figure, Flush } from './figure.ts';
import { hash } from './landscape.ts';
import { addToned, solid, tile, tint } from './masonry.ts';
import { loft, strand } from './sculpt.ts';

/** The way a round surface looks at a point: away from its axis, tipped up by `rise`. */
const around = (x: number, z: number, rise: number): Flush => (px, _y, pz) => {
  const dx = px - x, dz = pz - z, l = Math.hypot(dx, dz) || 1, k = Math.hypot(1, rise);
  return [dx / l / k, rise / k, dz / l / k];
};

export interface RoofLook {
  /** Courses from eave to tip, and how wide one tile is at the eave. */
  rows?: number;
  size?: number;
  /** Width of a tile's lower end against its full width: 0.52 is clipped, near 0 is a leaf. */
  tip?: number;
}

/** Radius of a profile of [height, radius] points at height `y`. */
function radiusAt(profile: ReadonlyArray<[y: number, r: number]>, y: number): number {
  for (let i = 1; i < profile.length; i++) {
    const [y0, r0] = profile[i - 1], [y1, r1] = profile[i];
    if (y <= y1) return r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0 || 1));
  }
  return profile[profile.length - 1][1];
}

/** A round roof covered in overlapping tiles. `profile` runs from the eave up to the tip. */
export function tiledRound(fig: Figure, x: number, y: number, z: number, profile: ReadonlyArray<[y: number, r: number]>, color: number, look: RoofLook = {}): void {
  const { rows = 4, size = 0.7, tip = 0.52 } = look, high = profile[profile.length - 1][0];
  // A darker core closes the gaps, so nothing shows between two tiles.
  fig.add(loft([[-0.05, profile[0][1] * 0.8], ...profile.map(([h, r]): [number, number] => [h, Math.max(0.03, r * 0.94)])], 12).translate(x, y, z), tint(color, 0.5));
  for (let row = 0; row < rows; row++) {
    const y0 = (row / rows) * high, y1 = ((row + 1) / rows) * high, r0 = radiusAt(profile, y0), r1 = radiusAt(profile, y1);
    const run = Math.hypot(r0 - r1, y1 - y0), n = Math.max(5, Math.round((Math.PI * 2 * r0) / size)), pieces: BufferGeometry[][] = [[], [], []];
    for (let i = 0; i < n; i++) {
      const roll = hash(row * 13 + n, i + 7), a = ((i + (row % 2) / 2) / n) * Math.PI * 2, out = new Vector3(Math.sin(a), 0, Math.cos(a));
      const down = new Vector3(out.x * (r0 - r1), y0 - y1, out.z * (r0 - r1)).divideScalar(run), up = new Vector3(out.x * (y1 - y0), r0 - r1, out.z * (y1 - y0)).divideScalar(run);
      const mid = (r0 + r1) / 2, lift = 0.05 + roll * 0.03;
      const at = new Matrix4().makeBasis(new Vector3(out.z, 0, -out.x), up, down)
        .setPosition(x + out.x * mid + up.x * lift, y + (y0 + y1) / 2 + up.y * lift, z + out.z * mid + up.z * lift);
      pieces[roll < 0.26 ? 0 : roll > 0.78 ? 2 : 1].push(tile(((Math.PI * 2 * r0) / n) * 1.04, run * 1.3, 0.09, tip, Math.min(1, (r1 + 0.04) / r0)).rotateX(0.1).applyMatrix4(at));
    }
    addToned(fig, pieces, [tint(color, 0.76), color, tint(color, 1.24)], around(x, z, (r0 - r1) / (y1 - y0)));
  }
}

/** Stones in staggered courses around a tower whose radius runs from `r0` at `low` to `r1` at `high`. */
export function roundStone(fig: Figure, x: number, z: number, r0: number, r1: number, low: number, high: number, rows: number, tones: ReadonlyArray<number>, seed: number, wide = 0.95): void {
  const pieces: BufferGeometry[][] = tones.map(() => []), rise = (high - low) / rows, n = Math.max(6, Math.round((Math.PI * 2 * Math.max(r0, r1)) / wide));
  for (let row = 0; row < rows; row++) for (let i = 0; i < n; i++) {
    const jitter = (k: number): number => (hash(seed + row * 5, k % n) - 0.5) * 0.3;
    const a = ((i + (row % 2) / 2 + jitter(i)) / n) * Math.PI * 2, b = ((i + 1 + (row % 2) / 2 + jitter(i + 1)) / n) * Math.PI * 2, gap = 0.045;
    const pos: number[] = [], normal: number[] = [], bottom = low + row * rise + gap, top = bottom + rise - gap * 2;
    // Four corners on the outside, then the same four sunk into the wall.
    for (const depth of [0.09, -0.08]) for (const [turn, h] of [[a, bottom], [b, bottom], [b, top], [a, top]] as const) {
      const r = r0 + (r1 - r0) * ((h - low) / (high - low)), side = turn === a ? gap : -gap, t = turn + side / r;
      pos.push(x + Math.sin(t) * (r + depth), h, z + Math.cos(t) * (r + depth));
      normal.push(Math.sin(t), 0, Math.cos(t));
    }
    const roll = hash(seed + row * 11, i + 3);
    pieces[roll < 0.5 ? 0 : roll < 0.78 ? 1 : 2].push(solid(pos, normal, [0, 1, 2, 0, 2, 3, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0]));
  }
  addToned(fig, pieces, tones, around(x, z, 0));
}

/** Ridges of bark running up a trunk. */
export function bark(fig: Figure, x: number, z: number, r0: number, r1: number, low: number, high: number, count: number, color: number): void {
  for (let i = 0; i < count; i++) {
    const a = ((i + hash(i, 61) * 0.5) / count) * Math.PI * 2, b = a + (hash(i, 62) - 0.5) * 0.5, m = (r0 + r1) / 2 * 0.97;
    fig.add(strand([[x + Math.sin(a) * r0, low, z + Math.cos(a) * r0], [x + Math.sin(b) * m, (low + high) / 2, z + Math.cos(b) * m], [x + Math.sin(a) * r1, high - hash(i, 63) * 0.4, z + Math.cos(a) * r1]], 0.13, 0.04, 4, 4), i % 3 ? tint(color, 0.78) : tint(color, 1.16));
  }
}
