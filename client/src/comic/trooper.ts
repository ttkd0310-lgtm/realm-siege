// A two-legged fighter assembled from a short recipe: build, clothes, headgear and what
// each hand holds. Big heads, hands and weapons keep the silhouette clear from the siege camera.
// Feet on y = 0, facing +Z, about 1.9 m tall.
import { Figure } from './figure.ts';
import type { Rig } from './figure.ts';
import { addArms, type ArmsItem } from './trooper-arms.ts';
import { addHead, type Headgear } from './trooper-heads.ts';
import { dressTrooper } from './regalia.ts';
import { block, bone, cloth, egg, loft, moved, plate, strand, thorn, turned } from './sculpt.ts';

export interface Recipe {
  house?: 'holy' | 'ivory' | 'fury' | 'wild' | 'm';
  hero?: boolean;
  body: 'tunic' | 'plate' | 'mail' | 'bare' | 'robe' | 'gown' | 'bones' | 'stone';
  /** Main cloth, second cloth or trim, metal or armour, skin. */
  cloth: number;
  trim: number;
  metal?: number;
  skin?: number;
  legs?: number;
  head: Headgear;
  hair?: number;
  beard?: number;
  eyes?: number;
  shoulders?: 'none' | 'small' | 'big' | 'fur' | 'spikes' | 'leaves';
  right?: ArmsItem;
  left?: ArmsItem;
  back?: 'cape' | 'quiver' | 'totem' | 'pack';
  /** Shoulder width factor; 1 is an ordinary soldier. */
  bulk?: number;
  glow?: number;
  /** Lifts the whole fighter, for riders. */
  seat?: number;
}

const HIP = 0.72, SHOULDER = 1.24;

export function trooper(r: Recipe, fig = new Figure()): Figure {
  const w = r.bulk ?? 1, metal = r.metal ?? 0xb9c2d0, skin = r.skin ?? 0xf0c39a, legs = r.legs ?? (r.body === 'stone' ? r.cloth : 0x3a3340);
  const lift = r.seat ?? 0, start = fig.parts.length;
  const add = fig.add.bind(fig);
  const robed = r.body === 'robe' || r.body === 'gown', bones = r.body === 'bones';

  // Legs, or the skirt that hides them.
  for (const s of [-1, 1]) {
    const x = s * 0.19 * w, step: Rig = lift ? [0, 0, 0, 0] : [HIP, 0, s * 0.62, 0];
    if (robed) {
      add(egg(0.11, 0.08, 0.17, 6, 3).translate(x * 0.8, 0.07, 0.1), 0x3b2a20, [HIP, 0, s * 0.35, 0]);
      continue;
    }
    if (lift) {
      add(bone([x, HIP, 0], [x * 2.4, 0.42, 0.26], 0.13, 0.11), legs, step);
      add(bone([x * 2.4, 0.42, 0.26], [x * 2.5, 0.12, 0.12], 0.1, 0.08), r.trim, step);
      continue;
    }
    if (bones) {
      add(bone([x, HIP, 0], [x * 1.05, 0.4, 0.05], 0.05, 0.06, 5), r.skin ?? 0xe4dcc4, step);
      add(bone([x * 1.05, 0.4, 0.05], [x * 1.05, 0.1, 0], 0.055, 0.04, 5), r.skin ?? 0xe4dcc4, step);
      add(egg(0.08, 0.05, 0.16, 6, 3).translate(x * 1.05, 0.05, 0.07), r.skin ?? 0xe4dcc4, step);
      continue;
    }
    const stout = r.body === 'stone' ? 1.45 : 1.12;
    if (r.body !== 'stone') {
      add(loft([[0.285, 0.15], [0.31, 0.168], [0.39, 0.157]], 7).translate(x * 1.1, 0, 0), r.body === 'plate' ? r.trim : 0x342535, step);
      add(plate([[0, 0.12], [0.108, 0.04], [0, -0.12], [-0.108, 0.04]], 0.058).translate(x * 1.1, 0.396, 0.154), r.metal ?? r.trim, step);
    }
    add(bone([x, HIP, 0], [x * 1.1, 0.36, 0.03], 0.14 * w ** 0.6 * stout, 0.12 * stout), r.body === 'plate' ? metal : legs, step);
    // Tall boots with a heavy toe: the feet are what sells a step from far above.
    add(loft([[0, 0.12 * stout, 0.2, x * 1.1, 0.06], [0.07, 0.14 * stout, 0.21, x * 1.1, 0.06], [0.18, 0.11 * stout, 0.13, x * 1.1, 0.01], [0.38, 0.135 * stout, 0.14, x * 1.1, 0], [0.42, 0.12 * stout, 0.12, x * 1.1, 0]], 7), r.body === 'plate' ? metal : r.body === 'stone' ? r.cloth : 0x5a3a26, step);
  }

  // Trunk.
  if (robed) {
    const hem = r.body === 'gown' ? 0.5 : 0.44;
    add(loft([[0.05, hem * 0.94 * w, hem * 0.9], [0.1, hem * w, hem], [0.45, 0.34 * w, 0.32], [0.86, 0.23 * w, 0.2], [1.12, 0.3 * w, 0.22], [1.3, 0.2 * w, 0.15], [1.36, 0.1, 0.1]], 10), r.cloth);
    add(loft([[0.03, hem * 1.03 * w, hem * 1.01], [0.06, hem * 1.06 * w, hem * 1.04], [0.14, hem * 1.03 * w, hem * 1.01], [0.17, hem * 0.95 * w, hem * 0.93]], 10), r.trim);
    add(loft([[0.8, 0.245 * w, 0.215], [0.83, 0.26 * w, 0.23], [0.9, 0.26 * w, 0.23], [0.93, 0.245 * w, 0.215]], 9), r.trim);
    add(turned(cloth(0.2, 0.26, 0.72, 1, 0.02, -0.18), 0).translate(0, 0.86, 0.25), r.trim);
  } else if (bones) {
    const c = r.skin ?? 0xe4dcc4;
    add(egg(0.18, 0.09, 0.11, 7, 3).translate(0, 0.74, 0), c);
    add(strand([[0, 0.74, -0.03], [0, 1, -0.07], [0, 1.34, -0.03]], 0.055, 0.05, 5, 3), c);
    for (let i = 0; i < 3; i++) add(loft([[-0.03, 0.2, 0.13], [0, 0.245 - i * 0.03, 0.17 - i * 0.015], [0.035, 0.2, 0.13]], 9).translate(0, 1.27 - i * 0.12, 0.02), c);
    add(bone([-0.28, 1.31, -0.02], [0.28, 1.31, -0.02], 0.05, 0.05, 5), c);
    if (r.cloth) add(turned(cloth(0.3, 0.36, 0.42, 2, 0.05, -0.06), 0).translate(0, 0.8, 0.1), r.cloth);
  } else {
    const chest = r.body === 'bare' || r.body === 'stone' ? (r.body === 'stone' ? r.cloth : skin) : r.body === 'plate' ? metal : r.cloth;
    add(loft([[0.62, 0.2 * w, 0.17], [0.7, 0.25 * w, 0.2], [0.86, 0.235 * w, 0.19], [1.12, 0.33 * w, 0.24, 0, 0.02], [1.28, 0.28 * w, 0.18], [1.36, 0.13, 0.12]], 9, 0.85), chest);
    // Belt, buckle and a skirt or tabard below them.
    if (r.body !== 'stone') {
      add(loft([[0.72, 0.25 * w, 0.2], [0.745, 0.275 * w, 0.225], [0.83, 0.275 * w, 0.225], [0.855, 0.25 * w, 0.2]], 9, 0.85), 0x4a2e1c);
      add(block(0.13, 0.12, 0.05).translate(0, 0.79, 0.24), 0xe0b03c);
    }
    if (r.body === 'plate') {
      add(turned(plate([[-0.17, 0.46], [0.17, 0.46], [0.2, 0.1], [0, -0.04], [-0.2, 0.1]], 0.07, 0.05), 0).translate(0, 0.86, 0.21), metal);
      add(cloth(0.26, 0.24, 0.42, 1, 0.02, -0.03).translate(0, 0.76, 0.22), r.trim);
      add(cloth(0.3 * w, 0.34 * w, 0.4, 1, 0.03, 0.05).translate(0, 0.76, -0.18), r.trim);
    } else if (r.body === 'mail') {
      add(loft([[0.42, 0.29 * w, 0.25], [0.46, 0.31 * w, 0.27], [0.74, 0.24 * w, 0.2], [0.78, 0.2 * w, 0.17]], 9), metal);
      add(turned(plate([[-0.18, 0.5], [0.18, 0.5], [0.17, 0], [0, -0.3], [-0.17, 0]], 0.05, 0.03), 0).translate(0, 0.8, 0.235), r.trim);
    } else if (r.body === 'tunic') {
      add(loft([[0.44, 0.31 * w, 0.26], [0.48, 0.33 * w, 0.28], [0.74, 0.24 * w, 0.2], [0.78, 0.2 * w, 0.17]], 9), r.cloth);
      add(bone([-0.26 * w, 1.24, 0.13], [0.22 * w, 0.84, 0.21], 0.045, 0.045, 5), r.trim);
    } else if (r.body === 'bare') {
      add(cloth(0.36, 0.3, 0.38, 2, 0.04, -0.03).translate(0, 0.76, 0.2), r.trim);
      add(cloth(0.42, 0.36, 0.36, 2, 0.04, 0.05).translate(0, 0.76, -0.16), r.trim);
      add(bone([0.28 * w, 1.24, 0.12], [-0.22 * w, 0.84, 0.21], 0.05, 0.05, 5), r.cloth);
    } else if (r.glow) {
      for (const [x, y, k] of [[-0.12, 1.1, 0.13], [0.16, 1, 0.1], [0.02, 0.92, 0.09]] as const) add(egg(k, k * 0.8, 0.06, 5, 3).translate(x * w, y, 0.22), r.glow, undefined, 0.9);
    }
  }

  // Shoulders sit proud of the arms so each side reads as a separate mass.
  const sx = (robed ? 0.27 : bones ? 0.29 : 0.34) * w;
  for (const s of [-1, 1]) {
    const x = s * sx;
    if (r.shoulders === 'big') {
      add(turned(egg(0.2, 0.15, 0.21, 9, 4), 0, 0, s * -0.25).translate(x * 1.06, 1.33, 0), metal);
      add(turned(egg(0.22, 0.05, 0.23, 9, 3), 0, 0, s * -0.3).translate(x * 1.1, 1.25, 0), r.trim);
    } else if (r.shoulders === 'small') add(turned(egg(0.15, 0.11, 0.16, 8, 3), 0, 0, s * -0.2).translate(x * 1.02, 1.31, 0), metal);
    else if (r.shoulders === 'fur') for (const [dx, dz] of [[0, 0.09], [0.05, -0.08], [-0.08, 0]] as const) add(egg(0.13, 0.12, 0.13, 5, 3).translate(x + s * dx, 1.34, dz), 0x6b4a32);
    else if (r.shoulders === 'spikes') {
      add(turned(egg(0.17, 0.12, 0.18, 8, 3), 0, 0, s * -0.25).translate(x * 1.03, 1.31, 0), metal);
      add(turned(thorn(0.06, 0.26, 5), 0, 0, s * -0.7).translate(x * 1.1, 1.38, 0), 0xe9e0c8);
    } else if (r.shoulders === 'leaves') for (const a of [0.5, 0.95, 1.4]) add(turned(plate([[0, 0], [0.09, 0.14], [0, 0.34], [-0.09, 0.14]], 0.05), 0, s * Math.PI / 2, s * -a - s * 0.5).translate(x * 0.8, 1.34, 0), a === 0.95 ? r.trim : r.cloth);
  }

  dressTrooper(fig, r, sx);
  const headStart = fig.parts.length;
  addHead(fig, r);
  const k = r.hero ? 1.22 : 1.12;
  for (const part of fig.parts.slice(headStart)) {
    part.geo.translate(0, -1.4, 0).scale(k, k, k).translate(0, 1.4, 0);
    if (part.rig[0]) part.rig = [1.4 + (part.rig[0] - 1.4) * k, part.rig[1] * k, part.rig[2], part.rig[3]];
  }
  addArms(fig, r, sx, SHOULDER);

  if (r.back === 'cape') add(cloth(0.62 * w, (r.hero ? 1.12 : 0.9) * w, 1.16, 3, 0.046, 0.41).translate(0, 1.35, -0.27), r.trim, [1.35, -0.27, 0.09, -0.08]);
  if (r.back === 'quiver') {
    add(turned(loft([[-0.28, 0.07], [-0.24, 0.09], [0.24, 0.1], [0.28, 0.08]], 7), 0, 0, 0.35).translate(-0.05, 1.08, -0.27), 0x6b4226);
    for (const dx of [-0.05, 0.02, 0.08]) add(turned(plate([[-0.05, 0], [0.05, 0], [0.05, 0.16], [0, 0.22], [-0.05, 0.16]], 0.03), 0, 0, 0.35).translate(-0.17 + dx, 1.34 + dx * 0.4, -0.27), r.trim);
  }
  if (r.back === 'totem') {
    add(bone([0, 0.8, -0.26], [0, 2.3, -0.3], 0.045, 0.04, 5), 0x5a3a22);
    add(egg(0.15, 0.17, 0.14, 7, 4).translate(0, 2.36, -0.28), 0xe9e0c8);
    for (const s of [-1, 1]) {
      add(strand([[s * 0.1, 2.44, -0.28], [s * 0.32, 2.5, -0.28], [s * 0.36, 2.76, -0.25]], 0.05, 0.01, 5, 4), 0x3b2a20);
      add(egg(0.035, 0.05, 0.03, 5, 3).translate(s * 0.055, 2.37, -0.15), r.trim, undefined, 1.5);
    }
  }
  if (r.back === 'pack') add(block(0.34, 0.36, 0.2, 0.3).translate(0, 1.12, -0.28), 0x6b4226);

  if (lift) for (const part of fig.parts.slice(start)) {
    part.geo.translate(0, lift, 0);
    part.rig = [part.rig[0] + lift, part.rig[1], part.rig[2] * 0.3, part.rig[3]];
  }
  return fig;
}
