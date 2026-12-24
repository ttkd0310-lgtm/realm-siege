// Two dragons that share only their heads with the fire dragon: a wingless-looking ice
// serpent that rears up like a cobra, and a four-winged shadow that ends in smoke.
import type { Object3D } from 'three';
import { egg, loft, plate, strand } from '../comic/sculpt.ts';
import { ball, blow, chain, horn, hull, Kit, leg, limb, shade, spike, wing } from './creature-kit.ts';
import type { CreatureRig, V3 } from './creature-kit.ts';
import { reptileHead } from './creature-dragons.ts';
import { runes, scaleRows, SIDES } from './creature-details.ts';

const crystal = (r: number, l: number): ReturnType<typeof loft> => loft([[0, r * 0.7], [l * 0.3, r], [l * 0.72, r * 0.7], [l, 0.015]], 5);

/** A fan of ice blades on one shoulder joint; opens to strike and beats in the air. */
function iceFan(kit: Kit, body: Object3D, s: 1 | -1, at: V3, size: number, rest: number, phase: number): void {
  const blades = [[0, 1.5], [0.32, 1.9], [0.62, 1.75], [0.95, 1.35], [1.3, 0.9]] as const;
  const root = kit.joint(body, at);
  kit.add(root, egg(0.2 * size, 0.18 * size, 0.2 * size, 7, 4), 0x9ad8ff);
  const joints = blades.map(([turn, len], i) => {
    const j = kit.joint(root);
    kit.add(j, plate([[0, -0.09], [len * 0.5, -0.17], [len, 0], [len * 0.55, 0.14], [0, 0.08]].map(([x, y]) => [x * s * size, y * size] as [number, number]), 0.07 * size, 0.03).rotateX(-1.1), i % 2 ? 0xd9f6ff : 0x8fd0f8, [0, 0, 0], [0, 0, 0], 0.12);
    kit.add(j, limb(0.05 * size, 0.012, len * 0.96 * size, 5), 0xf4fdff, [0, 0.03, 0], [0, s * Math.PI / 2, 0]);
    return { j, turn };
  });
  kit.animate(p => {
    const flap = Math.sin(p.time * (p.airborne ? 4.2 : 1.4) + phase) * (p.airborne ? 0.42 : 0.06), open = blow(p, p.airborne ? 1 : 0.72, () => 1.15);
    root.rotation.z = s * (rest + flap);
    for (const { j, turn } of joints) j.rotation.y = s * turn * open;
  });
}

/** An ice serpent: the front third stands upright, the rest pours along the ground behind it. */
export function frostWyrm(color: number, stage = 0): CreatureRig {
  const kit = new Kit(), hide = color, belly = 0xf0fbff, ice = 0xd9f6ff, deep = shade(color, 0.55);
  const body = kit.joint(kit.root, [0, 0.62, -0.1]);
  kit.animate(p => {
    body.position.y = 0.62 + Math.sin(p.time * 1.7) * 0.05 + (p.airborne ? 0.25 : 0);
    body.position.z = -0.1 + blow(p, 0, b => 0.35 * (0.3 + b));
    body.rotation.x = blow(p, 0, b => b * 0.16);
  });
  // The coil it rests on.
  kit.add(body, hull([[-0.7, 0.3, 0.28], [-0.3, 0.42, 0.38], [0.15, 0.46, 0.44, 0.06], [0.45, 0.32, 0.36, 0.2]], 11), hide);
  scaleRows(kit, body, [[0.3, 0.42, 0.42, 0.12], [0.06, 0.46, 0.43, 0.05], [-0.18, 0.44, 0.4, 0.02], [-0.42, 0.39, 0.35]], [0.5, 1.1, 1.7], 0.26, 0.32, shade(hide, 0.86));
  const chest = chain(kit, body, { at: [0, 0.1, 0.2], aim: [1.55, 0], segments: 5, length: 1.9, r0: 0.44, r1: 0.22, color: hide, curl: -0.24, sway: 0.09, speed: 1.3, belly, scales: shade(hide, 0.86) });
  reptileHead(kit, chest.tip, { size: 1.5, color: hide, belly, eye: 0xbff3ff, horn: 0xeefaff, frill: ice, stage });
  // A crown of ice antlers and a beard of icicles.
  const crown = kit.joint(chest.tip, [0, 0, 0], [0.25, 0, 0]);
  for (const s of SIDES) {
    kit.add(crown, horn([[s * 0.16, 0.3, -0.05], [s * 0.46, 0.8, -0.3], [s * 0.4, 1.3, -0.2]], 0.1), ice, [0, 0, 0], [0, 0, 0], 0.4);
    kit.add(crown, horn([[s * 0.36, 0.66, -0.24], [s * 0.74, 0.84, -0.12], [s * 0.84, 1.1, 0.02]], 0.06), ice, [0, 0, 0], [0, 0, 0], 0.4);
    for (const [z, l] of [[0.1, 0.34], [0.32, 0.46], [0.54, 0.3]] as const) kit.add(crown, spike(0.05, l), ice, [s * 0.09, -0.16, z], [Math.PI, 0, 0]);
  }
  // A sail of crystal plates down the neck.
  chest.joints.slice(0, -1).forEach((j, i) => {
    const l = 0.75 - Math.abs(i - 2) * 0.1;
    kit.add(j, plate([[-0.14, 0], [0.2, 0], [0.1, l * 0.6], [-0.16, l], [-0.2, l * 0.4]], 0.06, 0.02), ice, [0, 0.3 - i * 0.03, 0.2], [0, -Math.PI / 2, 0], 0.3);
  });
  const tail = chain(kit, body, { at: [0, -0.16, -0.55], aim: [-0.12, Math.PI], segments: 9, length: 4.1, r0: 0.34, r1: 0.05, color: hide, curl: 0.02, sway: 0.24, speed: 2, belly, scales: shade(hide, 0.86) });
  tail.joints.slice(0, -1).forEach((j, i) => { if (i % 2 === 0) kit.add(j, crystal(0.1 - i * 0.005, 0.62 - i * 0.05), ice, [0, 0.24 - i * 0.025, 0.2], [-0.5, 0, 0], 0.3); });
  for (const a of [-0.7, 0, 0.7]) kit.add(tail.tip, crystal(0.09, a ? 0.5 : 0.75), ice, [0, 0, 0], [Math.PI / 2, 0, a], 0.3);
  for (const s of SIDES) {
    iceFan(kit, chest.joints[1], s, [s * 0.32, 0.1, 0.1], 1.45, 0.35, 0);
    iceFan(kit, body, s, [s * 0.34, 0.26, -0.35], 0.85, 0.2, 0.9);
    // Only the front pair of legs is left.
    leg(kit, body, { at: [s * 0.44, -0.04, 0.25], length: 0.66, thick: 0.15, color: hide, foot: deep, claw: 0xeefaff, phase: s > 0 ? 0 : Math.PI });
  }
  // With age it grows a second fan, and then ridges of ice along the coil.
  if (stage) for (const s of SIDES) iceFan(kit, chest.joints[2], s, [s * 0.28, 0.1, 0.05], 0.7 + stage * 0.2, 0.75, 0.4);
  if (stage === 2) for (const s of SIDES) for (let i = 0; i < 4; i++) kit.add(body, crystal(0.09, 0.7 - i * 0.09), ice, [s * 0.36, 0.24, 0.25 - i * 0.24], [-0.7, 0, -s * 0.8], 0.4);
  return kit.finish(stage ? 3.4 : 3);
}

/** A dragon's shadow: a mask of horns, four torn wings and a body that frays into smoke. */
export function shadowDragon(_color: number): CreatureRig {
  const kit = new Kit(), hide = 0x3a2f66, dark = 0x1f1838, core = 0xd88aff, veil = 0x6a3ac0;
  const body = kit.joint(kit.root, [0, 1.35, 0]);
  kit.animate(p => {
    body.position.y = 1.35 + Math.sin(p.time * 1.5) * 0.12;
    body.position.z = blow(p, 0, b => 0.4 * (0.3 + b));
    body.rotation.x = blow(p, -0.12, b => 0.12 + b * 0.2);
  });
  // A narrow keel of a chest with a light where the heart would be.
  kit.add(body, hull([[-0.75, 0.05, 0.06, 0.02], [-0.4, 0.17, 0.2], [0.05, 0.27, 0.36], [0.42, 0.34, 0.44, 0.02], [0.7, 0.17, 0.24, 0.12]], 9), hide);
  kit.add(body, ball(0.21, 1), core, [0, -0.1, 0.5], [0, 0, 0], 1.7);
  for (let i = 0; i < 5; i++) for (const s of SIDES) kit.add(body, strand([[0, 0.3 - i * 0.03, 0.5 - i * 0.2], [s * (0.42 - i * 0.045), 0.06, 0.52 - i * 0.2], [s * (0.36 - i * 0.05), -0.3 + i * 0.04, 0.56 - i * 0.2], [s * 0.05, -0.46 + i * 0.06, 0.66 - i * 0.2]], 0.06, 0.025, 5, 6), dark);
  for (let i = 0; i < 6; i++) kit.add(body, spike(0.08, 0.62 - Math.abs(i - 1.5) * 0.08), dark, [0, 0.36 - Math.abs(i - 1) * 0.04, 0.58 - i * 0.22], [-0.9, 0, 0]);
  const neck = chain(kit, body, { at: [0, 0.14, 0.58], aim: [0.7, 0], segments: 5, length: 1.7, r0: 0.19, r1: 0.11, color: hide, curl: -0.16, sway: 0.14, speed: 1.2, spikes: veil });
  reptileHead(kit, neck.tip, { size: 1.35, color: dark, belly: hide, eye: 0xf08aff, horn: 0x6a4aa8 });
  // A pale mask and a ring of horns like a black sun.
  const mask = kit.joint(neck.tip, [0, 0, 0], [0.25, 0, 0]);
  kit.add(mask, plate([[-0.24, 0.1], [0, 0.26], [0.24, 0.1], [0.12, -0.3], [0, -0.62], [-0.12, -0.3]], 0.07, 0.05).rotateX(-Math.PI / 2 + 0.12), 0xd8c8f0, [0, 0.27, 0.32]);
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.44; kit.add(mask, horn([[Math.sin(a) * 0.2, 0.05 + Math.cos(a) * 0.2, -0.1], [Math.sin(a) * 0.55, 0.05 + Math.cos(a) * 0.55, -0.28], [Math.sin(a) * 0.72, 0.05 + Math.cos(a) * 0.95, -0.1]], 0.07), i % 2 ? dark : 0x6a4aa8); }
  runes(kit, body, SIDES.flatMap(s => [0.34, 0.12].map(z => [[s * 0.3, 0.16, z] as V3, 0.13, s * Math.PI / 2] as [V3, number, number])), core, 1.6);
  for (const s of SIDES) {
    wing(kit, body, { at: [s * 0.2, 0.3, 0.42], side: s, span: 3.3, chord: 1.15, bone: dark, membrane: veil, rest: 0.62, speed: 3.6, glow: 0.12 });
    wing(kit, body, { at: [s * 0.16, 0.1, -0.12], side: s, span: 2.3, chord: 0.9, bone: dark, membrane: hide, rest: 0.05, speed: 3.6, phase: 0.8, glow: 0.05 });
    // Hands without legs, held under the chest.
    const arm = kit.joint(body, [s * 0.26, -0.2, 0.5]);
    kit.add(arm, limb(0.08, 0.05, 0.5), dark, [0, 0, 0], [0.9, s * 0.3, 0]);
    kit.add(arm, limb(0.05, 0.06, 0.4), hide, [s * 0.09, -0.38, 0.3], [-0.2, 0, 0]);
    for (const k of [-0.08, 0, 0.08]) kit.add(arm, horn([[s * 0.09 + k, -0.3, 0.68], [s * 0.09 + k * 1.6, -0.3, 0.86], [s * 0.09 + k * 1.6, -0.5, 0.94]], 0.04), 0xe8d8ff);
    kit.animate(p => { arm.rotation.x = blow(p, 0.3 + Math.sin(p.time * 1.3 + s) * 0.08, b => -0.5 + b * 0.7); });
  }
  // From the waist down there is only smoke.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), plume = kit.joint(body, [x * 0.1, y * 0.12, -0.5]);
    kit.add(plume, strand([[0, 0, 0.1], [x * 0.3, y * 0.24, -0.6], [x * 0.2, y * 0.3, -1.3], [x * 0.5, y * 0.34, -1.9 - (i % 3) * 0.35]], 0.2, 0.015, 6, 8, 0.7), i % 3 ? (i % 2 ? hide : veil) : dark, [0, 0, 0], [0, 0, 0], i % 3 === 1 ? 0.35 : 0);
    kit.animate(p => { plume.rotation.y = Math.sin(p.time * 1.9 + i * 1.4) * 0.2; plume.rotation.x = Math.sin(p.time * 1.6 + i) * 0.16 - (p.moving ? 0 : 0.25); });
  }
  return kit.finish(2.8);
}
