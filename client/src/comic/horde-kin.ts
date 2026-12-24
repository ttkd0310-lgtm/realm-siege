// Fiends that once borrowed the body of a cousin. Each has a build of its own, so a pack
// can be told apart by outline alone. Same conventions as the troopers.
import { shade } from '../creatures/creature-kit.ts';
import { Figure, STILL } from './figure.ts';
import type { Rig } from './figure.ts';
import { links, ribs, stitches } from './horde-details.ts';
import { batWing } from './horde-models.ts';
import { bone, chip, cloth, egg, hoop, loft, plate, strand, thorn, turned } from './sculpt.ts';

const BONE = 0xf0e6cc, DARK = 0x17101c, IRON = 0x8d93a0;
const SIDES = [-1, 1] as const;

/** All head and belly on stick legs: bat ears, a grin from ear to ear and a stolen fork. */
export function imp(): Figure {
  const fig = new Figure(), c = 0xff7038, d = shade(c, 0.62), belly = 0xffb070, horn = 0x4a2a30;
  fig.add(loft([[0.4, 0.14, 0.13], [0.5, 0.29, 0.27, 0, 0.05], [0.68, 0.32, 0.31, 0, 0.07], [0.88, 0.2, 0.18], [0.96, 0.1, 0.1]], 9), c);
  fig.add(egg(0.24, 0.2, 0.12, 8, 4).translate(0, 0.62, 0.29), belly);
  fig.add(cloth(0.34, 0.26, 0.24, 2, 0.04, -0.02).translate(0, 0.5, 0.26), 0x6a4a3a);
  // The head is as wide as the shoulders are.
  fig.add(loft([[-0.24, 0.16, 0.14, 0, 0.06], [-0.12, 0.32, 0.27, 0, 0.04], [0.06, 0.38, 0.31], [0.2, 0.3, 0.27], [0.3, 0.13, 0.13]], 10).translate(0, 1.18, 0.08), c);
  fig.add(turned(plate([[-0.29, 0.1], [-0.12, 0.01], [0.12, 0.01], [0.29, 0.1], [0.17, -0.1], [-0.17, -0.1]], 0.06, 0.04), 0.12).translate(0, 1.1, 0.35), DARK);
  for (const x of [-0.2, -0.12, -0.04, 0.04, 0.12, 0.2]) fig.add(turned(thorn(0.03, 0.11, 4), Math.PI).translate(x, 1.12 + Math.abs(x) * 0.28, 0.39 - Math.abs(x) * 0.12), 0xffffff);
  fig.add(turned(thorn(0.06, 0.2, 5), 1.5).translate(0, 1.2, 0.34), d);
  fig.add(strand([[0, 0.55, -0.2], [0, 0.36, -0.56], [0.1, 0.62, -0.86], [0.04, 0.98, -0.92]], 0.055, 0.03, 5, 8), c, [0.55, -0.2, 0.2, 0]);
  fig.add(plate([[-0.13, 0], [0, -0.05], [0.13, 0], [0, 0.26]], 0.07).translate(0.04, 0.98, -0.92), horn, [0.55, -0.2, 0.2, 0]);
  for (const s of SIDES) {
    const leg: Rig = [0.46, 0, s * 0.85, 0], arm: Rig = [0.86, 0, s * -0.6, s > 0 ? 1 : 0.25];
    fig.add(bone([s * 0.14, 0.46, 0], [s * 0.24, 0.27, 0.1], 0.08, 0.06), c, leg).add(bone([s * 0.24, 0.27, 0.1], [s * 0.2, 0.06, -0.02], 0.06, 0.045), d, leg);
    for (const k of [-0.4, 0, 0.4]) fig.add(strand([[s * 0.2, 0.06, 0], [s * 0.2 + Math.sin(k) * 0.16, 0.05, 0.16], [s * 0.2 + Math.sin(k) * 0.2, 0.01, 0.24]], 0.045, 0.012, 4, 3), d, leg);
    // Ears like the wings of a bat.
    fig.add(turned(plate(([[0, -0.1], [0.34, -0.02], [0.68, 0.24], [0.44, 0.24], [0.4, 0.38], [0.2, 0.24], [0, 0.14]] as Array<[number, number]>).map(([x, y]) => [x * s, y]), 0.06, 0.02), 0, s * 0.35).translate(s * 0.3, 1.24, 0.04), c);
    fig.add(turned(plate(([[0.04, -0.03], [0.32, 0.03], [0.54, 0.2], [0.2, 0.14]] as Array<[number, number]>).map(([x, y]) => [x * s, y]), 0.08), 0, s * 0.35).translate(s * 0.31, 1.25, 0.05), belly);
    fig.add(strand([[s * 0.14, 1.42, 0.12], [s * 0.2, 1.58, 0.14], [s * 0.12, 1.7, 0.24]], 0.055, 0.012, 5, 4), horn);
    fig.add(egg(0.095, 0.075, 0.05, 7, 4).translate(s * 0.14, 1.28, 0.34), 0xffe65a, STILL, 1.6);
    fig.add(egg(0.03, 0.055, 0.03, 5, 3).translate(s * 0.13, 1.27, 0.39), DARK);
    fig.add(turned(chip(0.2, 0.05, 0.07), 0, 0, s * 0.45).translate(s * 0.15, 1.37, 0.34), d);
    batWing(fig, s, [s * 0.12, 0.86, -0.16], 0.42, 0xb0402a, d, 0.35);
    fig.add(bone([s * 0.2, 0.86, 0], [s * 0.38, 0.68, 0.08], 0.06, 0.05), c, arm).add(bone([s * 0.38, 0.68, 0.08], [s * 0.36, 0.6, 0.34], 0.05, 0.055), c, arm);
    fig.add(egg(0.08, 0.07, 0.09, 6, 3).translate(s * 0.36, 0.6, 0.37), d, arm);
  }
  // The fork is taller than its bearer.
  const fork: Rig = [0.86, 0, -0.6, 1], at = (g: ReturnType<typeof bone>, color: number): void => { fig.add(turned(g, 0.35).translate(0.36, 0.6, 0.37), color, fork); };
  at(bone([0, -0.5, 0], [0, 0.95, 0], 0.03, 0.03, 5), 0x8a5a34);
  at(strand([[-0.17, 1.3, 0], [-0.17, 0.98, 0], [0, 0.9, 0], [0.17, 0.98, 0], [0.17, 1.3, 0]], 0.035, 0.035, 5, 8), IRON);
  for (const x of [-0.17, 0, 0.17]) at(thorn(0.05, x ? 0.18 : 0.46, 4).translate(x, x ? 1.28 : 0.94, 0), IRON);
  return fig;
}

/** One half of a pair: a gaunt swordsman split down the middle, one arm grown into a scythe. */
export function twin(): Figure {
  const fig = new Figure(), c = 0x9a50e8, pale = 0xe8dcf8, black = 0x3c2a58, glow = 0xd070ff;
  for (const s of SIDES) {
    const leg: Rig = [0.86, 0, s * 0.62, 0];
    // Long hoofed legs that bend backwards.
    fig.add(bone([s * 0.14, 0.88, 0], [s * 0.22, 0.54, 0.2], 0.13, 0.08), s > 0 ? black : c, leg).add(bone([s * 0.22, 0.54, 0.2], [s * 0.22, 0.24, -0.12], 0.075, 0.05), c, leg).add(bone([s * 0.22, 0.24, -0.12], [s * 0.22, 0.08, 0], 0.05, 0.06), c, leg);
    fig.add(loft([[0, 0.1, 0.15], [0.08, 0.08, 0.1], [0.14, 0.05, 0.05]], 6).translate(s * 0.22, 0, 0.04), black, leg);
    fig.add(turned(thorn(0.05, 0.26, 4), -2.2).translate(s * 0.22, 0.28, -0.14), BONE, leg);
    fig.add(turned(cloth(0.24, 0.36, 0.62, 2, 0.05, 0.12), 0, s > 0 ? 0.7 : -0.7).translate(s * 0.14, 0.94, s * 0.02), s > 0 ? black : 0x6a3a9a, [0.94, 0, s * 0.3, 0]);
  }
  fig.add(loft([[0.8, 0.16, 0.13], [0.94, 0.19, 0.15], [1.08, 0.15, 0.12], [1.34, 0.32, 0.2], [1.5, 0.3, 0.17], [1.6, 0.1, 0.1]], 9), c);
  // Pale plates cover one half only; its brother wears the other.
  fig.add(turned(plate([[0, 0.3], [0.3, 0.22], [0.26, -0.06], [0.1, -0.24], [0, -0.3]], 0.08, 0.04), -0.1).translate(0, 1.32, 0.18), pale);
  ribs(fig, [[1.16, 0.2, 0.16], [1.28, 0.26, 0.19]], pale, g => g);
  for (let i = 0; i < 5; i++) fig.add(turned(thorn(0.05, 0.3 - Math.abs(i - 1) * 0.05, 4), -1).translate(0, 1.54 - i * 0.14, -0.15), black);
  // A mask, white on one side and black on the other, under one great horn.
  for (const s of SIDES) fig.add(turned(plate([[0, 0.24], [s * 0.18, 0.2], [s * 0.2, 0], [s * 0.1, -0.2], [0, -0.3]], 0.16, 0.05), 0, s * 0.25).translate(s * 0.01, 1.82, 0.1), s > 0 ? pale : black);
  fig.add(egg(0.18, 0.22, 0.17, 8, 4).translate(0, 1.84, 0), black);
  fig.add(strand([[-0.12, 1.98, 0.02], [-0.4, 2.2, -0.04], [-0.46, 2.6, 0.02], [-0.2, 2.86, 0.16]], 0.12, 0.012, 6, 9), 0x6a4a80);
  fig.add(strand([[0.12, 1.98, 0], [0.24, 2.08, -0.06], [0.26, 2.2, -0.04]], 0.09, 0.05, 6, 4), 0x6a4a80);
  fig.add(egg(0.055, 0.03, 0.03, 6, 3).translate(0.085, 1.86, 0.22), glow, STILL, 2.2).add(turned(plate([[-0.03, 0.12], [0.03, 0.12], [0, -0.2]], 0.05), 0).translate(-0.085, 1.84, 0.21), glow, STILL, 2.2);
  const scythe: Rig = [1.46, 0, -0.35, 1], claw: Rig = [1.46, 0, 0.35, 0.3];
  fig.add(egg(0.17, 0.15, 0.17, 8, 4).translate(0.36, 1.48, 0), pale, scythe).add(bone([0.36, 1.46, 0], [0.56, 1.12, 0.06], 0.1, 0.08), c, scythe).add(bone([0.56, 1.12, 0.06], [0.54, 0.98, 0.42], 0.09, 0.11), c, scythe);
  fig.add(turned(plate([[-0.08, 0], [0.12, 0], [0.24, 0.5], [0.16, 1], [-0.16, 1.5], [0, 0.95], [0.02, 0.5]], 0.09, 0.03), 1.15, -Math.PI / 2).translate(0.54, 0.96, 0.44), pale, scythe);
  fig.add(turned(plate([[0.14, 0.1], [0.27, 0.5], [0.19, 1], [-0.16, 1.5], [0.1, 0.98], [0.18, 0.5]], 0.05), 1.15, -Math.PI / 2).translate(0.545, 0.96, 0.44), glow, scythe, 1.3);
  fig.add(bone([-0.34, 1.46, 0], [-0.54, 1.12, -0.04], 0.09, 0.07), c, claw).add(bone([-0.54, 1.12, -0.04], [-0.52, 0.86, 0.26], 0.07, 0.07), black, claw);
  for (const k of [-0.08, 0, 0.08]) fig.add(strand([[-0.52 + k, 0.85, 0.28], [-0.52 + k * 1.8, 0.76, 0.46], [-0.52 + k * 1.8, 0.52, 0.52]], 0.035, 0.008, 4, 4), BONE, claw);
  // The chain that once bound the two together.
  fig.add(hoop([-0.53, 0.98, 0.12], [-0.525, 0.91, 0.2], 0.1, 7), IRON, claw);
  links(fig, [-0.56, 0.9, 0.12], [-0.66, 0.4, -0.02], 5, 0.075, IRON, claw);
  return fig;
}

/** A skin stretched to bursting: a ball of acid that waddles on its toes. */
export function bloater(): Figure {
  const fig = new Figure(), c = 0xb9cc5a, d = 0x8a9a48, acid = 0xe4ff4a;
  fig.add(egg(0.68, 0.64, 0.66, 12, 8).translate(0, 1, 0.02), c);
  fig.add(egg(0.46, 0.36, 0.2, 10, 5).translate(0, 0.86, 0.54), 0xdfe88a, STILL, 0.35);
  for (const s of SIDES) {
    const leg: Rig = [0.5, 0, s * 0.55, 0], arm: Rig = [1.28, 0.05, s * -0.25, s > 0 ? 0.8 : 0.4];
    fig.add(bone([s * 0.28, 0.52, 0], [s * 0.32, 0.2, 0.03], 0.2, 0.13), d, leg).add(egg(0.15, 0.1, 0.22, 7, 3).translate(s * 0.32, 0.09, 0.08), d, leg);
    // Arms too short to meet over the belly.
    fig.add(bone([s * 0.56, 1.32, 0.06], [s * 0.86, 1.16, 0.16], 0.14, 0.1), c, arm).add(bone([s * 0.86, 1.16, 0.16], [s * 0.9, 1.1, 0.42], 0.1, 0.09), c, arm);
    for (const k of [-0.05, 0.05]) fig.add(turned(thorn(0.03, 0.13, 4), 1.6).translate(s * 0.9 + k, 1.08, 0.48), BONE, arm);
    fig.add(egg(0.045, 0.03, 0.03, 5, 3).translate(s * 0.075, 1.72, 0.32), 0xfff6b0, STILL, 1.8);
  }
  // A small bald head sinks between rolls of fat.
  fig.add(loft([[1.48, 0.36, 0.34], [1.54, 0.42, 0.4], [1.62, 0.36, 0.34], [1.66, 0.24, 0.24]], 10).translate(0, 0, 0.06), d);
  fig.add(egg(0.2, 0.2, 0.19, 8, 5).translate(0, 1.74, 0.14), c).add(egg(0.11, 0.09, 0.06, 7, 3).translate(0, 1.63, 0.32), DARK);
  fig.add(strand([[0, 1.62, 0.36], [0.02, 1.48, 0.46], [0.01, 1.3, 0.58]], 0.05, 0.02, 5, 4), acid, STILL, 0.9);
  // Boils that glow from within, chimneys that vent and belts that no longer close.
  for (const [a, y, k] of [[0.5, 1.28, 0.17], [-0.7, 1.12, 0.2], [1.5, 1.05, 0.18], [-1.7, 0.84, 0.15], [2.6, 1.22, 0.24], [3.5, 0.98, 0.2], [-2.3, 1.36, 0.15]] as const) {
    const r = 0.66 * Math.cos((y - 1) * 1.15);
    fig.add(egg(k, k, k, 7, 4).translate(Math.sin(a) * r, y, Math.cos(a) * r), acid, STILL, 0.8);
    fig.add(egg(k * 1.18, k * 0.5, k * 1.18, 7, 3).translate(Math.sin(a) * r * 0.94, y - k * 0.5, Math.cos(a) * r * 0.94), d);
  }
  for (const [x, z, l] of [[0.24, -0.3, 0.34], [-0.2, -0.36, 0.42], [0.02, -0.5, 0.28]] as const) fig.add(turned(loft([[0, 0.12], [l * 0.7, 0.08], [l * 0.8, 0.11], [l, 0.07]], 7), -0.4, 0, x * -1).translate(x, 1.5, z), d);
  fig.add(hoop([0, 0.66, 0.02], [0, 0.74, 0.02], 0.665, 12), 0x7a5a3a);
  fig.add(cloth(0.5, 0.42, 0.34, 3, 0.05, 0).translate(0, 0.6, 0.52), 0x8a6a4a);
  stitches(fig, [-0.44, 1.38, 0.4], [-0.1, 1.24, 0.63], 5, 0x5a3a4a, -0.4);
  return fig;
}

/** Built like a locust: folded hind legs higher than its back, hooked arms and a long crest. */
export function leaper(): Figure {
  const fig = new Figure(), c = 0xd84a70, d = 0x8e2c50, pale = 0xf0a0a8;
  fig.add(loft([[-0.62, 0.05, 0.05], [-0.4, 0.17, 0.15], [0, 0.23, 0.2], [0.36, 0.27, 0.24], [0.52, 0.13, 0.13]], 9).rotateX(1.05).translate(0, 0.76, 0.06), c);
  for (let i = 0; i < 5; i++) fig.add(turned(plate([[-0.15, -0.1], [0.15, -0.1], [0.08, 0.12], [0, 0.26], [-0.08, 0.12]], 0.07, 0.04), -1.15).translate(0, 1.18 - i * 0.12, 0.28 - i * 0.18), i % 2 ? d : pale);
  // A wedge of a head with mandibles, swept back into a crest.
  fig.add(loft([[-0.2, 0.05, 0.05], [0, 0.17, 0.15], [0.2, 0.16, 0.14], [0.42, 0.09, 0.07], [0.5, 0.03, 0.03]], 8).rotateX(Math.PI / 2 + 0.25).translate(0, 1.14, 0.56), c);
  fig.add(strand([[0, 1.24, 0.6], [0, 1.52, 0.3], [0, 1.6, -0.14]], 0.13, 0.015, 6, 6, 0.6), d);
  for (const s of SIDES) {
    const leg: Rig = [0.72, -0.12, s * 0.7, 0], arm: Rig = [1.04, 0.3, s * -0.6, s > 0 ? 1 : 0.7];
    fig.add(strand([[s * 0.13, 1.2, 0.5], [s * 0.3, 1.4, 0.24], [s * 0.34, 1.42, -0.06]], 0.07, 0.012, 5, 5, 0.6), d);
    fig.add(egg(0.07, 0.05, 0.08, 6, 3).translate(s * 0.13, 1.18, 0.76), 0xffe04a, STILL, 1.9);
    fig.add(strand([[s * 0.07, 1.04, 0.94], [s * 0.17, 0.96, 1.08], [s * 0.03, 0.9, 1.18]], 0.04, 0.01, 4, 4), BONE);
    // Thigh up past the shoulder, shin down like a spring.
    fig.add(bone([s * 0.18, 0.7, -0.14], [s * 0.5, 1.4, -0.52], 0.2, 0.09, 7), c, leg).add(bone([s * 0.5, 1.4, -0.52], [s * 0.42, 0.34, -0.66], 0.085, 0.045), d, leg).add(bone([s * 0.42, 0.34, -0.66], [s * 0.4, 0.06, -0.2], 0.05, 0.06), d, leg);
    fig.add(egg(0.11, 0.11, 0.11, 7, 4).translate(s * 0.5, 1.4, -0.52), pale, leg).add(turned(thorn(0.07, 0.36, 5), -0.5, 0, s * -0.3).translate(s * 0.51, 1.44, -0.54), BONE, leg);
    for (const [y, z] of [[1.08, -0.56], [0.8, -0.6], [0.54, -0.64]] as const) fig.add(turned(thorn(0.035, 0.17, 4), -1.9).translate(s * 0.46, y, z), BONE, leg);
    for (const k of [-0.08, 0.08]) fig.add(turned(thorn(0.045, 0.26, 4), 1.6).translate(s * 0.4 + k, 0.06, -0.18), BONE, leg);
    fig.add(egg(0.13, 0.12, 0.13, 7, 3).translate(s * 0.28, 1.06, 0.32), d, arm).add(bone([s * 0.28, 1.04, 0.3], [s * 0.5, 0.64, 0.36], 0.08, 0.06), c, arm).add(bone([s * 0.5, 0.64, 0.36], [s * 0.4, 0.42, 0.7], 0.06, 0.06), c, arm);
    fig.add(turned(plate([[-0.05, 0.02], [0.06, 0], [0.1, 0.24], [0.02, 0.56], [0, 0.26]], 0.06, 0.02), 2.3, -Math.PI / 2 + s * 0.15).translate(s * 0.4, 0.44, 0.66), BONE, arm);
  }
  return fig;
}

/** A drowned bride: hands clutching her head, hair and gown streaming, mouth wide open. */
export function banshee(): Figure {
  const fig = new Figure(), gown = 0xe4d8ff, veil = 0xb8a0ec, skin = 0xf4f0ff, light = 0xc8a0ff;
  fig.add(loft([[0.52, 0.42, 0.34, 0, -0.16], [0.7, 0.35, 0.29, 0, -0.1], [0.96, 0.17, 0.14], [1.2, 0.23, 0.17], [1.34, 0.2, 0.14], [1.42, 0.08, 0.08]], 10), gown);
  // The gown ends in ribbons and never touches the ground.
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698, x = Math.sin(a), z = Math.cos(a), low = 0.05 + (i % 3) * 0.12;
    fig.add(strand([[x * 0.38, 0.6, z * 0.3 - 0.14], [x * 0.52, 0.36, z * 0.4 - 0.24], [x * 0.44, low, z * 0.36 - 0.5]], 0.14, 0.015, 5, 5, 0.45), i % 2 ? veil : gown, [0.66, -0.1, i % 2 ? 0.22 : -0.22, 0]);
  }
  fig.add(loft([[0.92, 0.18, 0.15], [0.94, 0.21, 0.18], [1, 0.2, 0.17], [1.02, 0.17, 0.14]], 9), light, STILL, 0.6);
  fig.add(loft([[-0.26, 0.06, 0.07, 0, 0.05], [-0.14, 0.13, 0.13, 0, 0.03], [0.04, 0.18, 0.17], [0.18, 0.13, 0.13]], 8).translate(0, 1.66, 0.04), skin);
  // The scream.
  fig.add(egg(0.075, 0.14, 0.05, 7, 5).translate(0, 1.53, 0.19), DARK).add(egg(0.04, 0.08, 0.03, 6, 3).translate(0, 1.52, 0.23), light, STILL, 1.6);
  for (const s of SIDES) {
    const arm: Rig = [1.3, 0, s * 0.1, -0.45];
    fig.add(egg(0.05, 0.065, 0.03, 6, 3).translate(s * 0.075, 1.71, 0.19), DARK).add(egg(0.022, 0.03, 0.02, 5, 3).translate(s * 0.075, 1.71, 0.215), light, STILL, 2.4);
    fig.add(strand([[s * 0.08, 1.63, 0.2], [s * 0.1, 1.5, 0.19], [s * 0.09, 1.38, 0.17]], 0.018, 0.01, 4, 3), 0x7a5aa8);
    fig.add(bone([s * 0.22, 1.3, 0], [s * 0.52, 1.42, 0.12], 0.06, 0.05), skin, arm).add(bone([s * 0.52, 1.42, 0.12], [s * 0.27, 1.7, 0.16], 0.05, 0.04), skin, arm);
    // Sleeves hang from the elbows like torn sails.
    fig.add(plate(([[0, 0.04], [0.32, 0.12], [0.4, -0.1], [0.3, -0.62], [0.22, -0.32], [0.1, -0.5]] as Array<[number, number]>).map(([x, y]) => [x * s, y]), 0.05, 0.02).translate(s * 0.18, 1.32, 0.06), veil, arm);
    for (const k of [-0.05, 0.01, 0.07]) fig.add(strand([[s * 0.27, 1.7 + k, 0.16], [s * 0.21, 1.77 + k, 0.2], [s * 0.14, 1.79 + k, 0.2]], 0.02, 0.008, 4, 3), skin, arm);
  }
  // Hair torn upwards and back as if under water.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i - 4) * 0.42, x = Math.sin(a), z = Math.cos(a), up = 0.5 - Math.abs(i - 4) * 0.09;
    fig.add(strand([[x * 0.13, 1.8, z * 0.13], [x * 0.36, 1.96 + up * 0.4, z * 0.45], [x * 0.56, 1.74 + up * 0.8, z * 0.95], [x * 0.5, 1.4 + up * 1.1, z * 1.4]], 0.1, 0.012, 5, 7, 0.7), i % 2 ? 0xffffff : veil, [1.75, -0.1, i % 2 ? 0.08 : -0.08, 0]);
  }
  fig.add(loft([[0, 0.16], [0.02, 0.19], [0.05, 0.19], [0.07, 0.16]], 9).translate(0, 1.82, 0.02), IRON);
  for (const a of [-0.8, -0.3, 0.3, 0.8]) fig.add(turned(thorn(0.03, 0.14, 4), 0, 0, a * -0.3).translate(Math.sin(a) * 0.18, 1.88, Math.cos(a) * 0.17 + 0.02), IRON);
  return fig;
}
