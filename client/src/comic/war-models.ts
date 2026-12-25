// The horde's stranger members: insects, worms, coffin bearers and the engines of a siege.
import { Figure, STILL } from './figure.ts';
import type { Rig } from './figure.ts';
import { demon, ghoul, wraith, zombie } from './horde-models.ts';
import { horse } from './mounts.ts';
import { block, bone, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';
import { trooper } from './trooper.ts';
import { jewel, leaf } from './regalia.ts';

const WOOD = 0x7a5232, BEAM = 0x553722, IRON = 0x5a6072, BONE = 0xe9dfc6, HIDE = 0x9a7048;

const wheel = (fig: Figure, x: number, z: number, r: number): void => {
  fig.add(turned(loft([[-0.09, r * 0.8], [-0.06, r], [0.06, r], [0.09, r * 0.8]], 11), 0, 0, Math.PI / 2).translate(x, r, z), BEAM, [r, z, 0.5, 0]);
  fig.add(egg(0.13, r * 0.28, r * 0.28, 6, 3).translate(x, r, z), IRON);
};

/** A hulking corpse bent under the coffin its passengers will burst out of. */
export function pallbearer(): Figure {
  const fig = trooper({ body: 'bare', cloth: 0x4a3a3a, trim: 0x5a4a5a, skin: 0x8f9f86, head: 'executioner', bulk: 1.3, right: 'fists', left: 'fists' });
  const lid: Array<[number, number]> = [[-0.24, -0.85], [0.24, -0.85], [0.42, 0.45], [0.2, 0.9], [-0.2, 0.9], [-0.42, 0.45]];
  fig.add(turned(plate(lid, 0.42), -0.28).translate(0, 1.5, -0.5), 0x5f3c28);
  fig.add(turned(plate(lid.map(([x, y]) => [x * 0.8, y * 0.86]), 0.52), -0.28).translate(0, 1.5, -0.5), 0x7d5236);
  fig.add(turned(block(0.09, 0.7, 0.06), -0.28).translate(0, 1.62, -0.84), 0xc9b26a);
  fig.add(turned(block(0.36, 0.09, 0.06), -0.28).translate(0, 1.76, -0.88), 0xc9b26a);
  for (const s of [-1, 1]) fig.add(strand([[s * 0.36, 1.3, 0.2], [s * 0.42, 1.45, -0.1], [s * 0.3, 1.6, -0.36]], 0.05, 0.05, 5, 4), 0x9a8a6a);
  return fig;
}

/** A knight whose helm burns with green fire where a head should be. */
export function headless(): Figure {
  const fig = new Figure(), seat = horse(fig, 0x2c2c3c, 0x3a5a52);
  trooper({ body: 'plate', cloth: 0x2f3a4a, trim: 0x274a44, metal: 0x4d586c, head: 'none', shoulders: 'spikes', right: 'greatsword', left: 'none', seat }, fig);
  const y = 1.4 + seat;
  fig.add(loft([[-0.04, 0.12], [0.02, 0.17], [0.08, 0.13]], 8).translate(0, y, 0), 0x2a2f3c);
  fig.add(loft([[0, 0.1], [0.14, 0.2], [0.34, 0.15, 0.15, 0.04], [0.58, 0.07, 0.07, -0.05], [0.82, 0.01, 0.01, 0.04]], 8).translate(0, y, 0), 0x5affa0, STILL, 1.5);
  fig.add(egg(0.17, 0.19, 0.18, 8, 4).translate(-0.5, 1.72, 0.32), 0xff9a2e, STILL, 0.6);
  for (const s of [-1, 1]) fig.add(turned(thorn(0.04, 0.09, 4), Math.PI / 2).translate(-0.5 + s * 0.07, 1.76, 0.47), 0x2a1420);
  return fig;
}

export function banshee(): Figure {
  const fig = wraith();
  for (const p of fig.parts) if (p.glow === 0) p.color.setHex(0xcbb8f4).multiplyScalar(0.72 + (p.color.r + p.color.g + p.color.b) * 0.25);
  fig.add(egg(0.187, 0.188, 0.081).translate(0, 1.57, 0.154), 0x322440);
  for (const s of [-1, 1]) {
    fig.add(jewel(0.063, 0.038).rotateZ(s * 0.26).translate(s * 0.076, 1.614, 0.25), 0x93fcff, STILL, 1.8);
    fig.add(leaf(0.079, 0.379).rotateZ(-s * 0.55).translate(s * 0.14, 1.737, 0.123), 0x513970);
  }
  for (let i = 0; i < 6; i++) {
    const a = Math.PI + (i - 2.5) * 0.5, x = Math.sin(a), z = Math.cos(a);
    fig.add(strand([[x * 0.12, 1.95, z * 0.12], [x * 0.42, 1.85, z * 0.42], [x * 0.7, 1.45 + (i % 2) * 0.3, z * 0.8]], 0.1, 0.02, 5, 6), i % 2 ? 0xf4ecff : 0xdccaff);
  }
  return fig;
}

/** A corpse blown up with acid, ready to burst. */
export function bloater(): Figure {
  const fig = zombie();
  fig.add(egg(0.56, 0.52, 0.54, 10, 6).translate(0, 0.98, 0.16), 0xa8b84a);
  for (const [x, y, z, k] of [[0.3, 1.2, 0.5, 0.13], [-0.32, 0.95, 0.52, 0.17], [0.08, 0.72, 0.62, 0.12], [-0.1, 1.32, 0.48, 0.1], [0.42, 0.85, 0.32, 0.12]] as const) fig.add(egg(k, k, k, 7, 4).translate(x, y, z), 0xd8ff4a, STILL, 0.8);
  return fig;
}

/** Eight legs, a bulb of venom and too many eyes. */
export function spider(): Figure {
  const fig = new Figure(), shell = 0x3d3a48, mark = 0xd8432a;
  for (const s of [-1, 1]) {
    fig.add(leaf(0.176, 0.56).rotateX(-0.59).rotateZ(-s * 0.71).translate(s * 0.174, 0.653, -0.19), 0x9d354b);
    fig.add(jewel(0.081, 0.19).rotateX(-0.45).rotateZ(-s * 0.68).translate(s * 0.239, 0.851, -0.232), 0xff593c, STILL, 1.1);
    fig.add(thorn(0.068, 0.224).rotateX(2.69).translate(s * 0.118, 0.56, 0.595), BONE);
  }
  fig.add(egg(0.5, 0.44, 0.62, 10, 5).translate(0, 0.78, -0.62), shell);
  fig.add(turned(plate([[0, 0.3], [0.16, 0], [0, -0.3], [-0.16, 0]], 0.14), -Math.PI / 2).translate(0, 1.2, -0.62), mark, STILL, 0.4);
  fig.add(egg(0.3, 0.24, 0.34, 9, 4).translate(0, 0.62, 0.1), 0x53506a);
  fig.add(egg(0.22, 0.19, 0.2, 8, 4).translate(0, 0.6, 0.44), shell);
  for (const [x, y, k] of [[0.07, 0.68, 0.05], [0.15, 0.7, 0.035], [0.06, 0.76, 0.03]] as const) for (const s of [-1, 1]) fig.add(egg(k, k, k, 6, 3).translate(s * x, y, 0.6), 0xffd23d, STILL, 1.4);
  for (const s of [-1, 1]) {
    fig.add(strand([[s * 0.08, 0.5, 0.58], [s * 0.12, 0.36, 0.74], [s * 0.03, 0.2, 0.72]], 0.055, 0.012, 5, 4), BONE, [0.5, 0.58, 0, 0.5]);
    for (let i = 0; i < 4; i++) {
      const a = 0.45 + i * 0.68, x = Math.sin(a) * s, z = Math.cos(a), rig: Rig = [0.62, 0, (i + (s > 0 ? 1 : 0)) % 2 ? 0.28 : -0.28, i === 0 ? 0.5 : 0];
      fig.add(strand([[x * 0.2, 0.62, 0.05 + z * 0.24], [x * 0.75, 1.2, 0.05 + z * 0.75], [x * 1.1, 0.7, 0.05 + z * 1.05], [x * 1.28, 0.02, 0.05 + z * 1.25]], 0.085, 0.025, 5, 7), i % 2 ? 0x53506a : shell, rig);
    }
  }
  return fig;
}

/** A squat toad-beast that hurls acid from a swollen throat. */
export function spitter(): Figure {
  const fig = new Figure(), skin = 0x7fa03a, pale = 0xcfd98a, throat: Rig = [0.9, 0.2, 0, 0.35];
  for (const s of [-1, 1]) {
    fig.add(leaf(0.151, 0.503).rotateZ(-s * 0.91).translate(s * 0.18, 1.147, 0.377), 0x49884d, throat);
    fig.add(thorn(0.063, 0.186).rotateX(Math.PI).translate(s * 0.21, 1.139, 0.81), pale, throat);
    fig.add(plate([[0, 0], [s * 0.328, 0.09], [s * 0.312, 0.164], [0, 0.09]], 0.05).translate(0, 1.239, 0.767), 0x406842, throat);
  }
  fig.add(turned(loft([[-0.62, 0.2], [-0.4, 0.44, 0.38], [0, 0.52, 0.48], [0.35, 0.42, 0.42], [0.5, 0.2, 0.2]], 10), 1.05).translate(0, 0.72, 0), skin);
  fig.add(egg(0.4, 0.38, 0.34, 9, 5).translate(0, 0.84, 0.48), 0xd8f05a, throat, 0.45);
  fig.add(egg(0.44, 0.24, 0.42, 10, 4).translate(0, 1.24, 0.42), skin, throat);
  fig.add(egg(0.4, 0.09, 0.4, 10, 3).translate(0, 1.12, 0.48), 0x3a2a34, throat);
  for (const s of [-1, 1]) {
    fig.add(egg(0.14, 0.14, 0.14, 7, 4).translate(s * 0.26, 1.46, 0.46), pale, throat);
    fig.add(egg(0.07, 0.09, 0.05, 6, 3).translate(s * 0.28, 1.48, 0.58), 0xff7a2a, throat, 1.2);
    fig.add(bone([s * 0.42, 0.62, -0.28], [s * 0.72, 0.36, 0.02], 0.2, 0.13), skin, [0.6, -0.3, s * 0.5, 0]);
    fig.add(egg(0.17, 0.08, 0.26, 7, 3).translate(s * 0.74, 0.08, 0.12), pale, [0.6, -0.3, s * 0.5, 0]);
    fig.add(bone([s * 0.38, 0.72, 0.3], [s * 0.5, 0.1, 0.5], 0.12, 0.09), skin, [0.7, 0.3, s * -0.5, 0]);
    fig.add(egg(0.14, 0.07, 0.18, 7, 3).translate(s * 0.5, 0.06, 0.58), pale, [0.7, 0.3, s * -0.5, 0]);
  }
  for (const [x, y, z] of [[0.2, 1.1, -0.2], [-0.22, 1, -0.3], [0, 1.2, -0.02], [0.05, 0.85, -0.5]] as const) fig.add(egg(0.11, 0.1, 0.11, 6, 3).translate(x, y, z), 0xb8d83a, STILL, 0.3);
  return fig;
}

/** A ringed worm with a drill of teeth. */
export function burrower(): Figure {
  const fig = new Figure(), ring = [0xb58a5a, 0x96704a], path: Array<[number, number, number]> = [[0.12, -1.25, 0.2], [0.3, -0.85, 0.32], [0.42, -0.4, 0.4], [0.62, 0, 0.42], [1, 0.2, 0.42], [1.36, 0.34, 0.4]];
  path.forEach(([y, z, r], i) => fig.add(turned(loft([[-0.24, r * 0.8], [-0.14, r], [0.14, r * 1.02], [0.26, r * 0.78]], 11), 1.35 - i * 0.16).translate(Math.sin(i * 1.2) * 0.12, y + 0.1, z), ring[i % 2], [0.4, z, i % 2 ? 0.12 : -0.12, i > 2 ? 0.5 : 0]));
  const maw: Rig = [0.6, 0, 0, 0.5];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++)
    fig.add(leaf(0.119, 0.441).rotateZ(-s * (0.51 + i * 0.68)).translate(s * 0.247, 1.783 - i * 0.192, 0.51), i === 1 ? 0xe37c37 : 0x723433, maw);
  fig.add(jewel(0.14, 0.25).translate(0, 1.042, 0.647), 0xff7021, maw, 0.98);
  fig.add(egg(0.36, 0.34, 0.2, 10, 4).translate(0, 1.6, 0.6), 0x4a1c2a, maw);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    fig.add(strand([[Math.sin(a) * 0.38, 1.6 + Math.cos(a) * 0.36, 0.58], [Math.sin(a) * 0.36, 1.6 + Math.cos(a) * 0.34, 0.9], [Math.sin(a) * 0.12, 1.6 + Math.cos(a) * 0.12, 1.12]], 0.08, 0.012, 5, 4), BONE, maw);
  }
  return fig;
}

/** Two demons' worth of spite: a second pair of horns and burning seams. */
export function twin(): Figure {
  const fig = demon();
  for (const s of [-1, 1]) fig.add(thorn(0.096, 0.469).rotateZ(-s * 0.29).translate(s * 0.092, 1.914, 0.081), 0xe3bbff);
  for (const p of fig.parts) { const { r, g, b } = p.color; if (p.glow === 0 && r > g * 1.5) p.color.setRGB(r * 0.6, g, Math.max(b, r * 1.1)); else if (p.glow > 1 && r > b * 3) p.color.setHex(0xc05aff); }
  return fig;
}

/** A lean ghoul with grasshopper legs, built to clear a wall in one leap. */
export function leaper(): Figure {
  const fig = ghoul();
  for (const p of fig.parts) if (p.glow === 0) p.color.lerp(p.color.clone().setHex(0xc23a62), 0.55);
  for (const s of [-1, 1]) {
    fig.add(strand([[s * 0.2, 0.7, -0.1], [s * 0.42, 1.15, -0.62], [s * 0.34, 0.5, -0.5]], 0.15, 0.07, 6, 6), 0x9a2f50, [0.7, -0.1, s * 0.4, 0]);
    fig.add(turned(thorn(0.06, 0.3, 5), -0.9).translate(s * 0.42, 1.14, -0.64), BONE);
  }
  return fig;
}

const ladderInto = (fig: Figure, len: number, place: (g: ReturnType<typeof bone>) => ReturnType<typeof bone>): void => {
  for (const s of [-1, 1]) for (const t of [0.08, 0.5, 0.92])
    fig.add(place(block(0.176, 0.215, 0.172).translate(s * (0.34 - 0.04 * t), t * len, 0)), t === 0.5 ? IRON : 0xb44931);
  for (const s of [-1, 1]) fig.add(place(bone([s * 0.34, 0, 0], [s * 0.3, len, 0], 0.07, 0.06, 5)), WOOD);
  for (let y = 0.35; y < len; y += 0.42) fig.add(place(bone([-0.36, y, 0.03], [0.36, y, 0.03], 0.05, 0.05, 5)), BEAM);
};

export function ladderBearer(): Figure {
  const fig = trooper({ body: 'bare', cloth: HIDE, trim: 0x9a4a2a, skin: 0xd8a070, head: 'horned', metal: IRON, right: 'fists', left: 'fists', bulk: 1.15 });
  ladderInto(fig, 3.6, g => g.rotateX(Math.PI / 2 - 0.12).translate(0, 1.95, -1.7));
  return fig;
}

export function siegeLadder(): Figure {
  // Long enough to stand out over the battlements at the size it is drawn.
  const fig = new Figure(), len = 8.8, top = Math.cos(0.22) * len, out = Math.sin(0.22) * len;
  ladderInto(fig, len, g => g.scale(1.5, 1, 1.5).rotateX(0.22));
  for (const s of [-1, 1]) fig.add(strand([[s * 0.45, top - 0.24, out - 0.06], [s * 0.45, top + 0.26, out + 0.16], [s * 0.45, top - 0.04, out + 0.51]], 0.08, 0.05, 5, 4), IRON);
  return fig;
}

/** A roofed ram on four wheels, its iron head shaped like a beast. */
export function batteringRam(): Figure {
  const fig = new Figure(), swing: Rig = [1.6, 0, 0, 0.3];
  for (const s of [-1, 1]) {
    fig.add(block(0.148, 1.064, 0.157).rotateZ(s * 0.87).translate(s * 0.437, 1.785, 1.37), IRON);
    for (const z of [-0.82, 0.12, 1.046]) fig.add(thorn(0.146, 0.405).rotateZ(-s * 0.67).translate(s * 0.546, 1.711, z), BONE);
  }
  fig.add(jewel(0.154, 0.29).translate(0, 1.791, 1.463), 0xf84c25, STILL, 0.88);
  for (const s of [-1, 1]) for (const z of [-0.75, 0.75]) wheel(fig, s * 0.72, z, 0.32);
  for (const s of [-1, 1]) {
    fig.add(block(0.14, 0.16, 2.3, 0.15).translate(s * 0.56, 0.42, 0), WOOD);
    for (const z of [-0.95, 0.95]) fig.add(bone([s * 0.56, 0.42, z], [s * 0.5, 1.4, z], 0.08, 0.07, 5), BEAM);
  }
  fig.add(loft([[0, 0.78, 1.3], [0.06, 0.86, 1.36], [0.2, 0.8, 1.34], [0.72, 0.1, 1.2], [0.78, 0.04, 1.16]], 13, 0.4).translate(0, 1.32, 0), 0x8a5a3a);
  for (const z of [-0.8, 0, 0.8]) for (const s of [-1, 1]) fig.add(turned(plate([[-0.2, 0], [0.2, 0], [0.16, 0.62], [-0.16, 0.62]], 0.07), 0, Math.PI / 2, s * 0.88).translate(s * 0.82, 1.46, z), z ? 0xa8432e : HIDE);
  for (const s of [-1, 1]) fig.add(strand([[s * 0.1, 2, 1.25], [s * 0.4, 2.2, 1.4], [s * 0.42, 2.55, 1.5]], 0.1, 0.02, 5, 5), BONE);
  fig.add(bone([0, 0.92, -1.2], [0, 0.92, 1.4], 0.19, 0.19, 8), WOOD, swing);
  fig.add(turned(loft([[0, 0.2], [0.05, 0.3], [0.3, 0.32], [0.62, 0.2], [0.8, 0.14]], 9), Math.PI / 2).translate(0, 0.92, 1.3), IRON, swing);
  for (const s of [-1, 1]) {
    fig.add(strand([[s * 0.24, 1.04, 1.5], [s * 0.52, 1.14, 1.5], [s * 0.5, 0.9, 1.9]], 0.09, 0.02, 5, 5), 0xc9a04a, swing);
    fig.add(egg(0.05, 0.05, 0.05, 5, 3).translate(s * 0.17, 1.08, 1.82), 0xff7a2a, swing, 1.4);
  }
  return fig;
}

export function stoneThrower(): Figure {
  const fig = new Figure(), arm: Rig = [1.5, 0.15, 0, 0.7];
  for (const s of [-1, 1]) {
    fig.add(plate([[-0.19, 0], [0.19, 0], [0.142, -0.534], [0, -0.681], [-0.142, -0.534]], 0.076).translate(s * 0.411, 1.529, 0.297), 0xb13d31);
    fig.add(jewel(0.087, 0.192).translate(s * 0.411, 1.227, 0.35), BONE);
  }
  for (const s of [-1, 1]) {
    for (const z of [-0.75, 0.8]) wheel(fig, s * 0.7, z, 0.34);
    fig.add(block(0.15, 0.18, 2.2, 0.15).translate(s * 0.52, 0.5, 0), WOOD);
    fig.add(bone([s * 0.52, 0.5, 0.75], [s * 0.45, 1.5, 0.15], 0.09, 0.08, 5), BEAM);
    fig.add(bone([s * 0.52, 0.5, -0.5], [s * 0.45, 1.5, 0.15], 0.09, 0.08, 5), BEAM);
    fig.add(turned(thorn(0.07, 0.5, 5), 1.3).translate(s * 0.52, 0.55, 1.05), BONE);
  }
  fig.add(bone([-0.55, 1.5, 0.15], [0.55, 1.5, 0.15], 0.1, 0.1, 6), IRON);
  fig.add(bone([0, 0.75, 0.75], [0, 2.3, -1], 0.1, 0.07, 6), WOOD, arm);
  fig.add(egg(0.26, 0.24, 0.26, 7, 4).translate(0, 0.72, 0.8), IRON, arm);
  fig.add(egg(0.32, 0.3, 0.32, 7, 4).translate(0, 2.45, -1.1), 0x9a948a, arm);
  fig.add(egg(0.2, 0.22, 0.18, 7, 4).translate(0, 1.72, 0.2), BONE);
  return fig;
}

/** The jar that keeps a lich from dying. */
export function phylactery(): Figure {
  const fig = new Figure();
  for (const s of [-1, 1]) {
    fig.add(leaf(0.124, 0.673).rotateZ(-s * 0.67).translate(s * 0.241, 0.134, 0.17), 0xd8a83a);
    fig.add(jewel(0.047, 0.063).translate(s * 0.059, 1.99, 0.17), 0x362741);
  }
  fig.add(jewel(0.194, 0.35).translate(0, 0.917, 0.51), 0x44345f);
  fig.add(jewel(0.106, 0.198).translate(0, 0.917, 0.555), 0xb8ffff, STILL, 1.35);
  fig.add(loft([[0, 0.55], [0.08, 0.6], [0.24, 0.42], [0.3, 0.3]], 10), 0x4a4060);
  fig.add(loft([[0.28, 0.2], [0.5, 0.44], [0.95, 0.5], [1.3, 0.3], [1.42, 0.2], [1.5, 0.28]], 10), 0x7feaff, STILL, 0.8);
  fig.add(loft([[1.46, 0.3], [1.52, 0.34], [1.62, 0.3], [1.8, 0.05]], 10), 0xd8a83a);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78, x = Math.sin(a), z = Math.cos(a);
    fig.add(strand([[x * 0.44, 0.15, z * 0.44], [x * 0.68, 0.8, z * 0.68], [x * 0.3, 1.5, z * 0.3]], 0.08, 0.04, 5, 6), 0x3a3050);
  }
  fig.add(egg(0.17, 0.19, 0.17, 7, 4).translate(0, 1.98, 0), BONE);
  for (const s of [-1, 1]) fig.add(egg(0.045, 0.05, 0.03, 5, 3).translate(s * 0.07, 2, 0.15), 0x2affff, STILL, 2);
  return fig;
}
