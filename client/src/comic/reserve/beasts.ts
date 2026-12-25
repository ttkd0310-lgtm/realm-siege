import { Figure, flap, STILL, type Rig } from '../figure.ts';
import { gold, jewel, leaf } from '../regalia.ts';
import { block, bone, egg, loft, plate, strand, thorn } from '../sculpt.ts';
import { aureole, brass, coronet, dark, gem, glare, hoop, horns, ivory, sides } from './ornaments.ts';

export type Tier = 1 | 2 | 3 | 4 | 5;
const hot = 0xff5429, ice = 0x42efff, venom = 0xc2ff3f;

function feet(f: Figure, w: number, h: number, z: number, r: number, c: number): void {
  for (const s of sides) {
    const walk: Rig = [h, z, (z < 0 ? -s : s) * 0.59, 0];
    f.add(bone([s * w, h, z], [s * w, r, z], r * 0.83, r, 5), c, walk);
    f.add(egg(r * 1.16, r, r * 1.43, 6, 3).translate(s * w, r, z + r * 0.33), dark, walk);
  }
}

function cap(f: Figure, x: number, y: number, z: number, r: number, c: number, spots: number): void {
  const at = (g: ReturnType<typeof loft>) => g.scale(r, r, r).translate(x, y, z);
  f.add(at(loft([[-0.13, 0.46], [-0.04, 0.96], [0.08, 0.96]], 10)), ivory);
  f.add(at(loft([[0, 1], [0.13, 1.02], [0.49, 0.76], [0.69, 0.41], [0.73, 0.13]], 10)), c);
  for (let i = 0; i < spots; i++) {
    const a = i * 2.4, d = i % 2 ? 0.54 : 0.82;
    f.add(at(egg(0.16, 0.072, 0.15, 6, 2).rotateX(0.75).translate(0, i % 2 ? 0.61 : 0.36, d).rotateY(a)), ivory);
  }
}

/** A colony grows from a button to a walking lantern grove. */
export function spore(t: Tier): Figure {
  const f = new Figure(), top = [0xde4933, 0xf9802e, 0x8053c9, 0x167e79, 0x8835a0][t - 1];
  const y = 0.95 + 0.095 * t, r = 0.69 + 0.076 * t;
  feet(f, 0.21, 0.56, 0, 0.145, 0x674344);
  f.add(loft([[0.22, 0.28], [0.42, 0.46], [0.76, 0.42], [y, 0.29]], 9), 0xe1bd80);
  f.add(egg(0.36, 0.26, 0.21).translate(0, 0.75, 0.27), 0x412745);
  glare(f, 0.144, 0.77, 0.458, 0.09, venom);
  cap(f, 0, y, 0, r, top, t + 2);
  for (const s of sides) {
    const arm: Rig = [0.78, 0, -s * 0.33, 0.8];
    f.add(bone([s * 0.34, 0.78, 0], [s * 0.59, 0.51, 0.22], 0.1, 0.14), 0x805044, arm);
    if (t >= 2) {
      f.add(leaf(0.15, 0.5).rotateZ(-s * 1.92).translate(s * 0.21, 0.95, 0.19), 0x579447);
      f.add(egg(0.21, 0.21, 0.22).translate(s * 0.64, 0.5, 0.23), top, arm);
    }
    if (t >= 3) {
      f.add(strand([[s * 0.46, y + 0.24, 0], [s * 0.75, y + 0.57, 0], [s * 0.85, y + 0.87, -0.04]], 0.108, 0.06), ivory);
      cap(f, s * 0.85, y + 0.84, -0.04, 0.33, t === 3 ? 0xef60ac : top, 3);
      for (let i = -1; i <= 1; i++) f.add(thorn(0.07, 0.35).rotateX(1.98).translate(s * 0.66 + i * 0.119, 0.47, 0.37), ivory, arm);
    }
    if (t >= 4) for (let i = 0; i < 3; i++) {
      const a = 0.59 + i * 0.43, x = s * r * 0.89 * Math.sin(a), z = r * 0.89 * Math.cos(a), h = 0.25 + i * 0.12;
      f.add(bone([x, y, z], [x, y - h, z], 0.023), gold);
      f.add(egg(0.075, 0.13, 0.075, 6, 3).translate(x, y - h, z), venom, STILL, 1.4);
    }
  }
  if (t >= 4) gem(f, [0, y + 0.25, r * 0.96], 0.17, venom);
  if (t === 5) {
    coronet(f, y + 0.68, 0.53, venom);
    aureole(f, [0, 1.77, -0.87], 1.18, 0xff76cb, 16);
    for (const s of sides) for (let i = 0; i < 4; i++) {
      const a = 0.48 + 0.48 * i;
      f.add(leaf(0.24, 1.08).rotateZ(-s * a).translate(s * 0.48, 1.1, -0.46), i % 2 ? 0x4f9775 : 0x287567);
    }
  }
  return f;
}

/** Sickle forelegs give way to hinged pincers and a crystal geode on the shell. */
export function crab(t: Tier): Figure {
  const f = new Figure(), c = [0xdd5a34, 0xbd3641, 0x285f86, 0x64418e, 0x233f65][t - 1];
  const w = 0.53 + 0.052 * t;
  f.add(egg(w, 0.42, 0.57, 9, 4).translate(0, 0.61, 0), c);
  f.add(egg(w * 0.82, 0.21, 0.46, 8, 3).translate(0, 0.4, 0.1), 0xf3a257);
  glare(f, 0.21, 0.7, 0.51, 0.123, t >= 3 ? ice : 0xffda35);
  for (const s of sides) {
    for (let i = 0; i < (t === 1 ? 2 : 3); i++) {
      const z = 0.17 - i * 0.29, x = s * (w + 0.28 - 0.055 * i), rig: Rig = [0.49, z, s * (i % 2 ? -0.42 : 0.42), 0];
      f.add(bone([s * w * 0.62, 0.49, z], [x, 0.55, z], 0.086, 0.083, 5), c, rig);
      f.add(bone([x, 0.55, z], [x + s * 0.095, 0.027, z], 0.09, 0.022, 5), dark, rig);
      if (t >= 3) f.add(egg(0.105, 0.11, 0.12, 6, 2).translate(x, 0.55, z), brass, rig);
    }
    const swing: Rig = [0.53, 0.21, s * 0.21, 0.62], x = s * (w + 0.32), h = 0.66 + t * 0.09;
    f.add(bone([s * 0.34, 0.53, 0.21], [x, h, 0.57], 0.13, 0.115), c, swing);
    f.add(egg(0.235, 0.225, 0.23).translate(x, h, 0.57), c, swing);
    for (const d of sides) f.add(plate([[0, 0], [d * 0.22, 0.02], [d * 0.29, 0.28], [d * 0.10, 0.54], [d * 0.099, 0.26]], 0.155)
      .rotateZ(-s * 0.24).translate(x, h + 0.04, 0.6), d === s ? c : ivory, swing);
    if (t >= 2) {
      f.add(loft([[0, 0.13], [0.06, 0.24], [0.175, 0.2]], 8).translate(x, h - 0.22, 0.57), t >= 4 ? gold : 0x7d3c48, swing);
      f.add(thorn(0.138, 0.42).rotateZ(-s * 0.7).translate(s * 0.35, 0.91, 0), ivory);
    }
    if (t >= 4) {
      gem(f, [x, h, 0.8], 0.105, ice, swing);
      for (let i = 0; i < 3; i++) f.add(leaf(0.137, 0.68 - i * 0.08).rotateZ(-s * (0.4 + i * 0.25)).translate(s * 0.43, 1.02, -0.15 * i), i % 2 ? 0x5676c9 : ice, STILL, i % 2 ? 0 : 0.48);
    }
  }
  if (t >= 3) {
    f.add(loft([[0.81, w], [0.99, w * 0.88], [1.19, w * 0.42]], 8), dark);
    f.add(loft([[1.06, 0.18], [1.46, 0.29], [1.87, 0.01]], 6), ice, STILL, 0.55);
    gem(f, [0, 0.99, 0.54], 0.148, ice);
  }
  if (t === 5) {
    for (let i = -2; i <= 2; i++) {
      const x = 0.38 * i;
      f.add(strand([[0, 0.8, -0.46], [x, 1.3, -0.7], [x * 1.55, 1.94 - 0.07 * Math.abs(i), -0.52]], 0.12, 0.07), brass);
      f.add(hoop(0.16).translate(x * 1.55, 1.94 - 0.07 * Math.abs(i), -0.52), gold);
      f.add(jewel(0.083, 0.14).translate(x * 1.55, 1.94 - 0.07 * Math.abs(i), -0.52), ice, STILL, 1.35);
    }
    horns(f, [0.59, 0.82, -0.29], 1.16, ivory);
    for (let i = -3; i <= 3; i++) f.add(thorn(0.048, 0.165).rotateX(2.84).translate(i * 0.093, 0.54, 0.586), ivory);
  }
  return f;
}

export function moth(t: Tier): Figure {
  const f = new Figure(), c = [0x886076, 0x327584, 0xb43369, 0x4c42a0, 0x22406b][t - 1];
  const light = t >= 4 ? 0x87fff4 : 0xffb42c, y = 1.16;
  f.add(egg(0.29, 0.52, 0.31).translate(0, 0.94, -0.06), c);
  f.add(egg(0.4, 0.34, 0.36).translate(0, 1.31, 0.11), dark);
  glare(f, 0.143, 1.31, 0.425, 0.117, light);
  f.add(thorn(0.09, 0.235).rotateX(1.99).translate(0, 1.22, 0.43), gold, [1.22, 0.43, 0, 0.32]);
  for (const s of sides) {
    f.add(strand([[s * 0.12, 1.53, 0], [s * 0.21, 1.79, 0], [s * 0.42, 1.92, 0.12]], 0.05, 0.024), dark);
    f.add(egg(0.068).translate(s * 0.42, 1.92, 0.12), light, STILL, 1);
    const wing = flap(y, 0.35);
    for (let i = 0; i < Math.min(t, 4); i++) {
      const a = 0.87 + 0.48 * i, len = (1.28 + 0.095 * t) * (i === 0 ? 1 : i === 3 ? 0.81 : 0.76);
      const feather = (k: number, z: number) => plate([[0, 0], [0.31, 0.36], [0.29, 0.72], [0.095, 1], [-0.15, 0.84], [-0.23, 0.39]], 0.087)
        .scale(k, k * len, 1).rotateZ(-s * a).translate(s * 0.13, y, z - i * 0.05);
      f.add(feather(1, -0.11), dark, wing);
      f.add(feather(0.91, -0.059), i % 2 ? 0x386385 : c, wing);
      if (t >= 2) f.add(leaf(0.085, len * 0.56).rotateZ(-s * a).translate(s * 0.22, y, 0.022), i ? gold : light, wing, 0.42);
      if (t >= 3) {
        const x = s * (0.13 + Math.sin(a) * len * 0.74), h = y + Math.cos(a) * len * 0.74;
        f.add(egg(0.132, 0.132, 0.042, 8, 3).translate(x, h, 0.03 - i * 0.05), gold, wing);
        f.add(egg(0.094, 0.094, 0.04, 8, 3).translate(x, h, 0.06 - i * 0.05), dark, wing);
        f.add(jewel(0.045, 0.075).translate(x, h, 0.1 - i * 0.05), light, wing, 1.5);
      }
    }
    if (t >= 4) for (let i = 0; i < 3; i++) f.add(leaf(0.1, 0.47).rotateZ(-s * (0.79 + i * 0.42)).translate(s * 0.16, 1.48, 0.19), i === 1 ? light : gold);
  }
  if (t >= 2) gem(f, [0, 0.88, 0.29], 0.15, light);
  if (t === 5) {
    aureole(f, [0, 1.69, -0.6], 1.02, light, 20);
    coronet(f, 1.63, 0.29, light);
    for (const s of sides) for (let i = 0; i < 4; i++) {
      const a = s * (0.3 + i * 0.27);
      f.add(leaf(0.125, 0.79).rotateZ(a + Math.PI).translate(0, 0.92, -0.12), i % 2 ? 0x6175ea : 0x30bfca, STILL, 0.31);
    }
  }
  return f;
}

export function drake(t: Tier): Figure {
  const f = new Figure(), c = [0x83a44c, 0x53855c, 0x9c4a3d, 0x663d58, 0x372b49][t - 1];
  const h = 0.94 + 0.084 * t, head: Rig = [0.91, 0.32, 0.075, 0.33];
  feet(f, 0.33, 0.65, -0.41, 0.136, c);
  feet(f, 0.32, 0.65, 0.32, 0.14, c);
  f.add(egg(0.5, 0.46, 0.81, 8, 4).translate(0, 0.73, -0.12), c);
  f.add(strand([[0, 0.68, -0.54], [0.22, 0.51, -1.05], [0.62, 0.49, -1.45], [0.9, 0.78, -1.59]], 0.23, 0.034), c, [0.68, -0.54, 0.13, 0]);
  f.add(bone([0, 0.69, 0.25], [0, h, 0.63], 0.32, 0.275), c, head);
  f.add(egg(0.46, 0.39, 0.4).translate(0, h, 0.72), c, head);
  f.add(block(0.59, 0.21, 0.5).translate(0, h - 0.06, 1.06), c, head);
  f.add(block(0.54, 0.12, 0.44).translate(0, h - 0.2, 1.04), ivory, head);
  glare(f, 0.214, h + 0.079, 1.024, 0.121, 0xff922e, head);
  for (const s of sides) {
    f.add(egg(0.041, 0.031, 0.043, 5, 2).translate(s * 0.13, h, 1.285), dark, head);
    f.add(thorn(0.095, 0.4, 5).rotateX(-0.91).rotateZ(-s * 0.49).translate(s * 0.23, h + 0.21, 0.58), ivory, head);
    if (t >= 2) for (let i = 0; i < t; i++) {
      f.add(thorn(0.055, 0.135, 5).rotateX(Math.PI).translate(s * (0.27 - 0.055 * i), h - 0.125, 1.293), ivory, head);
    }
    if (t >= 3) {
      for (let i = 0; i < t; i++) {
        f.add(leaf(0.129, 0.47 - i * 0.043).rotateZ(-s * (0.78 + i * 0.42)).translate(s * 0.28, h + 0.12, 0.67), i % 2 ? hot : brass, head);
        f.add(plate([[0, 0.2], [0.21, 0.19], [0.215, -0.11], [0.06, -0.26], [-0.18, 0.02]], 0.12)
          .rotateY(s * 1.21).translate(s * 0.41, 0.85, 0.27 - 0.24 * i), i % 2 ? dark : 0x94402f);
      }
    }
    if (t >= 4) {
      const wing = flap(1, 0.2), k = t === 5 ? 1.52 : 1;
      for (let i = 0; i < 4; i++) {
        const a = 0.36 + i * 0.39;
        f.add(plate([[0, 0], [0.35, 0.75], [0.09, 1.13], [-0.18, 0.91], [-0.21, 0.25]], 0.1)
          .scale(k, k, 1).rotateZ(-s * a).translate(s * 0.21, 1, -0.12 - i * 0.04), i % 2 ? 0xe55622 : 0xb12032, wing);
        f.add(thorn(0.092, k * 1.32).rotateZ(-s * a).translate(s * 0.21, 1, 0.012), dark, wing);
        if (t === 5) f.add(leaf(0.06, 1.32).rotateZ(-s * a).translate(s * 0.23, 1, 0.108), 0xff9724, wing, 0.74);
      }
    }
  }
  if (t >= 2) for (let i = 0; i < 5; i++) {
    f.add(thorn(0.114, 0.45 - i * 0.052).rotateX(-0.55).translate(0, 1.11 - 0.022 * i * i, 0.09 - i * 0.229), t >= 3 ? hot : ivory, STILL, 0.4);
  }
  if (t === 5) {
    horns(f, [0.32, h + 0.16, 0.58], 1.07, gold, head);
    for (const s of sides) for (let i = 0; i < 4; i++) {
      const x = s * (0.39 + i * 0.055);
      f.add(leaf(0.167, 0.61).rotateZ(-s * (1.28 + i * 0.46)).translate(x, h - i * 0.12, 0.72), i % 2 ? hot : brass, head);
      f.add(jewel(0.061, 0.085).translate(x, h - i * 0.12, 0.82), gold, head);
    }
    gem(f, [0, h + 0.27, 1.03], 0.134, hot, head);
    for (const s of sides) for (let i = 0; i < 3; i++) {
      f.add(strand([[s * 0.21, h - 0.13, 1.23], [s * 0.58, h - 0.16, 1.32], [s * (0.78 + i * 0.12), h + 0.18 - i * 0.21, 1.02]], 0.04, 0.006), i === 1 ? hot : gold, head);
    }
  }
  return f;
}

export function mimic(t: Tier): Figure {
  const f = new Figure(), wood = [0x9a5c38, 0xae462a, 0x66405a, 0x383658, 0x6e2236][t - 1];
  const metal = t < 3 ? 0x586073 : gold, w = 0.52 + t * 0.055;
  const jaw: Rig = [0.78, -0.38, 0.05, 0.31];
  feet(f, w * 0.63, 0.44, 0, 0.139, wood);
  f.add(block(w * 2, 0.48, 0.85, 0.12).translate(0, 0.51, 0), wood);
  f.add(block(1.91 * w, 0.36, 0.76).translate(0, 0.85, -0.07), dark);
  f.add(block(w * 2.05, 0.36, 0.91).rotateX(-0.15).translate(0, 1.17, 0), wood, jaw);
  for (const s of sides) {
    const x = s * (w - 0.112);
    f.add(block(0.129, 0.49, 0.92).translate(x, 0.505, 0), metal);
    f.add(block(0.142, 0.4, 0.97).rotateX(-0.15).translate(x, 1.17, 0), metal, jaw);
    if (t >= 2) {
      f.add(hoop(0.132, 0.043).rotateY(1.57).translate(s * w, 0.51, 0), metal);
      for (const y of [0.38, 0.64]) f.add(egg(0.05, 0.05, 0.04, 5, 2).translate(x, y, 0.465), ivory);
      f.add(thorn(0.1, 0.29).rotateZ(-s * 0.72).translate(x, 1.31, 0), ivory, jaw);
    }
    if (t >= 3) {
      const arm: Rig = [0.55, 0, -s * 0.36, 0.68];
      for (let i = 0; i < t; i++) f.add(hoop(0.11, 0.037).rotateY(i % 2 ? 0.21 : 1.14).translate(s * (w + i * 0.126), 0.62 + 0.026 * i * i, 0.02 * i), brass, arm);
      const u = s * (w + t * 0.116), v = 0.62 + 0.024 * t * t;
      f.add(egg(0.185).translate(u, v, 0.1), dark, arm);
      for (let i = -1; i <= 1; i++) f.add(thorn(0.06, 0.27).rotateX(0.7).rotateZ(i * 0.36).translate(u - i * 0.094, v + 0.1, 0.16), ivory, arm);
    }
  }
  glare(f, 0.22, 1.22, 0.473, 0.132, hot, jaw);
  for (let i = -3; i <= 3; i++) {
    f.add(thorn(0.083, i % 2 ? 0.215 : 0.152, 5).rotateX(Math.PI).translate(w * i / 4, 1.085, 0.475), ivory, jaw);
    if (t > 1 && Math.abs(i) > 1) f.add(thorn(0.064, 0.151, 5).translate(w * i / 4, 0.733, 0.426), ivory);
  }
  f.add(strand([[0, 0.81, 0.23], [0, 0.795, 0.59], [0.16, 0.59, 0.77], [0.29, 0.48, 0.71]], 0.136, 0.042, 7, 7, 0.62), 0xe5355a, [0.81, 0.23, 0.1, -0.11]);
  if (t >= 4) {
    horns(f, [w - 0.08, 1.3, -0.07], 0.68, 0x823d67, jaw);
    gem(f, [0, 1.39, 0.367], 0.134, hot, jaw);
    for (let i = -3; i <= 3; i++) f.add(jewel(0.072, 0.119).translate(0.139 * i, 0.414, 0.443), i % 2 ? gold : hot, STILL, 0.3);
  }
  if (t === 5) {
    coronet(f, 1.44, 0.48, hot, jaw);
    for (const s of sides) for (let i = 0; i < 5; i++) {
      const a = s * (0.37 + i * 0.304);
      f.add(leaf(0.198, 1.36).rotateZ(-a).translate(s * 0.36, 0.87, -0.38), i % 2 ? 0xb82348 : dark);
      f.add(jewel(0.092, 0.2).rotateZ(-a).translate(s * 0.36 + 1.1 * Math.sin(a), 0.87 + 1.1 * Math.cos(a), -0.315), gold);
    }
  }
  return f;
}
