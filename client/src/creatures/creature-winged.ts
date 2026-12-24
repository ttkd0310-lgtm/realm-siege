// Feathered fliers: the phoenix, the thunderbird and the six-winged seraph.
import { TorusGeometry } from 'three';
import { block, cloth, egg, loft, plate, strand } from '../comic/sculpt.ts';
import { ball, blow, breathe, chain, feather, horn, hull, Kit, limb, rock, shade, wing } from './creature-kit.ts';
import type { CreatureRig } from './creature-kit.ts';
import { runes, scaleRows, SIDES } from './creature-details.ts';

interface BirdLook {
  body: number;
  chest: number;
  wing: number;
  accent: number;
  glow: number;
  tailLength: number;
  tailGlow: number;
  crest: number;
  /** The storm bird: a collar of thunderclouds, broad short wings, a crest of lightning and a fan of a tail. */
  storm?: boolean;
}

const BOLT: Array<[number, number]> = [[-0.02, 0], [0.16, 0], [0.06, 0.2], [0.2, 0.2], [-0.1, 0.62], [0, 0.3], [-0.14, 0.3]];

function bird(look: BirdLook): CreatureRig {
  const kit = new Kit(), soft = look.glow * 0.35;
  const body = kit.joint(kit.root, [0, 1, 0]);
  breathe(kit, body, 1, 0.3);
  kit.add(body, hull([[-0.75, 0.12, 0.1, 0.03], [-0.45, 0.28, 0.25], [0, 0.4, 0.4, -0.02], [0.35, 0.38, 0.42, 0.02], [0.6, 0.2, 0.24, 0.12]], 10), look.body, [0, 0, 0], [0, 0, 0], soft);
  for (let i = 0; i < 6; i++) kit.add(body, feather(0.3, 0.5), i % 2 ? look.chest : shade(look.chest, 0.85), [(i % 3 - 1) * 0.18, -0.24 + (i > 2 ? -0.1 : 0.02), 0.5 - (i > 2 ? 0.25 : 0)], [-0.25, 0, 0], soft);

  // Small feathers laid like tiles over the back and flanks.
  scaleRows(kit, body, [[0.42, 0.34, 0.38], [0.22, 0.4, 0.42], [0.02, 0.4, 0.4], [-0.18, 0.36, 0.35], [-0.38, 0.31, 0.29], [-0.56, 0.23, 0.21]], [0, 0.55, 1.1, 1.6], 0.24, 0.32, look.body, -1, soft);
  const neck = chain(kit, body, { at: [0, 0.16, 0.46], aim: [0.8, 0], segments: 2, length: 0.6, r0: 0.25, r1: 0.19, color: look.body, curl: -0.35, sway: 0.08, speed: 1.6 });
  const head = kit.joint(neck.tip, [0, 0, 0], [0.2, 0, 0]);
  kit.add(head, rock(0.28), look.body, [0, 0.05, 0.1], [0, 0, 0], soft);
  kit.add(head, horn([[0, 0.07, 0.28], [0, 0.08, 0.54], [0, -0.12, 0.7]], 0.14), 0xffd04a);
  kit.add(head, limb(0.07, 0.03, 0.22), 0xc9862a, [0, -0.07, 0.26]);
  for (let i = 0; i < 8; i++) { const a = i * 0.785; kit.add(neck.joints[1], feather(0.17, 0.32), i % 2 ? look.chest : look.accent, [Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.18], [Math.cos(a) * 0.4, Math.sin(a) * -0.4, -a], soft); }
  if (look.storm) {
    // A heavy raptor's bill and three bolts for a crest.
    kit.add(head, horn([[0, 0.08, 0.26], [0, 0.12, 0.72], [0, -0.26, 0.86]], 0.19), 0xffc23a);
    for (const [a, k] of [[0, 1.35], [0.55, 1], [-0.55, 1]] as const) kit.add(head, plate(BOLT.map(([x, y]) => [x * k * 1.2, y * k * 1.5] as [number, number]), 0.09), look.crest, [a * 0.24, 0.2, -0.06], [-0.7, Math.PI / 2, a * 0.6], look.tailGlow);
    for (let i = 0; i < 9; i++) { const a = i * 0.698, k = 0.2 + (i % 3) * 0.035; kit.add(neck.joints[0], egg(k * 1.2, k, k, 7, 4), i % 2 ? 0x5a6484 : 0x7c88ac, [Math.sin(a) * 0.33, Math.cos(a) * 0.3, 0.1 + (i % 2) * 0.1]); }
    for (const s of SIDES) kit.add(neck.joints[0], plate(BOLT, 0.07), look.accent, [s * 0.4, -0.2, 0.22], [0, s * 0.5, Math.PI - s * 0.3], look.tailGlow);
  } else for (let i = 0; i < 4; i++) kit.add(head, horn([[0, 0.24, 0.14 - i * 0.08], [0, 0.5 + i * 0.04, -0.02 - i * 0.14], [0, 0.62 + i * 0.02, -0.3 - i * 0.16]], 0.075), look.crest, [0, 0, 0], [0, 0, 0], look.glow);
  for (const s of [-1, 1]) {
    kit.add(head, ball(0.055), 0xffffff, [s * 0.2, 0.12, 0.24], [0, 0, 0], 1.6);
    kit.add(head, limb(0.05, 0.02, 0.24), shade(look.body, 0.5), [s * 0.2, 0.21, 0.12], [0.3, s * -0.3, 0]);
  }
  kit.animate(p => { head.rotation.x = blow(p, 0.2 + Math.sin(p.time * 1.1) * 0.08, b => -0.1 + b * 0.55); });

  for (const s of [-1, 1] as const) {
    wing(kit, body, { at: [s * 0.28, 0.22, 0.22], side: s, span: look.storm ? 2.9 : 3.4, chord: look.storm ? 1.95 : 1.25, bone: look.body, membrane: look.wing, feathers: true, glow: look.glow, rest: 0.3, speed: 5 });
    // Talons hang below the body and reach forward to strike.
    const hip = kit.joint(body, [s * 0.18, -0.28, -0.05]);
    kit.add(hip, egg(0.13, 0.2, 0.15, 7, 3), look.body, [0, -0.04, 0]);
    for (const t of [-0.8, 0, 0.8]) kit.add(hip, plate([[-0.07, 0.05], [0.07, 0.05], [0, -0.24]], 0.05, 0.02), look.chest, [Math.sin(t) * 0.12, -0.12, Math.cos(t) * 0.12], [-0.2, t, 0]);
    kit.add(hip, limb(0.075, 0.055, 0.45), 0xe0a52a, [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (const t of [-0.5, 0, 0.5]) kit.add(hip, horn([[0, -0.45, 0], [Math.sin(t) * 0.2, -0.46, 0.18], [Math.sin(t) * 0.24, -0.6, 0.26]], 0.05), 0x3a2a34);
    kit.animate(p => { hip.rotation.x = blow(p, p.airborne ? 0.9 : 0, b => -0.2 - b * 0.9); });
  }
  if (look.storm) for (let i = -3; i <= 3; i++) {
    const blade = kit.joint(body, [i * 0.06, 0.02, -0.6], [0, i * -0.24, 0]), long = look.tailLength * (1 - Math.abs(i) * 0.07);
    kit.add(blade, feather(0.42, long), i % 2 ? look.chest : look.wing);
    kit.add(blade, plate(BOLT.map(([x, y]) => [x * 0.8, y * 0.9] as [number, number]), 0.09), look.accent, [0, 0.03, -long * 0.82], [-Math.PI / 2, 0, 0], look.tailGlow);
    kit.animate(p => { blade.rotation.y = i * -(0.2 + blow(p, p.airborne ? 0.06 : 0, () => 0.12)); blade.rotation.x = 0.1 + Math.sin(p.time * 2 + i) * 0.06; });
  }
  else for (let i = -2; i <= 2; i++) {
    const long = look.tailLength * (1 - Math.abs(i) * 0.16);
    const tail = chain(kit, body, { at: [i * 0.07, 0.03, -0.62], aim: [-0.12, Math.PI + i * 0.24], segments: 4, length: long, r0: 0.09, r1: 0.05, color: look.wing, curl: 0.07, sway: 0.2, speed: 2.4, phase: i });
    for (const j of tail.joints.slice(0, -1)) for (const s of [-1, 1]) kit.add(j, feather(0.2, long * 0.36), look.wing, [s * 0.05, 0, 0.02], [0, Math.PI + s * 0.35, 0], look.tailGlow * 0.4);
    kit.add(tail.tip, plate([[-0.05, 0], [0.05, 0], [0.18, 0.24], [0.08, 0.4], [0, 0.66], [-0.12, 0.42], [-0.17, 0.22]], 0.1), look.accent, [0, 0, 0], [Math.PI / 2, 0, 0], look.tailGlow);
  }
  return kit.finish(2.1);
}

export const phoenix = (color: number): CreatureRig =>
  bird({ body: 0xf0561f, chest: 0xffc83a, wing: color, accent: 0xffe45a, glow: 0.4, tailLength: 2.4, tailGlow: 1.1, crest: 0xffdc4a });

export const thunderbird = (color: number): CreatureRig =>
  bird({ body: 0x2f55c4, chest: 0xf4f0e0, wing: color, accent: 0xffee4a, glow: 0.06, tailLength: 1.4, tailGlow: 1.4, crest: 0xffee4a, storm: true });

/** A radiant angel: an armoured figure carried by three pairs of wings, with a halo and a burning sword. */
export function seraph(color: number): CreatureRig {
  const kit = new Kit(), gold = 0xf2c23e, white = 0xffffff, cream = 0xf8efd8, blue = 0x3f6fd8;
  const body = kit.joint(kit.root, [0, 0.2, 0]);
  breathe(kit, body, 0.2, 0.25);
  kit.add(body, loft([[-0.05, 0.36, 0.3, 0, -0.14], [0.1, 0.46, 0.4, 0, -0.1], [0.6, 0.3, 0.27, 0, -0.03], [1, 0.21, 0.19], [1.1, 0.18, 0.16]], 11), cream);
  kit.add(body, cloth(0.24, 0.34, 1.05, 1, 0.03, -0.12), blue, [0, 1.04, 0.2]);
  kit.add(body, loft([[-0.08, 0.38, 0.32, 0, -0.14], [-0.04, 0.44, 0.38, 0, -0.13], [0.06, 0.48, 0.42, 0, -0.11], [0.1, 0.42, 0.36, 0, -0.1]], 11), gold);
  kit.add(body, loft([[0.98, 0.23, 0.2], [1.06, 0.26, 0.22], [1.3, 0.35, 0.26, 0, 0.02], [1.5, 0.3, 0.2], [1.58, 0.13, 0.12]], 10), gold);
  kit.add(body, plate([[-0.13, 0.13], [0, 0.18], [0.13, 0.13], [0.1, -0.08], [0, -0.17], [-0.1, -0.08]], 0.09, 0.05), blue, [0, 1.34, 0.25], [0, 0, 0], 0.4);
  // Folds in the gown, a girdle with a gem, stars on the stole and lames on the shoulders.
  for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.314; if (Math.cos(a) < 0.85) kit.add(body, strand([[Math.sin(a) * 0.2, 1, Math.cos(a) * 0.18], [Math.sin(a) * 0.31, 0.56, Math.cos(a) * 0.28 - 0.03], [Math.sin(a) * 0.46, 0.1, Math.cos(a) * 0.4 - 0.1]], 0.03, 0.045, 4, 4), i % 2 ? 0xe0d2ae : white); }
  kit.add(body, loft([[0.94, 0.22, 0.2], [0.96, 0.25, 0.23], [1.04, 0.25, 0.23], [1.06, 0.22, 0.2]], 10), 0x8a6a2a);
  runes(kit, body, [[[0, 1, 0.24], 0.12]], 0x8ae8ff, 1.2);
  runes(kit, body, [[[0, 0.72, 0.29], 0.1], [[0, 0.5, 0.33], 0.1], [[0, 0.28, 0.38], 0.1]], 0xffe88a, 0.8);
  for (const s of SIDES) { kit.add(body, egg(0.23, 0.07, 0.23, 9, 3), white, [s * 0.42, 1.45, 0], [0, 0, s * -0.45]); kit.add(body, plate([[-0.03, 0], [0.03, 0], [0, 0.24]], 0.05), gold, [s * 0.1, 2.0, 0.17], [-0.15, 0, s * -0.25]); }
  for (const s of [-1, 1]) {
    kit.add(body, egg(0.21, 0.15, 0.21, 9, 4), gold, [s * 0.38, 1.52, 0], [0, 0, s * -0.3]);
    kit.add(body, strand([[s * 0.14, 1.98, -0.05], [s * 0.25, 1.74, -0.14], [s * 0.2, 1.36, -0.24]], 0.13, 0.03, 6, 5), 0xf5d26a);
    kit.add(body, ball(0.03), blue, [s * 0.075, 1.84, 0.2]);
    kit.add(body, feather(0.14, 0.42), white, [s * 0.2, 1.96, 0.02], [-0.9, 0, s * -0.3]);
  }
  kit.add(body, egg(0.2, 0.23, 0.2, 9, 5), 0xf7d6b2, [0, 1.84, 0.03]);
  kit.add(body, loft([[-0.06, 0.2, 0.14, 0, -0.08], [0.08, 0.235, 0.21, 0, -0.03], [0.2, 0.2, 0.2], [0.28, 0.09, 0.09]], 9), 0xf5d26a, [0, 1.84, 0]);
  kit.add(body, loft([[0, 0.22], [0.015, 0.245], [0.06, 0.245], [0.075, 0.22]], 10), gold, [0, 1.94, 0]);
  const halo = kit.addMoving(body, new TorusGeometry(0.36, 0.04, 6, 24), 0xffe88a, [0, 2.36, -0.06], [Math.PI / 2 - 0.25, 0, 0], 1.8);
  kit.animate(p => { halo.position.y = 2.36 + Math.sin(p.time * 2.2) * 0.04; halo.rotation.z = p.time * 0.8; });

  // Three pairs: raised, level and lowered, beating slightly out of step.
  ([[1.6, 0.75, 2.7], [1.42, 0.2, 3.1], [1.2, -0.4, 2.2]] as const).forEach(([y, rest, span], i) => {
    for (const s of [-1, 1] as const) wing(kit, body, { at: [s * 0.18, y, -0.2], side: s, span, chord: 1.1, bone: gold, membrane: i === 1 ? 0xffe9b0 : color, feathers: true, glow: 0.18, rest, speed: 4.4, phase: i * 0.9 });
  });

  const swordArm = kit.joint(body, [0.4, 1.46, 0.05]);
  kit.add(swordArm, limb(0.1, 0.09, 0.56), cream, [0, 0, 0], [0.5, 0, 0]);
  const sword = kit.joint(swordArm, [0, -0.28, 0.5]);
  kit.add(sword, ball(0.1), 0xf7d6b2);
  kit.add(sword, block(0.46, 0.09, 0.11, 0.35), gold, [0, 0.1, 0]);
  kit.add(sword, plate([[-0.1, 0], [0.1, 0], [0.17, 0.5], [0.1, 0.9], [0.14, 1.3], [0, 1.8], [-0.14, 1.2], [-0.09, 0.8], [-0.16, 0.45]], 0.09), 0xffc24a, [0, 0.12, 0], [0, 0, 0], 1.5);
  kit.add(swordArm, limb(0.115, 0.125, 0.3), gold, [0, -0.12, 0.22], [0.5, 0, 0]);
  kit.add(sword, plate([[-0.03, 0], [0.03, 0], [0.02, 1.3], [-0.02, 1.3]], 0.13), white, [0, 0.16, 0], [0, 0, 0], 1.8);
  kit.add(sword, ball(0.07), 0x8ae8ff, [0, 0.1, 0.05], [0, 0, 0], 1);
  kit.add(sword, limb(0.045, 0.05, 0.26), blue, [0, 0.04, 0], [Math.PI / 2, 0, 0]);
  kit.animate(p => { swordArm.rotation.x = blow(p, -0.25 + Math.sin(p.time * 1.4) * 0.06, b => -1.2 + b * 1.1); });
  const shieldArm = kit.joint(body, [-0.4, 1.46, 0.05]);
  kit.add(shieldArm, limb(0.1, 0.09, 0.56), cream, [0, 0, 0], [0.7, 0, 0]);
  kit.add(shieldArm, loft([[-0.04, 0.4], [0, 0.45], [0.05, 0.4], [0.1, 0.16]], 12), gold, [-0.06, -0.34, 0.5], [Math.PI / 2, -0.4, 0]);
  kit.add(shieldArm, plate(Array.from({ length: 16 }, (_, i): [number, number] => { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 0.15 : 0.36; return [Math.cos(a) * r, Math.sin(a) * r]; }), 0.08, 0.03), white, [-0.1, -0.34, 0.6], [0, -0.4, 0], 0.5);
  return kit.finish(2.7);
}
