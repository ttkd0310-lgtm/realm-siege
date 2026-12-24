// Riding animals. Each adds itself to a figure and returns how high its rider sits.
import type { Figure, Rig } from './figure.ts';
import { shade } from '../creatures/creature-kit.ts';
import { bone, chip, cloth, egg, hoop, loft, plate, strand, thorn, turned } from './sculpt.ts';

const lying = (g: ReturnType<typeof loft>): ReturnType<typeof loft> => g.rotateX(Math.PI / 2);

function legs(fig: Figure, color: number, foot: number, hip: number, reach: number, thick: number, spread: number): void {
  for (const s of [-1, 1]) for (const f of [-1, 1]) {
    // Diagonal pairs move together, which reads as a trot.
    const rig: Rig = [hip, f * reach, s * f * 0.75, 0], x = s * spread, z = f * reach;
    fig.add(bone([x, hip, z], [x, hip * 0.5, z + (f > 0 ? 0.06 : -0.08)], thick * 1.35, thick * 0.8), color, rig);
    fig.add(bone([x, hip * 0.5, z + (f > 0 ? 0.06 : -0.08)], [x, 0.12, z], thick * 0.75, thick * 0.65), color, rig);
    fig.add(loft([[0, thick * 1.35], [0.12, thick * 1.05], [0.15, thick * 0.7]], 7).translate(x, 0, z + 0.03), foot, rig);
    // Hair over the hoof or paw.
    for (const a of [-0.9, 0.9, 2.6]) fig.add(turned(plate([[-thick * 0.7, 0.08], [thick * 0.7, 0.08], [0, -0.1]], 0.03, 0.02), -0.25, a).translate(x + Math.sin(a) * thick * 0.95, 0.19, z + Math.cos(a) * thick * 0.95), shade(color, 0.82), rig);
  }
}

export function horse(fig: Figure, coat: number, cloth1: number): number {
  const mane = 0x5a3a2a;
  legs(fig, coat, 0x3a2a24, 0.82, 0.48, 0.085, 0.19);
  fig.add(lying(loft([[-0.82, 0.12, 0.14], [-0.68, 0.27, 0.28], [-0.2, 0.27, 0.27], [0.35, 0.29, 0.31], [0.62, 0.24, 0.27], [0.76, 0.1, 0.12]], 9)).translate(0, 1, 0), coat);
  fig.add(bone([0, 1.12, 0.52], [0, 1.62, 0.9], 0.2, 0.13, 7), coat);
  fig.add(turned(loft([[-0.1, 0.09, 0.1], [0, 0.14, 0.15], [0.22, 0.115, 0.12], [0.44, 0.085, 0.09], [0.5, 0.05, 0.05]], 8), Math.PI / 2 + 0.55).translate(0, 1.7, 0.92), coat);
  for (const s of [-1, 1]) {
    fig.add(turned(thorn(0.045, 0.16, 4), -0.2).translate(s * 0.08, 1.8, 0.88), coat);
    fig.add(egg(0.025, 0.04, 0.035, 5, 3).translate(s * 0.125, 1.68, 1.05), 0x17101c);
  }
  for (let i = 0; i < 4; i++) fig.add(turned(plate([[-0.06, 0], [0.12, 0.04], [0.1, 0.26], [-0.04, 0.22]], 0.09), 0, Math.PI / 2, 0).translate(0, 1.28 + i * 0.13, 0.46 + i * 0.11), mane);
  fig.add(strand([[0, 1.14, -0.78], [0, 1.1, -1.05], [0, 0.55, -1.12]], 0.1, 0.03, 6, 5), mane, [1.1, -0.8, 0.2, 0]);
  // Caparison: a cloth over the back that doubles as the unit's colour.
  for (const s of [-1, 1]) fig.add(turned(cloth(1, 1.12, 0.66, 2, 0.04, -0.04), 0, s * Math.PI / 2).translate(s * 0.29, 1.22, -0.08), cloth1, [1.2, 0, 0.08 * s, 0]);
  fig.add(turned(plate([[-0.09, 0.12], [0.09, 0.12], [0.07, -0.26], [0, -0.34], [-0.07, -0.26]], 0.05, 0.04), -0.95).translate(0, 1.72, 1.12), 0xe6b93f);
  fig.add(egg(0.22, 0.08, 0.26, 8, 3).translate(0, 1.27, -0.04), 0x6b4226);
  // Saddle, bridle, reins and stirrups; a gilt hem with tassels on the caparison.
  const leather = 0x4a2e1c, gold = 0xe6b93f;
  for (const z of [0.2, -0.27]) fig.add(turned(chip(0.3, 0.13, 0.06), z > 0 ? -0.3 : 0.3).translate(0, 1.36, z), leather);
  for (const [a, b, r] of [[0.02, 0.07, 0.165], [0.28, 0.33, 0.128]] as const) fig.add(hoop([0, 1.7 - a * 0.523, 0.92 + a * 0.852], [0, 1.7 - b * 0.523, 0.92 + b * 0.852], r, 8), leather);
  fig.add(lying(loft([[0.4, 0.302, 0.325], [0.48, 0.292, 0.312]], 9)).translate(0, 1, 0), leather).add(egg(0.07, 0.07, 0.04, 6, 3).translate(0, 1.02, 0.74), gold);
  for (const s of [-1, 1]) {
    fig.add(strand([[s * 0.12, 1.53, 1.18], [s * 0.2, 1.4, 0.75], [s * 0.1, 1.44, 0.26]], 0.02, 0.02, 4, 5), leather);
    fig.add(egg(0.035, 0.04, 0.04, 5, 3).translate(s * 0.13, 1.53, 1.18), gold);
    fig.add(turned(cloth(1.1, 1.14, 0.09, 2, 0.04, -0.01), 0, s * Math.PI / 2).translate(s * 0.29, 0.66, -0.08), gold, [1.2, 0, 0.08 * s, 0]);
    for (const z of [-0.5, -0.08, 0.34]) fig.add(plate([[-0.04, 0], [0.04, 0], [0.02, -0.12], [-0.02, -0.12]], 0.05).translate(s * 0.29, 0.57, z), gold, [1.2, 0, 0.08 * s, 0]);
    fig.add(turned(plate([[-0.12, 0], [0, -0.14], [0.12, 0], [0, 0.14]], 0.04), 0, s * Math.PI / 2).translate(s * 0.33, 0.95, -0.42), gold, [1.2, 0, 0.08 * s, 0]);
    fig.add(plate([[-0.03, 0.1], [0.03, 0.1], [0, -0.14]], 0.05).translate(s * 0.03, 1.74, 1.02), mane);
  }
  return 0.62;
}

export function wolf(fig: Figure, coat: number, saddle = true): number {
  const dark = 0x4f463f, pale = 0xc9bfae;
  legs(fig, coat, dark, 0.66, 0.46, 0.08, 0.2);
  fig.add(lying(loft([[-0.78, 0.1, 0.1], [-0.6, 0.23, 0.22], [-0.1, 0.23, 0.22], [0.4, 0.31, 0.33], [0.66, 0.24, 0.25], [0.8, 0.12, 0.12]], 9)).translate(0, 0.82, 0), coat);
  for (const [x, y, z, k] of [[0, 1.05, 0.5, 0.24], [0.17, 0.95, 0.58, 0.2], [-0.17, 0.95, 0.58, 0.2], [0, 1.08, 0.24, 0.2]] as const) fig.add(turned(thorn(k * 0.75, k * 2.1, 5), -2.1).translate(x, y, z), dark);
  fig.add(egg(0.22, 0.2, 0.24, 8, 4).translate(0, 1.02, 0.86), coat);
  fig.add(lying(loft([[0, 0.13, 0.11], [0.2, 0.09, 0.08], [0.33, 0.06, 0.055]], 7)).translate(0, 0.98, 1.02), pale);
  fig.add(egg(0.045, 0.035, 0.03, 5, 3).translate(0, 1.02, 1.37), 0x17101c);
  for (const s of [-1, 1]) {
    fig.add(turned(thorn(0.075, 0.24, 4), -0.15, 0, s * -0.2).translate(s * 0.12, 1.16, 0.8), dark);
    fig.add(egg(0.03, 0.025, 0.02, 5, 3).translate(s * 0.095, 1.06, 1.07), 0xffd23d, undefined, 1.5);
    fig.add(turned(thorn(0.022, 0.09, 4), Math.PI).translate(s * 0.05, 0.93, 1.28), 0xffffff);
  }
  fig.add(strand([[0, 0.9, -0.72], [0, 1, -1.05], [0, 0.86, -1.4]], 0.13, 0.03, 6, 5), coat, [0.9, -0.7, 0.25, 0]);
  if (saddle) fig.add(egg(0.2, 0.07, 0.24, 8, 3).translate(0, 1.04, -0.04), 0x8a2f26);
  // Rough fur on haunch, brisket and tail, toes, and a harness when it is ridden.
  for (const s of [-1, 1]) {
    for (const [y, z, k] of [[0.86, -0.5, 0.17], [0.74, -0.3, 0.13], [0.72, 0.3, 0.15], [0.86, 0.14, 0.13]] as const) fig.add(turned(plate([[-k * 0.6, k], [k * 0.6, k], [0, -k * 1.3]], 0.06, 0.03), 0.9, s * 1.9).translate(s * 0.25, y, z), shade(coat, 0.8));
    fig.add(turned(plate([[-0.06, 0.08], [0.06, 0.08], [0, -0.2]], 0.05, 0.03), 0.6, s * 1.5).translate(s * 0.2, 0.96, 0.84), pale);
    fig.add(turned(chip(0.1, 0.035, 0.05), 0.2, 0, s * 0.4).translate(s * 0.1, 1.12, 1.04), dark);
    for (const f of [-1, 1]) for (const k of [-0.05, 0.05]) fig.add(turned(thorn(0.028, 0.11, 4), 1.7).translate(s * 0.2 + k, 0.04, f * 0.46 + 0.12), 0xe4dcc4, [0.66, f * 0.46, s * f * 0.75, 0]);
  }
  for (const [y, z] of [[0.98, -0.98], [0.92, -1.2]] as const) fig.add(turned(plate([[-0.1, 0], [0.1, 0], [0, 0.26]], 0.07, 0.03), -2.1).translate(0, y + 0.05, z), dark, [0.9, -0.7, 0.25, 0]);
  if (saddle) {
    fig.add(lying(loft([[0.3, 0.32, 0.33], [0.38, 0.325, 0.34]], 9)).translate(0, 0.82, 0), 0x4a2e1c).add(lying(loft([[-0.22, 0.25, 0.24], [-0.14, 0.25, 0.24]], 9)).translate(0, 0.82, 0), 0x4a2e1c);
    for (const s of [-1, 1]) { fig.add(plate([[-0.03, 0], [0.03, 0], [0, -0.13]], 0.05).translate(s * 0.12, 0.62, 0.68), 0xf0e6cc); fig.add(strand([[s * 0.09, 0.96, 1.16], [s * 0.24, 1.08, 0.7], [s * 0.1, 1.16, 0.2]], 0.02, 0.02, 4, 5), 0x4a2e1c); }
    fig.add(turned(chip(0.3, 0.1, 0.05), -0.3).translate(0, 1.12, 0.18), 0x4a2e1c);
  }
  return 0.38;
}
