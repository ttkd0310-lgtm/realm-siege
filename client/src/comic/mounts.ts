// Riding animals. Each adds itself to a figure and returns how high its rider sits.
import type { Figure, Rig } from './figure.ts';
import { jewel, gold, leaf } from './regalia.ts';
import { bone, cloth, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';

const lying = (g: ReturnType<typeof loft>): ReturnType<typeof loft> => g.rotateX(Math.PI / 2);

function legs(fig: Figure, color: number, foot: number, hip: number, reach: number, thick: number, spread: number): void {
  for (const s of [-1, 1]) for (const f of [-1, 1]) {
    // Diagonal pairs move together, which reads as a trot.
    const rig: Rig = [hip, f * reach, s * f * 0.75, 0], x = s * spread, z = f * reach;
    fig.add(bone([x, hip, z], [x, hip * 0.5, z + (f > 0 ? 0.06 : -0.08)], thick * 1.35, thick * 0.8), color, rig);
    fig.add(bone([x, hip * 0.5, z + (f > 0 ? 0.06 : -0.08)], [x, 0.12, z], thick * 0.75, thick * 0.65), color, rig);
    fig.add(loft([[0, thick * 1.35], [0.12, thick * 1.05], [0.15, thick * 0.7]], 7).translate(x, 0, z + 0.03), foot, rig);
  }
}

export function horse(fig: Figure, coat: number, cloth1: number): number {
  const mane = 0x5a3a2a;
  fig.add(jewel(0.165, 0.207).rotateX(-0.52).translate(0, 1.29, 0.893), cloth1);
  fig.add(jewel(0.077, 0.121).rotateX(-0.52).translate(0, 1.29, 0.94), gold);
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
  return 0.62;
}

export function wolf(fig: Figure, coat: number, saddle = true, alpha = false): number {
  const dark = 0x4f463f, pale = 0xc9bfae;
  for (const s of [-1, 1]) {
    fig.add(leaf(0.134, 0.416).rotateZ(s * 2.35).translate(s * 0.095, 1.02, 0.835), alpha ? 0xf4d6a4 : pale);
    fig.add(leaf(0.09, 0.271).rotateZ(s * 2.41).translate(s * 0.088, 0.925, 0.858), saddle ? 0xbd3425 : dark);
    if (alpha) fig.add(thorn(0.09, 0.43).rotateZ(-s * 0.58).translate(s * 0.172, 1.108, 0.56), 0xc53625);
  }
  fig.add(jewel(0.096, 0.132).translate(0, 0.79, 0.854), alpha ? 0xff6834 : gold, undefined, alpha ? 1.4 : 0);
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
  return 0.38;
}
