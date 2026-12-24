// Arms and everything a fighter can hold. Weapons are oversized on purpose.
import type { Figure, Rig } from './figure.ts';
import { blade, block, bone, egg, loft, plate, strand, thorn, turned, type V3 } from './sculpt.ts';
import type { Recipe } from './trooper.ts';
import { iron, jewel, leaf, pearl } from './regalia.ts';
import { TorusGeometry } from 'three';

export type ArmsItem =
  | 'sword' | 'greatsword' | 'axe' | 'greataxe' | 'spear' | 'lance' | 'mace' | 'javelin' | 'fists' | 'claws' | 'glaive'
  | 'kite' | 'round' | 'tower' | 'bow' | 'longbow' | 'crossbow'
  | 'staffFire' | 'staffFrost' | 'staffStorm' | 'staffVoid' | 'staffSkull' | 'staffRoot' | 'staffWind' | 'staffSun' | 'cross'
  | 'orb' | 'book' | 'drum' | 'bottle' | 'reins' | 'none';

const WOOD = 0x7a4e2a, GOLD = 0xe0b03c;

export function handPose(r: Recipe, sx: number, sy: number, s: 1 | -1) {
  const w = r.bulk ?? 1, robed = r.body === 'robe' || r.body === 'gown';
  const item = (s > 0 ? r.right : r.left) ?? 'none', x = s * sx * 1.04;
  const bow = r.left === 'bow' || r.left === 'longbow';
  const aiming = bow || r.left === 'crossbow' || item === 'bow' || item === 'longbow' || item === 'crossbow';
  const strikes = s > 0 && !aiming ? 1 : r.left === item && item === 'axe' ? 0.8 : 0.12;
  const rig: Rig = aiming ? [sy, 0, 0, 0.05] : [sy, 0, s * -0.42, strikes];
  const elbow: V3 = [x * 1.22, sy - 0.3 * Math.min(w, 1.2), aiming ? 0.16 : 0.02];
  const hand: V3 = aiming ? [s > 0 ? (bow ? -0.044 : -0.202) : x * 1.37, sy - 0.06, s > 0 ? 0.30 : 0.61]
    : [x * (robed ? 1.67 : 1.29), sy - (r.hero ? 0.36 : 0.425) * Math.min(w, 1.2), 0.33];
  return { item, x, rig, elbow, hand };
}

export function addArms(fig: Figure, r: Recipe, sx: number, sy: number): void {
  const w = r.bulk ?? 1, metal = r.metal ?? 0xb9c2d0, bones = r.body === 'bones', robed = r.body === 'robe' || r.body === 'gown';
  const skin = bones ? r.skin ?? 0xe4dcc4 : r.body === 'stone' ? r.cloth : r.skin ?? 0xf0c39a;
  const sleeve = bones || r.body === 'bare' || r.body === 'stone' ? skin : r.body === 'plate' ? metal : r.body === 'mail' ? metal : r.cloth;
  const thick = bones ? 0.045 : (r.body === 'stone' ? 0.17 : 0.095) * w ** 0.7;

  for (const s of [-1, 1] as const) {
    const { item, x, rig, elbow, hand } = handPose(r, sx, sy, s);
    fig.add(bone([x, sy, 0], elbow, thick * 1.1, thick, 6), sleeve, rig);
    if (robed) {
      // A wide sleeve that opens at the wrist.
      const sleeveShape = loft([[0, 0.06], [0.05, 0.09], [0.3, 0.16], [0.33, 0.13]], 7);
      const dir = Math.atan2(hand[2] - elbow[2], hand[1] - elbow[1]);
      fig.add(turned(sleeveShape, dir).translate(elbow[0], elbow[1], elbow[2]), r.cloth, rig);
    } else fig.add(bone(elbow, hand, thick, thick * (bones ? 0.85 : 1.05), 6), r.body === 'plate' || r.body === 'mail' ? metal : skin, rig);
    fig.add(egg(bones ? 0.065 : thick * 1.15, bones ? 0.065 : thick * 1.1, bones ? 0.075 : thick * 1.25, 6, 3).translate(...hand), r.body === 'plate' ? 0x6b4226 : skin, rig);
    if (!bones && r.body !== 'stone') {
      const cuff: V3 = [hand[0] * 0.68 + elbow[0] * 0.32, hand[1] * 0.68 + elbow[1] * 0.32, hand[2] * 0.68 + elbow[2] * 0.32];
      fig.add(bone(elbow, cuff, thick * 1.26, thick * 1.14, 6), r.metal ?? (robed ? r.trim : 0x603c31), rig);
      fig.add(egg(thick * 1.39, thick * 1.33, 0.055, 7, 3).translate(...cuff), r.house === 'm' ? 0xa68365 : GOLD, rig);
    }
    hold(fig, item, hand, rig, r, s);
  }
}

function hold(fig: Figure, item: ArmsItem, [x, y, z]: V3, rig: Rig, r: Recipe, s: 1 | -1): void {
  const metal = r.metal ?? 0xb9c2d0, bright = 0xe6ecf5;
  const at = (g: ReturnType<typeof bone>, color: number, glow = 0): void => { fig.add(g.translate(x, y, z), color, rig, glow); };
  const pole = (up: number, down: number, thick = 0.035, color = WOOD): void => at(bone([0, -down, 0], [0, up, 0], thick, thick, 5), color);

  switch (item) {
    case 'sword': case 'greatsword': {
      const big = item === 'greatsword', len = big ? 1.49 : 0.98, w = big ? 0.268 : 0.176;
      const incline = (g: ReturnType<typeof blade>) => turned(g, 0.46, -0.1, -0.235);
      at(incline(blade(w, len, 0.08).translate(0, 0.126, 0)), r.glow ?? bright, r.glow ? 0.65 : 0);
      at(incline(jewel(w * 0.16, len * 0.38).translate(0, len * 0.51, 0.052)), r.house === 'holy' ? GOLD : r.trim);
      at(incline(plate([[-w, 0.27], [0, 0.169], [w, 0.27], [w * 0.83, 0.102], [0, 0.062], [-w * 0.83, 0.102]], 0.099)), GOLD);
      at(incline(jewel(0.066, 0.092).translate(0, 0.149, 0.072)), r.trim);
      at(incline(bone([0, -0.237, 0], [0, 0.112, 0], 0.045, 0.04, 5)), 0x4a2e1c);
      break;
    }
    case 'axe': case 'greataxe': {
      const big = item === 'greataxe', k = (big ? 1 : 0.735) * (r.hero ? 1.16 : 1), high = big ? 1.02 : 0.72;
      const haft = (g: ReturnType<typeof plate>) => turned(g, 0.36, -s * 0.14, -s * 0.39);
      at(haft(bone([0, big ? -0.43 : -0.3, 0], [0, high + 0.175, 0], 0.048, 0.06, 6)), WOOD);
      for (const d of big ? [-1, 1] : [s]) {
        at(haft(plate([[0, 0.119], [d * 0.163, 0.08], [d * 0.43, 0.353], [d * 0.53, 0], [d * 0.41, -0.36], [d * 0.14, -0.077], [0, -0.12]], 0.111)
          .scale(k, k, 1).translate(0, high, 0)), iron);
        at(haft(plate([[d * 0.42, 0.335], [d * 0.56, 0.001], [d * 0.41, -0.36], [d * 0.34, 0]], 0.048)
          .scale(k, k, 1).translate(0, high, 0.04)), r.eyes ?? metal, r.eyes ? 0.65 : 0);
      }
      at(haft(jewel(0.122, 0.19).translate(0, high, 0.066)), GOLD);
      at(haft(jewel(0.065, 0.113).translate(0, high, 0.1)), r.trim);
      if (r.hero) {
        for (const d of big ? [-1, 1] : [s]) {
          at(haft(plate([[d * 0.101, 0.034], [d * 0.425, 0.225], [d * 0.314, 0.018], [d * 0.42, -0.212], [d * 0.188, -0.052]], 0.045)
            .scale(k, k, 1).translate(0, high, 0.068)), 0x9d3520);
          at(haft(jewel(0.071 * k, 0.104 * k).translate(d * 0.253 * k, high, 0.098)), 0xff9c19, 1.36);
        }
        for (let i = 0; i < 3; i++) at(haft(loft([[-0.03, 0.066], [0.03, 0.069]], 6).translate(0, 0.196 + i * 0.093, 0)), i === 1 ? r.trim : GOLD);
      }
      break;
    }
    case 'spear': case 'javelin':
      pole(item === 'spear' ? 1.15 : 0.75, 0.75);
      at(plate([[-0.1, 0.05], [0, -0.05], [0.1, 0.05], [0, 0.42]], 0.07).translate(0, item === 'spear' ? 1.15 : 0.75, 0), bright);
      at(block(0.12, 0.08, 0.12, 0.3).translate(0, item === 'spear' ? 1.1 : 0.7, 0), r.trim);
      break;
    case 'glaive':
      pole(0.8, 0.8);
      at(turned(plate([[-0.05, 0], [0.08, 0], [0.2, 0.35], [0.06, 0.8], [-0.02, 0.4]], 0.07), 0, -Math.PI / 2).translate(0, 0.8, 0), r.glow ?? bright, r.glow ? 0.9 : 0);
      break;
    case 'lance':
      at(turned(loft([[-0.5, 0.05], [0, 0.06], [0.02, 0.17], [0.1, 0.14], [1.9, 0.025]], 7), 1.35), r.trim);
      at(turned(thorn(0.045, 0.4, 5).translate(0, 1.85, 0), 1.35), bright);
      break;
    case 'mace':
      at(turned(bone([0, -0.2, 0], [0, 0.7, 0], 0.04, 0.045, 5), 0.4), WOOD);
      at(egg(0.17, 0.17, 0.17, 7, 4).translate(0, 0.74, 0.32), r.glow ?? metal, r.glow ? 0.8 : 0);
      for (let i = 0; i < 4; i++) at(turned(thorn(0.05, 0.16, 4).translate(0, 0.14, 0), 0, 0, i * 1.571).translate(0, 0.74, 0.32), GOLD);
      break;
    case 'claws':
      for (const dx of [-0.06, 0, 0.06]) at(strand([[dx, 0, 0.05], [dx * 1.3, 0.02, 0.2], [dx * 1.3, -0.1, 0.34]], 0.035, 0.008, 4, 3), 0xf0e6cc);
      break;
    case 'fists':
      at(egg(0.26, 0.24, 0.26, 7, 4).translate(0, -0.06, 0.02), r.trim, 0);
      break;
    case 'kite':
      at(turned(plate([[-0.3, 0.4], [0, 0.48], [0.3, 0.4], [0.3, 0], [0, -0.55], [-0.3, 0]], 0.08, 0.09), 0, s * 0.35).translate(s * 0.04, 0.05, 0.14), GOLD);
      at(turned(plate([[-0.24, 0.34], [0, 0.41], [0.24, 0.34], [0.24, 0.02], [0, -0.45], [-0.24, 0.02]], 0.08, 0.12), 0, s * 0.35).translate(s * 0.05, 0.05, 0.16), r.trim);
      at(turned(plate([[-0.05, 0.25], [0.05, 0.25], [0.05, 0.08], [0.17, 0.08], [0.17, -0.02], [0.05, -0.02], [0.04, -0.28], [-0.04, -0.28], [-0.05, -0.02], [-0.17, -0.02], [-0.17, 0.08], [-0.05, 0.08]], 0.05, 0.02), 0, s * 0.35).translate(s * 0.1, 0.06, 0.3), 0xfff3cf);
      break;
    case 'round':
      at(turned(loft([[-0.026, 0.39], [0, 0.42], [0.032, 0.398]], 12), Math.PI / 2, s * 0.35).translate(s * 0.05, 0.05, 0.108), r.house === 'm' ? iron : GOLD);
      for (const d of [-1, 1]) at(jewel(0.055, 0.121).translate(s * 0.066, 0.05 + 0.221 * d, 0.224), r.house === 'fury' ? pearl : r.cloth);
      at(turned(loft([[-0.04, 0.36], [0, 0.4], [0.05, 0.36], [0.12, 0.12]], 12), Math.PI / 2, s * 0.35).translate(s * 0.05, 0.05, 0.12), r.trim);
      at(turned(loft([[0, 0.11], [0.08, 0.1], [0.12, 0.05]], 8), Math.PI / 2, s * 0.35).translate(s * 0.08, 0.05, 0.22), metal);
      for (let i = 0; i < 5; i++) at(turned(thorn(0.045, 0.13, 4).translate(0, 0.36, 0), 0, 0, i * 1.257).translate(s * 0.05, 0.05, 0.12), metal);
      break;
    case 'tower':
      for (const d of [-1, 1]) {
        at(jewel(0.048, 0.58).translate(-s * 0.12 + d * 0.329, -0.06, 0.337), 0x95806d);
        at(jewel(0.052, 0.032).translate(-s * 0.12 + d * 0.055, 0.156, 0.455), 0xff6138, 1.6);
      }
      at(turned(loft([[-0.8, 0.36, 0.07], [-0.74, 0.42, 0.1], [0.55, 0.42, 0.1], [0.72, 0.3, 0.08], [0.76, 0.1, 0.05]], 12, 0.6), -0.05).translate(-s * 0.12, 0, 0.24), metal);
      at(block(0.12, 1.3, 0.08, 0.2).translate(-s * 0.12, -0.05, 0.34), r.trim);
      at(egg(0.14, 0.17, 0.09, 7, 3).translate(-s * 0.12, 0.15, 0.36), 0xf0e6cc);
      break;
    case 'bow': case 'longbow': {
      const k = item === 'bow' ? 0.72 : 1.02, bend = 0.052, nock = -0.044 - x;
      for (const d of [-1, 1]) {
        if (r.hero) {
          at(strand([[0, d * 0.108, 0.116], [-0.164, d * 0.35, 0.105], [-0.133, d * 0.717, 0.033], [0.073, d * 1.015, -0.25]], 0.041, 0.013, 5, 10), 0x8dffbb, 1.1);
          at(leaf(0.097, 0.364).rotateZ(0.67).rotateX(d === -1 ? Math.PI : 0).translate(-0.048, d * 0.707, -0.034), GOLD);
          at(jewel(0.058, 0.102).translate(0.051, d * 1.011, -0.236), 0xb6ff99, 1.26);
        }
        at(leaf(r.hero ? 0.127 : 0.08, k * 0.54).rotateX(-0.28).rotateZ(0.48).rotateX(d < 0 ? Math.PI : 0).translate(0, d * k * 0.31, 0.065), GOLD);
        at(jewel(0.061, 0.137).rotateZ(0.5 * d).translate(-0.086, d * k * 0.51, 0.107), r.glow ?? r.cloth, r.glow ? 1.15 : 0);
        at(bone([bend, d * k, -0.26], [nock, 0, -0.31], 0.011, 0.011, 4), pearl);
      }
      at(jewel(0.092, 0.138).translate(0, 0, 0.145), pearl);
      at(strand([[bend, -k, -0.26], [-0.087, -k * 0.62, 0.02], [0, 0, 0.1], [-0.087, k * 0.62, 0.02], [bend, k, -0.26]], 0.046, 0.046, 5, 10), r.trim);
      at(bone([nock, 0, -0.31], [-nock * 0.84, 0.03, 0.45], 0.019, 0.019, 4), r.glow ?? 0xe8dcb8, r.glow ? 1.5 : 0);
      at(turned(thorn(0.062, 0.2, 4), Math.PI / 2, -0.84).translate(-nock * 0.84, 0.03, 0.45), r.glow ?? bright, r.glow ? 1.5 : 0);
      break;
    }
    case 'crossbow':
      at(block(0.1, 0.11, 0.78).translate(-s * 0.04, 0.03, 0.14), WOOD);
      at(strand([[-0.46, 0.06, 0.24], [-0.24, 0.06, 0.44], [0, 0.06, 0.48], [0.24, 0.06, 0.44], [0.46, 0.06, 0.24]], 0.04, 0.04, 5, 7), metal);
      at(turned(thorn(0.045, 0.22, 4), Math.PI / 2).translate(-s * 0.04, 0.1, 0.48), bright);
      break;
    case 'staffFire': case 'staffFrost': case 'staffStorm': case 'staffVoid': case 'staffSkull': case 'staffRoot': case 'staffWind': case 'staffSun': case 'cross':
      staff(item, at, pole, r);
      break;
    case 'orb':
      if (r.hero) {
        at(new TorusGeometry(0.228, 0.017, 5, 24).rotateY(0.48).translate(0, 0.246, 0.055), GOLD);
        at(new TorusGeometry(0.226, 0.012, 5, 24).rotateX(1.13).rotateZ(0.42).translate(0, 0.246, 0.055), 0x83ffff, 1.19);
        at(jewel(0.051, 0.086).translate(-0.015, 0.252, 0.21), 0xfefcff, 1.21);
        at(egg(0.042, 0.042, 0.042, 7, 3).translate(-0.18, 0.357, 0.121), 0xfaffc4, 1.28);
      }
      for (const d of [-1, 1]) at(leaf(0.055, 0.23).rotateZ(-d * 0.74).translate(0, 0.065, 0.11), GOLD);
      at(egg(0.15, 0.15, 0.15, 7, 4).translate(0, 0.24, 0.05), r.glow ?? r.trim, 1.6);
      break;
    case 'book':
      at(jewel(0.08, 0.13).rotateX(-0.5).translate(0, 0.177, 0.14), GOLD);
      at(turned(block(0.34, 0.42, 0.09, 0.2), -0.5).translate(0, 0.14, 0.06), 0x7a2f2a);
      at(turned(block(0.29, 0.37, 0.11, 0.1), -0.5).translate(0, 0.15, 0.07), 0xf5ecd2);
      break;
    case 'drum':
      at(loft([[-0.2, 0.2], [-0.16, 0.24], [0.14, 0.24], [0.18, 0.2]], 9).translate(-s * 0.16, 0.02, 0.1), r.trim);
      at(loft([[0.16, 0.24], [0.18, 0.25], [0.22, 0.24], [0.24, 0.2]], 9).translate(-s * 0.16, 0.02, 0.1), 0xf0e2c4);
      break;
    case 'bottle':
      at(loft([[0, 0.08], [0.04, 0.13], [0.18, 0.13], [0.27, 0.05], [0.36, 0.055]], 7).translate(0, 0.05, 0.06), r.glow ?? r.trim, 1);
      break;
    default: break;
  }
}

function staff(kind: ArmsItem, at: (g: ReturnType<typeof bone>, color: number, glow?: number) => void, pole: (up: number, down: number, thick?: number, color?: number) => void, r: Recipe): void {
  const glow = r.glow ?? 0xffffff, top = 1.05;
  pole(top, 0.72, 0.04, kind === 'cross' || kind === 'staffSun' ? GOLD : WOOD);
  if (r.hero) {
    at(new TorusGeometry(0.317, 0.025, 6, 28).translate(0, 1.307, -0.055), GOLD);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      at(jewel(0.043, 0.084).translate(0, 0.322, 0).rotateZ(a).translate(0, 1.307, -0.027), i % 2 ? 0x9ff7ff : pearl, 0.77);
    }
    at(loft([[-0.694, 0.064], [-0.576, 0.052], [0.822, 0.052]], 8), iron);
    for (const y of [-0.619, -0.203, 0.193, 0.754]) at(loft([[y, 0.068], [y + 0.055, 0.067]], 7), GOLD);
  }
  at(loft([[0.806, 0.038], [0.941, 0.079], [1.012, 0.096], [1.065, 0.066]], 7), GOLD);
  at(jewel(0.062, 0.12).translate(0, 0.928, 0.079), glow, 1.12);
  if (r.hero) for (const s of [-1, 1]) {
    at(leaf(0.09, 0.46).rotateZ(-s * 0.46).translate(s * 0.064, 1, -0.035), GOLD);
    at(jewel(0.064, 0.16).translate(s * 0.21, 1.32, 0.016), glow, 1.1);
  }
  const gem = (g: ReturnType<typeof bone>): void => at(g.translate(0, top + 0.22, 0), glow, 1.9);
  switch (kind) {
    case 'staffFire':
      gem(loft([[-0.17, 0.03], [-0.07, 0.15], [0.06, 0.12, 0.12, 0.03], [0.2, 0.05, 0.05, -0.03], [0.34, 0.01, 0.01, 0.03]], 7));
      for (const s of [-1, 1]) at(strand([[0, top - 0.05, 0], [s * 0.2, top + 0.08, 0], [s * 0.14, top + 0.34, 0]], 0.05, 0.012, 4, 4), 0x3a2430);
      break;
    case 'staffFrost':
      gem(thorn(0.11, 0.42, 5).translate(0, -0.14, 0));
      for (const s of [-1, 1]) at(turned(thorn(0.07, 0.28, 5), 0, 0, s * -0.75).translate(0, top + 0.06, 0), glow, 1.3);
      break;
    case 'staffStorm':
      gem(plate([[-0.02, 0.38], [0.14, 0.38], [0.05, 0.12], [0.17, 0.12], [-0.08, -0.26], [-0.01, 0], [-0.13, 0]], 0.1));
      break;
    case 'staffVoid':
      gem(egg(0.12, 0.12, 0.12, 7, 4));
      at(strand([[0, top, 0], [-0.24, top + 0.12, 0], [-0.2, top + 0.42, 0], [0.04, top + 0.52, 0]], 0.055, 0.012, 5, 6), 0x2a2238);
      break;
    case 'staffSkull':
      at(egg(0.15, 0.15, 0.15, 7, 4).translate(0, top + 0.17, 0), 0xf0e6cc);
      for (const s of [-1, 1]) at(egg(0.04, 0.045, 0.03, 5, 3).translate(s * 0.06, top + 0.18, 0.13), glow, 2);
      for (const s of [-1, 1]) at(strand([[s * 0.1, top + 0.25, 0], [s * 0.26, top + 0.3, 0], [s * 0.28, top + 0.5, 0]], 0.04, 0.01, 4, 3), 0x3a2430);
      break;
    case 'staffRoot':
      gem(egg(0.1, 0.13, 0.1, 6, 3));
      for (let i = 0; i < 3; i++) at(turned(strand([[0, 0, 0], [0.2, 0.16, 0], [0.08, 0.42, 0]], 0.05, 0.014, 4, 4), 0, i * 2.094).translate(0, top - 0.04, 0), WOOD);
      break;
    case 'staffWind':
      at(strand([[0, top, 0], [0.24, top + 0.14, 0], [0.12, top + 0.42, 0], [-0.16, top + 0.32, 0], [-0.04, top + 0.16, 0]], 0.05, 0.03, 5, 8), GOLD);
      gem(egg(0.07, 0.07, 0.07, 6, 3));
      break;
    case 'staffSun':
      gem(egg(0.13, 0.13, 0.08, 8, 4));
      for (let i = 0; i < 8; i++) at(turned(thorn(0.045, 0.16, 4).translate(0, 0.15, 0), 0, 0, i * 0.785).translate(0, top + 0.22, 0), GOLD);
      break;
    default:
      at(block(0.09, 0.5, 0.08, 0.2).translate(0, top + 0.2, 0), GOLD);
      at(block(0.38, 0.09, 0.08, 0.2).translate(0, top + 0.27, 0), GOLD);
      at(egg(0.07, 0.07, 0.07, 6, 3).translate(0, top + 0.27, 0.04), glow, 1.8);
  }
}
