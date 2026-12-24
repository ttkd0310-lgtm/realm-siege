// Faction colours, collars and armour are baked with the body, before a rider is seated.
import type { Figure } from './figure.ts';
import type { Recipe } from './trooper.ts';
import { loft, plate, thorn, turned } from './sculpt.ts';

export const gold = 0xf4b846, pearl = 0xffedc6, iron = 0x34405a;
export const jewel = (w: number, h: number) => plate([[0, h], [w, 0], [0, -h], [-w, 0]], 0.045);
export const leaf = (w: number, h: number) => plate([[0, 0], [w, h * 0.32], [w * 0.75, h * 0.69], [0, h], [-w, h * 0.42]], 0.068);

export function dressTrooper(f: Figure, r: Recipe, sx: number): void {
  const { house, hero, body, trim, cloth } = r;
  const w = r.bulk ?? 1, magic = body === 'robe' || body === 'gown';
  const ally = house !== 'm', accent = !ally ? 0xa59387 : house === 'fury' ? 0xffdc9d : gold;
  const light = r.glow ?? r.eyes ?? trim;
  const add = f.add.bind(f);
  if (body === 'stone') {
    const bear = r.head === 'bear';
    for (const s of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        const p = leaf(0.138, 0.43 - 0.065 * i).rotateZ(s * (2.22 - i * 0.6));
        add(p.translate(s * sx, 1.32 - i * 0.12, 0.12), i ? trim : cloth);
      }
      add(plate([[0, 0], [s * 0.4, 0.26], [s * 0.32, 0.04], [0, -0.16]], 0.105).translate(0, 1.07, 0.247), bear ? 0xdbac76 : iron);
      if (!bear) add(turned(thorn(0.112, 0.34, 4), -0.28, 0, -s * 0.48).translate(s * sx, 1.34, 0), trim);
    }
    add(jewel(0.161, 0.235).translate(0, 1.05, 0.321), bear ? 0x44312a : trim);
    add(jewel(0.094, 0.155).translate(0, 1.052, 0.37), bear ? 0x9cef72 : light, undefined, 1);
    return;
  }
  if (body === 'bones') {
    add(loft([[1.18, 0.31, 0.205], [1.31, 0.35, 0.24], [1.41, 0.185, 0.15]], 7), trim);
    add(jewel(0.086, 0.128).translate(0, 1.25, 0.251), r.eyes ?? 0xff8a3c, undefined, 0.85);
    return;
  }
  // The two layers leave a dark border beneath the bright yoke.
  const edge = house === 'wild' ? 0x184631 : house === 'fury' ? 0x602831 : !ally ? 0x302135 : 0x25305c;
  const y = magic ? 1.19 : 1.11;
  const z = body === 'plate' ? 0.333 : magic ? 0.28 : 0.276;
  add(loft([[1.25, sx * 0.92, 0.23], [1.32, sx * 1.09, 0.283], [1.43, 0.21, 0.192]], 9), hero ? trim : edge);
  if (magic) {
    // Continuous borders follow the taper of the robe.
    const hem = body === 'gown' ? 0.5 : 0.44;
    add(loft([[0.155, hem * w, hem], [0.196, (hem - 0.009) * w, hem - 0.012]], 10), edge);
    add(plate([[-0.142, 0], [0.142, 0], [0.123, -0.51], [0, -0.645], [-0.123, -0.51]], 0.048)
      .rotateX(-0.32).translate(0, 0.797, 0.266), edge);
    add(jewel(0.082, 0.174).rotateX(-0.32).translate(0, 0.435, 0.427), accent);
    add(loft([[0.778, 0.274 * w, 0.244], [0.816, 0.276 * w, 0.245]], 9), accent);
  }
  for (const s of [-1, 1]) {
    const a = s * sx;
    add(plate([[0, 0.02], [a, 0.202], [a * 0.8, 0.018], [0, -0.157]], 0.067)
      .rotateY(s * 0.2).translate(0, y, z), edge);
    add(plate([[0, 0], [a, 0.2], [a * 0.85, 0.108], [0, -0.071]], 0.041)
      .rotateY(s * 0.2).translate(0, y, z + 0.038), accent);
    if (house === 'wild') {
      for (let i = 0; i < (hero ? 3 : 2); i++) {
        add(leaf(hero ? 0.107 : 0.086, (hero ? 0.395 : 0.26) - i * 0.028)
          .rotateZ(-s * (0.86 + i * 0.59)).translate(a * 0.78, 1.29 - i * 0.017, 0.15 + i * 0.023),
        i === 0 ? 0xabdc54 : i === 1 ? 0x289863 : 0x11624a);
      }
    } else if (house === 'fury' || r.shoulders === 'spikes') {
      const radius = hero ? 0.244 : 0.168;
      add(loft([[-0.07, radius, radius], [0.025, radius * 1.13, radius], [0.13, radius * 0.59, radius * 0.68]], 7)
        .rotateZ(-s * 0.29).translate(a, 1.28, 0.012), r.metal ?? 0x583834);
      if (hero || r.shoulders) {
        for (let i = 0; i < (hero ? 3 : 1); i++)
          add(thorn(hero ? 0.072 : 0.048, (hero ? 0.32 : 0.22) - i * 0.038, 5)
            .rotateZ(-s * (0.51 + i * 0.49)).translate(a + s * (0.043 + i * 0.057), 1.36 - i * 0.023, 0.073), pearl);
      }
    } else if (magic || body === 'plate' || body === 'mail') {
      const k = hero ? 1.3 : r.shoulders === 'big' ? 1.14 : 0.93;
      add(plate([[-0.18, 0.03], [0, 0.155], [0.195, 0.04], [0.16, -0.095], [0, -0.17], [-0.148, -0.07]], 0.098)
        .scale(k, k, k).rotateZ(-s * 0.32).translate(a * 1.04, 1.302, 0.15 * k), magic ? trim : r.metal ?? iron);
      add(jewel(0.058 * k, 0.093 * k).translate(a * 1.04, 1.292, 0.215 * k), accent);
      if (hero) add(leaf(0.106, 0.46).rotateZ(-s * 0.76).translate(a, 1.34, -0.03), 0xb79aff);
    }
    if (hero) {
      add(plate([[0, 0], [s * 0.203, 0.018], [s * 0.285, -0.195], [s * 0.093, -0.311]], 0.06)
        .translate(s * 0.092, 0.795, 0.223), house === 'fury' ? 0x833533 : trim);
    }
  }
  add(jewel(hero ? 0.124 : 0.087, hero ? 0.165 : 0.118).translate(0, y, z + 0.072), accent);
  add(jewel(hero ? 0.076 : 0.052, hero ? 0.11 : 0.076).translate(0, y, z + 0.102),
    r.glow ?? (house === 'holy' ? 0x284699 : house === 'fury' ? 0xbd2624 : cloth), undefined, r.glow ? 0.95 : 0);
  if (hero) {
    if (house === 'wild' || house === 'fury') {
      for (const s of [-1, 1]) {
        const side = s * 0.209 * w;
        const stride: [number, number, number, number] = [0.72, 0, s * 0.62, 0];
        add(plate([[-0.111, 0], [0.111, 0], [0.136, 0.19], [0, 0.299], [-0.136, 0.19]], 0.067)
          .translate(side, 0.115, 0.193), house === 'wild' ? edge : iron, stride);
        add(jewel(0.073, 0.108).translate(side, 0.253, 0.244), accent, stride);
      }
    }
    if (house === 'fury') {
      add(loft([[0.724, 0.39, 0.245], [0.799, 0.411, 0.251], [0.863, 0.392, 0.246]], 10), iron);
      for (const s of [-1, 1]) add(thorn(0.069, 0.274).rotateZ(s * 2.71).translate(s * 0.167, 0.81, 0.238), pearl);
    }
    add(jewel(0.13, 0.114).translate(0, 0.81, 0.315), gold);
    add(jewel(0.067, 0.073).translate(0, 0.81, 0.345), light, undefined, 0.6);
    if (r.back === 'cape') add(leaf(0.153, 0.53).rotateX(0.29).translate(0, 0.683, -0.516), accent, [1.35, -0.27, 0.09, -0.08]);
  }
}
