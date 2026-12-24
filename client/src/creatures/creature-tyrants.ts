// Bosses of the later hordes: the brood queen and the king of the giants.
import { cloth, egg, loft, plate, strand } from '../comic/sculpt.ts';
import { ball, blow, breathe, horn, hull, Kit, limb, rock, shade, spike } from './creature-kit.ts';
import type { CreatureRig } from './creature-kit.ts';
import { giantFrame } from './creature-giants.ts';
import { barbs, chainLinks, runes, SIDES } from './creature-details.ts';

/** A crowned insect dragging a glowing, egg-filled abdomen. */
export function broodQueen(color: number): CreatureRig {
  const kit = new Kit(), shell = 0x5c3a6a, dark = 0x35223f, flesh = 0xd8c25a, bone = 0xf0e6cc;
  const body = kit.joint(kit.root, [0, 0.95, 0]);
  breathe(kit, body, 0.95, 0.3);
  // Abdomen: soft lit sacs between plates of shell.
  const tail = kit.joint(body, [0, 0.05, -0.5]);
  kit.add(tail, hull([[-1.9, 0.12, 0.1, 0.1], [-1.6, 0.42, 0.4, 0.08], [-1, 0.72, 0.68, 0.06], [-0.4, 0.62, 0.58], [0.05, 0.3, 0.28]], 12), flesh, [0, 0, 0], [0, 0, 0], 0.35);
  for (let i = 0; i < 4; i++) {
    const w = [0.5, 0.72, 0.74, 0.5][i];
    kit.add(tail, loft([[-0.05, w * 0.98, 0.2], [0, w, 0.22], [0.16, w * 0.78, 0.2], [0.24, w * 0.3, 0.12]], 11), i % 2 ? shell : color, [0, 0.3 + (i === 1 || i === 2 ? 0.18 : 0), -0.3 - i * 0.42], [-0.1, 0, 0]);
    for (const s of [-1, 1]) kit.add(tail, ball(0.19), 0xf4ff8a, [s * w * 0.92, -0.05, -0.45 - i * 0.36], [0, 0, 0], 0.9);
  }
  // Veins through the sacs, barbs down the shell and an ovipositor.
  for (const a of [-1.9, -1.3, 1.3, 1.9]) kit.add(tail, strand([[Math.sin(a) * 0.5, Math.cos(a) * 0.5, -0.25], [Math.sin(a) * 0.74, 0.06 + Math.cos(a) * 0.7, -0.95], [Math.sin(a) * 0.4, 0.08 + Math.cos(a) * 0.38, -1.62]], 0.035, 0.02, 4, 6), 0xa8842e);
  for (let i = 0; i < 4; i++) for (const s of SIDES) kit.add(tail, spike(0.07, 0.3), bone, [s * 0.26, 0.5 + (i === 1 || i === 2 ? 0.2 : 0), -0.32 - i * 0.42], [-0.7, 0, s * -0.4]);
  kit.add(tail, horn([[0, 0.1, -1.8], [0, 0.2, -2.1], [0, 0.46, -2.3]], 0.12), dark);
  kit.animate(p => { tail.scale.setScalar(1 + Math.sin(p.time * 2.4) * 0.035); tail.rotation.y = Math.sin(p.time * 1.1) * 0.12; });
  // Thorax rears up like a rider on its own back.
  kit.add(body, hull([[-0.55, 0.3, 0.28], [-0.1, 0.42, 0.4, 0.05], [0.35, 0.36, 0.36, 0.1], [0.6, 0.2, 0.2, 0.18]], 10), shell);
  kit.add(body, loft([[0, 0.3, 0.28], [0.4, 0.24, 0.22, 0, 0.1], [0.8, 0.34, 0.28, 0, 0.14], [1.02, 0.14, 0.14, 0, 0.16]], 10), shell, [0, 0.2, 0.36]);
  kit.add(body, plate([[-0.22, 0.3], [0.22, 0.3], [0.26, 0], [0, -0.32], [-0.26, 0]], 0.12, 0.1), color, [0, 0.86, 0.74], [-0.1, 0, 0]);
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const z = 0.35 - i * 0.42, hip = kit.joint(body, [s * 0.34, 0.02, z]), out = s * (1.25 + (i === 1 ? 0.15 : 0)), aim = (1 - i) * 0.7;
    kit.add(hip, strand([[0, 0, 0], [out * 0.5, 0.72, aim * 0.5], [out * 0.92, 0.1, aim * 0.9], [out * 1.1, -0.93, aim * 1.1]], 0.16, 0.03, 6, 8), i % 2 ? shell : dark);
    kit.add(hip, spike(0.07, 0.34), bone, [out * 0.5, 0.74, aim * 0.5], [0, 0, -s * 0.5]);
    barbs(kit, hip, [[out * 0.72, 0.5, aim * 0.7], [out * 0.97, -0.1, aim * 0.95], [out * 1.03, -0.45, aim * 1.02]], 0.04, color, s);
    kit.add(hip, ball(0.15), color, [out * 0.48, 0.66, aim * 0.48]);
    kit.animate(p => { hip.rotation.y = p.moving ? Math.sin(p.time * 6 + i * 2 + (s > 0 ? Math.PI : 0)) * 0.24 : 0; });
  }
  for (const s of [-1, 1]) {
    // Scythe arms held high.
    const arm = kit.joint(body, [s * 0.34, 1.02, 0.52]);
    kit.add(arm, limb(0.13, 0.1, 0.62), shell, [0, 0, 0], [-0.5, s * 0.55, 0]);
    kit.add(arm, plate([[-0.1, 0], [0.12, 0], [0.26, 0.55], [0.12, 1.15], [-0.14, 1.5], [0, 0.95], [0.02, 0.45]], 0.1).rotateX(1.9), bone, [s * 0.3, 0.3, 0.5], [0, s * -0.1, 0]);
    kit.animate(p => { arm.rotation.x = blow(p, Math.sin(p.time * 1.5 + s) * 0.08, b => b * (s > 0 ? 0.95 : 0.7)); });
    // Short glassy wings that only ever buzz.
    const wing = kit.joint(body, [s * 0.2, 0.72, -0.1]);
    kit.add(wing, plate([[0, 0], [0.3, 0.3], [0.46, 1.1], [0.2, 1.6], [-0.08, 0.9]].map(([x, y]) => [x * s, y] as [number, number]), 0.05).rotateX(-1.15), 0xe8d8ff, [0, 0, 0], [0, 0, s * -0.55], 0.25);
    kit.animate(p => { wing.rotation.z = Math.sin(p.time * 26) * 0.12 * s; });
  }
  // A collar of blades, a jewel in the breastplate and segment lines on the waist.
  for (let i = 0; i < 7; i++) { const a = Math.PI + (i - 3) * 0.42; kit.add(body, plate([[-0.08, 0], [0.08, 0], [0.05, 0.3], [0, 0.44], [-0.05, 0.3]], 0.06, 0.03), i % 2 ? color : 0xf2c23e, [Math.sin(a) * 0.26, 1.02, 0.44 + Math.cos(a) * 0.24], [-0.6 * Math.cos(a), 0, -0.6 * Math.sin(a)]); }
  runes(kit, body, [[[0, 0.92, 0.85], 0.12]], 0xff4a7a, 1.4);
  for (const y of [0.42, 0.54, 0.66]) kit.add(body, loft([[-0.03, 0.25, 0.23], [0, 0.29, 0.26], [0.03, 0.25, 0.23]], 9), dark, [0, y, 0.45]);
  const head = kit.joint(body, [0, 1.3, 0.56]);
  head.scale.setScalar(1.25);
  kit.add(head, hull([[-0.24, 0.12, 0.12, 0.06], [0, 0.24, 0.2, 0.03], [0.22, 0.17, 0.13], [0.34, 0.07, 0.06, -0.03]], 9), shell);
  for (const s of [-1, 1]) {
    kit.add(head, egg(0.09, 0.12, 0.12, 7, 4), 0xff4a7a, [s * 0.18, 0.08, 0.13], [0, 0, 0], 1.3);
    kit.add(head, horn([[s * 0.08, -0.08, 0.28], [s * 0.2, -0.16, 0.5], [s * 0.04, -0.2, 0.62]], 0.06), bone);
    for (const [x, h] of [[0.06, 0.6], [0.16, 0.46], [0.24, 0.3]] as const) kit.add(head, horn([[s * x, 0.16, -0.04], [s * x * 1.8, 0.16 + h * 0.6, -0.12], [s * x * 1.5, 0.16 + h, -0.2]], 0.055), 0xf2c23e);
  }
  kit.animate(p => { head.rotation.x = blow(p, Math.sin(p.time * 1.3) * 0.08, b => b * 0.35); });
  return kit.finish(2.9);
}

/** The largest of the giants, crowned, robed in furs and carrying a pillar for a mace. */
export function giantKing(color: number): CreatureRig {
  const kit = new Kit(), hide = 0xc08a62, fur = 0x5a4636, gold = 0xe8b93c, stone = 0xa9a29a;
  const g = giantFrame(kit, { skin: hide, cloth: 0x8a2a30, width: 1.3, legLength: 0.78, torso: 1.12, armThick: 0.18, belly: 0.75, claw: 0xf0e6cc, foot: fur });
  kit.add(g.body, cloth(1.1, 1.7, 1.75, 4, 0.08, 0.35), 0x8a2a30, [0, 1.12, -0.42]);
  for (let i = 0; i < 9; i++) {
    const a = (i / 8) * Math.PI * 1.5 - Math.PI * 1.25 + Math.PI / 2;
    kit.add(g.body, egg(0.27, 0.2, 0.25, 6, 3), i % 2 ? fur : shade(fur, 1.3), [Math.sin(a) * 0.62, 1.08, Math.cos(a) * 0.42 - 0.04]);
  }
  kit.add(g.body, limb(0.06, 0.06, 0.85), gold, [-0.42, 1.02, 0.36], [0.5, 1.2, 0]);
  kit.add(g.body, rock(0.15), 0x5ad0ff, [0, 0.82, 0.56], [0, 0, 0], 0.8);
  kit.add(g.head, loft([[-0.2, 0.2, 0.2, 0, 0.06], [0, 0.3, 0.29], [0.22, 0.27, 0.27], [0.38, 0.14, 0.15]], 10), hide);
  kit.add(g.head, limb(0.07, 0.05, 0.4), 0x4a3428, [-0.2, 0.19, 0.25], [0, Math.PI / 2, 0]);
  kit.add(g.head, egg(0.08, 0.09, 0.1, 6, 3), shade(hide, 0.85), [0, 0.04, 0.3]);
  // A braided beard down to the belt.
  for (let i = -2; i <= 2; i++) kit.add(g.head, strand([[i * 0.1, -0.06, 0.22], [i * 0.13, -0.3, 0.38], [i * 0.07, -0.72 + Math.abs(i) * 0.1, 0.36]], 0.11, 0.03, 6, 6), i % 2 ? 0xa85a2a : 0x8a4420);
  for (const s of [-1, 1]) kit.add(g.head, ball(0.045), 0xffe04a, [s * 0.12, 0.12, 0.26], [0, 0, 0], 1.8);
  kit.add(g.head, loft([[0, 0.27], [0.02, 0.31], [0.14, 0.31], [0.16, 0.28]], 11), gold, [0, 0.26, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    kit.add(g.head, loft([[0, 0.08], [0.2, 0.09], [0.36, 0.01]], 5), gold, [Math.sin(a) * 0.28, 0.38, Math.cos(a) * 0.28]);
  }
  // Jewels in the crown, a chain of office, a hem of fur, rings and a cloak clasp at each shoulder.
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; kit.add(g.head, ball(0.05), i % 2 ? 0xe0344a : 0x5ad0ff, [Math.sin(a) * 0.32, 0.34, Math.cos(a) * 0.32], [0, 0, 0], 0.6); }
  for (const s of SIDES) { chainLinks(kit, g.body, [s * 0.5, 1.08, 0.32], [s * 0.08, 0.84, 0.54], 6, 0.11, gold); kit.add(g.body, ball(0.13, 1), gold, [s * 0.56, 1.04, 0.32]); kit.add(g.head, plate([[0, -0.07], [s * 0.15, 0], [s * 0.13, 0.12], [0, 0.08]], 0.06), hide, [s * 0.28, 0.06, 0]); }
  for (let i = 0; i < 7; i++) kit.add(g.body, egg(0.19, 0.13, 0.13, 6, 3), i % 2 ? fur : shade(fur, 1.3), [(i - 3) * 0.26, -0.6, -0.8]);
  runes(kit, g.body, [[[0, 0.3, -0.72], 0.42]], gold, 0.1);
  for (const x of [-1, 0, 1]) kit.add(g.leftHand, loft([[-0.03, 0.07], [0, 0.085], [0.03, 0.07]], 6), gold, [x * 0.13, -0.05, 0.23], [0, 0, 0]);
  for (let i = -2; i <= 2; i += 2) kit.add(g.head, loft([[-0.04, 0.05], [0, 0.075], [0.04, 0.05]], 6), gold, [i * 0.08, -0.62 + Math.abs(i) * 0.08, 0.37]);
  // Fluting and cracks: the pillar still has its capital.
  kit.add(g.rightHand, loft([[-0.5, 0.17], [0, 0.17], [1.3, 0.21], [1.34, 0.34], [1.5, 0.38], [1.62, 0.32], [1.66, 0.42], [1.86, 0.44], [1.9, 0.3]], 9), stone, [0, 0, 0.05], [Math.PI / 2 - 0.1, 0, 0]);
  for (const z of [0.3, 0.75]) kit.add(g.rightHand, loft([[-0.05, 0.2], [-0.03, 0.25], [0.03, 0.25], [0.05, 0.2]], 9), gold, [0, 0.05, z], [Math.PI / 2 - 0.1, 0, 0]);
  for (let i = 0; i < 8; i++) { const a = i * 0.785; kit.add(g.rightHand, plate([[-0.03, 0], [0.03, 0], [0.035, 0.42], [-0.035, 0.42]], 0.07), shade(stone, 0.7), [Math.sin(a) * 0.2, 0.1 + Math.cos(a) * 0.2, 0.9], [Math.PI / 2 - 0.1, 0, 0]); }
  kit.add(g.leftHand, ball(0.01), color);
  return kit.finish(2.75);
}
