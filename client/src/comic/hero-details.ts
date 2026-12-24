// Ornament is part of the same baked mesh as the armour. No extra objects during combat.
import { TorusGeometry } from 'three';
import type { Figure, Rig } from './figure.ts';
import { egg, loft, plate, strand, thorn } from './sculpt.ts';
import { jewel, leaf } from './regalia.ts';

const GOLD = 0xf3b43c, SUN = 0xffe698, INK = 0x202441, PEARL = 0xfff0d5;
const RED = 0xd51e39, BLUE = 0x324c8c, AMETHYST = 0x9139e3, JADE = 0x15bf89;
const sides = [-1, 1] as const;
const arc = (radius: number, thick: number, angle = Math.PI * 2) =>
  new TorusGeometry(radius, thick, 5, angle > 4 ? 24 : 13, angle);

// Cut stones have a dark setting, a deep lower face and a small glint just off centre.
function stone(f: Figure, x: number, y: number, z: number, w: number, c: number, rig?: Rig): void {
  f.add(jewel(w * 1.28, w * 1.63).translate(x, y, z), SUN, rig);
  f.add(jewel(w, w * 1.32).translate(x, y, z + 0.02), c, rig, 0.38);
  f.add(jewel(w * 0.255, w * 0.34).translate(x - w * 0.28, y + 0.42 * w, z + 0.039), PEARL, rig, 1.36);
}

function paladin(f: Figure): void {
  for (const s of sides) {
    const tilt = -s * 0.32;
    // A pair of overlapping fluted pauldrons. Their raised lips catch a thin strip of light.
    for (let i = 0; i < 2; i++) {
      const x = s * (0.52 - i * 0.042), y = 1.215 + i * 0.142;
      const profile = (k: number) => loft([[-0.078, 0.261, 0.298], [-0.036, 0.268, 0.311], [0.091, 0.185, 0.214], [0.164, 0.056, 0.115]], 9)
        .scale(k, k, k).rotateZ(tilt).translate(x, y, 0);
      f.add(profile(1), i ? GOLD : BLUE);
      f.add(loft([[-0.079, 0.268, 0.306], [-0.044, 0.28, 0.319], [-0.029, 0.269, 0.309]], 9)
        .rotateZ(tilt).translate(x, y, 0), SUN);
    }
    for (let i = 0; i < 3; i++) {
      f.add(leaf(0.075, 0.373 - 0.049 * i).rotateZ(-s * (0.84 + i * 0.3)).translate(s * 0.467, 1.352 - i * 0.04, 0.216), i === 1 ? SUN : PEARL);
    }
    stone(f, 0.469 * s, 1.332, 0.321, 0.059, RED);
    const step: Rig = [0.72, 0, 0.62 * s, 0], z = -s * 0.075;
    f.add(loft([[0.042, 0.151, 0.225], [0.111, 0.152, 0.223], [0.171, 0.138, 0.147]], 8, 0.61).translate(s * 0.225, 0, z + 0.09), BLUE, step);
    f.add(loft([[0.065, 0.149, 0.127], [0.131, 0.141, 0.119], [0.181, 0.102, 0.068]], 8, 0.61).translate(s * 0.225, 0, z + 0.212), GOLD, step);
    f.add(jewel(0.139, 0.207).translate(s * 0.225, 0.313, z + 0.186), SUN, step);
    f.add(jewel(0.087, 0.162).translate(s * 0.225, 0.315, z + 0.218), BLUE, step);
    f.add(jewel(0.036, 0.072).translate(s * 0.225, 0.375, z + 0.244), PEARL, step);
    f.add(plate([[0, 0], [s * 0.229, 0.091], [s * 0.15, -0.035], [0, -0.076]], 0.048).translate(0, 0.973, 0.301), BLUE);
    f.add(leaf(0.033, 0.292).rotateZ(s * 3.03).translate(s * 0.119, 0.715, 0.313), SUN);
  }
  stone(f, 0, 1.228, 0.386, 0.077, RED);
  stone(f, 0, 1.851, 0.409, 0.058, RED);
  f.add(jewel(0.054, 0.094).translate(0, 0.538, 0.32), PEARL);
}

function archmage(f: Figure): void {
  const indigo = 0x29245d, azure = 0x64defe;
  // A tall mantle frames the white hair and ends in two embroidered stoles.
  for (const s of sides) {
    f.add(plate([[0, 0], [s * 0.385, 0.574], [s * 0.4, 0.314], [s * 0.257, -0.08]], 0.114)
      .translate(s * 0.138, 1.361, -0.192), GOLD);
    f.add(plate([[0, 0], [s * 0.343, 0.507], [s * 0.343, 0.247], [s * 0.197, 0]], 0.088)
      .translate(s * 0.163, 1.363, -0.123), 0x6236bb);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.365 + i * 0.054), y = 1.353 - i * 0.077;
      f.add(plate([[-0.162, 0.056], [0, 0.186], [0.162, 0.056], [0, -0.102]], 0.083)
        .rotateZ(-s * 0.54).translate(x, y, 0.224), i === 0 ? GOLD : i === 1 ? AMETHYST : indigo);
    }
    stone(f, s * 0.365, 1.387, 0.278, 0.072, AMETHYST);
    const stole = (inset: number) => plate([[0, 0], [s * (0.135 - inset), 0.017], [s * (0.271 - inset), -0.6], [s * 0.188, -0.716 + inset], [s * (0.052 + inset), -0.599]], 0.044)
      .rotateX(-0.218).translate(s * 0.14, 0.83, 0.227 + inset);
    f.add(stole(0), SUN);
    f.add(stole(0.024), indigo);
    for (let i = 0; i < 3; i++) f.add(jewel(0.031, 0.066).rotateZ(s * 0.2).translate(s * (0.255 + i * 0.031), 0.569 - i * 0.128, 0.344 + i * 0.026), i === 1 ? azure : SUN, undefined, 0.53);
    f.add(strand([[s * 0.159, 1.583, 0.172], [s * 0.15, 1.434, 0.294], [s * 0.058, 1.271, 0.37]], 0.069, 0.008, 6, 5), 0xc9cbef);
    f.add(leaf(0.064, 0.387).rotateZ(s * 0.16).translate(s * 0.096, 1.953, 0.164), SUN);
  }
  f.add(leaf(0.092, 0.432).translate(0, 1.948, 0.179), GOLD);
  stone(f, 0, 1.932, 0.377, 0.069, AMETHYST);
  f.add(arc(0.159, 0.023).translate(0, 0.813, 0.324), GOLD);
  stone(f, 0, 0.816, 0.353, 0.085, azure);
  f.add(loft([[0.091, 0.58, 0.494], [0.122, 0.581, 0.492]], 10), SUN);
}

function chieftain(f: Figure): void {
  const charcoal = 0x392839, russet = 0xb94b28, ivory = 0xffe0a5;
  for (const s of sides) {
    // Split locks and a metal brow guard on the war mask.
    f.add(strand([[0.175 * s, 1.599, 0.166], [0.22 * s, 1.489, 0.207], [0.19 * s, 1.294, 0.316]], 0.066, 0.023, 6, 5), 0x43212a);
    f.add(egg(0.055, 0.045, 0.051, 6, 3).translate(0.201 * s, 1.366, 0.279), GOLD);
    f.add(leaf(0.058, 0.27).rotateZ(s * 1.213).translate(0.29 * s, 1.867, 0.229), 0xde4926);
    for (let i = 0; i < 5; i++) {
      const x = s * (0.374 + i * 0.095), y = 1.378 - Math.abs(i - 2) * 0.033;
      f.add(leaf(0.113, 0.27 + (i % 2) * 0.054).rotateZ(s * (2.63 - i * 0.22)).translate(x, y, 0.096), i % 2 ? 0x63302d : 0xe09853);
    }
    f.add(loft([[-0.093, 0.292, 0.275], [-0.024, 0.309, 0.301], [0.148, 0.22, 0.203], [0.196, 0.064, 0.139]], 8)
      .rotateZ(-s * 0.26).translate(s * 0.596, 1.317, 0), charcoal);
    f.add(loft([[-0.087, 0.305, 0.286], [-0.046, 0.318, 0.307]], 8).rotateZ(-s * 0.26).translate(s * 0.596, 1.317, 0), russet);
    for (const i of [0, 1]) f.add(thorn(0.099, 0.37 - i * 0.069, 6).rotateZ(-s * (0.47 + i * 0.624)).translate(s * (0.583 + i * 0.16), 1.423 - i * 0.111, 0.031), ivory);
    f.add(jewel(0.052, 0.117).rotateZ(-s * 0.25).translate(s * 0.592, 1.336, 0.296), 0xff6a19, undefined, 1.2);
    f.add(plate([[0, 0], [s * 0.173, 0.154], [s * 0.192, -0.033], [s * 0.125, -0.24]], 0.064).translate(s * 0.166, 0.609, 0.277), russet);
    f.add(thorn(0.044, 0.121).rotateZ(s * 2.914).translate(s * 0.112, 2.279, -0.156), ivory);
  }
  // The bone trophy doubles as a fastening for the hide skirt.
  f.add(loft([[-0.13, 0.067, 0.06], [-0.052, 0.138, 0.067], [0.059, 0.162, 0.091], [0.122, 0.075, 0.056]], 7).translate(0, 0.773, 0.379), ivory);
  for (const s of sides) f.add(jewel(0.049, 0.038).rotateZ(s * 0.31).translate(s * 0.064, 0.779, 0.466), charcoal);
  f.add(jewel(0.031, 0.046).translate(0, 0.712, 0.455), charcoal);
  f.add(plate([[-0.128, 0], [0, 0.072], [0.128, 0], [0, -0.172]], 0.07).translate(0, 2.352, -0.117), russet);
  f.add(jewel(0.052, 0.075).translate(0, 2.329, -0.065), 0xff980d, undefined, 1.05);
  for (const s of sides) {
    f.add(leaf(0.135, 0.554).rotateZ(s * 2.44).translate(s * 0.026, 1.415, -0.286), charcoal);
    f.add(leaf(0.098, 0.384).rotateZ(s * 2.44).translate(s * 0.058, 1.351, -0.318), russet);
    f.add(thorn(0.049, 0.308).rotateZ(s * 2.6).translate(s * 0.153, 1.263, -0.358), ivory);
  }
  for (const y of [0.906, 1.075, 1.701, 2.08]) f.add(loft([[-0.045, 0.073], [0.035, 0.077]], 7).translate(0, y, -0.29), GOLD);
}

function ranger(f: Figure): void {
  const emerald = 0x167459, blond = 0xffcd67, forest = 0x12423c;
  for (const s of sides) {
    // Layered hair curls away from the aiming hand, with split leaf tips over the cloak.
    for (let i = 0; i < 3; i++) {
      const x = s * (0.16 + i * 0.053);
      f.add(strand([[x * 0.8, 1.836, -0.124], [x * 1.25, 1.573, -0.229], [x * 1.59, 1.289, -0.39], [x * 2.047, 1.089 - i * 0.078, -0.601]], 0.101, 0.008, 6, 6, 0.62), i % 2 ? blond : 0xffefa1);
    }
    f.add(strand([[s * 0.218, 1.851, 0.129], [s * 0.248, 1.548, 0.181], [s * 0.182, 1.402, 0.301]], 0.046, 0.008, 6, 5), blond);
    f.add(jewel(0.032, 0.086).translate(s * 0.324, 1.585, 0.077), JADE, undefined, 1.19);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.317 + i * 0.069), a = -s * (0.52 + i * 0.419);
      f.add(leaf(0.094, 0.337).rotateZ(a).translate(x, 1.28 - i * 0.04, 0.183), GOLD);
      f.add(leaf(0.069, 0.304).rotateZ(a).translate(x, 1.288 - i * 0.04, 0.209), i === 2 ? emerald : JADE);
      f.add(leaf(0.098, 0.342).rotateZ(s * (2.99 - i * 0.294)).translate(s * (0.093 + i * 0.089), 0.798, 0.298 - i * 0.033), i % 2 ? emerald : forest);
    }
    f.add(leaf(0.081, 0.38).rotateZ(-s * 0.49).translate(s * 0.168, 1.92, 0.039), JADE);
    f.add(leaf(0.046, 0.231).rotateZ(-s * 0.738).translate(s * 0.249, 2.069, 0.061), blond);
    f.add(leaf(0.034, 0.23).rotateZ(s * 2.945).translate(s * 0.115, 0.748, 0.351), SUN);
    f.add(jewel(0.058, 0.105).rotateZ(s * 0.333).translate(s * 0.209, 1.101, 0.303), 0x52ecb1, undefined, 0.55);
  }
  stone(f, 0, 1.918, 0.382, 0.078, JADE);
  stone(f, 0, 0.786, 0.357, 0.081, JADE);
}

/** The embroidery follows the same pivot and quadratic flare as the cloth. */
function cloak(f: Figure, id: string): void {
  const holy = id === 'holy_hero', wild = id === 'wild_hero';
  const top = holy ? 1.38 : 1.35, z = holy ? -0.32 : -0.27, h = holy ? 1.23 : 1.16;
  const rig: Rig = holy ? [top, z, 0.08, -0.06] : [top, z, 0.09, -0.08];
  const thread = wild ? 0x9ee882 : holy ? SUN : 0xc5a7ff;
  const width = holy ? 0.76 : wild ? 0.694 : 0.719;
  for (const s of sides) {
    f.add(strand([0, 0.29, 0.6, 0.93].map(t => [s * (width * 0.41 + 0.235 * t), top - t * h, z - 0.41 * t * t - 0.049]),
      0.018, 0.026, 5, 6), thread, rig);
    for (let i = 0; i < 3; i++) {
      const x = s * (0.078 + i * 0.162);
      f.add(jewel(0.066, 0.139).rotateX(0.536).translate(x, top - h * 0.824, z - 0.346), thread, rig);
    }
    f.add(leaf(0.052, 0.314).rotateZ(s * 1.21).rotateX(0.29).translate(-s * 0.049, 0.884, z - 0.151), thread, rig);
  }
  f.add(arc(0.262, 0.016).rotateX(0.32).translate(0, 0.952, z - 0.142), thread, rig);
}

export function finishHero(f: Figure, id: string): void {
  if (id === 'holy_hero') paladin(f);
  else if (id === 'ivory_hero') archmage(f);
  else if (id === 'fury_hero') chieftain(f);
  else if (id === 'wild_hero') ranger(f);
  if (id !== 'fury_hero') cloak(f, id);
  for (const p of f.parts) {
    if (p.glow) continue;
    const { r, g, b } = p.color;
    if (r > 0.5 && g > 0.23 && b < g * 0.52) p.finish = 'gold';
    else if (b > 0.29 && r > 0.36 && g > 0.38) p.finish = 'steel';
    else p.finish = 'cloth';
  }
}
