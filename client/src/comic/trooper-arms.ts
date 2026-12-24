// Arms and everything a fighter can hold. Weapons are oversized on purpose.
import type { Figure, Rig } from './figure.ts';
import { blade, block, bone, chip, egg, hoop, loft, plate, strand, thorn, turned, type V3 } from './sculpt.ts';
import { shade } from '../creatures/creature-kit.ts';
import { dressArm } from './trooper-details.ts';
import type { Recipe } from './trooper.ts';

export type ArmsItem =
  | 'sword' | 'greatsword' | 'axe' | 'greataxe' | 'spear' | 'lance' | 'mace' | 'javelin' | 'fists' | 'claws' | 'glaive'
  | 'kite' | 'round' | 'tower' | 'bow' | 'longbow' | 'crossbow'
  | 'staffFire' | 'staffFrost' | 'staffStorm' | 'staffVoid' | 'staffSkull' | 'staffRoot' | 'staffWind' | 'staffSun' | 'cross'
  | 'orb' | 'book' | 'drum' | 'bottle' | 'reins' | 'none';

const WOOD = 0x7a4e2a, GOLD = 0xe0b03c;

export function addArms(fig: Figure, r: Recipe, sx: number, sy: number): void {
  const w = r.bulk ?? 1, metal = r.metal ?? 0xb9c2d0, bones = r.body === 'bones', robed = r.body === 'robe' || r.body === 'gown';
  const skin = bones ? r.skin ?? 0xe4dcc4 : r.body === 'stone' ? r.cloth : r.skin ?? 0xf0c39a;
  const sleeve = bones || r.body === 'bare' || r.body === 'stone' ? skin : r.body === 'plate' ? metal : r.body === 'mail' ? metal : r.cloth;
  const thick = bones ? 0.045 : (r.body === 'stone' ? 0.17 : 0.095) * w ** 0.7;

  for (const s of [-1, 1] as const) {
    const item = (s > 0 ? r.right : r.left) ?? 'none', x = s * sx * 1.04;
    const aiming = item === 'bow' || item === 'longbow' || item === 'crossbow' || r.left === 'bow' || r.left === 'longbow';
    const strikes = s > 0 && !aiming ? 1 : r.left === item && item === 'axe' ? 0.8 : 0.12;
    const rig: Rig = aiming ? [sy, 0, 0, 0.05] : [sy, 0, s * -0.42, strikes];
    const elbow: V3 = [x * 1.22, sy - 0.3 * Math.min(w, 1.2), aiming ? 0.16 : 0.02];
    const hand: V3 = aiming ? [x * (s > 0 ? 0.55 : 0.9), sy - 0.06, s > 0 ? 0.28 : 0.56] : [x * 1.2, sy - 0.44 * Math.min(w, 1.25), 0.3];
    fig.add(bone([x, sy, 0], elbow, thick * 1.1, thick, 6), sleeve, rig);
    if (robed) {
      // A wide sleeve that opens at the wrist.
      const sleeveShape = loft([[0, 0.06], [0.05, 0.09], [0.3, 0.16], [0.33, 0.13]], 7);
      const dir = Math.atan2(hand[2] - elbow[2], hand[1] - elbow[1]);
      fig.add(turned(sleeveShape, dir).translate(elbow[0], elbow[1], elbow[2]), r.cloth, rig);
    } else fig.add(bone(elbow, hand, thick, thick * (bones ? 0.85 : 1.05), 6), r.body === 'plate' || r.body === 'mail' ? metal : skin, rig);
    fig.add(egg(bones ? 0.065 : thick * 1.15, bones ? 0.065 : thick * 1.1, bones ? 0.075 : thick * 1.25, 6, 3).translate(...hand), r.body === 'plate' ? 0x6b4226 : skin, rig);
    dressArm(fig, r, [x, sy, 0], elbow, hand, thick, rig);
    hold(fig, item, hand, rig, r, s);
  }
}

function hold(fig: Figure, item: ArmsItem, [x, y, z]: V3, rig: Rig, r: Recipe, s: 1 | -1): void {
  const metal = r.metal ?? 0xb9c2d0, bright = 0xe6ecf5;
  const at = (g: ReturnType<typeof bone>, color: number, glow = 0): void => { fig.add(g.translate(x, y, z), color, rig, glow); };
  const pole = (up: number, down: number, thick = 0.035, color = WOOD): void => at(bone([0, -down, 0], [0, up, 0], thick, thick, 5), color);

  switch (item) {
    case 'sword':
      at(turned(blade(0.15, 0.95, 0.06), 0.5).translate(0, 0.06, 0.03), r.glow ?? bright, r.glow ? 1.1 : 0);
      at(turned(block(0.34, 0.07, 0.09), 0.5).translate(0, 0.07, 0.03), GOLD);
      at(turned(bone([0, -0.16, 0], [0, 0.04, 0], 0.04, 0.035, 5), 0.5), 0x4a2e1c);
      at(turned(plate([[-0.022, 0.1], [0.022, 0.1], [0.012, 0.72], [-0.012, 0.72]], 0.085), 0.5).translate(0, 0.06, 0.03), r.glow ? 0xffffff : shade(bright, 0.62), r.glow ? 1.3 : 0);
      at(turned(egg(0.05, 0.05, 0.05, 5, 3).translate(0, -0.2, 0), 0.5), r.glow ?? GOLD, r.glow ? 1 : 0);
      break;
    case 'greatsword':
      at(turned(blade(0.24, 1.5, 0.08), 0.55).translate(0, 0.1, 0.05), r.glow ?? bright, r.glow ? 1.1 : 0);
      at(turned(block(0.5, 0.09, 0.11), 0.55).translate(0, 0.1, 0.05), GOLD);
      at(turned(bone([0, -0.28, 0], [0, 0.08, 0], 0.045, 0.04, 5), 0.55), 0x4a2e1c);
      // A fuller down the blade, two lugs above the guard and a jewel for a pommel.
      at(turned(plate([[-0.035, 0.12], [0.035, 0.12], [0.018, 1.15], [-0.018, 1.15]], 0.115), 0.55).translate(0, 0.1, 0.05), r.glow ? 0xffffff : shade(bright, 0.62), r.glow ? 1.3 : 0);
      at(turned(plate([[-0.2, 0.2], [-0.08, 0.1], [0.08, 0.1], [0.2, 0.2], [0.08, 0.26], [-0.08, 0.26]], 0.1), 0.55).translate(0, 0.1, 0.05), GOLD);
      at(turned(egg(0.07, 0.07, 0.07, 6, 3).translate(0, -0.32, 0), 0.55), r.trim);
      break;
    case 'axe':
      at(turned(bone([0, -0.22, 0], [0, 0.72, 0], 0.036, 0.04, 5), 0.45), WOOD);
      at(turned(plate([[-0.04, 0.1], [0.08, 0.05], [0.34, 0.2], [0.38, -0.04], [0.32, -0.27], [0.08, -0.08], [-0.04, -0.1]], 0.09), 0, -Math.PI / 2).translate(0, 0.6, 0.3), metal);
      at(turned(plate([[0.28, 0.15], [0.35, 0.22], [0.42, -0.04], [0.33, -0.3], [0.27, -0.2], [0.32, -0.04]], 0.05), 0, -Math.PI / 2).translate(0, 0.6, 0.3), bright);
      for (const h of [0.5, 0.05]) at(turned(hoop([0, h, 0], [0, h + 0.07, 0], 0.06, 5), 0.45), r.trim);
      break;
    case 'greataxe':
      at(turned(bone([0, -0.5, 0], [0, 1.05, 0], 0.045, 0.05, 5), 0.4), WOOD);
      for (const h of [-0.35, 0.1, 0.7]) at(turned(hoop([0, h, 0], [0, h + 0.09, 0], 0.07, 5), 0.4), r.trim);
      at(turned(thorn(0.07, 0.3, 5).translate(0, 1.05, 0), 0.4), bright);
      for (const f of [1, -1]) at(turned(plate([[f * 0.38, 0.27], [f * 0.44, 0.36], [f * 0.56, 0], [f * 0.44, -0.36], [f * 0.38, -0.27], [f * 0.45, 0]], 0.06), 0.4, 0.35).translate(0, 0.9, 0.38), bright);
      for (const f of [1, -1]) at(turned(plate([[0, 0.12], [f * 0.14, 0.08], [f * 0.42, 0.32], [f * 0.5, 0], [f * 0.42, -0.32], [f * 0.14, -0.08], [0, -0.12]], 0.1), 0.4, 0.35).translate(0, 0.9, 0.38), metal);
      break;
    case 'spear': case 'javelin':
      pole(item === 'spear' ? 1.15 : 0.75, 0.75);
      at(plate([[-0.1, 0.05], [0, -0.05], [0.1, 0.05], [0, 0.42]], 0.07).translate(0, item === 'spear' ? 1.15 : 0.75, 0), bright);
      at(block(0.12, 0.08, 0.12, 0.3).translate(0, item === 'spear' ? 1.1 : 0.7, 0), r.trim);
      for (const k of [-1, 1]) at(turned(plate([[0, 0], [k * 0.13, -0.1], [k * 0.09, -0.34], [0, -0.16]], 0.04), 0, 0.5).translate(0, item === 'spear' ? 1.08 : 0.68, 0), r.trim);
      for (const h of [-0.1, 0.12]) at(hoop([0, h, 0], [0, h + 0.06, 0], 0.05, 5), 0x4a2e1c);
      break;
    case 'glaive':
      pole(0.8, 0.8);
      at(hoop([0, 0.72, 0], [0, 0.84, 0], 0.06, 6), GOLD);
      at(turned(plate([[-0.04, 0], [-0.22, 0.1], [-0.05, 0.16]], 0.05), 0, -Math.PI / 2).translate(0, 0.8, 0), bright);
      at(turned(plate([[-0.05, 0], [0.08, 0], [0.2, 0.35], [0.06, 0.8], [-0.02, 0.4]], 0.07), 0, -Math.PI / 2).translate(0, 0.8, 0), r.glow ?? bright, r.glow ? 0.9 : 0);
      break;
    case 'lance':
      at(turned(loft([[-0.5, 0.05], [0, 0.06], [0.02, 0.17], [0.1, 0.14], [1.9, 0.025]], 7), 1.35), r.trim);
      at(turned(thorn(0.045, 0.4, 5).translate(0, 1.85, 0), 1.35), bright);
      for (const h of [0.4, 0.8, 1.2]) at(turned(hoop([0, h, 0], [0, h + 0.1, 0], 0.155 - h * 0.062, 7), 1.35), 0xf4ecd8);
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
      for (const k of [-1, 0, 1]) at(turned(chip(0.12, 0.13, 0.12), 0.3, k * 0.2, 0.1 * k).translate(k * 0.14, -0.05, 0.24), shade(r.trim, k ? 0.8 : 1.2));
      break;
    case 'kite':
      at(turned(plate([[-0.3, 0.4], [0, 0.48], [0.3, 0.4], [0.3, 0], [0, -0.55], [-0.3, 0]], 0.08, 0.09), 0, s * 0.35).translate(s * 0.04, 0.05, 0.14), GOLD);
      at(turned(plate([[-0.24, 0.34], [0, 0.41], [0.24, 0.34], [0.24, 0.02], [0, -0.45], [-0.24, 0.02]], 0.08, 0.12), 0, s * 0.35).translate(s * 0.05, 0.05, 0.16), r.trim);
      at(turned(plate([[-0.05, 0.25], [0.05, 0.25], [0.05, 0.08], [0.17, 0.08], [0.17, -0.02], [0.05, -0.02], [0.04, -0.28], [-0.04, -0.28], [-0.05, -0.02], [-0.17, -0.02], [-0.17, 0.08], [-0.05, 0.08]], 0.05, 0.02), 0, s * 0.35).translate(s * 0.1, 0.06, 0.3), 0xfff3cf);
      for (const [u, v] of [[-0.24, 0.37], [0.24, 0.37], [-0.25, 0], [0.25, 0], [0, -0.45]] as const) at(turned(chip(0.05, 0.05, 0.05).translate(u, v, 0.09), 0, s * 0.35).translate(s * 0.04, 0.05, 0.16), 0xfff3cf);
      break;
    case 'round':
      at(turned(loft([[-0.04, 0.36], [0, 0.4], [0.05, 0.36], [0.12, 0.12]], 12), Math.PI / 2, s * 0.35).translate(s * 0.05, 0.05, 0.12), r.trim);
      at(turned(loft([[0, 0.11], [0.08, 0.1], [0.12, 0.05]], 8), Math.PI / 2, s * 0.35).translate(s * 0.08, 0.05, 0.22), metal);
      at(turned(loft([[0.04, 0.27], [0.075, 0.27]], 10), Math.PI / 2, s * 0.35).translate(s * 0.055, 0.05, 0.135), shade(r.trim, 0.7));
      for (const a of [0.5, 1.55, 2.6]) at(turned(chip(0.05, 0.62, 0.03).translate(0, 0, 0.07), 0, 0, a).rotateY(s * 0.35).translate(s * 0.06, 0.05, 0.14), metal);
      for (let i = 0; i < 5; i++) at(turned(thorn(0.045, 0.13, 4).translate(0, 0.36, 0), 0, 0, i * 1.257).translate(s * 0.05, 0.05, 0.12), metal);
      break;
    case 'tower':
      at(turned(loft([[-0.8, 0.36, 0.07], [-0.74, 0.42, 0.1], [0.55, 0.42, 0.1], [0.72, 0.3, 0.08], [0.76, 0.1, 0.05]], 12, 0.6), -0.05).translate(-s * 0.12, 0, 0.24), metal);
      at(block(0.12, 1.3, 0.08, 0.2).translate(-s * 0.12, -0.05, 0.34), r.trim);
      at(egg(0.14, 0.17, 0.09, 7, 3).translate(-s * 0.12, 0.15, 0.36), 0xf0e6cc);
      for (const k of [-1, 1]) at(chip(0.04, 0.05, 0.03).translate(-s * 0.12 + k * 0.05, 0.17, 0.45), 0x17101c);
      for (const h of [-0.62, 0.42]) at(chip(0.82, 0.08, 0.05).translate(-s * 0.12, h, 0.35), shade(metal, 0.7));
      for (const k of [-1, 1]) for (const h of [-0.62, 0.42]) at(chip(0.07, 0.07, 0.06).translate(-s * 0.12 + k * 0.32, h, 0.36), GOLD);
      break;
    case 'bow': case 'longbow': {
      const k = item === 'bow' ? 0.72 : 1.02;
      at(strand([[0, -k, -0.26], [0, -k * 0.62, 0.02], [0, 0, 0.1], [0, k * 0.62, 0.02], [0, k, -0.26]], 0.045, 0.045, 5, 8), r.trim);
      at(bone([0, -k, -0.26], [0, k, -0.26], 0.01, 0.01, 3), 0xf5f0e0);
      at(bone([0, 0.03, -0.24], [0, 0.03, 0.45], 0.018, 0.018, 4), r.glow ?? 0xe8dcb8, r.glow ? 1.5 : 0);
      at(hoop([0, -0.1, 0.09], [0, 0.1, 0.09], 0.062, 6), 0x4a2e1c);
      for (const f of [-1, 1]) { at(hoop([0, f * k * 0.55, 0.035], [0, f * k * 0.63, 0.02], 0.062, 6), GOLD); at(turned(plate([[-0.03, 0], [0.03, 0], [0, f * 0.16]], 0.06), f * -0.5).translate(0, f * k, -0.26), GOLD); }
      for (const f of [-1, 1]) at(plate([[0, 0], [f * 0.055, -0.05], [f * 0.055, -0.15], [0, -0.1]], 0.02).rotateX(Math.PI / 2).translate(0, 0.03, -0.1), r.trim);
      at(turned(thorn(0.055, 0.17, 4), Math.PI / 2).translate(0, 0.03, 0.45), r.glow ?? bright, r.glow ? 1.5 : 0);
      break;
    }
    case 'crossbow':
      at(block(0.1, 0.11, 0.78).translate(-s * 0.04, 0.03, 0.14), WOOD);
      at(strand([[-0.46, 0.06, 0.24], [-0.24, 0.06, 0.44], [0, 0.06, 0.48], [0.24, 0.06, 0.44], [0.46, 0.06, 0.24]], 0.04, 0.04, 5, 7), metal);
      at(turned(thorn(0.045, 0.22, 4), Math.PI / 2).translate(-s * 0.04, 0.1, 0.48), bright);
      at(chip(0.13, 0.05, 0.3).translate(-s * 0.04, 0.02, 0.36), metal);
      for (const f of [-1, 1]) at(bone([f * 0.45, 0.07, 0.24], [0, 0.09, 0.02], 0.012, 0.012, 3), 0xf5f0e0);
      at(chip(0.05, 0.14, 0.05).translate(-s * 0.04, -0.07, 0.05), GOLD);
      break;
    case 'staffFire': case 'staffFrost': case 'staffStorm': case 'staffVoid': case 'staffSkull': case 'staffRoot': case 'staffWind': case 'staffSun': case 'cross':
      staff(item, at, pole, r);
      break;
    case 'orb':
      at(egg(0.15, 0.15, 0.15, 7, 4).translate(0, 0.24, 0.05), r.glow ?? r.trim, 1.6);
      at(hoop([0, 0.06, 0.05], [0, 0.12, 0.05], 0.1, 7), GOLD);
      for (let i = 0; i < 3; i++) at(turned(plate([[0.08, 0.08], [0.19, 0.2], [0.13, 0.36], [0.14, 0.2]], 0.04), 0, i * 2.094).translate(0, 0, 0.05), GOLD);
      break;
    case 'book':
      at(turned(block(0.34, 0.42, 0.09, 0.2), -0.5).translate(0, 0.14, 0.06), 0x7a2f2a);
      at(turned(block(0.29, 0.37, 0.11, 0.1), -0.5).translate(0, 0.15, 0.07), 0xf5ecd2);
      at(turned(plate([[-0.07, 0], [0, -0.1], [0.07, 0], [0, 0.1]], 0.03, 0.07), -0.5).translate(0, 0.15, 0.07), r.glow ?? GOLD, r.glow ? 1 : 0);
      at(turned(plate([[-0.03, 0], [0.03, 0], [0.05, -0.3], [0, -0.24], [-0.05, -0.3]], 0.03), -0.2).translate(0.06, -0.02, 0.14), r.trim);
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
  // Bindings at the grip, a collar under the head and a shoe at the foot.
  for (const [h, k, c] of [[-0.72, 0.06, 0x565d6e], [-0.1, 0.055, r.trim], [0.12, 0.055, r.trim], [top - 0.12, 0.075, GOLD]] as const) at(hoop([0, h, 0], [0, h + 0.09, 0], k, 6), c);
  at(plate([[-0.02, 0], [0.02, 0], [0.07, -0.34], [0, -0.26], [-0.05, -0.36]], 0.03).translate(0.05, top - 0.1, 0.04), r.trim);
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
