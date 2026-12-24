// Local coordinates, measured from the centre of each of the four sites.
import { TorusGeometry } from 'three';
import { Figure, STILL } from './figure.ts';
import { hash } from './landscape.ts';
import { block, bone, egg, loft, plate, strand, thorn } from './sculpt.ts';

export const FOLIAGE = [
  [0x194943, 0x2e6058, 0x579684], [0x88502d, 0xb8602a, 0xed9c36],
  [0x6c402d, 0x8f583c, 0xc18a49], [0x4d842e, 0x98b031, 0x649233],
];

export function groveTree(t: number): Figure {
  const palette = [
    [0x175458, 0x26716c, 0x438978], [0x973733, 0xe7652b, 0xffaf36],
    [0x514361, 0x855168, 0xb0684f], [0x467731, 0x77a83b, 0xbeca4c],
  ][t];
  const f = new Figure().add(bone([0, 0, 0], [0, 4, 0], 0.61, 0.33, 6), 0x56382c);
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 1.38, y = j === 1 ? 6.3 : 3.96, z = (hash(j, t) - 0.5) * 1.6;
    f.add(bone([0, 1.85, 0], [x, y, z], 0.29, 0.15, 5), 0x654232);
    if (t === 0) {
      for (let a = 0; a < 3; a++) {
        f.add(loft([[0, 2.1 - a * 0.32], [0.45, 2.2 - a * 0.31], [3.94, 0.064]], 7)
          .translate(x, y + a * 1.43 - 1.75, z), palette[a]);
      }
    } else f.add(egg(j === 1 ? 2.91 : 2.3, j === 1 ? 2.8 : 2.02, 2.34, 7, 4).translate(x, y, z), palette[j]);
  }
  return f;
}

export function undergrowth(t: number): Figure {
  const f = new Figure();
  const bush = (x: number, z: number, r: number) => {
    for (let j = 0; j < 3; j++) {
      f.add(egg(r * 0.75, r * (j === 1 ? 0.88 : 0.59), r * 0.65, 6, 3)
        .translate(x + (j - 1) * r * 0.57, r * (j === 1 ? 0.55 : 0.29), z + 0.25 * (j % 2)), FOLIAGE[t][j]);
    }
  };
  for (const s of [-1, 1]) for (let j = 0; j < 12; j++) {
    bush(s * (13.6 + hash(j, s + 5) * 4.5), -12 + j * 2.4, 0.58 + hash(j, t + 1) * 1.28);
  }
  for (let i = 0; i < 54; i++) {
    const a = i * 2.4, d = 9 + hash(i, 46) * 9, x = Math.cos(a) * d * 1.06, z = Math.sin(a) * d * 0.76;
    if (z > 0 && Math.abs(x) < 4) continue;
    if (i % 5 === 0) bush(x, z, 0.74 + hash(i, 4) * 0.59);
    for (let j = 0; j < 5; j++) {
      f.add(plate([[-0.14, 0], [0.14, 0], [0, 0.36 + hash(j, i) * 0.59]], 0.05)
        .rotateZ(0.54 - j * 0.26).translate(x + (j - 2) * 0.25, 0, z + hash(j, i)), FOLIAGE[t][j % 3]);
    }
  }
  if (t === 0 || t === 2) for (let j = 0; j < 22; j++) for (const s of [-1, 1]) {
    const x = s * 1.26 + Math.sin(j / 4) * 1.34 + hash(j, s) * 0.46;
    if (hash(j, s) > 0.39) f.add(block(1.15, 0.18, 0.76, 0.27).rotateY(hash(j, s) * 0.85)
      .translate(x, 0.052, -3 + j * 0.96), j % 2 ? 0x918575 : 0x716c66);
  }
  return f;
}

export function graveyard(): Figure {
  const f = new Figure();
  for (const s of [-1, 1]) {
    for (let j = 0; j < 7; j++) {
      const x = s * (5.3 + j * 1.54);
      f.add(block(1.52, 1.18, 0.72).translate(x, 0.61, 12), 0x535361);
      f.add(block(1.6, 0.26, 0.89).translate(x, 1.29, 12), 0x879698);
      if (j % 3 !== 0) continue;
      f.add(block(1.3, 2.8, 1.32).translate(x, 1.39, 12), 0x586175);
      f.add(block(1.53, 0.32, 1.56).translate(x, 2.89, 12), 0x899299);
      f.add(thorn(0.86, 1.29, 5).translate(x, 3.05, 12), 0x314451);
      f.add(egg(0.27, 0.45, 0.24, 6, 3).translate(x, 2.23, 12.66), 0x61ffc7, STILL, 0.97);
    }
  }
  return f;
}

/** The two spires face the same way as the original crypt door. */
export function spires(): Figure {
  const f = new Figure();
  for (const s of [-1, 1]) {
    const x = s * 2.16;
    f.add(block(1.1, 5.8, 1.14).translate(x, 2.9, 2.27), 0x506072);
    f.add(block(1.31, 0.38, 1.32).translate(x, 5.8, 2.27), 0x89979e);
    f.add(thorn(0.92, 2.74, 5).translate(x, 5.94, 2.27), 0x354754);
    f.add(plate([[0, 0.74], [0.31, 0], [0, -0.74], [-0.31, 0]], 0.14).translate(x, 4.5, 2.86), 0x61ffc7, STILL, 1.05);
  }
  f.add(new TorusGeometry(0.79, 0.135, 6, 20).translate(0, 5.16, 3.03), 0x82edcc, STILL, 1);
  return f;
}

export function siegeRelics(): Figure {
  const f = new Figure();
  for (let i = 0; i < 4; i++) {
    const z = -13 + i * 1.46, h = 5.81 - i * 0.37;
    for (const s of [-1, 1]) f.add(strand([[5 + s * 3.26, 0, z], [5 + s * 4.36, h * 0.58, z],
      [5 + s * 2.94, h, z - 0.16], [5 + s * 1.7, h + 0.65, z + 0.39]], 0.5, 0.09, 6, 7), 0xeaddb5);
  }
  return f;
}

export const STANDARDS = [[-10, -7], [11, 2], [-7, 8]] as const;
export function standard(): Figure {
  return new Figure().add(bone([0, 0, 0], [0, 7.9, 0], 0.21, 0.13, 6), 0x54342a)
    .add(bone([-1.7, 7.15, 0], [1.7, 7.15, 0], 0.145, 0.14, 5), 0x6f4629)
    .add(thorn(0.45, 1.3, 5).translate(0, 7.75, 0), 0xead8b7);
}

export function banner(): Figure {
  return new Figure().add(plate([[-1.26, 0], [1.26, 0], [1.21, -3.6], [0.48, -3.14], [0.04, -4.42], [-1.27, -3.32]], 0.1), 0x932330)
    .add(plate([[0, 1], [0.7, 0], [0, -1], [-0.7, 0]], 0.12).translate(0, -1.73, 0.095), 0xf1b04e);
}

export function harvest(): Figure {
  const f = new Figure();
  for (const x of [-10, 10]) {
    for (const z of [1, 4, 7]) {
      f.add(block(3.3, 0.23, 2.4).translate(x, 0.08, z), 0x754836);
      for (let j = 0; j < 6; j++) {
        const u = x - 1 + j % 3, v = z - 0.5 + Math.floor(j / 3);
        f.add(egg(0.52, 0.48, 0.54, 7, 4).translate(u, 0.61, v), j % 3 ? 0xe87820 : 0xffac25);
        f.add(bone([u, 0.91, v], [u + 0.1, 1.31, v], 0.086, 0.067), 0x436c2b);
      }
    }
    for (const z of [10, -10]) {
      for (let i = -4; i <= 4; i++) f.add(block(0.26, 1.7, 0.23).translate(x + i * 1.49, 0.8, z), 0x814528);
      for (const h of [0.6, 1.29]) f.add(block(12.46, 0.19, 0.18).translate(x, h, z), 0xbc7742);
    }
  }
  for (const s of [-1, 1]) for (const j of [-1, 1]) f.add(block(0.39, 5.6, 0.41).translate(-9 + s * 1.27, 2.8, -8 + j * 1.25), 0x6b4028);
  f.add(loft([[4.3, 1.72], [4.6, 1.96], [7.2, 1.86], [7.4, 2.2]], 10).translate(-9, 0, -8), 0xa96130);
  for (const y of [4.72, 6.94]) f.add(loft([[y, 1.99], [y + 0.26, 2.01]], 10).translate(-9, 0, -8), 0x3e4653);
  f.add(thorn(2.64, 2.14, 10).translate(-9, 7.21, -8), 0x387185);
  for (let i = 0; i < 13; i++) {
    const x = -8 + i * 1.43, z = 8 + 0.72 * Math.sin(i * 0.83), h = 1.48 + hash(i, 5) * 1.34;
    f.add(bone([x, 0, z], [x, h, z], 0.083, 0.064), 0x608a33);
    for (let a = 0; a < 8; a++) f.add(egg(0.2, 0.38, 0.14, 5, 3).translate(0, 0.42, 0).rotateZ(a * 0.785).translate(x, h, z), 0xffbe21);
    f.add(egg(0.34, 0.33, 0.17, 7, 4).translate(x, h, z + 0.104), 0x763923);
  }
  return f;
}
