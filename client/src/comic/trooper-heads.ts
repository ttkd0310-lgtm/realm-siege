// Heads, hair and headgear for the two-legged fighters.
import type { Figure } from './figure.ts';
import { block, bone, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';
import type { Recipe } from './trooper.ts';
import { gold, iron, jewel, leaf, pearl } from './regalia.ts';

export type Headgear =
  | 'bare' | 'kettle' | 'greathelm' | 'plumed' | 'winged' | 'hood' | 'wizard' | 'mitre' | 'circlet' | 'horned'
  | 'antlers' | 'mohawk' | 'mask' | 'bear' | 'golem' | 'skull' | 'skullHood' | 'skullHelm' | 'crown' | 'executioner' | 'none';

const Y = 1.6;

function face(fig: Figure, r: Recipe): void {
  const orc = r.house === 'fury', hidden = r.head === 'hood' || r.head === 'wizard' || r.head === 'kettle' || r.head === 'winged';
  const skin = hidden ? 0x1e1b35 : r.skin ?? 0xf3bd88;
  const eye = r.eyes ?? (hidden ? r.glow ?? 0xffed9b : orc ? 0xffca53 : 0xffefdc);
  const open = !orc && !hidden && r.head !== 'mask';
  fig.add(loft([[-0.22, 0.09, 0.1, 0, 0.03], [-0.16, 0.15, 0.16, 0, 0.02], [0, 0.215, 0.21], [0.13, 0.2, 0.2], [0.22, 0.1, 0.1]], 9).translate(0, Y, 0), skin);
  for (const s of [-1, 1]) {
    fig.add(plate([[0, 0], [s * 0.139, 0.029], [s * 0.104, -0.034], [s * 0.025, -0.052]], 0.025)
      .rotateY(s * 0.29).translate(s * 0.023, Y + 0.023, 0.222), eye, undefined, r.eyes || hidden || orc ? 1.35 : 0);
    if (open && !r.eyes) {
      fig.add(egg(0.026, 0.034, 0.016, 6, 3).translate(s * 0.079, Y + 0.002, 0.222), 0x30233a, undefined, 0.51);
    }
    fig.add(plate([[0, 0], [s * 0.17, 0.041], [s * 0.14, 0.086], [s * 0.016, 0.038]], 0.028).scale(1, open ? 0.53 : 1, 1)
      .rotateY(s * 0.28).translate(s * 0.01, Y + 0.031, 0.226), hidden ? r.trim : 0x412339);
    if (r.house === 'wild' || orc) {
      fig.add(plate([[0, 0], [s * (orc ? 0.155 : 0.219), 0.137], [s * 0.083, -0.038], [0, -0.092]], 0.066)
        .translate(s * 0.185, Y, -0.005), r.skin ?? pearl);
    }
    if (orc && r.head !== 'mask') fig.add(thorn(r.hero ? 0.053 : 0.034, r.hero ? 0.18 : 0.108, 5)
      .rotateZ(-s * 0.28).translate(s * 0.118, Y - 0.143, 0.205), pearl);
  }
  if (orc) {
    fig.add(loft([[-0.214, 0.135, 0.095], [-0.135, 0.192, 0.128], [-0.082, 0.14, 0.098]], 7, 0.57).translate(0, Y, 0.108), r.skin ?? skin);
    fig.add(plate([[-0.105, 0.03], [0.1, 0.03], [0.06, -0.016], [-0.061, -0.016]], 0.024).translate(0, Y - 0.11, 0.24), 0x382132);
  } else if (r.head === 'kettle' || r.head === 'winged' || r.head === 'hood' && !r.beard) {
    fig.add(plate([[-0.194, 0.034], [0, -0.024], [0.194, 0.034], [0.142, -0.114], [0, -0.192], [-0.142, -0.114]], 0.079)
      .translate(0, Y - 0.047, 0.212), r.head === 'hood' ? r.cloth : r.metal ?? iron);
  } else if (!hidden && !r.beard) {
    fig.add(plate([[-0.042, 0], [0.045, 0.005], [0.019, -0.01], [-0.03, -0.007]], 0.012).translate(0, Y - 0.104, 0.201), 0x884343, undefined, 0.51);
  }
  if (r.beard !== undefined) fig.add(loft([[-0.42, 0.02, 0.02, 0, 0.16], [-0.26, 0.11, 0.07, 0, 0.17], [-0.1, 0.16, 0.09, 0, 0.13], [-0.05, 0.13, 0.06, 0, 0.12]], 7).translate(0, Y, 0.02), r.beard);
  if (r.beard !== undefined && !orc) for (const s of [-1, 1]) {
    fig.add(plate([[0, 0], [s * 0.109, -0.01], [s * 0.208, -0.169], [s * 0.047, -0.097]], 0.066)
      .translate(0, Y - 0.042, 0.251), r.beard);
  }
}

/** A cap of hair with a few heavy locks; `long` lets it fall down the back. */
function hair(fig: Figure, color: number, long: boolean): void {
  fig.add(loft([[-0.12, 0.19, 0.12, 0, -0.1], [0.02, 0.235, 0.19, 0, -0.05], [0.14, 0.235, 0.225, 0, -0.01], [0.24, 0.13, 0.14, 0, -0.01]], 9).translate(0, Y + 0.02, 0), color);
  for (const s of [-1, 1]) {
    fig.add(strand([[s * 0.06, Y + 0.24, 0.1], [s * 0.18, Y + 0.17, 0.19], [s * 0.23, Y - 0.03, 0.14]], 0.075, 0.015, 5, 4), color);
    if (long) fig.add(strand([[s * 0.14, Y + 0.1, -0.14], [s * 0.2, Y - 0.2, -0.2], [s * 0.15, Y - 0.55, -0.24]], 0.12, 0.03, 6, 4), color, [Y, -0.15, 0.08, 0]);
  }
}

function skull(fig: Figure, r: Recipe): void {
  const c = r.skin ?? 0xe4dcc4, eye = r.eyes ?? 0xff6a2a;
  fig.add(loft([[-0.08, 0.13, 0.13, 0, 0.03], [0, 0.2, 0.2], [0.12, 0.22, 0.225, 0, -0.02], [0.24, 0.12, 0.13, 0, -0.03]], 8).translate(0, Y, 0), c);
  fig.add(loft([[-0.2, 0.08, 0.06, 0, 0.1], [-0.14, 0.115, 0.1, 0, 0.09], [-0.09, 0.11, 0.09, 0, 0.07]], 7).translate(0, Y, 0.01), c);
  for (const s of [-1, 1]) {
    fig.add(egg(0.083, 0.064, 0.035, 6, 3).rotateZ(0.33 * s).translate(s * 0.085, Y + 0.028, 0.18), 0x17101c);
    fig.add(jewel(0.052, 0.029).rotateZ(0.3 * s).translate(s * 0.085, Y + 0.028, 0.221), eye, undefined, 2.2);
    fig.add(thorn(0.031, 0.098, 4).rotateZ(Math.PI).translate(s * 0.088, Y - 0.054, 0.178), c);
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
    add(jewel(0.112, 0.146).translate(0, Y + 0.16, 0.274), gold);
    add(jewel(0.067, 0.09).translate(0, Y + 0.165, 0.304), r.glow ?? r.trim, undefined, 1.1);
    add(block(0.4, 0.34, 0.36, 0.22).translate(0, Y - 0.02, 0.05), r.cloth);
    add(block(0.44, 0.1, 0.16, 0.3).translate(0, Y + 0.1, 0.18), r.trim);
    for (const s of [-1, 1]) add(egg(0.05, 0.035, 0.03, 5, 3).translate(s * 0.1, Y + 0.01, 0.24), r.eyes ?? 0x7fe0ff, undefined, 2.2);
    return;
  }
  if (r.head === 'bear') {
    for (const s of [-1, 1]) {
      add(leaf(0.089, 0.28).rotateZ(-s * 1.14).translate(s * 0.035, Y + 0.091, 0.266), r.trim);
      add(thorn(0.04, 0.127).rotateX(Math.PI).translate(s * 0.089, Y - 0.096, 0.395), pearl);
    }
    add(egg(0.28, 0.26, 0.26, 8, 4).translate(0, Y, 0.05), r.cloth);
    add(loft([[-0.1, 0.1, 0.08], [0, 0.13, 0.11], [0.16, 0.09, 0.08], [0.2, 0.05, 0.05]], 7).rotateX(Math.PI / 2).translate(0, Y - 0.07, 0.27), r.trim);
    add(egg(0.05, 0.035, 0.03, 5, 3).translate(0, Y - 0.02, 0.48), dark);
    for (const s of [-1, 1]) {
      add(egg(0.09, 0.1, 0.05, 6, 3).translate(s * 0.2, Y + 0.23, 0), r.cloth);
      add(egg(0.03, 0.035, 0.02, 5, 3).translate(s * 0.11, Y + 0.06, 0.29), 0xffd23d, undefined, 1.4);
    }
    return;
  }
  if (r.head === 'greathelm' || r.head === 'plumed') {
    add(loft([[-0.24, 0.17, 0.18, 0, 0.02], [-0.2, 0.2, 0.22, 0, 0.02], [0.06, 0.235, 0.25], [0.2, 0.2, 0.21], [0.29, 0.08, 0.09]], 9).translate(0, Y + 0.02, 0), metal);
    add(block(0.32, 0.055, 0.08, 0.2).translate(0, Y + 0.03, 0.215), dark);
    add(jewel(0.062, 0.225).translate(0, Y, 0.275), gold);
    for (const s of [-1, 1]) {
      add(plate([[0, 0], [s * 0.16, 0.045], [s * 0.148, 0.11], [0, 0.055]], 0.045).translate(0, Y + 0.044, 0.239), gold);
      add(jewel(0.061, 0.021).rotateZ(s * 0.21).translate(s * 0.093, Y + 0.033, 0.264), 0xffeda4, undefined, 1.4);
    }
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
  if (r.head === 'hood' || r.head === 'wizard' || r.head === 'kettle' || r.head === 'horned') {
    const h = r.head === 'wizard' ? 0.2 : 0.116;
    add(jewel(0.078, 0.114).translate(0, Y + h, 0.265), gold);
    add(jewel(0.042, 0.064).translate(0, Y + h, 0.293), r.glow ?? r.cloth, undefined, 0.46);
  }
  if (r.hero) {
    for (const s of [-1, 1]) {
      if (r.house === 'ivory') {
        add(leaf(0.078, 0.375).rotateZ(-s * 0.58).translate(s * 0.133, Y + 0.158, 0.126), gold);
        add(jewel(0.052, 0.15).rotateZ(-s * 0.58).translate(s * 0.24, Y + 0.328, 0.16), r.glow!, undefined, 1.1);
      } else if (r.house === 'wild') {
        for (let i = 0; i < 3; i++) add(leaf(0.067, 0.315 - 0.041 * i).rotateZ(-s * (0.82 + 0.42 * i))
          .translate(s * 0.117, Y + 0.114, 0.115 + i * 0.019), i === 1 ? gold : 0x3a9956);
      } else {
        add(plate([[0, 0], [s * 0.22, 0.057], [s * 0.167, 0.154], [0, 0.115]], 0.052).translate(0, Y + 0.041, 0.235), 0xb43121);
        add(leaf(0.066, 0.242).rotateZ(s * 2.97).translate(s * 0.213, Y + 0.091, 0.123), iron);
      }
    }
    add(jewel(0.099, 0.183).translate(0, Y + 0.22, 0.27), gold);
    add(jewel(0.057, 0.112).translate(0, Y + 0.22, 0.306), r.glow ?? 0xff561a, undefined, 1.1);
  }
  switch (r.head) {
    case 'bare': hair(fig, r.hair ?? 0x5a3a22, true); break;
    case 'kettle':
      helmBowl(metal, 0.34);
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
      add(jewel(0.09, 0.132).translate(0, Y + 0.188, 0.285), 0x8d3323);
      add(jewel(0.049, 0.085).translate(0, Y + 0.188, 0.318), r.glow ?? pearl, undefined, 1.2);
      for (const side of [-1, 1]) add(plate([[0, 0], [side * 0.16, 0.106], [side * 0.101, -0.012], [0, -0.059]], 0.032).translate(0, Y - 0.121, 0.287), 0x602b27);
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
