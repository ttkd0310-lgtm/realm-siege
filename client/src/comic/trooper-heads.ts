// Heads, hair and headgear for the two-legged fighters.
import type { Figure } from './figure.ts';
import { shade } from '../creatures/creature-kit.ts';
import { block, bone, chip, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';
import type { Recipe } from './trooper.ts';

export type Headgear =
  | 'bare' | 'kettle' | 'greathelm' | 'plumed' | 'winged' | 'hood' | 'wizard' | 'mitre' | 'circlet' | 'horned'
  | 'antlers' | 'mohawk' | 'mask' | 'bear' | 'golem' | 'skull' | 'skullHood' | 'skullHelm' | 'crown' | 'executioner' | 'none';

const Y = 1.6;

function face(fig: Figure, r: Recipe): void {
  const skin = r.skin ?? 0xf0c39a;
  fig.add(loft([[-0.22, 0.09, 0.1, 0, 0.03], [-0.16, 0.15, 0.16, 0, 0.02], [0, 0.215, 0.21], [0.13, 0.2, 0.2], [0.22, 0.1, 0.1]], 9).translate(0, Y, 0), skin);
  for (const s of [-1, 1]) {
    fig.add(egg(0.036, 0.055, 0.025, 6, 3).translate(s * 0.085, Y, 0.2), r.eyes ?? 0x1a1420, undefined, r.eyes ? 1.6 : 0);
    fig.add(turned(block(0.1, 0.03, 0.04), 0, 0, s * 0.22).translate(s * 0.09, Y + 0.085, 0.2), r.hair ?? 0x4a2e1c);
  }
  fig.add(egg(0.03, 0.04, 0.04, 5, 3).translate(0, Y - 0.05, 0.215), skin);
  // Ears, and what tells the peoples apart.
  const covered = r.head === 'hood' || r.head === 'kettle' || r.head === 'mask', far = r.folk === 'elf' ? 0.2 : r.folk === 'orc' ? 0.16 : 0.06;
  for (const s of [-1, 1]) {
    if (!covered) fig.add(turned(plate([[0, -0.07], [s * 0.07, -0.02], [s * (0.05 + far), 0.05 + far * 0.7], [0, 0.07]], 0.05), 0, s * 0.35).translate(s * 0.2, Y, 0.02), r.folk ? skin : shade(skin, 0.9));
    if (r.folk === 'orc') fig.add(plate([[s * -0.022, 0], [s * 0.022, 0], [s * 0.015, 0.11]], 0.04).translate(s * 0.065, Y - 0.15, 0.21), 0xfff3da);
  }
  if (r.folk === 'orc') fig.add(egg(0.13, 0.055, 0.08, 6, 3).translate(0, Y - 0.15, 0.12), shade(skin, 0.86));
  else if (r.beard === undefined) fig.add(chip(0.075, 0.018, 0.02).translate(0, Y - 0.115, 0.192), shade(skin, 0.5));
  if (r.beard !== undefined) fig.add(loft([[-0.42, 0.02, 0.02, 0, 0.16], [-0.26, 0.11, 0.07, 0, 0.17], [-0.1, 0.16, 0.09, 0, 0.13], [-0.05, 0.13, 0.06, 0, 0.12]], 7).translate(0, Y, 0.02), r.beard);
  if (r.beard !== undefined) for (const s of [-1, 1]) fig.add(plate([[0, 0.02], [s * 0.13, -0.05], [s * 0.1, -0.09], [0, -0.03]], 0.05, 0.02).translate(0, Y - 0.08, 0.225), shade(r.beard, 1.2));
}

/** A cap of hair with a few heavy locks; `long` lets it fall down the back. */
function hair(fig: Figure, color: number, long: boolean): void {
  fig.add(loft([[-0.12, 0.19, 0.12, 0, -0.1], [0.02, 0.235, 0.19, 0, -0.05], [0.14, 0.235, 0.225, 0, -0.01], [0.24, 0.13, 0.14, 0, -0.01]], 9).translate(0, Y + 0.02, 0), color);
  for (const s of [-1, 1]) {
    fig.add(strand([[s * 0.06, Y + 0.24, 0.1], [s * 0.18, Y + 0.17, 0.19], [s * 0.23, Y - 0.03, 0.14]], 0.075, 0.015, 5, 4), color);
    fig.add(turned(plate([[-0.05, 0.12], [0.05, 0.12], [0.02, -0.16]], 0.05, 0.02), -0.2, Math.PI + s * 0.55).translate(s * 0.13, Y + 0.05, -0.235), shade(color, 0.72));
    if (long) fig.add(strand([[s * 0.14, Y + 0.1, -0.14], [s * 0.2, Y - 0.2, -0.2], [s * 0.15, Y - 0.55, -0.24]], 0.12, 0.03, 6, 4), color, [Y, -0.15, 0.08, 0]);
  }
}

function skull(fig: Figure, r: Recipe): void {
  const c = r.skin ?? 0xe4dcc4, eye = r.eyes ?? 0xff6a2a;
  fig.add(loft([[-0.08, 0.13, 0.13, 0, 0.03], [0, 0.2, 0.2], [0.12, 0.22, 0.225, 0, -0.02], [0.24, 0.12, 0.13, 0, -0.03]], 8).translate(0, Y, 0), c);
  fig.add(loft([[-0.2, 0.08, 0.06, 0, 0.1], [-0.14, 0.115, 0.1, 0, 0.09], [-0.09, 0.11, 0.09, 0, 0.07]], 7).translate(0, Y, 0.01), c);
  for (const x of [-0.06, 0, 0.06]) fig.add(chip(0.035, 0.05, 0.03).translate(x, Y - 0.085, 0.2 - Math.abs(x) * 0.3), 0xfffaf0);
  fig.add(plate([[-0.025, 0], [0.025, 0], [0, 0.06]], 0.03).translate(0, Y - 0.035, 0.215), 0x17101c);
  for (const s of [-1, 1]) {
    fig.add(egg(0.06, 0.062, 0.035, 6, 3).translate(s * 0.085, Y + 0.05, 0.18), 0x17101c);
    fig.add(egg(0.028, 0.03, 0.02, 5, 3).translate(s * 0.085, Y + 0.05, 0.212), eye, undefined, 2.2);
  }
}

export function addHead(fig: Figure, r: Recipe): void {
  const metal = r.metal ?? 0xb9c2d0, dark = 0x17101c, add = fig.add.bind(fig);
  const helmBowl = (color: number, brim = 0.24): void => { add(loft([[-0.02, 0.22, 0.225], [0.02, brim, brim], [0.07, 0.235, 0.24], [0.2, 0.2, 0.21], [0.29, 0.09, 0.09]], 9).translate(0, Y + 0.04, 0), color); };

  if (r.head === 'none') return;
  if (r.head === 'skull' || r.head === 'skullHood' || r.head === 'skullHelm') {
    skull(fig, r);
    if (r.head === 'skullHood') {
      add(loft([[-0.26, 0.26, 0.2, 0, -0.1], [-0.05, 0.26, 0.22, 0, -0.09], [0.16, 0.255, 0.25, 0, -0.05], [0.3, 0.14, 0.18, 0, -0.1], [0.38, 0.03, 0.05, 0, -0.2]], 9).translate(0, Y + 0.02, 0), r.cloth);
      add(loft([[-0.05, 0.36, 0.25], [0, 0.38, 0.27], [0.14, 0.24, 0.2], [0.17, 0.2, 0.16]], 9).translate(0, 1.26, -0.02), r.cloth);
    }
    if (r.head === 'skullHelm') {
      helmBowl(metal, 0.255);
      for (const s of [-1, 1]) add(strand([[s * 0.2, Y + 0.16, 0], [s * 0.38, Y + 0.22, 0.02], [s * 0.42, Y + 0.46, 0.06]], 0.065, 0.012, 5, 4), 0x2a2230);
    }
    return;
  }
  if (r.head === 'golem') {
    add(block(0.4, 0.34, 0.36, 0.22).translate(0, Y - 0.02, 0.05), r.cloth);
    add(block(0.44, 0.1, 0.16, 0.3).translate(0, Y + 0.1, 0.18), r.trim);
    for (const s of [-1, 1]) add(egg(0.05, 0.035, 0.03, 5, 3).translate(s * 0.1, Y + 0.01, 0.24), r.eyes ?? 0x7fe0ff, undefined, 2.2);
    add(chip(0.3, 0.12, 0.14).translate(0, Y - 0.16, 0.17), shade(r.cloth, 0.82));
    for (const [x, z, a] of [[-0.14, 0, 0.3], [0.12, -0.08, -0.25]] as const) add(turned(chip(0.17, 0.15, 0.2), 0.1, a, a).translate(x, Y + 0.18, z), shade(r.cloth, a > 0 ? 1.2 : 0.85));
    return;
  }
  if (r.head === 'bear') {
    add(egg(0.28, 0.26, 0.26, 8, 4).translate(0, Y, 0.05), r.cloth);
    add(loft([[-0.1, 0.1, 0.08], [0, 0.13, 0.11], [0.16, 0.09, 0.08], [0.2, 0.05, 0.05]], 7).rotateX(Math.PI / 2).translate(0, Y - 0.07, 0.27), r.trim);
    add(egg(0.05, 0.035, 0.03, 5, 3).translate(0, Y - 0.02, 0.48), dark);
    for (const s of [-1, 1]) {
      add(egg(0.09, 0.1, 0.05, 6, 3).translate(s * 0.2, Y + 0.23, 0), r.cloth);
      add(egg(0.03, 0.035, 0.02, 5, 3).translate(s * 0.11, Y + 0.06, 0.29), r.eyes ?? 0xffd23d, undefined, 1.4);
      add(turned(chip(0.13, 0.035, 0.06), 0, 0, s * 0.3).translate(s * 0.11, Y + 0.12, 0.27), shade(r.cloth, 0.7));
      add(plate([[-0.018, 0], [0.018, 0], [0, -0.08]], 0.03).translate(s * 0.05, Y - 0.12, 0.44), 0xffffff);
      for (const h of [0.06, -0.1]) add(turned(plate([[0, 0.08], [s * 0.17, -0.06], [0, -0.1]], 0.08), 0, s * 0.3).translate(s * 0.22, Y + h, 0.02), shade(r.cloth, 0.8));
    }
    return;
  }
  if (r.head === 'greathelm' || r.head === 'plumed') {
    add(loft([[-0.24, 0.17, 0.18, 0, 0.02], [-0.2, 0.2, 0.22, 0, 0.02], [0.06, 0.235, 0.25], [0.2, 0.2, 0.21], [0.29, 0.08, 0.09]], 9).translate(0, Y + 0.02, 0), metal);
    add(block(0.32, 0.055, 0.08, 0.2).translate(0, Y + 0.03, 0.215), dark);
    add(block(0.05, 0.4, 0.06, 0.3).translate(0, Y - 0.03, 0.25), r.trim === metal ? 0xe0b03c : 0xe0b03c);
    for (const s of [-1, 1]) for (const h of [-0.08, -0.14]) add(chip(0.045, 0.022, 0.03).translate(s * 0.09, Y + h, 0.235), dark);
    add(loft([[-0.225, 0.2, 0.22, 0, 0.02], [-0.18, 0.215, 0.235, 0, 0.02]], 9).translate(0, Y + 0.02, 0), shade(metal, 0.7));
    if (r.head === 'plumed') for (const [z, h, a] of [[0.1, 0.3, 0.35], [0, 0.38, -0.1], [-0.12, 0.38, -0.6], [-0.2, 0.32, -1.15]] as const) {
      add(turned(plate([[0, 0], [0.06, h * 0.5], [0, h], [-0.06, h * 0.5]], 0.13), a).translate(0, Y + 0.25 - Math.abs(z) * 0.3, z), r.trim, [Y + 0.25, z, 0.06, 0]);
    }
    return;
  }
  if (r.head === 'executioner') {
    add(loft([[-0.32, 0.22, 0.18], [-0.24, 0.21, 0.2], [0, 0.24, 0.24], [0.18, 0.19, 0.2], [0.36, 0.03, 0.04, 0, -0.05]], 8).translate(0, Y, 0), r.trim);
    for (const s of [-1, 1]) add(turned(egg(0.055, 0.03, 0.03, 5, 3), 0, 0, s * 0.3).translate(s * 0.09, Y + 0.02, 0.23), 0xfff0c0, undefined, 1.2);
    return;
  }

  face(fig, r);
  switch (r.head) {
    case 'bare': hair(fig, r.hair ?? 0x5a3a22, true); break;
    case 'kettle':
      helmBowl(metal, 0.34);
      for (let i = 0; i < 6; i++) add(chip(0.04, 0.04, 0.04).translate(Math.sin(i * 1.047 + 0.5) * 0.25, Y + 0.12, Math.cos(i * 1.047 + 0.5) * 0.25), 0xe0b03c);
      add(plate([[-0.03, 0], [0.03, 0], [0.02, 0.24], [-0.02, 0.24]], 0.05, 0.02).translate(0, Y + 0.11, 0.225).rotateX(0), shade(metal, 0.7));
      add(loft([[-0.3, 0.17, 0.17], [-0.12, 0.225, 0.2, 0, -0.03], [0.02, 0.22, 0.2, 0, -0.04]], 8).translate(0, Y + 0.02, -0.03), r.metal ?? 0x8d96a5);
      break;
    case 'winged':
      helmBowl(metal);
      add(loft([[0, 0.245, 0.25], [0.02, 0.26, 0.265], [0.07, 0.26, 0.265], [0.09, 0.24, 0.245]], 9).translate(0, Y + 0.07, 0), 0xe0b03c);
      for (const s of [-1, 1]) for (const [h, a] of [[0.44, 0.15], [0.36, 0.5], [0.27, 0.9]] as const) add(turned(plate([[-0.05, 0], [0.05, 0], [0.07, h * 0.6], [0, h], [-0.05, h * 0.6]], 0.05), -a, s * 0.2, s * -0.35).translate(s * 0.24, Y + 0.12, -0.02), 0xffffff);
      hair(fig, r.hair ?? 0xe8c25a, true);
      break;
    case 'hood':
      add(loft([[-0.28, 0.25, 0.2, 0, -0.08], [-0.05, 0.255, 0.21, 0, -0.08], [0.15, 0.25, 0.25, 0, -0.035], [0.28, 0.14, 0.18, 0, -0.06], [0.4, 0.02, 0.04, 0, -0.22]], 9).translate(0, Y + 0.02, 0), r.trim);
      add(loft([[-0.06, 0.34, 0.24], [0, 0.36, 0.26], [0.12, 0.24, 0.2], [0.16, 0.18, 0.15]], 9).translate(0, 1.27, 0), r.trim);
      break;
    case 'wizard':
      add(loft([[-0.02, 0.36, 0.36], [0, 0.46, 0.46], [0.035, 0.45, 0.45], [0.06, 0.25, 0.25], [0.3, 0.17, 0.17, 0, -0.03], [0.52, 0.1, 0.1, 0.02, -0.12], [0.72, 0.015, 0.015, 0.05, -0.3]], 10).translate(0, Y + 0.13, 0), r.trim);
      add(loft([[0.05, 0.25, 0.25], [0.07, 0.265, 0.265], [0.13, 0.24, 0.24], [0.15, 0.22, 0.22]], 9).translate(0, Y + 0.13, 0), 0xe0b03c);
      // Stars sewn on the cone and a gem on the band.
      for (const [a, h, d] of [[0.5, 0.34, 0.17], [2.6, 0.3, 0.19], [4.4, 0.42, 0.16]] as const) add(turned(plate([[0, 0.075], [0.02, 0.02], [0.075, 0], [0.02, -0.02], [0, -0.075], [-0.02, -0.02], [-0.075, 0], [-0.02, 0.02]], 0.04), -0.2, a).translate(Math.sin(a) * d, Y + 0.13 + h, Math.cos(a) * d - 0.04), r.glow ?? 0xffe07a, undefined, 0.8);
      add(egg(0.045, 0.05, 0.03, 5, 3).translate(0, Y + 0.24, 0.26), r.glow ?? r.cloth, undefined, 1.2);
      break;
    case 'mitre':
      add(loft([[0, 0.21, 0.21], [0.03, 0.23, 0.23], [0.26, 0.27, 0.16], [0.5, 0.04, 0.05]], 9).translate(0, Y + 0.1, 0), r.cloth);
      add(plate([[-0.04, 0], [0.04, 0], [0.04, 0.2], [0.11, 0.2], [0.11, 0.27], [0.04, 0.27], [0.03, 0.38], [-0.03, 0.38], [-0.04, 0.27], [-0.11, 0.27], [-0.11, 0.2], [-0.04, 0.2]], 0.05).translate(0, Y + 0.14, 0.21), 0xe0b03c);
      add(loft([[0, 0.23, 0.23], [0.02, 0.245, 0.245], [0.08, 0.245, 0.245], [0.1, 0.23, 0.23]], 9).translate(0, Y + 0.09, 0), 0xe0b03c);
      break;
    case 'circlet':
      hair(fig, r.hair ?? 0x9fe3dc, true);
      add(loft([[0, 0.24, 0.24], [0.015, 0.25, 0.25], [0.05, 0.25, 0.25], [0.065, 0.24, 0.24]], 9).translate(0, Y + 0.1, 0), 0xe0b03c);
      add(egg(0.045, 0.06, 0.03, 5, 3).translate(0, Y + 0.15, 0.245), r.glow ?? r.trim, undefined, 1.8);
      break;
    case 'crown':
      hair(fig, r.hair ?? 0xe8e8ee, true);
      add(loft([[0, 0.21, 0.21], [0.02, 0.23, 0.23], [0.1, 0.24, 0.24], [0.12, 0.22, 0.22]], 9).translate(0, Y + 0.14, 0), 0xe0b03c);
      for (let i = 0; i < 6; i++) add(thorn(0.045, 0.17, 4).translate(Math.sin(i * 1.047) * 0.21, Y + 0.24, Math.cos(i * 1.047) * 0.21), 0xe0b03c);
      break;
    case 'horned':
      helmBowl(r.metal ?? 0x6d6a72);
      for (const s of [-1, 1]) add(strand([[s * 0.2, Y + 0.14, 0], [s * 0.42, Y + 0.16, 0.02], [s * 0.46, Y + 0.46, 0.08]], 0.085, 0.012, 6, 5), 0xf0e6cc);
      break;
    case 'antlers':
      hair(fig, r.hair ?? 0x5b3f26, true);
      for (const s of [-1, 1]) {
        add(strand([[s * 0.12, Y + 0.18, 0], [s * 0.3, Y + 0.42, -0.02], [s * 0.26, Y + 0.72, 0.05]], 0.045, 0.012, 5, 4), 0xc9a878);
        add(strand([[s * 0.25, Y + 0.36, 0], [s * 0.42, Y + 0.44, 0.06], [s * 0.46, Y + 0.6, 0.08]], 0.032, 0.01, 4, 3), 0xc9a878);
      }
      break;
    case 'mohawk':
      for (const [z, h, a] of [[0.13, 0.22, 0.5], [0.03, 0.32, 0.1], [-0.08, 0.32, -0.4], [-0.17, 0.26, -0.95]] as const) add(turned(plate([[-0.01, 0], [0.05, 0], [0.03, h], [-0.03, h], [-0.05, 0]], 0.14), a).translate(0, Y + 0.17 - Math.abs(z) * 0.35, z), r.hair ?? 0xd8432a);
      break;
    case 'mask':
      add(turned(plate([[-0.19, 0.26], [0, 0.34], [0.19, 0.26], [0.2, -0.05], [0, -0.32], [-0.2, -0.05]], 0.09, 0.05), 0).translate(0, Y, 0.2), 0xf0e6cc);
      for (const s of [-1, 1]) {
        add(turned(egg(0.055, 0.03, 0.03, 5, 3), 0, 0, s * 0.35).translate(s * 0.085, Y + 0.04, 0.285), r.eyes ?? 0x8aff5a, undefined, 2);
        for (const [a, h] of [[0.25, 0.4], [0.7, 0.36], [1.15, 0.3]] as const) add(turned(plate([[0, 0], [0.06, h * 0.55], [0, h], [-0.06, h * 0.55]], 0.04), -0.2, 0, s * -a).translate(s * 0.07, Y + 0.2, 0), a === 0.7 ? r.trim : r.cloth);
      }
      break;
    default: break;
  }
  if (r.back === 'cape' && r.head !== 'circlet') add(bone([-0.2, 1.33, 0.1], [0.2, 1.33, 0.1], 0.05, 0.05, 5), r.trim);
}
