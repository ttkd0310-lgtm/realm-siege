// Things a skill calls to the field that are neither people nor beasts.
import { Figure, STILL } from './figure.ts';
import type { Rig } from './figure.ts';
import { block, bone, chip, egg, hoop, loft, plate, strand, thorn, turned } from './sculpt.ts';

/** A carved war totem: three stacked faces, bone horns and a burning crown. */
export function totem(): Figure {
  const fig = new Figure(), tones = [0x9a5a30, 0xb8432a, 0x7a4a2a];
  fig.add(loft([[0, 0.5, 0.5], [0.08, 0.55, 0.55], [0.16, 0.42, 0.42]], 9), 0x6d675c);
  for (let i = 0; i < 3; i++) {
    const y = 0.12 + i * 0.62, k = 1 - i * 0.08;
    fig.add(loft([[y, 0.3 * k], [y + 0.05, 0.35 * k], [y + 0.52, 0.35 * k], [y + 0.6, 0.29 * k]], 9, 0.7), tones[i]);
    fig.add(egg(0.1, 0.13, 0.1, 6, 3).translate(0, y + 0.28, 0.35 * k), 0x4a2e1c);
    fig.add(block(0.36, 0.07, 0.06, 0.4).translate(0, y + 0.12, 0.33 * k), 0xf0e6cc);
    for (const s of [-1, 1]) fig.add(egg(0.055, 0.045, 0.04, 6, 3).translate(s * 0.14, y + 0.42, 0.32 * k), 0xffc23a, STILL, 1.4);
  }
  for (const s of [-1, 1]) {
    fig.add(strand([[s * 0.24, 1.72, 0], [s * 0.62, 1.84, 0], [s * 0.74, 2.24, 0.05]], 0.1, 0.02, 6, 5), 0xf0e6cc);
    fig.add(turned(plate([[0, -0.1], [0.62, 0.02], [0.5, 0.2], [0, 0.18]], 0.07), 0, s > 0 ? 0 : Math.PI).translate(s * 0.26, 1.1, 0), 0xd8a03a);
  }
  fig.add(loft([[1.92, 0.12], [2.05, 0.24], [2.25, 0.18, 0.18, 0.04], [2.5, 0.08, 0.08, -0.04], [2.72, 0.01, 0.01, 0.02]], 8), 0xff8a2a, STILL, 1.4);
  for (let i = 0; i < 3; i++) {
    const y = 0.12 + i * 0.62, k = 1 - i * 0.08;
    // Brows, tusks and painted bands on every face, rope between them.
    for (const s of [-1, 1]) {
      fig.add(turned(chip(0.17, 0.06, 0.08), 0, 0, s * 0.35).translate(s * 0.14, y + 0.5, 0.35 * k), 0x3f2618);
      fig.add(turned(thorn(0.03, 0.12, 4), 0.2).translate(s * 0.13, y + 0.12, 0.38 * k), 0xfff6e0);
      fig.add(turned(chip(0.05, 0.34, 0.12), 0, s * 0.2).translate(s * 0.36 * k, y + 0.3, 0.05), i === 1 ? 0xf0c85a : 0x3fb0a0);
    }
    if (i) fig.add(hoop([0, y - 0.05, 0], [0, y + 0.03, 0], 0.345 * k, 9), 0xc9ab74);
  }
  for (const [a, c] of [[2.3, 0xd8432a], [2.8, 0xf0c85a], [3.5, 0x3fb0a0], [4, 0xd8432a]] as const) fig.add(turned(plate([[0, 0.05], [0.07, -0.15], [0, -0.46], [-0.07, -0.15]], 0.03), -0.25, a).translate(Math.sin(a) * 0.36, 1.68, Math.cos(a) * 0.36), c);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.4; fig.add(turned(chip(0.24, 0.16, 0.2), 0.1, a).translate(Math.sin(a) * 0.62, 0.07, Math.cos(a) * 0.62), i % 2 ? 0x8a8376 : 0x5a554c); }
  return fig;
}

/** A rooted plant whose toothed head snaps down at whatever comes near. */
export function flytrap(): Figure {
  const fig = new Figure(), leaf = 0x4f9a3a, bite: Rig = [0.3, 0, 0, 0.8], jaw: Rig = [1.35, 0.1, 0, 0.35];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    fig.add(turned(plate([[-0.06, 0], [0.06, 0], [0.24, 0.45], [0, 0.95], [-0.24, 0.45]], 0.07, 0.05), 1.15, 0).rotateY(a).translate(Math.sin(a) * 0.1, 0.12, Math.cos(a) * 0.1), i % 2 ? leaf : 0x6fb84a);
  }
  fig.add(strand([[0, 0, 0], [0, 0.6, -0.2], [0, 1.1, -0.12], [0, 1.4, 0.12]], 0.16, 0.13, 7, 7), 0x5fa83c, bite);
  fig.add(turned(loft([[0, 0.12, 0.08], [0.14, 0.4, 0.2], [0.42, 0.5, 0.22], [0.72, 0.34, 0.14], [0.86, 0.08, 0.05]], 10), 1.05).translate(0, 1.5, 0), 0x6fb84a, bite);
  fig.add(turned(loft([[0, 0.12, 0.06], [0.14, 0.36, 0.13], [0.42, 0.45, 0.15], [0.68, 0.3, 0.1], [0.8, 0.07, 0.04]], 10), 1.75).translate(0, 1.34, 0.02), 0xd83a5a, jaw);
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.36, x = Math.sin(a) * 0.44, z = 0.36 + Math.cos(a) * 0.4;
    fig.add(turned(thorn(0.045, 0.24, 5), Math.PI - 0.2).translate(x, 1.62 + z * 0.24, z), 0xfff6e0, bite);
  }
  for (const s of [-1, 1]) fig.add(egg(0.06, 0.06, 0.06, 6, 3).translate(s * 0.22, 1.9, 0.34), 0xffe04a, bite, 1.2);
  // Veins on the leaves, thorns up the stalk, spots on the hood and young traps at the foot.
  for (let i = 0; i < 6; i++) { const a = i * 1.047; fig.add(turned(plate([[-0.018, 0.1], [0.018, 0.1], [0.008, 0.86], [-0.008, 0.86]], 0.12), 1.15).rotateY(a).translate(Math.sin(a) * 0.1, 0.14, Math.cos(a) * 0.1), 0xb8e07a); }
  for (const [x, y, z, a] of [[0.13, 0.55, -0.2, -1.2], [-0.13, 0.8, -0.18, 1.2], [0.1, 1.05, -0.14, -1]] as const) fig.add(turned(thorn(0.045, 0.18, 4), -0.3, 0, a).translate(x, y, z), 0x3a6a28, bite);
  for (const [x, y, z, k] of [[0.2, 1.88, 0.08, 0.08], [-0.24, 1.86, 0.14, 0.06], [0, 1.94, 0.24, 0.07], [0.05, 1.74, -0.04, 0.06]] as const) fig.add(egg(k, 0.04, k, 6, 3).translate(x, y, z), 0xd8f06a, bite, 0.3);
  for (const s of [-1, 1]) { fig.add(strand([[s * 0.2, 0.05, 0.2], [s * 0.55, 0.4, 0.3], [s * 0.6, 0.62, 0.42]], 0.06, 0.05, 5, 5), leaf); fig.add(egg(0.15, 0.11, 0.17, 7, 4).translate(s * 0.61, 0.66, 0.47), 0xd83a5a); fig.add(turned(plate([[-0.1, 0], [0.1, 0], [0.05, 0.2], [-0.05, 0.2]], 0.05, 0.04), 1.1).translate(s * 0.6, 0.74, 0.4), 0x6fb84a); }
  return fig;
}

/** A brass engine on spider legs with a storm caught in its core. */
export function warEngine(): Figure {
  const fig = new Figure(), brass = 0xc9963a, iron = 0x5a6478, spark = 0x9fe0ff;
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, z = (Math.floor(i / 2) - 1) * 0.42, rig: Rig = [0.95, z, i % 4 < 2 ? 0.35 : -0.35, 0];
    fig.add(bone([s * 0.3, 0.9, z], [s * 0.78, 1.1, z * 1.4], 0.1, 0.08), iron, rig);
    fig.add(bone([s * 0.78, 1.1, z * 1.4], [s * 0.95, 0.04, z * 1.7], 0.09, 0.04), brass, rig);
  }
  fig.add(loft([[0.62, 0.2], [0.7, 0.42, 0.55], [0.95, 0.5, 0.64], [1.16, 0.42, 0.54], [1.24, 0.26, 0.32]], 11), iron);
  fig.add(loft([[0.88, 0.5, 0.63], [0.91, 0.55, 0.69], [1, 0.55, 0.69], [1.03, 0.5, 0.63]], 11), brass);
  fig.add(egg(0.27, 0.27, 0.27, 9, 5).translate(0, 1.56, 0), spark, STILL, 1.1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    fig.add(strand([[Math.sin(a) * 0.24, 1.18, Math.cos(a) * 0.24], [Math.sin(a) * 0.44, 1.56, Math.cos(a) * 0.44], [Math.sin(a) * 0.1, 1.98, Math.cos(a) * 0.1]], 0.05, 0.035, 5, 5), brass);
  }
  fig.add(thorn(0.07, 0.5, 6).translate(0, 1.96, 0), brass);
  fig.add(turned(loft([[0, 0.13], [0.08, 0.17], [0.5, 0.12], [0.55, 0.17], [0.62, 0.12]], 8), Math.PI / 2).translate(0, 1, 0.6), brass, [1, 0.6, 0, 0.12]);
  fig.add(egg(0.08, 0.08, 0.05, 6, 3).translate(0, 1, 1.23), spark, [1, 0.6, 0, 0.12], 1.4);
  for (const s of [-1, 1]) fig.add(egg(0.07, 0.07, 0.05, 6, 3).translate(s * 0.26, 1.12, 0.52), 0xffe04a, STILL, 1.4);
  // Rivets, cog wheels on both flanks, pipes and knee caps.
  const cog: Array<[number, number]> = Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * Math.PI * 2, r = i % 4 < 2 ? 0.27 : 0.21; return [Math.cos(a) * r, Math.sin(a) * r]; });
  for (const s of [-1, 1]) {
    fig.add(turned(plate(cog, 0.07), 0, Math.PI / 2).translate(s * 0.55, 0.98, 0), 0xe0b45a, [0.98, 0, 1.2 * s, 0]).add(egg(0.05, 0.09, 0.09, 6, 3).translate(s * 0.6, 0.98, 0), iron);
    fig.add(strand([[s * 0.2, 1.2, -0.42], [s * 0.3, 1.52, -0.52], [s * 0.3, 1.8, -0.4]], 0.065, 0.065, 6, 5), 0x8a6a3a).add(hoop([s * 0.3, 1.76, -0.41], [s * 0.3, 1.86, -0.4], 0.09, 7), brass);
    for (let i = 0; i < 3; i++) { const z = (i - 1) * 0.42; fig.add(egg(0.12, 0.12, 0.12, 6, 3).translate(s * 0.79, 1.12, z * 1.4), brass); }
  }
  for (let i = 0; i < 12; i++) { const a = i * 0.5236 + 0.26; fig.add(chip(0.06, 0.06, 0.06).translate(Math.sin(a) * 0.55, 0.955, Math.cos(a) * 0.69), 0xfff0c0); }
  return fig;
}
