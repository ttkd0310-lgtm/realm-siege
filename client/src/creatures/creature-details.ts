// The second layer on the large creatures: scales, plates, muscle, fingers, straps and carvings.
import type { BufferGeometry, Object3D } from 'three';
import { chip, egg, loft, plate, strand } from '../comic/sculpt.ts';
import { horn, shade, spike } from './creature-kit.ts';
import type { Kit, V3 } from './creature-kit.ts';

const HALF_PI = Math.PI / 2;
export const SIDES = [-1, 1] as const;

/** A pointed scale lying flat, its free end lifted, pointing along -Z or, for tails, +Z. */
export const scale = (w: number, l: number, away: 1 | -1 = -1): BufferGeometry =>
  plate([[-w * 0.5, 0.15 * l], [w * 0.5, 0.15 * l], [w * 0.55, -l * 0.45], [0, -l], [-w * 0.55, -l * 0.45]], Math.min(w, l) * 0.22).rotateX(HALF_PI + 0.2).rotateY(away > 0 ? Math.PI : 0);

/** Rows of scales over a body lying along Z. Angles run from the spine, 0, down to the belly. */
export function scaleRows(kit: Kit, parent: Object3D, rings: ReadonlyArray<[z: number, w: number, h: number, up?: number]>, angles: ReadonlyArray<number>, w: number, l: number, color: number, away: 1 | -1 = -1, glow = 0): void {
  rings.forEach(([z, rw, rh, up = 0], i) => {
    for (const base of angles) for (const s of base ? SIDES : [1]) {
      const a = (base + (i % 2 ? 0.18 : 0)) * s;
      kit.add(parent, scale(w, l, away), i % 2 ? color : shade(color, 1.14), [Math.sin(a) * rw, up + Math.cos(a) * rh, z], [0, 0, -a], glow);
    }
  });
}

/** Bone barbs or knuckles strung along a jointed insect leg. */
export function barbs(kit: Kit, parent: Object3D, points: ReadonlyArray<V3>, r: number, color: number, s: number): void {
  for (const at of points) kit.add(parent, spike(r, r * 3.6), color, at, [0, 0, -s * 0.9]);
}

/** Links between two points, sagging in the middle. */
export function chainLinks(kit: Kit, parent: Object3D, a: V3, b: V3, n: number, size: number, color: number): void {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    kit.add(parent, chip(i % 2 ? size * 0.4 : size, size * 1.1, i % 2 ? size : size * 0.4), color, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * size * n * 0.16, a[2] + (b[2] - a[2]) * t], [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0]) + HALF_PI]);
  }
}

export interface FrameSize { skin: number; width: number; torso: number; belly: number; wrap: number }

/** Muscle, navel, pouches and fur trim for a two-legged giant. */
export function dressGiantTorso(kit: Kit, body: Object3D, b: FrameSize): void {
  const w = b.width, t = b.torso, lit = shade(b.skin, 1.12), dim = shade(b.skin, 0.8);
  for (const s of SIDES) {
    kit.add(body, egg(w * 0.2, t * 0.14, w * 0.1, 8, 3), lit, [s * w * 0.2, t * 0.78, w * 0.31]);
    kit.add(body, plate([[0, 0.09], [s * w * 0.18, 0.13], [s * w * 0.21, 0.02], [s * w * 0.05, -0.02]], 0.05, 0.02), dim, [s * 0.03, t * 0.98, w * 0.24], [-0.4, 0, 0]);
    if (b.belly < 0.3) for (const y of [0.34, 0.5]) kit.add(body, chip(w * 0.15, t * 0.12, 0.06), lit, [s * w * 0.09, t * y, w * 0.3]);
    // Shoulder blades: the camera sees the back more often than the front.
    kit.add(body, egg(w * 0.17, t * 0.2, w * 0.08, 7, 3), lit, [s * w * 0.24, t * 0.74, -w * 0.31], [0, 0, s * -0.35]);
    kit.add(body, chip(0.15, 0.17, 0.1), b.wrap, [s * w * (0.42 + b.belly * 0.08), 0, w * 0.14], [0, s * 0.9, 0]);
  }
  if (b.belly >= 0.3) kit.add(body, egg(0.05, 0.06, 0.03, 6, 3), dim, [0, t * 0.3, w * (0.29 + b.belly * 0.27) + b.belly * 0.08]);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, rx = w * (0.42 + b.belly * 0.09), rz = w * (0.34 + b.belly * 0.15);
    kit.add(body, plate([[-0.11, 0.03], [0.11, 0.03], [0.07, -0.13], [0.01, -0.07], [-0.05, -0.17]], 0.07, 0.03), i % 2 ? 0x6b4c34 : 0x7d5a3e, [Math.sin(a) * rx, -0.05, Math.cos(a) * rz], [-0.25, a, 0]);
  }
}

/** Wrapped forearm; the fist gets fingers, a thumb and knuckles. */
export function dressGiantArm(kit: Kit, elbow: Object3D, hand: Object3D, a: number, t: number, s: number, skin: number, wrap: number): void {
  for (const [y, k] of [[-0.16, 1.22], [-0.27, 1.32], [-0.38, 1.42]] as const) kit.add(elbow, loft([[-0.045 * t, a * k * 0.94], [-0.03 * t, a * k * 1.03], [0.03 * t, a * k * 1.03], [0.045 * t, a * k * 0.94]], 8), y === -0.27 ? shade(wrap, 1.3) : wrap, [0, t * y, 0]);
  for (let i = 0; i < 4; i++) {
    kit.add(hand, egg(a * 0.36, a * 0.62, a * 0.46, 6, 3), shade(skin, 0.92), [(i - 1.5) * a * 0.68, -a * 0.35, a * 1.3]);
    kit.add(hand, egg(a * 0.3, a * 0.26, a * 0.3, 5, 3), shade(skin, 1.12), [(i - 1.5) * a * 0.7, -a * 1.05, a * 0.75]);
  }
  kit.add(hand, egg(a * 0.42, a * 0.42, a * 0.8, 6, 3), skin, [-s * a * 1.15, a * 0.1, a * 1.05], [0, s * 0.5, 0]);
}

/** Haunch and shoulder muscle on a four-legged beast, with a paler underside. */
export function dressBeastBody(kit: Kit, body: Object3D, l: number, g: number, color: number): void {
  for (const s of SIDES) {
    kit.add(body, egg(g * 0.4, g * 0.72, l * 0.17, 8, 4), shade(color, 1.1), [s * g * 0.78, g * 0.02, l * 0.34], [0.25, 0, 0]);
    kit.add(body, egg(g * 0.38, g * 0.7, l * 0.18, 8, 4), shade(color, 1.1), [s * g * 0.6, g * 0.08, -l * 0.43], [-0.25, 0, 0]);
    for (let i = 0; i < 3; i++) kit.add(body, strand([[s * g * 0.62, g * 0.5, l * (0.12 - i * 0.12)], [s * g * 0.88, g * 0.05, l * (0.11 - i * 0.12)], [s * g * 0.6, -g * 0.5, l * (0.13 - i * 0.12)]], g * 0.055, g * 0.03, 4, 4), shade(color, 0.84));
  }
}

/** Tufts of hair standing along a spine from z0 back to z1. */
export function spineTufts(kit: Kit, body: Object3D, z0: number, z1: number, y: number, n: number, size: number, color: number): void {
  for (let i = 0; i < n; i++) kit.add(body, plate([[-size * 0.4, -size * 0.3], [size * 0.4, -size * 0.3], [size * 0.2, size * 0.7], [0, size * (i % 2 ? 1.3 : 1)], [-size * 0.2, size * 0.6]], size * 0.35, size * 0.1), i % 2 ? color : shade(color, 1.15), [0, y, z0 + ((z1 - z0) * i) / (n - 1)], [-0.95, 0, 0]);
}

/** Bright lines cut into skin, steel or cloth. */
export function runes(kit: Kit, parent: Object3D, marks: ReadonlyArray<[at: V3, size: number, turn?: number]>, color: number, glow: number): void {
  for (const [at, k, turn = 0] of marks) {
    kit.add(parent, plate([[-k * 0.5, 0], [0, -k * 0.7], [k * 0.5, 0], [0, k * 0.7]], k * 0.4), color, at, [0, turn, 0], glow);
  }
}

/** Small mushrooms, cap over stalk. */
export function mushrooms(kit: Kit, parent: Object3D, spots: ReadonlyArray<[at: V3, size: number, lean: number]>, cap: number): void {
  for (const [at, k, lean] of spots) kit.add(parent, loft([[-0.2 * k, k * 0.16], [k * 0.5, k * 0.13], [k * 0.52, k * 0.5], [k * 0.72, k * 0.42], [k * 0.95, k * 0.1]], 7), cap, at, [0, 0, lean]);
}

/** Paired teeth, tusks or claws curling from a jaw. */
export const curl = (s: number, x: number, y: number, z: number, k: number): BufferGeometry => horn([[s * x, y, z], [s * (x + k * 0.5), y + k * 0.4, z + k * 0.5], [s * x, y + k * 1.1, z + k * 0.4]], k * 0.28);
