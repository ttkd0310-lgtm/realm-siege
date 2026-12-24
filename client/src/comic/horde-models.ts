// Monsters whose bodies are not a person in armour. Same conventions as the troopers.
import { flap, Figure } from './figure.ts';
import type { Rig } from './figure.ts';
import { block, bone, cloth, egg, loft, plate, strand, thorn, turned, type V3 } from './sculpt.ts';
import { shade } from '../creatures/creature-kit.ts';
import { jewel, leaf } from './regalia.ts';

const DARK = 0x17101c, BONE = 0xe4dcc4;

function eyes(fig: Figure, x: number, y: number, z: number, color: number, r = 0.035): void {
  for (const s of [-1, 1]) {
    fig.add(jewel(r * 2.46, r * 1.45).rotateZ(s * 0.31).translate(s * x, y, z), DARK);
    fig.add(jewel(r * 1.8, r * 0.86).rotateZ(s * 0.31).translate(s * x, y, z + 0.024), color, undefined, 2);
  }
}
function claws(fig: Figure, [x, y, z]: V3, rig: Rig, size = 1): void {
  for (const dx of [-0.07, 0, 0.07]) fig.add(strand([[x + dx * size, y, z], [x + dx * 1.4 * size, y - 0.02, z + 0.14 * size], [x + dx * 1.4 * size, y - 0.14 * size, z + 0.24 * size]], 0.035 * size, 0.008, 4, 3), BONE, rig);
}

/** A hunched sprinter: long arms, a ridge of bone and a wide jaw. */
export function ghoul(): Figure {
  const fig = new Figure(), c = 0x7f9a68, d = 0x5a7048;
  for (const s of [-1, 1]) {
    const leg: Rig = [0.62, -0.18, s * 0.95, 0], arm: Rig = [1, 0.3, s * -0.7, 0.9], x = s * 0.17;
    fig.add(bone([x, 0.62, -0.18], [x * 1.4, 0.38, 0.14], 0.12, 0.09), c, leg).add(bone([x * 1.4, 0.38, 0.14], [x * 1.4, 0.08, -0.1], 0.08, 0.055), c, leg);
    fig.add(egg(0.08, 0.05, 0.17, 6, 3).translate(x * 1.4, 0.05, 0), d, leg);
    fig.add(bone([s * 0.3, 1, 0.3], [s * 0.47, 0.68, 0.36], 0.1, 0.075), c, arm).add(bone([s * 0.47, 0.68, 0.36], [s * 0.4, 0.36, 0.66], 0.075, 0.085), c, arm);
    claws(fig, [s * 0.4, 0.33, 0.7], arm, 1.15);
    fig.add(leaf(0.13, 0.371).rotateX(-0.58).rotateZ(-s * 0.71).translate(s * 0.265, 0.958, 0.331), 0x50445a, arm);
    fig.add(thorn(0.052, 0.246).rotateZ(-s * 0.79).translate(s * 0.29, 1.073, 0.268), BONE, arm);
    fig.add(plate([[0, 0], [s * 0.15, 0.072], [s * 0.133, 0.134], [0, 0.068]], 0.045).translate(s * 0.014, 1.188, 0.773), d);
    fig.add(turned(thorn(0.05, 0.24, 4), -0.9, 0, s * -0.7).translate(s * 0.17, 1.2, 0.56), c);
  }
  fig.add(loft([[-0.1, 0.14, 0.14], [0, 0.2, 0.19], [0.3, 0.22, 0.2], [0.58, 0.32, 0.25], [0.76, 0.2, 0.17]], 9).rotateX(0.85).translate(0, 0.64, -0.16), c);
  for (let i = 0; i < 4; i++) fig.add(turned(thorn(0.06, 0.2, 4), -0.5).translate(0, 0.88 + i * 0.09, -0.16 + i * 0.13), BONE);
  fig.add(egg(0.22, 0.2, 0.24, 8, 4).translate(0, 1.12, 0.58), c);
  fig.add(egg(0.17, 0.07, 0.17, 8, 3).translate(0, 0.97, 0.68), d);
  fig.add(block(0.24, 0.05, 0.1, 0.3).translate(0, 1.03, 0.76), DARK);
  for (const x of [-0.09, -0.03, 0.03, 0.09]) fig.add(turned(thorn(0.02, 0.08, 4), Math.PI).translate(x, 1.06, 0.8), 0xffffff);
  eyes(fig, 0.095, 1.17, 0.78, 0xffd23a);
  fig.add(cloth(0.34, 0.28, 0.3, 2, 0.04, -0.04).translate(0, 0.62, 0.04), 0x6a4038);
  return fig;
}

/** A bloated corpse with one huge arm. */
export function zombie(): Figure {
  const fig = new Figure(), c = 0x86a274, d = 0x5f7a52;
  for (const s of [-1, 1]) {
    const leg: Rig = [0.6, 0, s * 0.4, 0];
    fig.add(bone([s * 0.22, 0.6, 0], [s * 0.25, 0.24, 0.03], 0.18, 0.16), 0x4a4458, leg);
    fig.add(egg(0.16, 0.11, 0.23, 7, 3).translate(s * 0.25, 0.1, 0.07), d, leg);
  }
  fig.add(loft([[0.48, 0.24, 0.24], [0.66, 0.42, 0.42, 0, 0.06], [0.9, 0.47, 0.46, 0, 0.08], [1.2, 0.42, 0.33], [1.4, 0.24, 0.2]], 10), c);
  fig.add(loft([[0.5, 0.36, 0.34], [0.56, 0.45, 0.44, 0, 0.05], [0.7, 0.46, 0.45, 0, 0.05], [0.74, 0.4, 0.4, 0, 0.05]], 10), 0x6a5a3a);
  for (const [x, y, z] of [[-0.18, 1.02, 0.48], [0.1, 0.92, 0.54], [0.24, 1.14, 0.38]] as const) fig.add(egg(0.06, 0.05, 0.03, 5, 3).translate(x, y, z), 0xb0425a);
  const big: Rig = [1.22, 0, 0.3, 1], small: Rig = [1.2, 0, -0.3, 0.2];
  fig.add(loft([[0.48, 0.218], [0.54, 0.256], [0.76, 0.226]], 8).translate(0.666, 0, 0.26), 0x5e5264, big);
  for (const s of [-1, 1]) {
    fig.add(thorn(0.075, 0.27).rotateZ(-s * 1.14).translate(0.666 + s * 0.193, 0.626, 0.26), BONE, big);
    fig.add(plate([[0, 0], [s * 0.32, 0.18], [s * 0.24, 0], [0, -0.11]], 0.071).translate(0, 1.229, 0.361), 0x543240);
  }
  fig.add(jewel(0.116, 0.144).translate(0, 1.228, 0.415), 0x94d245, undefined, 0.5);
  fig.add(bone([0.44, 1.22, 0], [0.68, 0.8, 0.12], 0.19, 0.17), c, big).add(bone([0.68, 0.8, 0.12], [0.66, 0.42, 0.34], 0.17, 0.23), c, big);
  fig.add(egg(0.27, 0.23, 0.27, 8, 4).translate(0.66, 0.36, 0.42), d, big);
  fig.add(bone([-0.42, 1.2, 0], [-0.56, 0.94, 0.26], 0.12, 0.1), c, small).add(bone([-0.56, 0.94, 0.26], [-0.5, 0.92, 0.62], 0.1, 0.08), c, small);
  claws(fig, [-0.5, 0.92, 0.66], small, 0.8);
  fig.add(egg(0.23, 0.24, 0.22, 8, 4).translate(-0.06, 1.58, 0.1), c);
  fig.add(egg(0.17, 0.08, 0.14, 7, 3).translate(-0.06, 1.42, 0.18), d);
  fig.add(block(0.2, 0.05, 0.06, 0.3).translate(-0.06, 1.48, 0.29), DARK);
  fig.add(egg(0.06, 0.06, 0.04, 6, 3).translate(-0.14, 1.62, 0.3), 0xf8f0c0, undefined, 1.4);
  fig.add(egg(0.045, 0.02, 0.03, 5, 3).translate(0.04, 1.6, 0.3), DARK);
  for (const x of [-0.16, 0, 0.1]) fig.add(turned(thorn(0.03, 0.2, 4), -0.2, 0, x * -2).translate(x, 1.77, 0.04), 0x3a3040);
  fig.add(bone([0.1, 1.3, -0.3], [-0.24, 1.72, -0.42], 0.03, 0.03, 4), 0x7a4e2a).add(turned(block(0.2, 0.16, 0.08), 0, 0, 0.7).translate(-0.28, 1.76, -0.43), 0x8d93a0);
  return fig;
}

/** A hooded ghost with a tattered trail, lit from inside. */
export function wraith(): Figure {
  const fig = new Figure(), c = 0x5f86c4, d = 0x35508a, light = 0xa8f4ff;
  fig.add(loft([[0.12, 0.03, 0.03, 0, -0.32], [0.3, 0.12, 0.1, 0, -0.24], [0.62, 0.24, 0.2, 0, -0.1], [1, 0.27, 0.21], [1.24, 0.33, 0.23], [1.36, 0.2, 0.17]], 9), c);
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.5, x = Math.sin(a) * 0.24;
    fig.add(strand([[x, 0.8, -0.1], [x * 1.5, 0.45, -0.2], [x * 1.3, 0.1 + (i % 2) * 0.12, -0.46]], 0.1, 0.012, 5, 4, 0.5), i % 2 ? c : d, [0.8, 0, i % 2 ? 0.2 : -0.2, 0]);
  }
  fig.add(loft([[-0.28, 0.27, 0.2, 0, -0.08], [-0.05, 0.27, 0.22, 0, -0.08], [0.15, 0.26, 0.25, 0, -0.03], [0.3, 0.14, 0.18, 0, -0.08], [0.44, 0.02, 0.04, 0, -0.26]], 9).translate(0, 1.6, 0), d);
  fig.add(egg(0.18, 0.2, 0.08, 8, 4).translate(0, 1.58, 0.15), DARK);
  eyes(fig, 0.075, 1.62, 0.22, light, 0.036);
  fig.add(jewel(0.144, 0.264).translate(0, 1.106, 0.248), DARK);
  fig.add(jewel(0.079, 0.17).translate(0, 1.106, 0.279), light, undefined, 1.2);
  for (const s of [-1, 1]) for (const i of [0, 1]) {
    fig.add(leaf(0.118, 0.45).rotateZ(-s * (1.05 + i * 0.6)).translate(s * 0.161, 1.263, 0.083), i ? d : 0x91c1ef);
  }
  for (const s of [-1, 1]) {
    const arm: Rig = [1.24, 0, s * 0.12, 0.7];
    fig.add(loft([[0, 0.07], [0.06, 0.1], [0.42, 0.17], [0.46, 0.13]], 7).rotateX(Math.PI / 2 + 0.25).translate(s * 0.36, 1.24, 0.02), c, arm);
    for (const dx of [-0.07, 0, 0.07]) fig.add(strand([[s * 0.36 + dx, 1.13, 0.46], [s * 0.36 + dx * 1.5, 1.14, 0.64], [s * 0.36 + dx * 1.6, 1, 0.78]], 0.028, 0.008, 4, 3), light, arm, 1.1);
  }
  return fig;
}

/** A grinning imp carrying a bomb bigger than itself. */
export function bomber(): Figure {
  const fig = new Figure(), c = 0xe0592e, d = 0x9c3420;
  for (const s of [-1, 1]) {
    const leg: Rig = [0.42, 0, s * 1, 0];
    fig.add(bone([s * 0.12, 0.42, 0], [s * 0.15, 0.12, 0.03], 0.09, 0.07), c, leg).add(egg(0.09, 0.06, 0.17, 6, 3).translate(s * 0.15, 0.06, 0.07), d, leg);
    fig.add(bone([s * 0.22, 0.86, 0], [s * 0.42, 1.12, 0.02], 0.075, 0.065), c).add(bone([s * 0.42, 1.12, 0.02], [s * 0.32, 1.42, 0.05], 0.065, 0.08), c);
    fig.add(turned(plate([[0, -0.07], [0.34, 0.12], [0.1, 0.12], [0, 0.1]].map(([x, y]) => [x * s, y] as [number, number]), 0.06), 0).translate(s * 0.2, 1.02, 0.02), c);
  }
  fig.add(loft([[0.34, 0.15, 0.13], [0.46, 0.24, 0.21], [0.64, 0.25, 0.22, 0, 0.02], [0.84, 0.2, 0.16], [0.92, 0.1, 0.1]], 9), c);
  fig.add(cloth(0.3, 0.3, 0.24, 2, 0.03, -0.02).translate(0, 0.5, 0.2), 0x5a3a26);
  fig.add(egg(0.24, 0.2, 0.22, 8, 4).translate(0, 1.04, 0.08), c);
  fig.add(turned(plate([[-0.15, 0.04], [0, 0], [0.15, 0.04], [0.09, -0.07], [-0.09, -0.07]], 0.05, 0.02), 0).translate(0, 0.98, 0.29), 0xfff0d0);
  eyes(fig, 0.095, 1.09, 0.28, 0xfff06a, 0.042);
  fig.add(egg(0.46, 0.46, 0.46, 11, 6).translate(0, 1.72, 0.02), 0x2c2a38);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    fig.add(jewel(0.063, 0.13).rotateX(-0.47).rotateY(a).translate(Math.sin(a) * 0.413, 1.912, 0.02 + Math.cos(a) * 0.413), 0xff8135, undefined, 0.92);
  }
  fig.add(loft([[0, 0.47], [0.02, 0.49], [0.1, 0.49], [0.12, 0.47]], 11).translate(0, 1.68, 0.02), 0xb0452a);
  fig.add(loft([[0, 0.13], [0.03, 0.14], [0.12, 0.12]], 7).translate(0, 2.13, 0.02), 0x6d7383);
  fig.add(strand([[0, 2.22, 0.02], [0.04, 2.38, 0.02], [0.16, 2.44, 0.02]], 0.03, 0.025, 4, 3), 0xc9a878);
  fig.add(egg(0.1, 0.1, 0.1, 6, 3).translate(0.18, 2.46, 0.02), 0xffd24a, undefined, 2.4);
  fig.add(egg(0.12, 0.13, 0.04, 6, 3).translate(0, 1.76, 0.47), BONE);
  for (const s of [-1, 1]) fig.add(egg(0.032, 0.036, 0.02, 5, 3).translate(s * 0.045, 1.78, 0.51), DARK);
  return fig;
}

const WING: Array<[number, number]> = [[0, 0.06], [0.5, 0.42], [1.5, 0.34], [1.28, -0.02], [1.02, -0.3], [0.8, -0.06], [0.5, -0.42], [0.34, -0.12], [0, -0.2]];
export function batWing(fig: Figure, s: 1 | -1, at: V3, size: number, skin: number, spar: number, beat: number): void {
  // Drawn facing back, then leaned so it catches the light from above.
  const shape = WING.map(([x, y]) => [x * s * size, y * size] as [number, number]), rig = flap(at[1], beat);
  fig.add(turned(plate(shape, 0.05), -0.9).translate(...at), skin, rig);
  fig.add(plate([[0, 0], [s * 0.51, 0.386], [s * 1.426, 0.319], [s * 0.595, 0.232]], 0.052)
    .scale(size, size, size).rotateX(-0.9).translate(at[0], at[1] + 0.041, at[2] + 0.024), shade(spar, 1.29), rig);
  const tip = (x: number, y: number): V3 => [at[0] + x * s * size, at[1] + y * size * Math.cos(0.9), at[2] - y * size * Math.sin(0.9) + 0.01];
  fig.add(bone(tip(0, 0), tip(0.5, 0.42), 0.06 * size, 0.045 * size, 5), spar, rig).add(bone(tip(0.5, 0.42), tip(1.5, 0.34), 0.045 * size, 0.02 * size, 5), spar, rig);
  fig.add(bone(tip(0.5, 0.42), tip(1.02, -0.3), 0.03 * size, 0.012 * size, 4), spar, rig).add(bone(tip(0.5, 0.42), tip(0.5, -0.42), 0.03 * size, 0.012 * size, 4), spar, rig);
}

/** Living stone: heavy brow, stub muzzle and bat wings. */
export function gargoyle(): Figure {
  const fig = new Figure(), c = 0x7b8ba0, d = 0x55637a;
  fig.add(loft([[-0.5, 0.12, 0.11], [-0.3, 0.2, 0.18], [0.1, 0.24, 0.22], [0.4, 0.33, 0.29], [0.6, 0.2, 0.2]], 9).rotateX(Math.PI / 2 - 0.45).translate(0, 1.05, 0), c);
  fig.add(egg(0.24, 0.22, 0.24, 8, 4).translate(0, 1.42, 0.58), c).add(block(0.36, 0.09, 0.14, 0.3).translate(0, 1.5, 0.74), d);
  fig.add(egg(0.16, 0.12, 0.16, 7, 3).translate(0, 1.32, 0.76), d);
  eyes(fig, 0.1, 1.44, 0.79, 0xff7a3a, 0.036);
  fig.add(jewel(0.089, 0.184).translate(0, 1.617, 0.722), 0xff6431, undefined, 0.87);
  for (const s of [-1, 1] as const) {
    fig.add(strand([[s * 0.13, 1.56, 0.5], [s * 0.3, 1.74, 0.42], [s * 0.28, 1.95, 0.56]], 0.065, 0.012, 5, 4), d);
    batWing(fig, s, [s * 0.18, 1.3, 0.1], 1.05, d, c, 0.55);
    fig.add(bone([s * 0.28, 1.2, 0.4], [s * 0.4, 0.9, 0.55], 0.1, 0.08), c).add(bone([s * 0.4, 0.9, 0.55], [s * 0.34, 0.74, 0.82], 0.08, 0.08), c);
    claws(fig, [s * 0.34, 0.72, 0.86], [1.2, 0.4, 0, 0.5]);
    fig.add(bone([s * 0.17, 0.9, -0.24], [s * 0.24, 0.62, -0.08], 0.12, 0.08), c).add(bone([s * 0.24, 0.62, -0.08], [s * 0.24, 0.46, -0.32], 0.075, 0.06), c);
  }
  fig.add(strand([[0, 0.86, -0.4], [0, 0.66, -0.8], [0.1, 0.8, -1.2]], 0.1, 0.02, 5, 5), c).add(turned(thorn(0.1, 0.22, 4), -1).translate(0.1, 0.8, -1.2), d);
  return fig;
}

/** A bat of living embers: all wings and ears, small enough to slip over any wall. */
export function firebat(): Figure {
  const fig = new Figure(), c = 0x8a2a1a, d = 0x4a1814, fire = 0xffa02e;
  fig.add(egg(0.27, 0.3, 0.33, 8, 4).translate(0, 1.12, 0.1), c);
  fig.add(egg(0.2, 0.2, 0.1, 7, 3).translate(0, 1.02, 0.36), fire, undefined, 1.5);
  fig.add(egg(0.22, 0.2, 0.2, 8, 4).translate(0, 1.44, 0.34), c);
  fig.add(block(0.16, 0.04, 0.08, 0.3).translate(0, 1.36, 0.52), DARK);
  eyes(fig, 0.095, 1.48, 0.52, 0xffe86a, 0.042);
  for (const s of [-1, 1] as const) {
    fig.add(leaf(0.15, 0.46).rotateZ(-s * 0.42).translate(s * 0.15, 1.56, 0.28), d).add(leaf(0.075, 0.3).rotateZ(-s * 0.42).translate(s * 0.16, 1.58, 0.33), fire, undefined, 0.9);
    fig.add(turned(thorn(0.025, 0.12, 4), Math.PI).translate(s * 0.05, 1.36, 0.55), 0xffffff);
    batWing(fig, s, [s * 0.16, 1.24, 0.06], 1.18, 0xd8481c, d, 0.8);
    fig.add(bone([s * 0.1, 0.88, 0], [s * 0.12, 0.7, 0.12], 0.05, 0.035, 4), d);
  }
  // Embers trail behind it, so it is seen from above and from behind.
  for (const [x, y, z, r] of [[0, 1.05, -0.36, 0.17], [0.08, 0.98, -0.64, 0.12], [-0.06, 1.06, -0.9, 0.08]] as const) fig.add(jewel(r, r * 1.9).translate(x, y, z), fire, undefined, 1.8);
  return fig;
}

/** A pit demon: barrel chest, ram horns, hooves and burning cracks. */
export function demon(imp = false): Figure {
  const fig = new Figure(), c = 0x5a3040, d = shade(c, 0.62), fire = 0xff3a4a, horn = 0x2a2030;
  for (const s of [-1, 1] as const) {
    const leg: Rig = [0.74, 0, s * 0.55, 0], arm: Rig = [1.38, 0, s * -0.35, s > 0 ? 1 : 0.35];
    fig.add(bone([s * 0.22, 0.74, 0], [s * 0.3, 0.42, 0.16], 0.19, 0.13), d, leg).add(bone([s * 0.3, 0.42, 0.16], [s * 0.3, 0.16, -0.04], 0.11, 0.085), d, leg);
    fig.add(loft([[0, 0.14, 0.18], [0.1, 0.12, 0.14], [0.17, 0.08, 0.08]], 7).translate(s * 0.3, 0, 0.02), horn, leg);
    fig.add(egg(0.21, 0.18, 0.21, 8, 4).translate(s * 0.46, 1.42, 0), c, arm);
    fig.add(bone([s * 0.48, 1.38, 0], [s * 0.68, 0.98, 0.1], 0.15, 0.13), c, arm).add(bone([s * 0.68, 0.98, 0.1], [s * 0.6, 0.66, 0.4], 0.14, 0.15), c, arm);
    claws(fig, [s * 0.6, 0.62, 0.48], arm, 1.4);
    if (imp) fig.add(thorn(0.099, 0.348).rotateZ(-s * 0.3).translate(s * 0.124, 1.902, 0.02), 0xffb05a);
    else {
      fig.add(strand([[s * 0.15, 1.92, 0.04], [s * 0.44, 2.04, -0.02], [s * 0.5, 2.36, 0.16]], 0.1, 0.014, 6, 6), horn);
      fig.add(leaf(0.171, 0.494).rotateZ(-s * 0.824).translate(s * 0.36, 1.37, 0.186), 0x945660, arm);
      fig.add(jewel(0.091, 0.144).translate(s * 0.48, 1.421, 0.226), fire, arm, 1.5);
    }
    batWing(fig, s, [s * 0.18, 1.45, -0.2], imp ? 0.55 : 0.85, imp ? 0xc5532d : 0x4a1420, d, imp ? 0.37 : 0.12);
    fig.add(turned(thorn(0.03, 0.12, 4), 0.2).translate(s * 0.09, 1.62, 0.33), 0xfff0d0);
  }
  fig.add(loft([[0.62, 0.24, 0.2], [0.78, 0.31, 0.25], [0.95, 0.3, 0.24], [1.28, 0.48, 0.33, 0, 0.03], [1.48, 0.4, 0.26], [1.6, 0.18, 0.17]], 10), c);
  for (const [a, b] of [[[-0.2, 1.36, 0.3], [-0.04, 1.14, 0.35]], [[0.22, 1.32, 0.3], [0.05, 1.12, 0.35]], [[0, 1.12, 0.34], [0.03, 0.88, 0.27]]] as Array<[V3, V3]>) fig.add(bone(a, b, 0.03, 0.018, 4), fire, undefined, 1.8);
  for (const s of [-1, 1]) {
    // Seams of fire down the back and arms, the side the players see most.
    fig.add(strand([[s * 0.1, 1.5, -0.26], [s * 0.2, 1.28, -0.31], [s * 0.08, 1.02, -0.25]], 0.035, 0.012, 4, 4), fire, undefined, 1.8);
    fig.add(bone([s * 0.6, 1.3, 0.12], [s * 0.77, 1.02, 0.16], 0.035, 0.015, 4), fire, [1.38, 0, s * -0.35, s > 0 ? 1 : 0.35], 1.8);
  }
  fig.add(cloth(0.4, 0.34, 0.44, 2, 0.05, -0.03).translate(0, 0.74, 0.22), 0x3a2430);
  fig.add(egg(0.23, 0.23, 0.22, 8, 4).translate(0, 1.76, 0.1), c).add(egg(0.17, 0.1, 0.16, 7, 3).translate(0, 1.62, 0.2), d);
  fig.add(block(0.3, 0.07, 0.1, 0.3).translate(0, 1.85, 0.28), d);
  eyes(fig, 0.09, 1.78, 0.31, 0xffe06a, 0.036);
  fig.add(jewel(0.129, 0.228).translate(0, 1.261, 0.36), horn);
  fig.add(jewel(0.068, 0.15).translate(0, 1.261, 0.39), imp ? 0xffbf38 : fire, undefined, 1.6);
  fig.add(strand([[0, 0.76, -0.2], [0, 0.5, -0.66], [0.2, 0.72, -1.1]], 0.1, 0.03, 6, 6), c, [0.8, 0, 0.12, 0]).add(turned(plate([[-0.13, 0], [0, -0.05], [0.13, 0], [0, 0.28]], 0.08), -0.7).translate(0.2, 0.72, -1.1), horn);
  return fig;
}
