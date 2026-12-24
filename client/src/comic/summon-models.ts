// Things a skill calls to the field that are neither people nor beasts.
import { Figure, STILL } from './figure.ts';
import type { Rig } from './figure.ts';
import { jewel, leaf } from './regalia.ts';
import { block, bone, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';

/** A carved war totem: three stacked faces, bone horns and a burning crown. */
export function totem(): Figure {
  const fig = new Figure(), tones = [0x9a5a30, 0xb8432a, 0x7a4a2a];
  fig.add(loft([[0, 0.5, 0.5], [0.08, 0.55, 0.55], [0.16, 0.42, 0.42]], 9), 0x6d675c);
  for (let i = 0; i < 3; i++) {
    const y = 0.12 + i * 0.62, k = 1 - i * 0.08;
    for (const s of [-1, 1]) {
      fig.add(leaf(0.083, 0.371).rotateZ(-s * 1.23).translate(0, y + 0.44, 0.344 * k), 0xffe2ac);
      fig.add(thorn(0.043, 0.155).rotateZ(-s * 0.26).translate(s * 0.129, y + 0.117, 0.356 * k), 0xffe2ac);
    }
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
  return fig;
}

/** A rooted plant whose toothed head snaps down at whatever comes near. */
export function flytrap(): Figure {
  const fig = new Figure(), leaf = 0x4f9a3a, bite: Rig = [0.3, 0, 0, 0.8], jaw: Rig = [1.35, 0.1, 0, 0.35];
  for (let i = -2; i <= 2; i++) {
    fig.add(plate([[-0.09, 0], [-0.157, 0.243], [0, 0.422], [0.157, 0.243], [0.09, 0]], 0.092)
      .rotateZ(i * 0.59).translate(-i * 0.153, 1.821 - i * i * 0.053, 0.194), i % 2 ? 0xe94969 : 0xffac3c, bite);
  }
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
  return fig;
}

/** A brass engine on spider legs with a storm caught in its core. */
export function warEngine(): Figure {
  const fig = new Figure(), brass = 0xc9963a, iron = 0x5a6478, spark = 0x9fe0ff;
  for (const s of [-1, 1]) {
    fig.add(leaf(0.126, 0.601).rotateZ(-s * 0.641).translate(s * 0.312, 1.051, 0.31), brass);
    fig.add(jewel(0.11, 0.137).translate(s * 0.288, 1, 0.594), spark, STILL, 1.1);
  }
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
  return fig;
}
