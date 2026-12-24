// Upright giants and the bosses that walk on two legs: cyclops, ogre, treant, pit lord and lich king.
import { mantle, wingInlay } from './mythic-details.ts';
import { TorusGeometry } from 'three';
import type { Group } from 'three';
import { block, cloth, egg, loft, plate, strand } from '../comic/sculpt.ts';
import { jewel, leaf } from '../comic/regalia.ts';
import { ball, blow, box, breathe, chain, gaitOf, horn, Kit, leg, limb, pace, rock, shade, spike, wing } from './creature-kit.ts';
import type { CreatureRig } from './creature-kit.ts';

export interface Build {
  skin: number;
  cloth: number;
  /** Shoulder width. */
  width: number;
  legLength: number;
  torso: number;
  armThick: number;
  /** How far the belly swells out, 0 for lean. */
  belly?: number;
  foot?: number;
  claw?: number;
}

export interface Giant {
  body: Group;
  head: Group;
  rightHand: Group;
  leftHand: Group;
}

/** A heavy two-legged frame whose right arm swings overhead to strike. */
export function giantFrame(kit: Kit, b: Build): Giant {
  const hipY = b.legLength, w = b.width, t = b.torso, fat = b.belly ?? 0;
  const body = kit.joint(kit.root, [0, hipY, 0]);
  const band = shade(b.cloth, 0.48);
  const rim = b.foot ?? 0xc48d53;
  for (const s of [-1, 1]) {
    kit.add(body, plate([[0, 0], [s * 0.49, 0.252], [s * 0.45, 0.065], [0, -0.127]], 0.089).scale(w, t, 1),
      band, [0, 0.672 * t, 0.429 * w + fat * 0.08], [0, s * 0.29, 0]);
    kit.add(body, jewel(0.063, 0.132), rim, [s * 0.257 * w, 0.729 * t, 0.398 * w + fat * 0.08], [0, s * 0.32, -s * 0.44]);
  }
  breathe(kit, body, hipY, 0.2);
  kit.add(body, loft([
    [-t * 0.14, w * 0.3, w * 0.24], [t * 0.08, w * (0.38 + fat * 0.12), w * (0.3 + fat * 0.2), 0, fat * 0.06], [t * 0.36, w * (0.37 + fat * 0.16), w * (0.29 + fat * 0.26), 0, fat * 0.1],
    [t * 0.7, w * 0.56, w * 0.37, 0, 0.03], [t * 0.92, w * 0.5, w * 0.3], [t * 1.06, w * 0.2, w * 0.18],
  ], 11), b.skin);
  kit.add(body, loft([[-0.05, w * 0.36, w * 0.28], [0, w * (0.42 + fat * 0.08), w * (0.34 + fat * 0.14)], [0.12, w * (0.43 + fat * 0.1), w * (0.35 + fat * 0.17)], [0.17, w * 0.38, w * 0.3]], 11), 0x4a2e1c);
  kit.add(body, ball(0.1), 0xe0b03c, [0, 0.07, w * (0.35 + fat * 0.17)]);
  kit.add(body, cloth(w * 0.5, w * 0.42, b.legLength * 0.62, 2, 0.05, -0.05), b.cloth, [0, 0.03, w * (0.33 + fat * 0.12)]);
  kit.add(body, cloth(w * 0.66, w * 0.6, b.legLength * 0.66, 3, 0.05, 0.08), b.cloth, [0, 0.03, -w * 0.3]);
  for (const s of [-1, 1]) leg(kit, body, { at: [s * w * 0.27, 0, 0], length: b.legLength, thick: b.armThick * 1.2, color: b.skin, foot: b.foot, claw: b.claw, phase: s > 0 ? 0 : Math.PI, speed: 5 });

  const arm = (s: 1 | -1): { shoulder: Group; hand: Group } => {
    const shoulder = kit.joint(body, [s * w * 0.58, t * 0.88, 0]), a = b.armThick;
    kit.add(shoulder, egg(a * 1.7, a * 1.5, a * 1.7, 9, 4), b.skin);
    kit.add(shoulder, limb(a * 1.25, a, t * 0.52), b.skin, [0, 0, 0], [Math.PI / 2, 0, s * 0.12]);
    const elbow = kit.joint(shoulder, [s * 0.06, -t * 0.55, 0], [-0.4, 0, 0]);
    for (const i of [0, 1]) {
      const radius = a * (1.36 + i * 0.16);
      kit.add(elbow, loft([[-0.086, radius], [-0.052, radius * 1.11], [0.052, radius * 1.11], [0.086, radius]], 8),
        i ? rim : band, [0, -(0.13 + i * 0.232) * t, 0]);
    }
    kit.add(shoulder, plate([[0, 0.329], [0.272, 0.081], [0.217, -0.159], [0, -0.276], [-0.247, -0.063], [-0.228, 0.144]], 0.154)
      .scale(a * 6.4, a * 6.4, 1), band, [0, 0.02, a * 1.62], [0, 0, -s * 0.39]);
    kit.add(shoulder, jewel(0.102, 0.187), rim, [0, 0.056, a * 1.62 + 0.087], [0, 0, -s * 0.39]);
    // The forearm widens toward the fist: weight at the end of the swing.
    kit.add(elbow, limb(a * 1.02, a * 1.4, t * 0.46), b.skin, [0, 0, 0], [Math.PI / 2, 0, 0]);
    const hand = kit.joint(elbow, [0, -t * 0.55, 0]);
    kit.add(hand, egg(a * 1.55, a * 1.35, a * 1.6, 8, 4), b.skin);
    return { shoulder, hand };
  };
  const right = arm(1), left = arm(-1);
  kit.animate(p => {
    const step = Math.sin(pace(p, b.legLength, 5)) * gaitOf(p), walk = step * 0.42;
    right.shoulder.rotation.x = blow(p, -walk - 0.1, b => -1.75 + b * 1.35);
    left.shoulder.rotation.x = walk + blow(p, 0, b => -0.5 + b * 0.4);
    right.shoulder.rotation.z = 0.16;
    left.shoulder.rotation.z = -0.16;
    body.rotation.y = blow(p, step * 0.09, k => k * 0.42);
  });
  const head = kit.joint(body, [0, t * 1.08, 0.1]);
  head.scale.setScalar(1.22);
  kit.animate(p => { head.rotation.y = Math.sin(p.time * 0.8) * 0.2; });
  return { body, head, rightHand: right.hand, leftHand: left.hand };
}

function club(kit: Kit, hand: Group, length: number, color: number, studs: number): void {
  kit.add(hand, loft([[-0.25, 0.06], [0, 0.075], [length * 0.6, 0.18], [length * 0.92, 0.27], [length, 0.2]], 8), color, [0, 0, 0.05], [Math.PI / 2 - 0.1, 0, 0]);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, z = length * (0.62 + (i % 3) * 0.13);
    kit.add(hand, spike(0.07, 0.24), studs, [Math.sin(a) * 0.17, z * 0.1 + Math.cos(a) * 0.17, z + 0.05], [0, 0, -a]);
  }
}

export function cyclops(color: number, stage = 0): CreatureRig {
  const kit = new Kit(), hide = 0xd09a6a;
  const g = giantFrame(kit, { skin: hide, cloth: 0x8a3f26, width: 1.12, legLength: 0.75, torso: 0.95, armThick: 0.15, belly: 0.7, claw: 0xf0e6cc });
  kit.add(g.body, limb(0.08, 0.08, 1.05), 0x4a2e1c, [-0.42, 0.82, 0.22], [0.82, 0.62, 0]);
  kit.add(g.body, egg(0.3, 0.2, 0.3, 8, 4), 0x6b4a32, [-0.62, 0.92, 0]);
  kit.add(g.body, spike(0.09, 0.34), 0xf0e6cc, [-0.66, 1.04, 0], [0, 0, 0.5]);
  kit.add(g.head, loft([[-0.2, 0.2, 0.2, 0, 0.06], [-0.02, 0.33, 0.32], [0.24, 0.32, 0.31], [0.42, 0.18, 0.18]], 10), hide);
  kit.add(g.head, egg(0.27, 0.12, 0.2, 9, 4), shade(hide, 0.82), [0, -0.08, 0.16]);
  kit.add(g.head, ball(0.17, 1), 0xfffbe6, [0, 0.2, 0.24], [0, 0, 0], 0.5);
  kit.add(g.head, ball(0.09), 0xe8762c, [0, 0.19, 0.38], [0, 0, 0], 0.6);
  kit.add(g.head, ball(0.045), 0x17101c, [0, 0.19, 0.46]);
  kit.add(g.head, block(0.46, 0.09, 0.16, 0.4), shade(hide, 0.6), [0, 0.37, 0.26], [0.2, 0, 0]);
  kit.add(g.head, horn([[0, 0.4, 0.12], [0, 0.66, 0.22], [0, 0.84, 0.14]], 0.1), 0xf0e6cc);
  for (const s of [-1, 1]) {
    kit.add(g.head, spike(0.035, 0.15), 0xfff3da, [s * 0.12, -0.08, 0.33], [-0.1, 0, 0]);
    kit.add(g.head, plate([[0, -0.08], [s * 0.26, 0.1], [0, 0.1]], 0.07), hide, [s * 0.3, 0.1, 0]);
    kit.add(g.body, spike(0.01, 0.01), color);
  }
  club(kit, g.rightHand, 1.45, 0x7a4e2a, 0xb9c2d0);
  mantle(kit, g.body, stage, [0.59, 0.91, 0.04], 0xffc264, 0x4a2833, 0xff6022);
  if (stage === 2) for (const s of [-1, 1]) {
    kit.add(g.head, horn([[s * 0.21, 0.26, 0], [s * 0.46, 0.53, -0.04], [s * 0.52, 0.88, 0.17]], 0.108), 0xffda96);
    kit.add(g.head, leaf(0.104, 0.48), 0x592330, [s * 0.11, 0.31, 0.28], [-0.3, 0, -s * 0.94]);
  }
  return kit.finish(stage === 2 ? 2.94 : 2.45);
}

export function ogre(color: number): CreatureRig {
  const kit = new Kit(), hide = 0x9a7f6a;
  const g = giantFrame(kit, { skin: hide, cloth: 0x6a3a34, width: 1.25, legLength: 0.68, torso: 0.98, armThick: 0.17, belly: 1, claw: 0xf0e6cc });
  // Riveted iron over the belly and one shoulder.
  kit.add(g.body, plate([[-0.42, 0.34], [0.42, 0.34], [0.46, -0.1], [0, -0.36], [-0.46, -0.1]], 0.12, 0.16), 0x6d7383, [0, 0.46, 0.5]);
  for (const [x, y] of [[-0.3, 0.7], [0.3, 0.7], [-0.32, 0.42], [0.32, 0.42]] as const) kit.add(g.body, ball(0.05), 0xc9ced8, [x, y, 0.6]);
  kit.add(g.body, egg(0.36, 0.24, 0.36, 9, 4), 0x6d7383, [0.74, 0.92, 0]);
  for (const a of [-0.3, 0.3]) kit.add(g.body, spike(0.08, 0.34), 0xf0e6cc, [0.78 + a * 0.3, 1.08, a * 0.6], [a, 0, -0.5]);
  kit.add(g.head, loft([[-0.18, 0.22, 0.2, 0, 0.08], [0, 0.31, 0.3, 0, 0.03], [0.2, 0.27, 0.27], [0.36, 0.13, 0.13]], 10), hide);
  kit.add(g.head, egg(0.29, 0.13, 0.22, 9, 4), shade(hide, 0.78), [0, -0.08, 0.16]);
  kit.add(g.head, block(0.42, 0.09, 0.12, 0.4), shade(hide, 0.6), [0, 0.2, 0.24]);
  for (const s of [-1, 1]) {
    kit.add(g.head, ball(0.045), 0xffb03a, [s * 0.12, 0.11, 0.29], [0, 0, 0], 2);
    kit.add(g.head, horn([[s * 0.16, -0.08, 0.32], [s * 0.22, 0.02, 0.42], [s * 0.2, 0.2, 0.4]], 0.055), 0xfff3da);
  }
  kit.add(g.head, strand([[0, 0.34, 0], [0, 0.56, -0.1], [0, 0.44, -0.36]], 0.1, 0.02, 6, 5), 0x2b2028);
  // A battering ram carried in both hands is what marks the wall-breaker.
  kit.add(g.rightHand, limb(0.24, 0.24, 1.9, 9), 0x7a4e2a, [-0.5, 0, -0.55]);
  for (const z of [-0.2, 0.7]) kit.add(g.rightHand, loft([[-0.06, 0.25], [-0.04, 0.29], [0.04, 0.29], [0.06, 0.25]], 10), 0x5d6373, [-0.5, 0, z], [Math.PI / 2, 0, 0]);
  kit.add(g.rightHand, loft([[0, 0.27], [0.12, 0.32], [0.34, 0.22], [0.62, 0.03]], 9), 0xaab2c0, [-0.5, 0, 1.3], [Math.PI / 2, 0, 0]);
  kit.add(g.rightHand, box(0.02, 0.02, 0.02), color);
  mantle(kit, g.body, 1, [0.68, 0.92, 0.04], 0x865145, 0x392e39, 0xff8e34);
  return kit.finish(2.3);
}

/** An ancient tree that has pulled up its roots: bark limbs, a crown of leaves, glowing eyes. */
export function treant(color: number, kind: 'ancient' | 'god' | 'ent' = 'ancient', stage = kind === 'god' ? 2 : 1): CreatureRig {
  const kit = new Kit(), bark = 0x7a5232, moss = 0x8ab04a;
  const g = giantFrame(kit, { skin: bark, cloth: moss, width: 1.05, legLength: 0.72, torso: 1.1, armThick: 0.16 });
  const heart = kind === 'god' ? 0xffde66 : kind === 'ent' ? 0xff9142 : 0x92ffad;
  kit.add(g.body, jewel(0.195, 0.313), 0x543427, [0, 0.612, 0.471]);
  kit.add(g.body, jewel(0.126, 0.229), heart, [0, 0.612, 0.511], [0, 0, 0], 1.06);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) kit.add(g.body, leaf(0.145, 0.517), i === 1 ? moss : 0x3c7236, [s * 0.46, 1.038, 0.274], [-0.32, 0, -s * (0.44 + 0.492 * i)]);
    if (kind === 'god') kit.add(g.head, horn([[s * 0.288, 0.367, 0.225], [s * 0.8, 0.686, 0.476], [s * 0.9, 1.44, 0.338]], 0.119), heart);
  }
  kit.add(g.head, loft([[-0.25, 0.3, 0.26], [0, 0.32, 0.3], [0.3, 0.27, 0.25], [0.6, 0.34, 0.32], [0.68, 0.2, 0.2]], 9), bark);
  // A face carved into the trunk: heavy brows, a root nose and a beard of moss.
  kit.add(g.head, strand([[0, 0.24, 0.28], [0, 0.08, 0.42], [0, 0, 0.3]], 0.08, 0.06, 6, 4), shade(bark, 0.8));
  for (let i = -2; i <= 2; i++) kit.add(g.head, strand([[i * 0.09, -0.04, 0.28], [i * 0.12, -0.24, 0.36], [i * 0.08, -0.52 + Math.abs(i) * 0.09, 0.32]], 0.08, 0.015, 5, 4), i % 2 ? moss : 0x6f9a3a);
  for (const s of [-1, 1]) {
    kit.add(g.head, ball(0.075), 0xe2ff6a, [s * 0.14, 0.2, 0.27], [0, 0, 0], 2);
    kit.add(g.head, limb(0.07, 0.04, 0.26), shade(bark, 0.6), [s * 0.04, 0.29, 0.31], [0.25, s * 1.3, 0]);
    kit.add(g.body, strand([[s * 0.5, 1, -0.1], [s * 0.8, 1.35, -0.15], [s * 0.9, 1.75, 0]], 0.1, 0.02, 5, 5), bark);
    kit.add(g.body, rock(0.24), 0x6fb04a, [s * 0.9, 1.72, 0]);
  }
  const crown: Array<[number, number, number, number]> = [[0, 1.05, 0, 0.66], [-0.55, 0.78, 0.12, 0.46], [0.55, 0.82, -0.08, 0.48], [0, 0.74, -0.5, 0.46], [0.18, 0.86, 0.44, 0.4], [-0.3, 1.32, -0.12, 0.36]];
  const tones = kind === 'ent' ? [0xbb5528, 0xc4482b, 0xf59825, 0xa74326, 0xffbe41, 0xf0862b]
    : kind === 'god' ? [0x328951, 0x16674c, 0x45b06c, 0x145847, 0x53c795, 0x94ea8a]
    : [0x5fa83c, 0x4a8a34, 0x76bc48, 0x3f7a30, 0x86c850, 0x9ad65a];
  const leaves = crown.map(([x, y, z, r], i) => kit.addMoving(g.head, egg(r, r * 0.82, r, 8, 4), tones[i], [x, y, z]));
  kit.animate(p => leaves.forEach((m, i) => { m.rotation.z = Math.sin(p.time * 1.3 + i) * 0.08; }));
  for (const [x, y, z] of [[0.3, 1.35, 0.4], [-0.6, 0.95, 0.4], [0.62, 0.7, 0.34]] as const) kit.add(g.head, ball(0.08), 0xff6a5a, [x, y, z]);
  for (const hand of [g.rightHand, g.leftHand]) for (let i = 0; i < 4; i++) kit.add(hand, strand([[0, 0, 0], [(i - 1.5) * 0.16, -0.18, 0.12], [(i - 1.5) * 0.2, -0.46, 0.3]], 0.075, 0.018, 5, 4), bark);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    kit.add(kit.root, strand([[Math.sin(a) * 0.3, 0.1, Math.cos(a) * 0.3], [Math.sin(a + 0.2) * 0.62, 0.12, Math.cos(a + 0.2) * 0.62], [Math.sin(a) * 0.9, 0.02, Math.cos(a) * 0.9]], 0.09, 0.02, 5, 4), shade(bark, 0.8));
  }
  kit.add(g.head, ball(0.01), color);
  if (stage) for (const s of [-1, 1]) {
    kit.add(g.head, horn([[s * 0.19, 0.38, 0.1], [s * 0.68, 0.6, 0.33], [s * 0.91, 1.14, 0.24]], 0.108), 0x65371e);
    for (let i = 0; i < 2 + stage; i++) {
      const x = s * (0.5 + 0.108 * i), y = 0.56 + 0.128 * i;
      kit.add(g.head, leaf(0.148, 0.54), i % 2 ? 0x97ce36 : 0x197440, [x, y, 0.36], [0, 0, -s * (1.31 - 0.24 * i)]);
      kit.add(g.head, jewel(0.052, 0.111), heart, [x, y, 0.401], [0, 0, -s * 0.5], 1.16);
    }
    if (stage === 2) {
      kit.add(g.head, horn([[s * 0.3, 0.34, 0.21], [s * 0.58, 0.95, 0.63], [s * 0.31, 1.52, 0.38]], 0.073), 0xffd065);
      for (let i = 0; i < 3; i++) kit.add(g.body, leaf(0.127, 0.62), heart, [s * 0.53, 1.02, 0.33], [0, 0, -s * (0.32 + i * 0.52)], 0.63);
    }
  }
  return kit.finish(stage === 2 ? 3.78 : 3.1);
}

/** The demon lord: horns, bat wings, a tail and a burning greatsword. */
export function pitLord(color: number): CreatureRig {
  const kit = new Kit(), hide = 0x5a3448, dark = 0x3a1420, fire = 0xff3450, black = 0x241a28, gold = 0xe0a030;
  const g = giantFrame(kit, { skin: hide, cloth: dark, width: 1.25, legLength: 0.86, torso: 1.02, armThick: 0.165, foot: black, claw: 0x4a3a48 });
  kit.add(g.head, loft([[-0.2, 0.16, 0.17, 0, 0.1], [-0.04, 0.24, 0.25, 0, 0.05], [0.2, 0.25, 0.25], [0.38, 0.13, 0.14]], 10), hide);
  kit.add(g.head, block(0.36, 0.08, 0.12, 0.4), dark, [0, 0.21, 0.22]);
  // A crown of small horns between the two great ones.
  for (const x of [-0.1, 0, 0.1]) kit.add(g.head, spike(0.045, 0.26), black, [x, 0.34, 0.08], [-0.2, 0, x * -2]);
  kit.add(g.head, strand([[0, -0.16, 0.24], [0, -0.32, 0.28], [0, -0.46, 0.2]], 0.09, 0.015, 5, 4), black);
  for (const s of [-1, 1] as const) {
    kit.add(g.head, horn([[s * 0.18, 0.24, 0], [s * 0.52, 0.34, -0.06], [s * 0.66, 0.68, 0.06], [s * 0.5, 0.96, 0.24]], 0.135), black);
    kit.add(g.head, loft([[-0.02, 0.1], [0, 0.13], [0.06, 0.13], [0.08, 0.1]], 8), gold, [s * 0.38, 0.29, -0.03], [0, 0, s * -1.2]);
    kit.add(g.head, ball(0.06), 0xffe04a, [s * 0.11, 0.12, 0.25], [0, 0, 0], 2.4);
    kit.add(g.head, spike(0.03, 0.14), 0xfff3da, [s * 0.09, -0.06, 0.28]);
    wing(kit, g.body, { at: [s * 0.3, 0.88, -0.28], side: s, span: 3, chord: 1.7, bone: black, membrane: 0x7a1c24, rest: 0.6, speed: 3.6, detail: wingInlay(kit, 2, s, 3, black, 0xff5a1a) });
    kit.add(g.body, egg(0.32, 0.2, 0.32, 9, 4), black, [s * 0.74, 1, 0], [0, 0, s * -0.3]);
    kit.add(g.body, egg(0.35, 0.06, 0.35, 9, 3), gold, [s * 0.77, 0.9, 0], [0, 0, s * -0.35]);
    for (const [x, a] of [[0.7, -0.3], [0.86, -0.8]] as const) kit.add(g.body, spike(0.09, 0.42), black, [s * x, 1.1, 0], [0, 0, s * a]);
    kit.add(g.body, strand([[s * 0.1, 0.72, 0.44], [s * 0.26, 0.56, 0.42], [s * 0.18, 0.34, 0.36]], 0.035, 0.012, 4, 4), fire, [0, 0, 0], [0, 0, 0], 1.8);
  }
  kit.add(g.body, ball(0.15), fire, [0, 0.76, 0.42], [0, 0, 0], 2);
  // Molten seams across chest, back and shoulders, and a mane of black spines.
  for (const s of [-1, 1] as const) for (const line of [
    [[s * 0.14, 0.82, 0.44], [s * 0.36, 0.96, 0.36], [s * 0.56, 0.9, 0.24]], [[s * 0.1, 0.7, 0.44], [s * 0.3, 0.74, 0.42], [s * 0.42, 0.62, 0.36]],
    [[s * 0.08, 0.98, -0.36], [s * 0.26, 0.74, -0.42], [s * 0.12, 0.44, -0.38]], [[s * 0.26, 0.74, -0.42], [s * 0.46, 0.8, -0.3], [s * 0.56, 0.62, -0.18]],
  ] as Array<Array<[number, number, number]>>) kit.add(g.body, strand(line, 0.045, 0.012, 4, 5), fire, [0, 0, 0], [0, 0, 0], 1.8);
  for (let i = 0; i < 6; i++) kit.add(g.body, spike(0.1, 0.62 - i * 0.06), i % 2 ? black : 0x8a2a3a, [((i % 2) - 0.5) * 0.24, 1.02 - i * 0.14, -0.34], [-1, 0, ((i % 2) - 0.5) * -0.6]);
  mantle(kit, g.body, 2, [0.74, 1.04, 0.09], gold, black, fire);
  for (let i = 0; i < 4; i++) kit.add(g.rightHand, jewel(0.076, 0.16), 0xffb444, [0, 0.106, 0.51 + i * 0.39], [Math.PI / 2, 0, 0], 1.3);
  // The sword: black steel with a burning edge.
  const swordShape = (w: number, l: number): Array<[number, number]> => [[-w * 0.5, 0], [w * 0.5, 0], [w * 0.85, l * 0.28], [w * 0.55, l * 0.5], [w, l * 0.78], [0, l], [-w * 0.7, l * 0.7], [-w * 0.45, l * 0.4]];
  kit.add(g.rightHand, plate(swordShape(0.34, 2.5), 0.08), fire, [0, 0.02, 0.15], [Math.PI / 2, 0, 0], 1.6);
  kit.add(g.rightHand, plate(swordShape(0.2, 2.2), 0.14), black, [0, 0.02, 0.15], [Math.PI / 2, 0, 0]);
  kit.add(g.rightHand, horn([[0, 0, 0.16], [0.34, 0, 0.2], [0.5, 0, 0.44]], 0.08), gold);
  kit.add(g.rightHand, horn([[0, 0, 0.16], [-0.34, 0, 0.2], [-0.5, 0, 0.44]], 0.08), gold);
  kit.add(g.rightHand, limb(0.06, 0.05, 0.5), black, [0, 0, -0.3]);
  const tail = chain(kit, g.body, { at: [0, 0.05, -0.34], aim: [-0.5, Math.PI], segments: 5, length: 1.7, r0: 0.2, r1: 0.06, color: hide, curl: 0.22, sway: 0.3, spikes: black });
  kit.add(tail.tip, plate([[-0.2, 0], [0, -0.06], [0.2, 0], [0, 0.42]], 0.12), black, [0, 0, 0], [Math.PI / 2, 0, 0]);
  kit.add(tail.tip, ball(0.01), color);
  return kit.finish(3.38);
}

/** The lich king hovers: a crowned skull over tattered robes, with a staff that holds a cold flame. */
export function lichKing(color: number): CreatureRig {
  const kit = new Kit(), bone = 0xf0e8d0, cold = color, robe = 0x4a2f7a, inner = 0x241a40, gold = 0xe6b93f;
  const body = kit.joint(kit.root, [0, 0.4, 0]);
  kit.animate(p => {
    body.position.y = 0.4 + Math.sin(p.time * 1.6) * 0.12;
    body.rotation.x = p.moving ? 0.18 : 0.04;
  });
  kit.add(body, loft([[0.1, 0.42, 0.4], [0.5, 0.36, 0.33], [0.95, 0.25, 0.22], [1.3, 0.36, 0.26], [1.52, 0.24, 0.2], [1.58, 0.12, 0.12]], 11), robe);
  // The hem is torn into long tongues that drift.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    const rag = kit.joint(body, [x * 0.34, 0.45, z * 0.32]);
    kit.add(rag, strand([[0, 0, 0], [x * 0.16, -0.3, z * 0.16], [x * 0.2, -0.62 - (i % 3) * 0.12, z * 0.2 - 0.1]], 0.19, 0.02, 6, 5, 0.6), i % 2 ? robe : inner);
    kit.animate(p => { rag.rotation.x = Math.sin(p.time * 2.2 + i) * 0.12 + (p.moving ? 0.25 : 0); });
  }
  kit.add(body, cloth(0.24, 0.32, 1.15, 1, 0.03, -0.24), cold, [0, 1.12, 0.27], [0, 0, 0], 0.55);
  const mantle = kit.joint(body, [0, 1.52, -0.22]);
  for (const s of [-1, 1]) {
    kit.add(body, leaf(0.16, 0.737), 0x3d4271, [s * 0.204, 1.329, 0.114], [-0.358, 0, -s * 0.697]);
    kit.add(body, leaf(0.075, 0.522), cold, [s * 0.245, 1.35, 0.176], [-0.31, 0, -s * 0.695], 0.83);
  }
  kit.add(body, jewel(0.161, 0.284), 0xd3b067, [0, 1.018, 0.301]);
  kit.add(body, jewel(0.092, 0.172), cold, [0, 1.018, 0.353], [0, 0, 0], 1.3);
  kit.add(mantle, cloth(0.8, 1.5, 1.75, 4, 0.08, 0.5), inner);
  kit.animate(p => { mantle.rotation.x = 0.05 + Math.sin(p.time * 1.9) * 0.06 + (p.moving ? 0.25 : 0); });
  // A broken eclipse behind the skull, carried by the fluttering mantle.
  kit.add(mantle, new TorusGeometry(0.81, 0.047, 6, 32), gold, [0, 0.32, -0.3]);
  for (let i = -4; i <= 4; i++) {
    const a = i * Math.PI / 6;
    kit.add(mantle, jewel(0.133, i % 2 ? 0.23 : 0.34), inner, [0.84 * Math.sin(a), 0.32 + 0.84 * Math.cos(a), -0.26], [0, 0, -a]);
    kit.add(mantle, jewel(0.07, i % 2 ? 0.15 : 0.234), cold, [0.84 * Math.sin(a), 0.32 + 0.84 * Math.cos(a), -0.21], [0, 0, -a], 1.3);
  }
  // A high collar frames the skull.
  kit.add(body, plate([[-0.34, 0], [0.34, 0], [0.62, 0.62], [0.26, 0.4], [0, 0.62], [-0.26, 0.4], [-0.62, 0.62]], 0.08), robe, [0, 1.46, -0.2], [-0.25, 0, 0]);
  for (const s of [-1, 1]) {
    kit.add(body, egg(0.27, 0.18, 0.27, 9, 4), gold, [s * 0.46, 1.46, 0], [0, 0, s * -0.3]);
    for (const [x, a, l] of [[0.44, -0.2, 0.5], [0.58, -0.75, 0.44]] as const) kit.add(body, spike(0.075, l), bone, [s * x, 1.54, 0], [0, 0, s * a]);
  }
  kit.add(body, ball(0.1), cold, [0, 1.36, 0.28], [0, 0, 0], 2);
  const head = kit.joint(body, [0, 1.74, 0.06]);
  head.scale.setScalar(1.3);
  kit.add(head, loft([[-0.06, 0.13, 0.13, 0, 0.04], [0.03, 0.21, 0.21], [0.16, 0.22, 0.225, 0, -0.02], [0.27, 0.12, 0.13, 0, -0.02]], 9), bone);
  const jaw = kit.joint(head, [0, -0.06, 0.04]);
  kit.add(jaw, loft([[-0.13, 0.08, 0.06, 0, 0.08], [-0.07, 0.115, 0.1, 0, 0.07], [-0.01, 0.1, 0.09, 0, 0.05]], 8), bone);
  for (const s of [-1, 1]) {
    kit.add(head, ball(0.065), 0x17101c, [s * 0.085, 0.08, 0.17]);
    kit.add(head, ball(0.036), cold, [s * 0.085, 0.08, 0.215], [0, 0, 0], 2.8);
  }
  kit.add(head, loft([[0, 0.2], [0.02, 0.235], [0.09, 0.245], [0.11, 0.22]], 10), gold, [0, 0.16, -0.01]);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    kit.add(head, spike(0.055, i === 0 ? 0.42 : 0.3), gold, [Math.sin(a) * 0.21, 0.25, Math.cos(a) * 0.21 - 0.01], [Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15]);
  }
  kit.add(head, ball(0.05), cold, [0, 0.24, 0.24], [0, 0, 0], 2);

  const arm = kit.joint(body, [0.44, 1.38, 0.05]);
  kit.add(arm, loft([[0, 0.09], [0.1, 0.13], [0.55, 0.25], [0.6, 0.2]], 8), robe, [0, 0, 0], [Math.PI / 2 + 0.35, 0, 0]);
  kit.add(arm, limb(0.05, 0.05, 0.28), bone, [0, -0.2, 0.52], [0.35, 0, 0]);
  const staff = kit.joint(arm, [0, -0.28, 0.76]);
  kit.add(staff, ball(0.09), bone);
  kit.add(staff, limb(0.05, 0.05, 2.5, 6), 0x2a2438, [0, -1, 0], [-Math.PI / 2, 0, 0]);
  const flame = kit.addMoving(staff, loft([[-0.24, 0.03], [-0.08, 0.2], [0.1, 0.16, 0.16, 0.04], [0.3, 0.07, 0.07, -0.04], [0.5, 0.01, 0.01, 0.03]], 8), cold, [0, 1.75, 0], [0, 0, 0], 2.4);
  for (let i = 0; i < 4; i++) kit.add(staff, horn([[0, 1.42, 0], [0.26, 1.56, 0], [0.16, 1.92, 0]], 0.055), gold, [0, 0, 0], [0, (i / 4) * Math.PI * 2, 0]);
  const other = kit.joint(body, [-0.44, 1.38, 0.05]);
  kit.add(other, loft([[0, 0.09], [0.1, 0.13], [0.55, 0.25], [0.6, 0.2]], 8), robe, [0, 0, 0], [Math.PI / 2 + 0.2, 0, 0]);
  for (let i = -1; i <= 1; i++) kit.add(other, horn([[i * 0.07, -0.12, 0.56], [i * 0.14, -0.08, 0.76], [i * 0.14, -0.2, 0.9]], 0.04), bone);
  kit.add(other, ball(0.13), cold, [0, 0.12, 0.84], [0, 0, 0], 2);
  kit.animate(p => {
    arm.rotation.x = blow(p, Math.sin(p.time * 1.2) * 0.06, b => -0.7 + b * 0.55);
    other.rotation.x = blow(p, -0.2 + Math.sin(p.time * 1.4) * 0.08, () => -0.9);
    flame.scale.setScalar(1 + Math.sin(p.time * 9) * 0.1 + blow(p, 0, () => 0.5));
    flame.rotation.y = p.time * 2;
    jaw.rotation.x = blow(p, 0.04, () => 0.35);
    head.rotation.y = Math.sin(p.time * 0.7) * 0.25;
  });
  return kit.finish(3.38);
}
