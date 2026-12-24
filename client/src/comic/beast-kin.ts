// The lords of the pack: beasts a skill calls once, built apart from the common wolf and bear.
import { shade } from '../creatures/creature-kit.ts';
import { Figure, STILL } from './figure.ts';
import type { Rig } from './figure.ts';
import { links } from './horde-details.ts';
import { bone, chip, egg, hoop, loft, plate, strand, thorn, turned } from './sculpt.ts';

const SIDES = [-1, 1] as const, DARK = 0x17101c, BONE = 0xf0e6cc;
type Geo = ReturnType<typeof loft>;
const lying = (g: Geo): Geo => g.rotateX(Math.PI / 2);
const tuft = (k: number, l: number): Geo => plate([[-k, 0], [k, 0], [k * 0.4, l * 0.6], [0, l], [-k * 0.5, l * 0.55]], k * 0.5, 0.02);

/** Legs as thick as posts; the front right one strikes. */
function paws(fig: Figure, coat: number, o: { hip: number; reach: number; spread: number; thick: number; claw: number }): void {
  for (const s of SIDES) for (const f of SIDES) {
    const z = f * o.reach, x = s * o.spread, k = o.thick, rig: Rig = [o.hip, z, s * f * 0.65, f > 0 ? (s > 0 ? -0.8 : -0.25) : 0];
    fig.add(egg(k * 1.5, k * 2, k * 1.8, 8, 4).translate(x, o.hip, z), coat, rig);
    fig.add(bone([x, o.hip, z], [x, o.hip * 0.5, z + f * 0.07], k * 1.3, k * 0.95), coat, rig).add(bone([x, o.hip * 0.5, z + f * 0.07], [x, 0.1, z], k * 0.95, k * 0.85), shade(coat, 0.8), rig);
    fig.add(egg(k * 1.25, k * 0.7, k * 1.6, 8, 3).translate(x, k * 0.62, z + k * 0.5), shade(coat, 0.8), rig);
    for (const t of [-0.75, 0, 0.75]) fig.fine(turned(thorn(k * 0.24, k * 1.5, 4), 1.8).translate(x + t * k, k * 0.45, z + k * 1.8), o.claw, rig);
  }
}

/** Fenrir's kin: twice the chest of a wolf, a mane like a thundercloud and a broken collar. */
export function alphaWolf(): Figure {
  const fig = new Figure(), coat = 0x5c5468, mane = 0x2e2838, pale = 0xb8b0c0, ember = 0xff6a2a;
  paws(fig, coat, { hip: 0.82, reach: 0.56, spread: 0.27, thick: 0.12, claw: BONE });
  fig.add(lying(loft([[-0.86, 0.12, 0.13], [-0.66, 0.27, 0.25, 0, 0.04], [-0.2, 0.25, 0.24, 0, 0.02], [0.3, 0.38, 0.42, 0, -0.06], [0.62, 0.36, 0.4, 0, -0.1], [0.84, 0.18, 0.2, 0, -0.14]], 10)).translate(0, 0.98, 0), coat);
  // Three rings of heavy locks stand up from neck and shoulder.
  for (const [n, z, y, r, l, back] of [[7, 0.74, 1.2, 0.27, 0.5, 0.75], [7, 0.44, 1.18, 0.32, 0.56, 0.95], [6, 0.12, 1.1, 0.29, 0.44, 1.15]] as const) {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n - 0.5) * 3.7;
      fig[i % 2 ? 'fine' : 'add'](tuft(0.13, l * (1 - Math.abs(a) * 0.13)).rotateX(-back).rotateZ(-a).translate(Math.sin(a) * r, y + Math.cos(a) * r, z), i % 2 ? mane : shade(mane, 1.14));
    }
  }
  for (let i = 0; i < 4; i++) fig.add(turned(tuft(0.09, 0.32 - i * 0.03), -1.1).translate(0, 1.26 - i * 0.03, -0.12 - i * 0.18), mane);
  // The head hangs low, jaws apart.
  fig.add(lying(loft([[-0.2, 0.18, 0.19], [0, 0.25, 0.23], [0.16, 0.21, 0.18], [0.3, 0.13, 0.12, 0, 0.02], [0.52, 0.1, 0.085, 0, 0.03], [0.6, 0.05, 0.05, 0, 0.03]], 9)).translate(0, 1.3, 0.98), coat);
  const jaw: Rig = [1.24, 1.1, 0, 0.3];
  fig.add(turned(lying(loft([[0, 0.13, 0.05], [0.2, 0.1, 0.05], [0.4, 0.06, 0.035]], 7)), 0.42).translate(0, 1.18, 1.1), pale, jaw).add(turned(chip(0.1, 0.03, 0.3), 0.42).translate(0, 1.14, 1.28), 0xd8405a, jaw);
  fig.add(egg(0.055, 0.045, 0.04, 6, 3).translate(0, 1.32, 1.59), DARK);
  for (const s of SIDES) {
    fig.add(turned(thorn(0.1, 0.36, 4), -0.5, 0, s * -0.3).translate(s * 0.16, 1.46, 0.9), mane);
    fig.add(egg(0.05, 0.03, 0.03, 6, 3).translate(s * 0.135, 1.4, 1.17), ember, STILL, 2.4).add(turned(chip(0.15, 0.05, 0.08), 0.2, s * 0.3, s * 0.45).translate(s * 0.12, 1.46, 1.15), mane);
    for (const [z, l] of [[1.52, 0.17], [1.4, 0.1], [1.3, 0.08]] as const) fig.fine(turned(thorn(0.025, l, 4), Math.PI).translate(s * (0.05 + (1.55 - z) * 0.14), 1.22, z), 0xffffff);
    fig.fine(turned(thorn(0.022, 0.12, 4), 0.42).translate(s * 0.05, 1.08, 1.42), 0xffffff, jaw);
    fig.fine(turned(tuft(0.1, 0.34), 0.5, 0, s * -2.3).translate(s * 0.2, 1.24, 0.92), pale);
    // War paint burns on the shoulders.
    for (const [z, l] of [[0.5, 0.3], [0.36, 0.36], [0.22, 0.28]] as const) fig.fine(turned(chip(0.05, l, 0.05), 0.35, 0, s * 0.08).translate(s * 0.4, 0.98, z), ember, STILL, 1.3);
    fig.fine(turned(tuft(0.1, 0.32), 1.9, s * 0.5).translate(s * 0.24, 0.94, -0.62), shade(coat, 0.75));
  }
  fig.add(egg(0.17, 0.26, 0.12, 8, 4).translate(0, 0.86, 0.72), pale);
  // An iron collar with the end of its chain still swinging.
  fig.add(turned(hoop([0, 0, -0.06], [0, 0, 0.06], 0.31, 11), -0.35).translate(0, 1.2, 0.84), 0x8d93a0);
  for (const a of [-1.2, -0.4, 0.4, 1.2]) fig.fine(turned(thorn(0.05, 0.2, 4), 0, 0, -a).translate(Math.sin(a) * 0.32, 1.2 + Math.cos(a) * 0.32, 0.84), BONE);
  links(fig, [0.08, 0.9, 0.92], [0.2, 0.3, 0.86], 6, 0.09, 0x8d93a0, [0.92, 0.9, 0.25, 0]);
  const tail: Rig = [1, -0.8, 0.3, 0];
  fig.add(strand([[0, 1, -0.78], [0, 1.22, -1.12], [0, 1.1, -1.55]], 0.16, 0.05, 7, 6), coat, tail);
  for (const [y, z, l] of [[1.12, -0.98, 0.34], [1.2, -1.16, 0.4], [1.16, -1.36, 0.44], [1.08, -1.5, 0.4]] as const) for (const s of SIDES) fig.add(turned(tuft(0.1, l), -1.9, s * 0.35).translate(s * 0.05, y, z), s > 0 ? mane : shade(mane, 1.14), tail);
  return fig;
}

/** The first of all bears: a hill of fur on four legs, with a wood growing along its spine. */
export function greatBear(): Figure {
  const fig = new Figure(), coat = 0x7a5638, dark = 0x553a28, pale = 0xd8b078, moss = 0x6aa444, light = 0x9aff7a;
  paws(fig, coat, { hip: 0.74, reach: 0.52, spread: 0.36, thick: 0.17, claw: BONE });
  fig.add(lying(loft([[-0.94, 0.2, 0.2], [-0.74, 0.46, 0.42], [-0.2, 0.52, 0.48, 0, 0.02], [0.28, 0.54, 0.56, 0, -0.1], [0.66, 0.42, 0.44, 0, -0.08], [0.86, 0.26, 0.28, 0, -0.04]], 11)).translate(0, 0.98, 0), coat);
  // Shaggy fur hangs in layers from the flanks.
  for (const s of SIDES) for (const [n, y, l, o] of [[7, 1.12, 0.34, 0], [6, 0.86, 0.3, 0.1]] as const) for (let i = 0; i < n; i++) fig[i % 2 ? 'fine' : 'add'](turned(tuft(0.13, l), 0, 0, s * -2.85).rotateY(s * 0.05).translate(s * (y > 1 ? 0.53 : 0.5), y, -0.66 + o + i * 0.21), (i + (y > 1 ? 0 : 1)) % 2 ? dark : shade(coat, 1.12));
  // Head low and broad; a mark of the old gods on the brow.
  fig.add(egg(0.34, 0.31, 0.32, 10, 6).translate(0, 1.12, 1.02), coat);
  const jaw: Rig = [1.02, 1.1, 0, 0.35];
  fig.add(lying(loft([[0, 0.2, 0.16], [0.2, 0.16, 0.13], [0.34, 0.09, 0.08]], 8)).translate(0, 1.08, 1.24), pale).add(egg(0.075, 0.055, 0.05, 6, 3).translate(0, 1.16, 1.58), DARK);
  fig.add(turned(lying(loft([[0, 0.14, 0.05], [0.2, 0.11, 0.05], [0.3, 0.05, 0.04]], 7)), 0.35).translate(0, 0.92, 1.2), dark, jaw);
  for (const s of SIDES) {
    fig.add(egg(0.12, 0.13, 0.07, 7, 4).translate(s * 0.27, 1.4, 0.92), dark).add(egg(0.045, 0.045, 0.03, 6, 3).translate(s * 0.15, 1.2, 1.3), light, STILL, 2.2);
    fig.add(turned(chip(0.17, 0.05, 0.08), 0, 0, s * 0.3).translate(s * 0.15, 1.28, 1.3), dark);
    fig.fine(turned(thorn(0.032, 0.2, 4), Math.PI).translate(s * 0.09, 1, 1.46), 0xffffff);
    for (const a of [0.9, 1.5, 2.1]) fig.add(turned(tuft(0.11, 0.3), -0.5, 0, s * -a).translate(s * Math.sin(a) * 0.3, 1.12 + Math.cos(a) * 0.28, 0.94), a > 1.4 && a < 1.6 ? pale : dark);
  }
  fig.add(plate([[0, 0.14], [0.07, 0.02], [0.03, -0.1], [-0.03, -0.1], [-0.07, 0.02]], 0.06, 0.02).translate(0, 1.34, 1.3), light, STILL, 1.6);
  fig.add(egg(0.13, 0.12, 0.12, 7, 4).translate(0, 1.08, -0.98), dark);
  // The hump carries moss, standing stones, toadstools and two young firs.
  fig.add(egg(0.4, 0.17, 0.5, 9, 4).translate(0, 1.55, 0.2), moss).add(egg(0.32, 0.13, 0.36, 8, 4).translate(0.04, 1.42, -0.42), shade(moss, 0.82));
  for (const [x, z, h, a] of [[0.24, 0.3, 0.36, -0.25], [-0.26, 0.02, 0.44, 0.2], [0.18, -0.42, 0.28, -0.1]] as const) fig.add(turned(loft([[0, 0.1, 0.07], [h * 0.8, 0.085, 0.06], [h, 0.04, 0.03]], 6, 0.6), -0.1, x, a).translate(x, 1.58, z), 0xaaa698).add(turned(chip(0.035, h * 0.45, 0.03), -0.1, x, a).translate(x + a * -0.1, 1.58 + h * 0.5, z + 0.07), light, STILL, 1.4);
  for (const [x, z, k] of [[-0.05, 0.42, 1], [0.08, -0.16, 0.8]] as const) {
    fig.add(bone([x, 1.6, z], [x, 1.86, z], 0.045, 0.04, 5), 0x6b4530);
    for (const [y, r] of [[1.78, 0.25], [1.95, 0.2], [2.12, 0.14]] as const) fig.add(loft([[0, r * k], [0.04, r * 0.96 * k], [0.26 * k, 0.02]], 7).translate(x, 1.7 + (y - 1.7) * k, z), y > 1.8 && y < 2 ? 0x4f9440 : 0x3f7f3a);
  }
  for (const [x, z] of [[-0.3, 0.42], [-0.18, -0.5], [0.34, 0.02]] as const) fig.fine(bone([x, 1.48, z], [x, 1.64, z], 0.03, 0.03, 5), 0xf4ecd8).add(loft([[0, 0.1], [0.03, 0.11], [0.1, 0.03]], 7).translate(x, 1.62, z), 0xe2553c);
  return fig;
}
