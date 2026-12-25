import { Figure, STILL } from '../figure.ts';
import { horse, wolf } from '../mounts.ts';
import { gold, iron, jewel, leaf, pearl } from '../regalia.ts';
import { blade, block, bone, cloth, egg, loft, plate, strand, thorn } from '../sculpt.ts';
import { handPose } from '../trooper-arms.ts';
import { trooper, type Recipe } from '../trooper.ts';
import { aureole, brass, dark, gem, hoop, horns, ivory, sides } from './ornaments.ts';
import type { Tier } from './beasts.ts';

export type House = 'holy' | 'ivory' | 'fury' | 'wild';
type Relic = 'maul' | 'prism' | 'cleaver' | 'petal' | 'eclipse' | 'forge' | 'harvest';
type Outfit = Omit<Recipe, 'house' | 'seat' | 'hero'> & {
  mount?: 'horse' | 'wolf';
  relic?: Relic;
  mantle?: 'standards' | 'pinions' | 'comet' | 'lotus' | 'fang' | 'antler' | 'orbit' | 'flame' | 'codex' | 'reeds';
};

const hotPink = 0xff374c;
const enamel = { holy: 0x324a96, ivory: 0x57358f, fury: 0xb43525, wild: 0x126448 };
const light = { holy: 0xffdf63, ivory: 0x61efff, fury: 0xff7528, wild: 0x76ffab };

// These use the same hand pivot as regular weapons, including during the downswing.
function weapon(f: Figure, r: Recipe, relic: Relic, color: number): void {
  const magic = r.body === 'gown' || r.body === 'robe';
  const { hand, rig } = handPose(r, (magic ? 0.27 : 0.34) * (r.bulk ?? 1), 1.24, 1);
  const at = (g: ReturnType<typeof bone>, c: number, glow = 0) =>
    f.add(g.rotateX(0.24).rotateZ(-0.34).translate(...hand), c, rig, glow);
  const pole = relic === 'maul' || relic === 'prism' || relic === 'eclipse' || relic === 'harvest';
  at(bone([0, -0.32, 0], [0, pole ? 1.09 : 0.17, 0], 0.055, 0.055, 6), dark);
  for (const y of [-0.3, 0.13, ...(pole ? [0.76, 0.92] : [])]) at(loft([[y, 0.083], [y + 0.067, 0.083]], 7), gold);
  if (relic === 'maul') {
    at(block(0.85, 0.46, 0.35).translate(0, 1.15, 0), iron);
    for (const s of sides) {
      at(block(0.15, 0.58, 0.43).translate(s * 0.4, 1.15, 0), gold);
      at(block(0.05, 0.45, 0.38).translate(s * 0.48, 1.15, 0), pearl);
    }
    at(hoop(0.17).translate(0, 1.15, 0.195), gold);
    at(jewel(0.112, 0.17).translate(0, 1.15, 0.22), color, 1.4);
  } else if (relic === 'eclipse' || relic === 'prism') {
    const n = relic === 'eclipse' ? 7 : 4;
    at(hoop(0.35).translate(0, 1.3, 0), gold);
    at(hoop(0.29, 0.018).rotateY(0.77).translate(0, 1.3, 0), pearl);
    for (let i = 0; i < n; i++) at(jewel(0.069, 0.17).translate(0, 0.39, 0).rotateZ(2 * Math.PI * i / n).translate(0, 1.3, 0), color, 0.58);
    at(relic === 'prism' ? jewel(0.145, 0.36).translate(0, 1.3, 0) : egg(0.19).translate(0, 1.3, 0), color, 1);
  } else if (relic === 'cleaver') {
    at(plate([[-0.12, 0.18], [0.22, 0.2], [0.32, 1.34], [0.03, 1.16], [-0.17, 1.09]], 0.145), iron);
    at(plate([[0.16, 0.2], [0.25, 0.2], [0.35, 1.37], [0.17, 1.13]], 0.077).translate(0, 0, 0.047), ivory);
    for (let i = 0; i < 4; i++) at(thorn(0.072, 0.21).rotateZ(1.18).translate(-0.12, 0.38 + i * 0.186, 0), brass);
    at(jewel(0.069, 0.38).translate(0, 0.67, 0.09), color, 1.1);
  } else if (relic === 'forge') {
    at(egg(0.278, 0.335, 0.285).translate(0, 0.31, 0), dark);
    for (let i = -1; i <= 1; i++) {
      at(block(0.15, 0.27, 0.26).translate(i * 0.161, 0.54, 0.13), brass);
      at(thorn(0.086, i ? 0.42 : 0.61).rotateZ(-i * 0.31).translate(i * 0.16, 0.64, 0.12), color, 1.15);
    }
    at(hoop(0.15).translate(0, 0.31, 0.256), gold);
    at(egg(0.121).translate(0, 0.31, 0.256), color, 1.45);
  } else if (relic === 'harvest') {
    at(strand([[-0.24, 1.17, 0], [0.21, 1.31, 0], [0.83, 1.12, 0], [1.09, 0.44, 0]], 0.175, 0.003, 6, 9, 0.57), iron);
    at(strand([[0, 1.16, 0], [0.53, 1.14, 0], [0.91, 0.88, 0], [1.09, 0.44, 0]], 0.073, 0.003), color, 1);
    at(jewel(0.113, 0.187).translate(0, 1.29, 0.152), gold);
  } else {
    for (let i = -2; i <= 2; i++) {
      at(leaf(0.118, 0.6).rotateZ(i * 0.48).translate(0, 0.14, 0), i % 2 ? gold : 0xe34e82);
    }
    at(blade(0.23, 1.39).translate(0, 0.15, 0.065), color, 0.91);
    at(jewel(0.049, 0.42).translate(0, 0.67, 0.114), pearl);
  }
}

function mantle(f: Figure, kind: NonNullable<Outfit['mantle']>, color: number, trim: number): void {
  if (kind === 'codex') {
    // A moving library of brass-bound spell tablets.
    for (const s of sides) for (let i = 0; i < 3; i++) {
      const x = s * (0.58 + i * 0.21), y = 1.92 - i * 0.34, angle = -s * (0.28 + i * 0.23);
      const at = (g: ReturnType<typeof block>) => g.rotateZ(angle).translate(x, y, -0.35);
      f.add(at(block(0.34, 0.56, 0.104)), gold);
      f.add(at(block(0.283, 0.49, 0.118)), trim);
      f.add(at(jewel(0.074, 0.175).translate(0, 0, 0.071)), color, STILL, 1.27);
      f.add(at(jewel(0.074, 0.175).translate(0, 0, -0.071)), color, STILL, 1.27);
    }
  } else if (kind === 'reeds') {
    for (const s of sides) {
      f.add(strand([[0, 0.83, -0.27], [s * 0.43, 1.38, -0.29], [s * 0.63, 2.09, -0.27]], 0.061, 0.034), 0x146340);
      for (let i = -2; i <= 2; i++) {
        f.add(leaf(0.089, i === 0 ? 0.54 : 0.43).rotateZ(i * 0.39).translate(s * 0.63, 1.94, -0.27), i % 2 ? trim : color);
      }
      f.add(leaf(0.185, 0.61).rotateZ(-s * 1.31).translate(s * 0.4, 1.39, -0.32), 0x8ec63f);
    }
  } else if (kind === 'standards') {
    for (const s of sides) {
      const x = s * 0.61;
      f.add(bone([s * 0.26, 0.74, -0.42], [x, 2.54, -0.42], 0.04, 0.03), brass);
      f.add(bone([x, 2.38, -0.42], [x + s * 0.56, 2.38, -0.42], 0.037), gold);
      f.add(cloth(0.5, 0.37, 0.97).translate(x + s * 0.28, 2.38, -0.42), trim, [2.38, -0.42, s * 0.15, 0.1]);
      gem(f, [x + s * 0.28, 2.09, -0.337], 0.11, color, [2.38, -0.42, s * 0.15, 0.1]);
      f.add(thorn(0.085, 0.32).translate(x, 2.48, -0.42), gold);
    }
  } else if (kind === 'fang') horns(f, [0.43, 1.32, -0.14], 0.92, ivory);
  else if (kind === 'orbit') {
    aureole(f, [0, 1.63, -0.56], 0.91, color, 12);
    for (const s of sides) for (let i = 0; i < 3; i++) {
      const x = s * (1.09 - 0.09 * i), y = 1.53 - i * 0.41;
      f.add(hoop(0.146, 0.021).translate(x, y, -0.05), gold);
      f.add(egg(0.095).translate(x, y, -0.05), color, STILL, 1);
    }
  } else if (kind === 'flame') {
    // Twin furnaces with high smokestacks and a separate, broken flame silhouette.
    for (const s of sides) {
      const x = s * 0.74;
      f.add(bone([s * 0.24, 0.78, -0.27], [x, 1.37, -0.36], 0.172, 0.18), dark);
      f.add(loft([[1.18, 0.18], [1.47, 0.28], [1.83, 0.193], [1.95, 0.25]], 8).translate(x, 0, -0.36), iron);
      for (const h of [1.45, 1.91]) f.add(hoop(0.254, 0.044).rotateX(Math.PI / 2).translate(x, h, -0.36), brass);
      for (let i = -1; i <= 1; i++) {
        const k = x + i * 0.156;
        f.add(strand([[k, 1.91, -0.34], [k + s * 0.06, 2.13, -0.37], [k - s * 0.034, 2.31, -0.41], [k + s * 0.14, i ? 2.47 : 2.76, -0.39]],
          i ? 0.109 : 0.16, 0.008), i ? 0xeb3621 : color, STILL, 0.88);
        f.add(block(0.061, 0.222, 0.057).translate(x + i * 0.108, 1.676, -0.132), color, STILL, 1.23);
      }
    }
  } else if (kind === 'antler') {
    for (const s of sides) {
      f.add(strand([[s * 0.25, 1.23, -0.23], [s * 0.81, 1.8, -0.35], [s * 1.2, 2.46, -0.37]], 0.096, 0.009), brass);
      for (let i = 0; i < 4; i++) {
        const x = 0.53 + i * 0.166, y = 1.48 + i * 0.2;
        f.add(strand([[s * x, y, -0.34], [s * (x + 0.26), y + 0.02, -0.31], [s * (x + 0.41), y + 0.24, -0.28]], 0.053, 0.004), gold);
        f.add(leaf(0.081, 0.3).rotateZ(s * 0.25).translate(s * x, y, -0.32), color, STILL, 0.66);
      }
    }
  } else {
    const n = kind === 'pinions' ? 7 : 4;
    for (const s of sides) for (let i = 0; i < n; i++) {
      const a = -s * (0.28 + i * 0.28), len = (kind === 'lotus' ? 0.95 : 1.34) - i * 0.073;
      const x = s * (0.34 + 0.052 * i), y = 1.32 - i * 0.061, z = -0.41 + i * 0.02;
      const c = kind === 'pinions' ? pearl : kind === 'lotus' ? 0xff73a2 : color;
      f.add(leaf(0.184, len).rotateZ(a).translate(x, y, z), i % 2 ? trim : c, STILL, i % 2 ? 0 : 0.29);
      f.add(leaf(0.045, len * 0.88).rotateZ(a).translate(x, y, z + 0.066), gold);
      if (kind === 'comet') f.add(jewel(0.102, 0.23).rotateZ(a).translate(x - Math.sin(a) * len, y + Math.cos(a) * len, z), color, STILL, 1.24);
    }
  }
}

export function fighter(house: House, tier: Tier, hero: boolean, outfit: Outfit): Figure {
  const { mount, relic, mantle: back, ...base } = outfit;
  const f = new Figure(), color = base.glow ?? light[house];
  const seat = mount === 'horse' ? horse(f, 0x65433f, base.trim) : mount === 'wolf' ? wolf(f, 0x637086) : 0;
  const recipe: Recipe = { house, hero, ...base };
  trooper({ ...recipe, seat }, f);
  const first = f.parts.length;
  if (relic) weapon(f, recipe, relic, color);
  if (back) mantle(f, back, color, base.trim);
  if (tier === 2 || tier === 3) {
    for (const s of sides) {
      const x = s * (recipe.body === 'robe' ? 0.265 : 0.36);
      f.add(loft([[1.23, 0.141], [1.27, 0.179], [1.35, 0.129], [1.4, 0.058]], 7).translate(x, 0, 0), enamel[house]);
      f.add(egg(0.049, 0.046, 0.03, 6, 2).translate(x, 1.291, 0.174), gold);
      if (tier === 3) gem(f, [x, 1.31, 0.206], 0.07, color);
    }
  }
  if (tier >= 3) {
    for (const s of sides) {
      const x = s * (base.bulk ?? 1) * 0.32;
      for (let i = 0; i < tier - 2; i++) {
        const y = 1.21 - i * 0.092;
        f.add(plate([[-0.136, 0], [0, 0.085], [0.136, 0], [0, -0.112]], 0.059)
          .rotateZ(-s * 0.35).translate(x + s * 0.042 * i, y, 0.221), i % 2 ? gold : enamel[house]);
      }
      if (hero) {
        gem(f, [x, 1.27, 0.303], 0.079, color);
        for (let i = 0; i < 3; i++) {
          f.add(jewel(0.062, 0.11).translate(s * (0.14 + 0.073 * i), 0.72 - i * 0.061, 0.283), i === 1 ? color : gold);
        }
      }
    }
    if (tier >= 4) gem(f, [0, 1.118, 0.393], hero ? 0.104 : 0.073, color);
  }
  if (seat) for (const p of f.parts.slice(first)) {
    p.geo.translate(0, seat, 0);
    p.rig = [p.rig[0] + seat, p.rig[1], p.rig[2] * 0.3, p.rig[3]];
  }
  if (hero) {
    if (tier === 5) {
      for (const s of sides) {
        const x = s * 0.51, h = 1.32 + seat;
        f.add(hoop(0.135, 0.029).translate(x, h, 0.206), gold);
        gem(f, [x, h, 0.265], 0.09, color);
        for (let i = 0; i < 3; i++) {
          f.add(leaf(0.077, 0.43 - i * 0.04).rotateZ(-s * (0.88 + i * 0.21)).translate(x, h - i * 0.073, 0.128), i % 2 ? brass : gold);
        }
      }
    }
    f.add(hoop(0.72, 0.044).rotateX(Math.PI / 2).translate(0, 0.053, 0), color, STILL, 1.45);
    f.parts.at(-1)!.keepDetail = true;
    for (const part of f.parts) {
      if (part.glow) continue;
      const { r, g, b } = part.color;
      part.finish = r > 0.5 && g > 0.23 && b < g * 0.52 ? 'gold' : b > 0.4 && g > 0.36 ? 'steel' : 'cloth';
    }
  }
  return f;
}

export function reaper(): Figure {
  const r: Recipe = { hero: true, house: 'm', body: 'plate', head: 'skullHelm', cloth: 0x401143, trim: 0x8f193c,
    skin: ivory, eyes: 0xff3d35, metal: 0x423553, shoulders: 'spikes', bulk: 1.55, back: 'cape', left: 'orb', glow: 0xe742ff };
  const f = trooper(r);
  weapon(f, r, 'harvest', 0xf046ff);
  horns(f, [0.22, 1.84, 0.04], 0.85, ivory);
  aureole(f, [0, 1.81, -0.72], 1.02, hotPink, 18);
  for (const s of sides) for (let i = 0; i < 5; i++) {
    const x = s * (0.55 + i * 0.11), y = 1.34 - 0.113 * i;
    f.add(leaf(0.178, 1.06 - 0.078 * i).rotateZ(-s * (1.03 + i * 0.37)).translate(x, y, -0.29), i % 2 ? dark : 0x852378);
    f.add(strand([[s * 0.35, 1.24, -0.39], [x, y, -0.29], [x + s * 0.56, y + 0.135, -0.22]], 0.069, 0.009), brass);
    gem(f, [x, y, -0.19], 0.075, hotPink);
  }
  gem(f, [0, 1.15, 0.414], 0.147, hotPink);
  return f;
}
