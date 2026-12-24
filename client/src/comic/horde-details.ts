// The second layer on the horde's monsters: ribs, stitches, chains, spines and torn cloth.
import type { BufferGeometry } from 'three';
import { shade } from '../creatures/creature-kit.ts';
import type { Figure, Rig } from './figure.ts';
import { bone, chip, cloth, egg, hoop, loft, plate, strand, thorn, turned, type V3 } from './sculpt.ts';

const BONE = 0xe4dcc4, IRON = 0x6d7383, DARK = 0x17101c, ROPE = 0xb89a68;
const SIDES = [-1, 1] as const;

/** Curved ribs down both flanks of a chest that `place` puts where it belongs. */
export function ribs(fig: Figure, levels: ReadonlyArray<[y: number, r: number, depth: number]>, color: number, place: (g: BufferGeometry) => BufferGeometry, rig?: Rig): void {
  for (const [y, r, d] of levels) for (const s of SIDES) fig.add(place(strand([[s * r * 0.25, y + 0.05, -d * 1.04], [s * r * 1.06, y + 0.02, -d * 0.2], [s * r * 0.8, y - 0.04, d * 0.85]], 0.04, 0.02, 4, 4)), color, rig);
}

/** A seam closed with thick thread. */
export function stitches(fig: Figure, a: V3, b: V3, n: number, color: number, turn = 0): void {
  fig.add(bone(a, b, 0.016, 0.016, 4), shade(color, 0.6));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; fig.add(turned(chip(0.11, 0.025, 0.03), 0, turn, Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2).translate(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t), color); }
}

/** Links hanging in a line, each turned a quarter from the last. */
export function links(fig: Figure, from: V3, to: V3, n: number, size: number, color: number, rig?: Rig): void {
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; fig.add(chip(i % 2 ? size * 0.35 : size, size * 1.35, i % 2 ? size : size * 0.35).translate(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * size, from[2] + (to[2] - from[2]) * t), color, rig); }
}

export function dressGhoul(fig: Figure): void {
  const lean = (g: BufferGeometry): BufferGeometry => g.rotateX(0.85).translate(0, 0.64, -0.16);
  ribs(fig, [[0.26, 0.225, 0.2], [0.4, 0.27, 0.225], [0.54, 0.31, 0.245]], 0xa8bd8c, lean);
  for (const s of SIDES) {
    const arm: Rig = [1, 0.3, s * -0.7, 0.9], leg: Rig = [0.62, -0.18, s * 0.95, 0];
    // Rags wound round the forearms, bone through the elbow, claws on the feet.
    for (const t of [0.35, 0.6]) fig.add(hoop([s * (0.47 - 0.07 * t), 0.68 - 0.32 * t, 0.36 + 0.3 * t], [s * (0.47 - 0.07 * (t + 0.16)), 0.68 - 0.32 * (t + 0.16), 0.36 + 0.3 * (t + 0.16)], 0.105, 6), 0xb7a68a, arm);
    fig.add(turned(thorn(0.05, 0.2, 4), -2).translate(s * 0.49, 0.7, 0.3), BONE, arm);
    for (const dx of [-0.05, 0.02, 0.08]) fig.add(turned(thorn(0.025, 0.12, 4), 1.7).translate(s * 0.24 + dx, 0.05, 0.15), BONE, leg);
    fig.add(turned(plate([[-0.05, 0.05], [0.05, 0.05], [0.02, -0.34], [-0.03, -0.24]], 0.04, 0.02), -0.3, Math.PI + s * 0.5).translate(s * 0.12, 1.24, 0.44), 0x3a3a34);
  }
  fig.add(turned(plate([[-0.06, 0.05], [0.06, 0.05], [0, -0.4]], 0.05, 0.02), -0.5, Math.PI).translate(0, 1.3, 0.46), 0x4a4a40);
}

export function dressZombie(fig: Figure): void {
  const big: Rig = [1.22, 0, 0.3, 1];
  stitches(fig, [-0.24, 1.26, 0.41], [0.06, 1.06, 0.54], 4, 0x3a2430);
  // A shirt long past mending, a rope for a belt, and nails driven into the shoulder.
  for (const [a, len] of [[0.6, 0.3], [1.3, 0.42], [2.2, 0.36], [3.1, 0.46], [4, 0.34], [4.9, 0.42], [5.8, 0.3]] as const) fig.add(turned(plate([[-0.15, 0.1], [0.16, 0.1], [0.12, -len * 0.5], [0.03, -len * 0.3], [-0.05, -len], [-0.13, -len * 0.4]], 0.05, 0.03), 0.1, a).translate(Math.sin(a) * 0.43, 1.28, Math.cos(a) * 0.35), a % 1 > 0.5 ? 0x5b5470 : 0x6b6482);
  fig.add(loft([[0.72, 0.49, 0.48, 0, 0.06], [0.8, 0.5, 0.49, 0, 0.06]], 10), ROPE);
  fig.add(strand([[0.12, 0.76, 0.54], [0.16, 0.6, 0.6], [0.1, 0.46, 0.55]], 0.035, 0.03, 4, 3), ROPE);
  for (const [x, z] of [[0.36, 0.1], [0.46, -0.08], [0.3, -0.12]] as const) fig.add(bone([x, 1.26, z], [x * 1.25, 1.52, z * 1.3], 0.025, 0.018, 4), IRON, big);
  for (const k of [-1, 0, 1]) fig.add(turned(chip(0.12, 0.14, 0.12), 0.4, k * 0.3).translate(0.66 + k * 0.14, 0.3, 0.66), 0x6f8c60, big);
  for (const s of SIDES) { fig.add(chip(0.1, 0.03, 0.08).translate(s * 0.25 - 0.06, 0.12, 0.3), BONE, [0.6, 0, s * 0.4, 0]); fig.add(turned(plate([[-0.13, 0.05], [0.13, 0.05], [0.1, -0.12], [0, -0.04], [-0.08, -0.14]], 0.05), 0, s * 0.4).translate(s * 0.26, 0.3, 0.17), 0x5c5570, [0.6, 0, s * 0.4, 0]); }
  ribs(fig, [[1.02, 0.47, 0.42], [1.14, 0.45, 0.38]], BONE, g => g);
}

export function dressWraith(fig: Figure): void {
  const light = 0xa8f4ff;
  // A torn mantle, a frayed hem to the hood, chains and the trapped light in the breast.
  for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.3; fig.add(turned(plate([[-0.1, 0.08], [0.1, 0.08], [0.05, -0.2 - (i % 3) * 0.07], [-0.03, -0.12]], 0.05, 0.02), -0.35, a).translate(Math.sin(a) * 0.33, 1.32, Math.cos(a) * 0.235), i % 2 ? 0x4a6cae : 0x3b5796); }
  for (const s of SIDES) {
    fig.add(strand([[s * 0.24, 1.36, 0.12], [s * 0.27, 1.64, 0.14], [s * 0.18, 1.86, 0.13], [0, 1.95, 0.08]], 0.035, 0.03, 4, 6), 0x7ea4dd);
    links(fig, [s * 0.2, 1.28, 0.26], [s * 0.02, 1, 0.26], 4, 0.055, 0x8d93a0);
    for (const k of [-1, 0, 1]) fig.add(turned(plate([[-0.06, 0], [0.06, 0], [k * 0.03, -0.18]], 0.03), -0.2, k * 0.6).translate(s * 0.36 + k * 0.1, 1.06, 0.42), 0x4a6cae, [1.24, 0, s * 0.12, 0.7]);
  }
  fig.add(egg(0.07, 0.09, 0.05, 6, 4).translate(0, 1.02, 0.25), light, undefined, 1.8);
  fig.add(hoop([0, 0.93, 0], [0, 0.99, 0], 0.285, 9).scale(1, 1, 0.8), 0x2b4274);
}

export function dressBomber(fig: Figure): void {
  for (let i = 0; i < 10; i++) { const a = i * 0.628; fig.add(chip(0.06, 0.06, 0.06).translate(Math.sin(a) * 0.49, 1.74, Math.cos(a) * 0.49 + 0.02), 0xd8a83a); }
  fig.add(loft([[-0.05, 0.475], [-0.03, 0.49], [0.03, 0.49], [0.05, 0.475]], 11).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 1.72, 0.02), 0x7a3222);
  for (const s of SIDES) {
    fig.add(turned(thorn(0.045, 0.17, 5), 0.5, 0, s * -0.6).translate(s * 0.13, 1.16, 0.2), 0x3a2430);
    fig.add(bone([s * 0.2, 0.86, 0.12], [s * -0.12, 0.5, 0.22], 0.03, 0.03, 4), 0x4a2e1c);
    for (const k of [-0.05, 0.05]) fig.add(turned(thorn(0.025, 0.1, 4), 1.6).translate(s * 0.15 + k, 0.05, 0.22), BONE, [0.42, 0, s, 0]);
    for (const k of [-0.05, 0, 0.05]) fig.add(turned(thorn(0.02, 0.06, 4), Math.PI).translate(s * 0.02 + k * 1.4, 1, 0.32), DARK);
  }
  fig.add(hoop([0, 0.44, 0.01], [0, 0.51, 0.01], 0.26, 9).scale(1, 1, 0.9), 0x4a2e1c).add(chip(0.1, 0.09, 0.04).translate(0, 0.48, 0.25), 0xd8a83a);
  fig.add(strand([[0, 0.42, -0.16], [0.06, 0.22, -0.42], [-0.1, 0.36, -0.68]], 0.055, 0.02, 5, 5), 0xc24a28).add(turned(plate([[-0.09, 0], [0, -0.03], [0.09, 0], [0, 0.18]], 0.05), -0.9).translate(-0.1, 0.36, -0.68), 0x6a2418);
  fig.add(egg(0.1, 0.09, 0.05, 6, 3).translate(0, 0.68, 0.24), 0xf08a58);
}

export function dressGargoyle(fig: Figure): void {
  const c = 0x7b8ba0, pale = 0x96a6ba, d = 0x4a5669;
  for (let i = 0; i < 6; i++) { const t = i / 5; fig.add(turned(thorn(0.07 - t * 0.02, 0.2 - t * 0.05, 4), -0.9).translate(0, 1.4 - t * 0.42, 0.18 - t * 0.55), d); }
  for (const s of SIDES) {
    // Slabs of chest and shoulder, rings on the horns, talons on the feet.
    fig.add(turned(chip(0.22, 0.2, 0.12), 0.5, s * 0.4).translate(s * 0.13, 1.1, 0.44), pale);
    fig.add(turned(chip(0.18, 0.12, 0.2), 0, 0, s * -0.4).translate(s * 0.3, 1.28, 0.38), pale);
    fig.add(hoop([s * 0.21, 1.64, 0.46], [s * 0.25, 1.69, 0.44], 0.075, 6), c).add(hoop([s * 0.29, 1.77, 0.43], [s * 0.3, 1.82, 0.45], 0.06, 6), c);
    fig.add(turned(plate([[0, -0.06], [s * 0.2, 0.08], [s * 0.05, 0.1]], 0.05), 0.2).translate(s * 0.22, 1.42, 0.56), c);
    for (const k of [-0.05, 0.05]) fig.add(turned(thorn(0.03, 0.15, 4), 2.2).translate(s * 0.24 + k, 0.46, -0.3), BONE);
    fig.add(turned(thorn(0.03, 0.13, 4), 0.1).translate(s * 0.09, 1.32, 0.88), 0xf0e6cc);
    fig.add(hoop([s * 0.375, 0.84, 0.64], [s * 0.36, 0.79, 0.72], 0.1, 6), d);
  }
  fig.add(egg(0.13, 0.05, 0.12, 6, 3).translate(-0.12, 1.33, 0.2), 0x7f9a52).add(egg(0.09, 0.04, 0.09, 6, 3).translate(0.08, 1.64, 0.55), 0x7f9a52);
}

export function dressDemon(fig: Figure): void {
  const c = 0x5a3040, horn = 0x2a2030, pale = shade(c, 1.35);
  for (let i = 0; i < 6; i++) fig.add(turned(thorn(0.07, 0.24 - i * 0.02, 4), -1.1).translate(0, 1.56 - i * 0.15, -0.2 - Math.sin(i * 0.8) * 0.07), horn);
  for (const s of SIDES) {
    const arm: Rig = [1.38, 0, s * -0.35, s > 0 ? 1 : 0.35], leg: Rig = [0.74, 0, s * 0.55, 0];
    fig.add(egg(0.19, 0.12, 0.09, 7, 3).translate(s * 0.2, 1.38, 0.27), pale);
    for (const y of [1.06, 0.94]) fig.add(chip(0.13, 0.08, 0.05).translate(s * 0.09, y, 0.27), pale);
    for (const [k, a] of [[0, 0.5], [0.14, 1]] as const) fig.add(turned(thorn(0.06, 0.26 - k, 5), 0, 0, s * -a).translate(s * (0.52 + k * 0.8), 1.54 - k, -0.03), BONE, arm);
    // Broken shackles still swing from the wrists.
    fig.add(hoop([s * 0.63, 0.78, 0.29], [s * 0.615, 0.72, 0.35], 0.185, 8), IRON, arm);
    links(fig, [s * 0.72, 0.7, 0.3], [s * 0.76, 0.38, 0.3], 4, 0.075, 0x8d93a0, arm);
    fig.add(hoop([s * 0.27, 1.965, 0.01], [s * 0.33, 1.99, 0], 0.115, 7), 0xc9a04a).add(hoop([s * 0.44, 2.04, -0.02], [s * 0.465, 2.1, 0], 0.09, 7), 0x51405a);
    fig.add(turned(thorn(0.05, 0.16, 4), 1.2).translate(s * 0.3, 0.45, 0.25), horn, leg);
    for (const [x, z] of [[0.09, 0.02], [-0.02, -0.12], [0.02, 0.12]] as const) fig.add(turned(plate([[-0.06, 0.08], [0.06, 0.08], [0, -0.14]], 0.04, 0.02), -0.2, x * 12).translate(s * (0.3 + x), 0.24, z - 0.02), 0x2f1a26, leg);
  }
  fig.add(loft([[0.74, 0.32, 0.26], [0.83, 0.325, 0.265]], 10), 0x3a2430);
  fig.add(egg(0.1, 0.11, 0.07, 7, 4).translate(0, 0.79, 0.29), BONE);
  for (const s of SIDES) fig.add(chip(0.035, 0.04, 0.03).translate(s * 0.04, 0.8, 0.355), DARK);
}

export function dressSpider(fig: Figure): void {
  // Bristles on every knee, bands across the bulb and a spinner at its tip.
  for (const s of SIDES) for (let i = 0; i < 4; i++) {
    const a = 0.45 + i * 0.68, x = Math.sin(a) * s, z = Math.cos(a), rig: Rig = [0.62, 0, (i + (s > 0 ? 1 : 0)) % 2 ? 0.28 : -0.28, i === 0 ? 0.5 : 0];
    fig.add(turned(thorn(0.045, 0.2, 4), z * 0.3, 0, -x * 0.5).translate(x * 0.74, 1.1, 0.05 + z * 0.74), 0xd8432a, rig);
    fig.add(hoop([x * 0.96, 0.92, 0.05 + z * 0.93], [x * 1.01, 0.84, 0.05 + z * 0.97], 0.085, 6), 0x7a7694, rig);
  }
  for (const [z, r] of [[-0.34, 0.45], [-0.88, 0.46]] as const) fig.add(hoop([0, 0.78, z], [0, 0.78, z - 0.07], r, 10).scale(1, 0.92, 1).translate(0, 0.06, 0), 0x5a5670);
  for (const [x, z, h] of [[0.2, -0.4, 1.14], [-0.2, -0.4, 1.14], [0.22, -0.8, 1.13], [-0.22, -0.8, 1.13], [0, -1.02, 1.08]] as const) fig.add(turned(thorn(0.04, 0.17, 4), (z + 0.6) * 0.8, 0, -x).translate(x, h, z), 0x24222e);
  fig.add(turned(thorn(0.1, 0.24, 5), -2).translate(0, 0.72, -1.2), 0xd8432a);
}

export function dressSpitter(fig: Figure): void {
  const pale = 0xcfd98a, throat: Rig = [0.9, 0.2, 0, 0.35];
  for (let i = 0; i < 5; i++) fig.add(turned(plate([[-0.03, 0], [0.03, 0], [0.02, 0.3 - i * 0.03], [-0.02, 0.3 - i * 0.03]], 0.16), -0.5 - i * 0.2).translate(0, 1.16 - i * 0.13, -0.1 - i * 0.12), 0x5d7a2c);
  for (const s of SIDES) {
    for (const [z, k] of [[0.08, 0.35], [0.26, 0.28]] as const) fig.add(turned(plate([[0, -0.05], [s * k, 0.12], [s * k * 0.8, -0.04], [s * k * 0.9, -0.16], [0, -0.09]], 0.04), 0, s * 0.4).translate(s * 0.36, 1.2, z), 0xe06a3a, throat);
    fig.add(turned(chip(0.18, 0.05, 0.14), 0.1, 0, s * -0.3).translate(s * 0.26, 1.57, 0.46), 0x5d7a2c, throat);
    for (const k of [-0.11, 0, 0.11]) { fig.add(egg(0.05, 0.04, 0.09, 5, 3).translate(s * 0.74 + k, 0.05, 0.38), pale, [0.6, -0.3, s * 0.5, 0]); fig.add(egg(0.04, 0.035, 0.07, 5, 3).translate(s * 0.5 + k * 0.8, 0.05, 0.76), pale, [0.7, 0.3, s * -0.5, 0]); }
    for (const x of [0.1, 0.24]) fig.add(turned(thorn(0.03, 0.1, 4), Math.PI).translate(s * x, 1.16, 0.84 - x * 0.4), 0xffffff, throat);
    for (const [y, z] of [[0.62, -0.1], [0.8, -0.24], [0.5, -0.36]] as const) fig.add(egg(0.09, 0.08, 0.08, 5, 3).translate(s * 0.46, y, z), 0x9cbb4a);
  }
}

export function dressBurrower(fig: Figure): void {
  const at: Array<[number, number, number]> = [[0.42, -0.4, 0.4], [0.62, 0, 0.42], [1, 0.2, 0.42], [1.36, 0.34, 0.4]];
  at.forEach(([y, z, r], i) => {
    const lean = 1.35 - (i + 2) * 0.16, x = Math.sin((i + 2) * 1.2) * 0.12, rig: Rig = [0.4, z, i % 2 ? 0.12 : -0.12, i ? 0.5 : 0];
    // Plates along the back, stub feet down the sides.
    for (const k of [-1, 0, 1]) fig.add(turned(plate([[-0.12, -0.16], [0.12, -0.16], [0.07, 0.14], [0, 0.24], [-0.07, 0.14]], 0.09, 0.03).translate(0, 0, -r - 0.02).rotateY(k * 0.75), lean).translate(x, y + 0.1, z), k ? 0x7d5636 : 0x6a4428, rig);
    for (const s of SIDES) fig.add(turned(thorn(0.05, 0.2, 4), 0.9, 0, s * -1.7).translate(x + s * r * 0.95, y + 0.02, z + 0.14), BONE, rig);
  });
  fig.add(strand([[0, 1.6, 0.66], [0.1, 1.62, 1], [-0.06, 1.44, 1.3]], 0.08, 0.03, 5, 5), 0xd84a6a, [0.6, 0, 0, 0.5]);
}

/** Folds of torn cloak for riders and coffin bearers. */
export const rags = (fig: Figure, y: number, z: number, wide: number, long: number, color: number, rig?: Rig): void => {
  fig.add(cloth(wide, wide * 1.4, long, 4, 0.07, 0.2).translate(0, y, z), color, rig);
  for (const x of [-0.5, -0.1, 0.35]) fig.add(turned(plate([[-0.1, 0], [0.1, 0], [0.02, -0.26]], 0.04), -0.2).translate(x * wide, y - long, z - 0.22), shade(color, 0.75), rig);
};
