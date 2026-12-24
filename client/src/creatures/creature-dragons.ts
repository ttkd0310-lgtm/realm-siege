// Dragons and the hydra: long necks, tails and, for the dragons, membrane wings.
import type { Object3D } from 'three';
import { loft, plate, strand } from '../comic/sculpt.ts';
import { ball, blow, breathe, chain, horn, hull, Kit, leg, limb, rock, shade, spike, wing } from './creature-kit.ts';
import type { CreatureRig, V3 } from './creature-kit.ts';
import { runes, scaleRows, SIDES } from './creature-details.ts';

type DragonKind = 'fire' | 'bone';

interface HeadLook { size: number; color: number; belly: number; eye: number; horn: number; frill?: number; phase?: number }

/** A horned reptile head on the end of a neck. The jaw drops while attacking. */
export function reptileHead(kit: Kit, neckTip: Object3D, o: HeadLook): void {
  const k = o.size, phase = o.phase ?? 0, head = kit.joint(neckTip, [0, 0, 0], [0.25, 0, 0]);
  const at = (x: number, y: number, z: number): V3 => [x * k, y * k, z * k];
  head.scale.setScalar(1);
  // One skull: broad at the cheeks, pinched before the eyes, flared at the nostrils.
  kit.add(head, hull([[-0.16, 0.14, 0.13], [0, 0.23, 0.19, 0.02], [0.2, 0.25, 0.19, 0.05], [0.4, 0.17, 0.13, 0.03], [0.66, 0.14, 0.1, 0.02], [0.82, 0.15, 0.1, 0.03], [0.92, 0.07, 0.05, 0.02]].map(r => r.map(v => v * k) as [number, number, number, number]), 9), o.color);
  for (const s of [-1, 1]) {
    kit.add(head, horn([at(s * 0.13, 0.16, 0.02), at(s * 0.26, 0.34, -0.2), at(s * 0.28, 0.34, -0.5), at(s * 0.2, 0.5, -0.76)], 0.085 * k), o.horn);
    kit.add(head, horn([at(s * 0.21, 0.02, 0), at(s * 0.36, 0.02, -0.14), at(s * 0.4, 0.1, -0.32)], 0.055 * k), o.horn);
    // Angry brow above a lit eye.
    kit.add(head, limb(0.055 * k, 0.03 * k, 0.24 * k), shade(o.color, 0.62), at(s * 0.2, 0.2, 0.12), [0.35, s * -0.35, 0]);
    kit.add(head, ball(0.055 * k), o.eye, at(s * 0.2, 0.13, 0.27), [0, 0, 0], 2);
    kit.add(head, ball(0.03 * k), 0x17101c, at(s * 0.09, 0.13, 0.86));
    for (const z of [0.5, 0.64, 0.78]) kit.add(head, spike(0.026 * k, 0.12 * k), 0xfff3da, at(s * 0.11, -0.03, z), [Math.PI, 0, 0]);
    if (o.frill !== undefined) for (const [a, l] of [[0.5, 0.42], [0, 0.46], [-0.5, 0.36]] as const) kit.add(head, spike(0.07 * k, l * k), o.frill, at(s * 0.18, 0.04, -0.06), [-0.9, 0, s * (-1.2 + a)]);
  }
  // Plates over the brow and snout, scales on the cheek.
  for (const [z, y, w] of [[0.14, 0.24, 0.1], [0.3, 0.215, 0.08], [0.46, 0.17, 0.065]] as const) kit.add(head, plate([[-w * k, 0], [0, -0.1 * k], [w * k, 0], [0, 0.12 * k]], 0.05 * k).rotateX(Math.PI / 2), shade(o.color, 0.7), at(0, y, z), [0.2, 0, 0]);
  for (const s of [-1, 1]) for (const [z, y] of [[0.02, 0.04], [0.16, -0.02]] as const) kit.add(head, plate([[-0.08 * k, 0], [0, -0.07 * k], [0.1 * k, 0], [0, 0.07 * k]], 0.04 * k), shade(o.color, 1.15), at(s * 0.235, y, z), [0, s * Math.PI / 2, 0]);
  const jaw = kit.joint(head, at(0, -0.09, 0.08));
  kit.add(jaw, strand([at(0, 0.04, 0.1), at(0, 0.07, 0.5), at(0.03, 0.02, 0.78)], 0.045 * k, 0.012 * k, 5, 4), 0xd8405a);
  kit.add(jaw, spike(0.04 * k, 0.2 * k), o.horn, at(0, -0.04, 0.52), [Math.PI + 0.5, 0, 0]);
  kit.add(jaw, hull([[-0.06, 0.12, 0.05], [0.1, 0.17, 0.07], [0.5, 0.11, 0.05], [0.72, 0.09, 0.05], [0.78, 0.04, 0.02]].map(r => r.map(v => v * k) as [number, number, number]), 8), o.belly);
  for (const s of [-1, 1]) kit.add(jaw, spike(0.024 * k, 0.12 * k), 0xfff3da, at(s * 0.07, 0.03, 0.66));
  kit.animate(p => {
    jaw.rotation.x = blow(p, 0.08 + Math.max(0, Math.sin(p.time * 0.9 + phase)) * 0.08, b => 0.5 + b * 0.25);
    head.rotation.x = 0.25 + blow(p, Math.sin(p.time * 1.3 + phase) * 0.06, b => b * 0.45 - 0.15);
  });
}

function dragon(color: number, kind: DragonKind): CreatureRig {
  const kit = new Kit(), skeletal = kind === 'bone';
  const hide = skeletal ? 0xe8e0c8 : color;
  const dark = skeletal ? 0xb5ab90 : shade(hide, 0.55);
  const belly = skeletal ? 0xc9bf9f : 0xf2b45a;
  const eye = skeletal ? 0x6dff8a : 0xffe04a;
  const membrane = skeletal ? 0x4b3566 : 0xe8762c;
  const horns = skeletal ? 0xf6eed6 : 0x3a2530;
  const body = kit.joint(kit.root, [0, 1.15, 0]);
  breathe(kit, body, 1.15, 0.3);

  if (skeletal) {
    kit.add(body, strand([[0, 0.12, 0.7], [0, 0.26, 0.2], [0, 0.18, -0.4], [0, 0.06, -0.75]], 0.13, 0.1, 6, 6), hide);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const z = 0.5 - i * 0.23, r = 0.42 - Math.abs(i - 1.5) * 0.05;
      kit.add(body, strand([[0, 0.24, z], [s * r, 0.1, z], [s * r * 0.95, -0.26, z + 0.05], [s * 0.1, -0.42, z + 0.1]], 0.055, 0.03, 5, 6), hide);
    }
    kit.add(body, ball(0.2, 1), eye, [0, -0.06, 0.25], [0, 0, 0], 1.6);
    // Shoulder blades, a breastbone, hips and rags of old skin.
    for (const s of SIDES) {
      kit.add(body, plate([[-0.18, 0.2], [0.12, 0.26], [0.2, -0.1], [0, -0.3], [-0.14, -0.1]], 0.07, 0.03), dark, [s * 0.36, 0.2, 0.42], [0, s * 1.3, 0]);
      kit.add(body, plate([[-0.18, 0.14], [0.16, 0.18], [0.2, -0.08], [-0.06, -0.24]], 0.08, 0.03), dark, [s * 0.26, 0.08, -0.6], [0, s * 1.3, 0]);
      for (const z of [0.3, -0.05]) kit.add(body, plate([[-0.12, 0.1], [0.14, 0.08], [0.08, -0.3], [0, -0.14], [-0.08, -0.36]], 0.04), membrane, [s * 0.41, -0.05, z], [0, s * Math.PI / 2, 0]);
    }
    kit.add(body, strand([[0, -0.4, 0.62], [0, -0.45, 0.2], [0, -0.36, -0.2]], 0.07, 0.04, 5, 5), dark);
  } else {
    kit.add(body, hull([[-0.95, 0.18, 0.18, 0.02], [-0.65, 0.36, 0.33], [-0.2, 0.38, 0.36, 0.02], [0.25, 0.5, 0.5], [0.6, 0.46, 0.46, 0.06], [0.88, 0.26, 0.28, 0.14]], 11), hide);
    // Belly plates overlap like armour.
    for (let i = 0; i < 6; i++) kit.add(body, hull([[-0.12, 0.2, 0.05], [0, 0.32 - Math.abs(i - 1.5) * 0.02, 0.11], [0.15, 0.24, 0.05]], 8), belly, [0, -0.4 + Math.abs(i - 1.6) * 0.045, 0.62 - i * 0.24], [0.15, 0, 0]);
    // Scales down the flanks, and what each kind carries inside showing through.
    scaleRows(kit, body, [[0.72, 0.4, 0.4, 0.09], [0.5, 0.47, 0.47, 0.05], [0.28, 0.48, 0.48, 0.02], [0.06, 0.43, 0.43, 0.01], [-0.16, 0.38, 0.37, 0.02], [-0.38, 0.37, 0.35, 0.01], [-0.6, 0.35, 0.33]], [0.55, 1.15, 1.75], 0.24, 0.3, shade(hide, 0.86));
    runes(kit, body, SIDES.flatMap(s => [0.55, 0.33, 0.11].map(z => [[s * (z > 0.2 ? 0.47 : 0.43), -0.14, z] as V3, 0.12, s * Math.PI / 2] as [V3, number, number])), 0xffb03a, 1.4);
  }
  for (let i = 0; i < 6; i++) {
    const tall = 0.36 * (1 - Math.abs(i - 1.5) * 0.12);
    kit.add(body, spike(0.09, tall), dark, [0, 0.38 - Math.abs(i - 1) * 0.02, 0.62 - i * 0.26], [-0.6, 0, 0]);
  }

  const neck = chain(kit, body, { at: [0, 0.16, 0.72], aim: [0.85, 0], segments: 4, length: 1.3, r0: skeletal ? 0.12 : 0.31, r1: skeletal ? 0.09 : 0.19, color: hide, curl: -0.2, sway: 0.1, speed: 1.4, spikes: dark, ...(skeletal ? {} : { belly, scales: shade(hide, 0.86) }) });
  reptileHead(kit, neck.tip, { size: 1.45, color: hide, belly: skeletal ? hide : belly, eye, horn: horns, frill: skeletal ? undefined : membrane });
  const tail = chain(kit, body, { at: [0, 0, -0.75], aim: [-0.14, Math.PI], segments: 6, length: 2.2, r0: skeletal ? 0.11 : 0.3, r1: 0.05, color: hide, curl: 0.06, sway: 0.16, speed: 2.2, spikes: dark, ...(skeletal ? {} : { belly, scales: shade(hide, 0.86) }) });
  kit.add(tail.tip, loft([[0, 0.05, 0.03], [0.12, 0.2, 0.05], [0.26, 0.12, 0.04], [0.46, 0.01, 0.01]], 7), dark, [0, 0, 0], [Math.PI / 2, 0, 0]);

  for (const s of [-1, 1] as const) {
    wing(kit, body, { at: [s * 0.3, 0.36, 0.34], side: s, span: 3.1, chord: 1.75, bone: skeletal ? hide : dark, membrane, rest: 0.4, speed: 4.2, glow: skeletal ? 0.15 : 0 });
    leg(kit, body, { at: [s * 0.42, -0.1, 0.46], length: 1.05, thick: skeletal ? 0.075 : 0.16, color: hide, foot: hide, claw: horns, phase: s > 0 ? 0 : Math.PI });
    leg(kit, body, { at: [s * 0.4, -0.08, -0.55], length: 1.05, thick: skeletal ? 0.08 : 0.19, color: hide, foot: hide, claw: horns, phase: s > 0 ? Math.PI : 0 });
  }
  return kit.finish(2.8);
}

export const fireDragon = (color: number): CreatureRig => dragon(color, 'fire');
export const boneDragon = (color: number): CreatureRig => dragon(color, 'bone');

/** Nine swaying heads on a squat, wingless body. */
export function hydra(color: number): CreatureRig {
  const kit = new Kit();
  const dark = shade(color, 0.5), belly = 0xe8d68a;
  const body = kit.joint(kit.root, [0, 0.85, 0]);
  breathe(kit, body, 0.85, 0.2);
  kit.add(body, hull([[-1.15, 0.24, 0.22], [-0.8, 0.56, 0.48], [-0.2, 0.68, 0.6, 0.04], [0.35, 0.74, 0.62, 0.05], [0.68, 0.5, 0.44, 0.08], [0.85, 0.2, 0.2, 0.1]], 12), color);
  for (let i = 0; i < 4; i++) kit.add(body, hull([[-0.14, 0.3, 0.06], [0, 0.46, 0.12], [0.18, 0.34, 0.06]], 8), belly, [0, -0.44, 0.5 - i * 0.3]);
  for (let i = 0; i < 4; i++) kit.add(body, rock(0.16), dark, [(i % 2 ? 0.28 : -0.3), 0.5, 0.05 - i * 0.24]);
  scaleRows(kit, body, [[0.3, 0.74, 0.63, 0.05], [0.04, 0.73, 0.62, 0.05], [-0.22, 0.68, 0.6, 0.04], [-0.48, 0.63, 0.55, 0.02], [-0.74, 0.56, 0.48]], [0, 0.5, 1, 1.5], 0.34, 0.36, shade(color, 0.86));
  const HEADS = 9;
  for (let i = 0; i < HEADS; i++) {
    const spread = (i / (HEADS - 1)) * 2 - 1, row = i % 2;
    const neck = chain(kit, body, {
      at: [spread * 0.5, 0.26 + row * 0.18, 0.5 - row * 0.25], aim: [0.6 + row * 0.4 + (1 - Math.abs(spread)) * 0.25, spread * 0.85],
      segments: 4, length: 1.35 + row * 0.5, r0: 0.18, r1: 0.11, color, curl: -0.22, sway: 0.2, speed: 1.6 + (i % 3) * 0.35, phase: i * 1.9, belly,
    });
    reptileHead(kit, neck.tip, { size: 0.74, color, belly, eye: 0xf2ff5a, horn: 0xf0e6cc, phase: i * 1.3 });
  }
  const tail = chain(kit, body, { at: [0, -0.05, -1], aim: [-0.2, Math.PI], segments: 5, length: 1.7, r0: 0.3, r1: 0.06, color, curl: 0.08, sway: 0.18, spikes: dark, belly, scales: shade(color, 0.86) });
  kit.add(tail.tip, spike(0.13, 0.4), dark, [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) {
    leg(kit, body, { at: [s * 0.62, -0.1, 0.35], length: 0.78, thick: 0.19, color, foot: color, claw: 0xf0e6cc, phase: s > 0 ? 0 : Math.PI, speed: 5 });
    leg(kit, body, { at: [s * 0.6, -0.1, -0.7], length: 0.78, thick: 0.2, color, foot: color, claw: 0xf0e6cc, phase: s > 0 ? Math.PI : 0, speed: 5 });
  }
  return kit.finish(2.8);
}
