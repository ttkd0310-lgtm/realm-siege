// The second layer on a two-legged fighter: armour lames, scales, seams, pouches and straps.
// Everything here is flat plates and thin rings, cheap enough to repeat over a whole crowd.
import { TorusGeometry } from 'three';
import type { FactionId } from '../../../shared/actor-types.ts';
import { shade } from '../creatures/creature-kit.ts';
import type { Figure, Rig } from './figure.ts';
import { chip, cloth, egg, hoop, loft, plate, strand, thorn, turned, type V3 } from './sculpt.ts';
import type { Recipe } from './trooper.ts';

const GOLD = 0xe0b03c, LEATHER = 0x6b4226, DARK = 0x3a2a24, BONE = 0xf0e6cc;
const diamond = (w: number, h: number, thick = 0.05): ReturnType<typeof plate> => plate([[-w, 0], [0, -h], [w, 0], [0, h]], thick, 0.02);
/** Points spread over the front half of a waist or hem, as [x, z, turn]. */
const fringe = (n: number, rx: number, rz: number, reach = Math.PI * 2): Array<[number, number, number]> =>
  Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n - 0.5) * reach; return [Math.sin(a) * rx, Math.cos(a) * rz, a]; });

export function dressLegs(fig: Figure, r: Recipe, x: number, s: number, step: Rig, stout: number): void {
  const metal = r.metal ?? 0xb9c2d0;
  if (r.body === 'plate') {
    fig.add(turned(diamond(0.1, 0.13, 0.09), -0.1).translate(x * 1.1, 0.44, 0.15), shade(metal, 1.35), step);
    fig.add(hoop([x * 1.1, 0.2, 0.02], [x * 1.1, 0.25, 0.02], 0.13, 7), r.trim, step);
  } else if (r.body === 'stone') {
    fig.add(turned(chip(0.2, 0.17, 0.12), 0.2, s * 0.2, 0.15).translate(x * 1.12, 0.42, 0.15 * stout), shade(r.cloth, 1.2), step);
  } else {
    // A turned-down cuff and one strap with its buckle.
    fig.add(hoop([x * 1.1, 0.36, 0], [x * 1.1, 0.43, 0], 0.155, 7), 0x7d5638, step);
    fig.add(hoop([x * 1.1, 0.17, 0.02], [x * 1.1, 0.21, 0.02], 0.13, 7), DARK, step);
    fig.add(chip(0.06, 0.06, 0.03).translate(x * 1.1, 0.19, 0.16), GOLD, step);
  }
}

export function dressTrunk(fig: Figure, r: Recipe, w: number): void {
  const metal = r.metal ?? 0xb9c2d0, add = fig.add.bind(fig);
  switch (r.body) {
    case 'plate':
      // Tassets over the hips, a ridge down the breastplate and a collar.
      for (const s of [-1, 1]) for (const [k, y] of [[0.13, 0.72], [0.11, 0.6]] as const) add(turned(plate([[-k, 0.06], [k, 0.06], [k * 0.9, -0.12], [0, -0.17], [-k * 0.9, -0.12]], 0.05, 0.03), -0.12, s * 0.95).translate(s * 0.245 * w, y, 0.14), y > 0.7 ? metal : shade(metal, 0.8));
      add(plate([[-0.022, 0.2], [0.022, 0.2], [0.03, -0.18], [-0.03, -0.18]], 0.06, 0.02).translate(0, 1.1, 0.275), shade(metal, 1.4));
      add(hoop([0, 1.31, 0.01], [0, 1.38, 0.02], 0.175, 9), r.trim);
      for (const s of [-1, 1]) add(chip(0.04, 0.04, 0.03).translate(s * 0.13, 1.24, 0.25), GOLD);
      add(diamond(0.09, 0.16).translate(0, 1.1, -0.26), r.trim);
      break;
    case 'mail':
      // Overlapping scales below the belt.
      for (const [y, n, k] of [[0.62, 9, 0.29], [0.49, 10, 0.315]] as const) for (const [x, z, a] of fringe(n, k * w, k * 0.87)) add(turned(plate([[-0.085, 0.06], [0.085, 0.06], [0, -0.1]], 0.04, 0.02), -0.22, a).translate(x, y, z), shade(metal, y > 0.5 ? 0.82 : 1.2));
      add(hoop([0, 1.31, 0], [0, 1.37, 0], 0.17, 8), r.trim);
      add(diamond(0.09, 0.1).translate(0, 1.08, 0.29), GOLD);
      break;
    case 'tunic':
      add(loft([[0.42, 0.3 * w, 0.25], [0.43, 0.335 * w, 0.285], [0.49, 0.33 * w, 0.28]], 9), r.trim);
      add(plate([[-0.13, 0.1], [0, 0.04], [0.13, 0.1], [0.04, -0.1], [-0.04, -0.1]], 0.05, 0.02).translate(0, 1.26, 0.2), r.trim);
      for (const y of [1.14, 1.06, 0.98]) add(chip(0.1, 0.018, 0.03).translate(0, y, 0.255), BONE);
      pouch(fig, -0.24 * w, 0.7, 0.13, -0.9);
      break;
    case 'bare': {
      const skin = r.skin ?? 0xf0c39a;
      for (const s of [-1, 1]) {
        add(egg(0.135 * w, 0.085, 0.07, 6, 3).translate(s * 0.13 * w, 1.15, 0.2), shade(skin, 1.1));
        add(chip(0.07 * w, 0.055, 0.03).translate(s * 0.05 * w, 0.99, 0.215), shade(skin, 0.85));
      }
      // Teeth on a cord.
      for (const [x, z, a] of fringe(5, 0.2 * w, 0.27, 1.7)) add(turned(plate([[-0.03, 0.03], [0.03, 0.03], [0, -0.1]], 0.03), 0, a).translate(x, 1.24 - Math.cos(a) * 0.05, z), BONE);
      pouch(fig, 0.25 * w, 0.7, 0.12, 0.9);
      break;
    }
    case 'robe': case 'gown': {
      // Deep folds in the skirt, a mantle on the shoulders and signs along the hem.
      for (const [x, z, a] of fringe(8, 0.355 * w, 0.34)) add(turned(plate([[-0.028, 0.3], [0.028, 0.3], [0.05, -0.33], [-0.05, -0.33]], 0.05, 0.02), -0.26, a).translate(x, 0.48, z), shade(r.cloth, 0.7));
      for (const [x, z, a] of fringe(7, 0.48 * w, 0.475)) add(turned(diamond(0.045, 0.045, 0.03), 0, a).translate(x, 0.1, z), r.glow ?? GOLD, undefined, r.glow ? 0.7 : 0);
      add(loft([[1.1, 0.325 * w, 0.25], [1.13, 0.345 * w, 0.27], [1.3, 0.22 * w, 0.18], [1.38, 0.13, 0.13]], 9), shade(r.cloth, 0.8));
      add(hoop([0, 1.1, 0.0], [0, 1.135, 0.0], 0.3, 9).scale(1.15 * w, 1, 0.92), r.trim);
      add(egg(0.05, 0.05, 0.035, 6, 3).translate(0, 1.21, 0.25), r.glow ?? GOLD, undefined, r.glow ? 1.2 : 0);
      break;
    }
    case 'bones':
      for (const s of [-1, 1]) add(turned(plate([[-0.03, -0.06], [0.1, 0], [0.12, 0.13], [0, 0.1]], 0.05), 0, s > 0 ? 0 : Math.PI, 0).translate(s * 0.09, 0.72, 0.02), shade(r.skin ?? 0xe4dcc4, 0.85));
      add(chip(0.05, 0.22, 0.04).translate(0, 1.18, 0.17), shade(r.skin ?? 0xe4dcc4, 0.9));
      break;
    default:
      // Living rock: slabs on chest and back, and seams that let the light out.
      for (const [x, y, z, k, a] of [[-0.17, 1.2, 0.22, 0.2, 0.2], [0.18, 1.17, 0.22, 0.17, -0.3], [0.12, 1.16, -0.24, 0.22, 0.4], [-0.16, 1.08, -0.23, 0.18, -0.2]] as const) add(turned(chip(k * w, k * 0.8, 0.1), 0.1, 0, a).translate(x * w, y, z), shade(r.cloth, a > 0 ? 1.18 : 0.8));
      if (r.glow) for (const s of [-1, 1]) for (const z of [0.255, -0.265]) add(plate([[s * 0.03, 0.98], [s * 0.1, 1.05], [s * 0.05, 1.12], [s * 0.24, 1.24], [s * 0.1, 1.1], [s * 0.14, 1.03]], 0.05).translate(0, 0, z), r.glow, undefined, 1.1);
      for (const [x, z] of [[-0.2, -0.05], [0.24, 0.06]] as const) add(egg(0.12, 0.05, 0.12, 6, 3).translate(x * w, 1.36, z), r.trim);
  }
}

function pouch(fig: Figure, x: number, y: number, z: number, turn: number): void {
  fig.add(chip(0.13, 0.14, 0.09).rotateY(turn).translate(x, y, z), LEATHER);
  fig.add(plate([[-0.075, 0.05], [0.075, 0.05], [0.05, -0.04], [-0.05, -0.04]], 0.03, 0.055).rotateY(turn).translate(x, y + 0.03, z), 0x8a5a34);
}

/** Bracers, elbow plates and armbands. */
export function dressArm(fig: Figure, r: Recipe, shoulder: V3, elbow: V3, hand: V3, thick: number, rig: Rig): void {
  const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const band = (a: V3, b: V3, from: number, to: number, k: number, color: number): void => { fig.add(hoop(mix(a, b, from), mix(a, b, to), thick * k, 6), color, rig); };
  if (r.body === 'plate') {
    fig.add(egg(thick * 1.25, thick * 1.25, thick * 1.25, 6, 3).translate(...elbow), shade(r.metal ?? 0xb9c2d0, 1.25), rig);
    band(elbow, hand, 0.62, 0.86, 1.32, r.trim);
  } else if (r.body === 'mail' || r.body === 'tunic') {
    band(elbow, hand, 0.35, 0.85, 1.22, LEATHER);
    band(elbow, hand, 0.52, 0.62, 1.34, r.body === 'mail' ? r.trim : GOLD);
  } else if (r.body === 'bare') {
    band(shoulder, elbow, 0.55, 0.72, 1.22, GOLD);
    band(elbow, hand, 0.3, 0.86, 1.2, LEATHER);
  } else if (r.body === 'stone') band(elbow, hand, 0.4, 0.62, 1.16, r.glow ?? r.trim);
}

export function dressShoulders(fig: Figure, r: Recipe, x: number, s: number): void {
  const metal = r.metal ?? 0xb9c2d0;
  if (r.shoulders === 'big') {
    fig.add(turned(plate([[-0.03, 0], [0.03, 0], [0.05, 0.12], [0, 0.2], [-0.05, 0.12]], 0.2), 0, 0, s * -0.55).translate(x * 1.1, 1.4, 0), shade(metal, 1.25));
    for (const z of [-0.12, 0.12]) fig.add(chip(0.045, 0.045, 0.045).translate(x * 1.18, 1.34, z), GOLD);
  } else if (r.shoulders === 'small') fig.add(turned(hoop([0, -0.05, 0], [0, 0, 0], 0.165, 8), 0, 0, s * -0.2).translate(x * 1.03, 1.29, 0), r.trim);
  else if (r.shoulders === 'spikes') for (const z of [-0.1, 0.1]) fig.add(turned(thorn(0.04, 0.17, 4), z * 5, 0, s * -0.9).translate(x * 1.12, 1.34, z), 0xe9e0c8);
}

/** The clasp, the emblem and the darker lining of a cape. */
export function dressCape(fig: Figure, r: Recipe, w: number): void {
  const swing: Rig = [1.33, -0.2, 0.1, -0.12];
  fig.add(diamond(0.13, 0.19, 0.05).translate(0, 0.98, -0.31), r.glow ?? GOLD, swing);
  fig.add(diamond(0.07, 0.11, 0.09).translate(0, 0.98, -0.32), r.cloth, swing);
  for (const s of [-1, 1]) fig.add(egg(0.05, 0.05, 0.04, 5, 3).translate(s * 0.2 * w, 1.33, 0.13), GOLD);
}

/** What only a hero wears, in the manner of their people. */
export function regalia(fig: Figure, faction: FactionId, r: Recipe): void {
  const w = r.bulk ?? 1, glow = r.glow ?? r.trim, swing: Rig = [1.33, -0.2, 0.1, -0.12], add = fig.add.bind(fig);
  if (r.back === 'cape') {
    // A second, longer cloak under the first with a bright hem.
    add(cloth(0.52 * w, 0.92 * w, 1.14, 3, 0.05, 0.3).translate(0, 1.32, -0.23), shade(r.trim, 0.6), swing);
    add(cloth(0.86 * w, 0.94 * w, 0.1, 3, 0.05, 0.04).translate(0, 0.28, -0.5), GOLD, swing);
  }
  if (faction === 'holy') {
    add(new TorusGeometry(0.36, 0.022, 5, 20).translate(0, 1.72, -0.24), 0xffe07a, undefined, 1.3);
    for (let i = 0; i < 12; i++) add(turned(plate([[-0.03, 0.38], [0.03, 0.38], [0, i % 2 ? 0.5 : 0.62]], 0.03), 0, 0, i * 0.5236).translate(0, 1.72, -0.24), 0xffe07a, undefined, 1.1);
    add(diamond(0.09, 0.13, 0.08).translate(0, 1.12, 0.3), 0xc22f38, undefined, 0.5);
    for (const s of [-1, 1]) add(turned(cloth(0.16, 0.2, 0.62, 1, 0.02, -0.04), 0, s * 0.5).translate(s * 0.2, 0.76, 0.2), 0xfff6e0);
  } else if (faction === 'ivory') {
    for (const [x, y, z, k] of [[-0.62, 1.75, -0.1, 0.11], [0.5, 2.1, -0.28, 0.13], [-0.34, 2.18, -0.34, 0.09]] as const) add(turned(loft([[-k * 1.7, 0.01], [0, k], [k * 1.7, 0.01]], 5), 0.2, 0, x * 0.4).translate(x, y, z), glow, undefined, 1.3);
    add(plate([[-0.3, 0], [0, -0.12], [0.3, 0], [0.42, 0.42], [0.2, 0.28], [0, 0.46], [-0.2, 0.28], [-0.42, 0.42]], 0.05).rotateX(-0.25).translate(0, 1.36, -0.2), 0x4a2f96);
    for (const s of [-1, 1]) add(strand([[s * 0.12, 1.24, 0.24], [s * 0.2, 0.9, 0.24], [s * 0.3, 0.3, 0.42]], 0.028, 0.028, 4, 5), GOLD);
    for (const y of [0.72, 0.52, 0.32]) add(diamond(0.055, 0.075, 0.04).translate(0, y, 0.3 + (0.86 - y) * 0.27), glow, undefined, 1.1);
  } else if (faction === 'fury') {
    // A mane of fur, a skull at the belt, chains and war paint.
    for (const [x, z, a] of fringe(9, 0.36 * w, 0.2)) add(turned(plate([[-0.09, 0.08], [0.09, 0.08], [0.03, -0.24], [-0.05, -0.17]], 0.09, 0.04), -0.5, a).translate(x, 1.36, z), a % 0.8 > 0 ? 0x7a5636 : 0x5a3c28);
    add(egg(0.1, 0.11, 0.08, 7, 4).translate(0, 0.72, 0.31), BONE);
    for (const s of [-1, 1]) {
      add(chip(0.035, 0.04, 0.03).translate(s * 0.04, 0.73, 0.385), 0x2a1420);
      add(strand([[s * 0.1, 0.78, 0.29], [s * 0.26, 0.66, 0.27], [s * 0.38, 0.8, 0.12]], 0.024, 0.024, 4, 5), 0x8d93a0);
      for (const y of [1.2, 1.1]) add(turned(chip(0.17, 0.035, 0.03), 0, 0, s * 0.35).translate(s * 0.19 * w, y, 0.31), 0xd83a22);
      add(turned(thorn(0.07, 0.36, 5), 0, 0, s * -0.6).translate(s * 0.42 * w, 1.42, 0), BONE);
    }
  } else {
    for (const [x, z, a] of fringe(11, 0.34 * w, 0.23)) add(turned(plate([[0, 0.08], [0.08, -0.04], [0, -0.26], [-0.08, -0.04]], 0.04, 0.03), -0.5, a).translate(x, 1.33, z), Math.abs(a) % 1.1 > 0.5 ? 0x4fb05a : 0x86d06a);
    for (const s of [-1, 1]) {
      add(strand([[s * 0.1, 1.24, 0.25], [s * 0.24, 1, 0.2], [s * 0.05, 0.86, 0.27], [s * 0.26, 0.6, 0.25]], 0.026, 0.02, 4, 7), 0x6b4a2c);
      for (const [x, y] of [[0.22, 1.02], [0.2, 0.62]] as const) add(egg(0.045, 0.045, 0.04, 5, 3).translate(s * x, y, 0.27), glow, undefined, 1.4);
    }
    for (const [x, y, z] of [[-0.55, 1.8, 0.15], [0.62, 1.45, -0.2], [0.35, 2.25, -0.1]] as const) for (const s of [-1, 1]) add(turned(plate([[0, 0], [0.09, 0.08], [0.1, -0.02], [0.03, -0.07]].map(([u, v]) => [u * s, v] as [number, number]), 0.02), -0.5, s * 0.5).translate(x, y, z), glow, undefined, 1.2);
  }
}
