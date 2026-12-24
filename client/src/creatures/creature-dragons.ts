// Dragons and the hydra: long necks, tails and, for the dragons, membrane wings.
import { crest, wingInlay } from './mythic-details.ts';
import type { Object3D } from 'three';
import { loft, plate, strand } from '../comic/sculpt.ts';
import { jewel, leaf } from '../comic/regalia.ts';
import { ball, blow, breathe, chain, horn, hull, Kit, leg, limb, rock, shade, spike, wing } from './creature-kit.ts';
import type { CreatureRig, V3 } from './creature-kit.ts';

type DragonKind = 'fire' | 'frost' | 'bone' | 'shadow';

interface HeadLook { size: number; color: number; belly: number; eye: number; horn: number; frill?: number; phase?: number; fire?: boolean; stage?: number }

/** A horned reptile head on the end of a neck. The jaw drops while attacking. */
function reptileHead(kit: Kit, neckTip: Object3D, o: HeadLook): void {
  const k = o.size, phase = o.phase ?? 0, head = kit.joint(neckTip, [0, 0, 0], [0.25, 0, 0]);
  const at = (x: number, y: number, z: number): V3 => [x * k, y * k, z * k];
  // A brow ridge and cheek fins follow the skull, never the opening jaw.
  kit.add(head, jewel(0.125 * k, 0.303 * k), o.horn, at(0, 0.227, 0.251), [-1.2, 0, 0]);
  kit.add(head, jewel(0.065 * k, 0.178 * k), o.eye, at(0, 0.268, 0.251), [-1.2, 0, 0], 1.2);
  for (const s of [-1, 1]) {
    kit.add(head, leaf(0.102 * k, 0.486 * k), o.belly, at(s * 0.177, 0.076, 0.148), [-0.65, 0, -s * 0.98]);
    kit.add(head, leaf(0.072 * k, 0.326 * k), o.horn, at(s * 0.207, 0.05, 0.165), [-0.6, 0, -s * 1.48]);
  }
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
  const jaw = kit.joint(head, at(0, -0.09, 0.08));
  if (!o.fire && o.stage) crest(kit, head, o.stage, o.horn, o.eye, k);
  if (o.fire) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const where = at(s * 0.146, 0.076 - i * 0.05, 0.091);
        kit.add(head, leaf(0.184, 0.915 - i * 0.122), 0x532433, where, [-0.739, 0, -s * (0.78 + i * 0.38)]);
        kit.add(head, leaf(0.102, 0.787 - i * 0.128), i === 1 ? 0xffda51 : 0xff6b1a,
          at(s * 0.177, 0.091 - i * 0.05, 0.138), [-0.739, 0, -s * (0.78 + i * 0.38)], 0.73);
      }
      kit.add(head, horn([at(s * 0.13, 0.143, 0.051), at(s * 0.36, 0.403, -0.232), at(s * 0.349, 0.733, -0.498)], 0.106), 0xf3b646);
      kit.add(head, jewel(0.129, 0.067), 0xffec62, at(s * 0.202, 0.131, 0.311), [0, s * 0.73, s * 0.35], 1.44);
      kit.add(head, leaf(0.081, 0.486), 0x511726, at(s * 0.092, 0.15, 0.542), [-1.356, 0, -s * 0.396]);
      kit.add(head, horn([at(s * 0.132, 0.05, 0.537), at(s * 0.26, 0.03, 0.408), at(s * 0.314, 0.107, 0.284)], 0.046), 0xffbc48);
      kit.add(head, spike(0.07, 0.224), 0xf5b350, at(s * 0.093, 0.086, 0.793), [-0.76, 0, -s * 0.19]);
      kit.add(jaw, spike(0.059, 0.239), 0xffd682, at(0.133 * s, 0, 0.476), [0.225, 0, -s * 0.34]);
    }
    kit.add(head, horn([at(0, 0.226, 0.149), at(0, 0.526, 0.034), at(0, 0.573, -0.359)], 0.153), 0x472839);
    kit.add(head, leaf(0.1, 0.512), 0xffba24, at(0, 0.254, 0.243), [-0.423, 0, 0], 1.11);
  }
  kit.add(jaw, hull([[-0.06, 0.12, 0.05], [0.1, 0.17, 0.07], [0.5, 0.11, 0.05], [0.72, 0.09, 0.05], [0.78, 0.04, 0.02]].map(r => r.map(v => v * k) as [number, number, number]), 8), o.belly);
  for (const s of [-1, 1]) kit.add(jaw, spike(0.024 * k, 0.12 * k), 0xfff3da, at(s * 0.07, 0.03, 0.66));
  kit.animate(p => {
    jaw.rotation.x = blow(p, 0.08 + Math.max(0, Math.sin(p.time * 0.9 + phase)) * 0.08, b => 0.5 + b * 0.25);
    head.rotation.x = 0.25 + blow(p, Math.sin(p.time * 1.3 + phase) * 0.06, b => b * 0.45 - 0.15);
  });
}

function dragon(color: number, kind: DragonKind, stage = 2): CreatureRig {
  const fire = kind === 'fire' && stage > 0;
  const kit = new Kit(), skeletal = kind === 'bone', frost = kind === 'frost', shadow = kind === 'shadow';
  const hide = skeletal ? 0xe8e0c8 : color;
  const dark = skeletal ? 0xb5ab90 : shade(hide, 0.55);
  const belly = skeletal ? 0xc9bf9f : frost ? 0xf0fbff : shadow ? 0x6a4aa8 : 0xf2b45a;
  const eye = skeletal ? 0x6dff8a : frost ? 0xbff3ff : shadow ? 0xf08aff : 0xffe04a;
  const membrane = skeletal ? 0x4b3566 : frost ? 0xcdeeff : shadow ? 0x7a3ad8 : 0xe8762c;
  const horns = skeletal ? 0xf6eed6 : frost ? 0xeefaff : 0x3a2530;
  const body = kit.joint(kit.root, [0, 1.15, 0]);
  breathe(kit, body, 1.15, 0.3);
  for (let i = 0; i < 4; i++) {
    const z = 0.56 - i * 0.31;
    kit.add(body, leaf(0.19, 0.55 - 0.056 * i), horns, [0, 0.32, z], [-0.58, 0, 0]);
    kit.add(body, jewel(0.074, 0.17), eye, [0, 0.484, z - 0.05], [-0.58, 0, 0], 0.82);
  }

  if (skeletal) {
    kit.add(body, strand([[0, 0.12, 0.7], [0, 0.26, 0.2], [0, 0.18, -0.4], [0, 0.06, -0.75]], 0.13, 0.1, 6, 6), hide);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const z = 0.5 - i * 0.23, r = 0.42 - Math.abs(i - 1.5) * 0.05;
      kit.add(body, strand([[0, 0.24, z], [s * r, 0.1, z], [s * r * 0.95, -0.26, z + 0.05], [s * 0.1, -0.42, z + 0.1]], 0.055, 0.03, 5, 6), hide);
    }
    kit.add(body, ball(0.2, 1), eye, [0, -0.06, 0.25], [0, 0, 0], 1.6);
  } else {
    kit.add(body, hull([[-0.95, 0.18, 0.18, 0.02], [-0.65, 0.36, 0.33], [-0.2, 0.38, 0.36, 0.02], [0.25, 0.5, 0.5], [0.6, 0.46, 0.46, 0.06], [0.88, 0.26, 0.28, 0.14]], 11), hide);
    // Belly plates overlap like armour.
    for (let i = 0; i < 6; i++) kit.add(body, hull([[-0.12, 0.2, 0.05], [0, 0.32 - Math.abs(i - 1.5) * 0.02, 0.11], [0.15, 0.24, 0.05]], 8), belly, [0, -0.4 + Math.abs(i - 1.6) * 0.045, 0.62 - i * 0.24], [0.15, 0, 0]);
  }
  for (let i = 0; i < 6; i++) {
    const tall = (frost ? 0.55 : 0.36) * (1 - Math.abs(i - 1.5) * 0.12);
    kit.add(body, spike(0.09, tall), frost ? 0xd9f6ff : dark, [0, 0.38 - Math.abs(i - 1) * 0.02, 0.62 - i * 0.26], [-0.6, 0, 0], frost ? 0.6 : 0);
  }

  const neck = chain(kit, body, { at: [0, 0.16, 0.72], aim: [0.85, 0], segments: 4, length: 1.3, r0: skeletal ? 0.12 : 0.31, r1: skeletal ? 0.09 : 0.19, color: hide, curl: -0.2, sway: 0.1, speed: 1.4, spikes: frost ? 0xd9f6ff : dark });
  reptileHead(kit, neck.tip, { size: fire ? 1.62 : 1.45, color: hide, belly: skeletal ? hide : belly, eye, horn: horns, frill: frost ? 0xd9f6ff : skeletal ? undefined : membrane, fire, stage });
  const tail = chain(kit, body, { at: [0, 0, -0.75], aim: [-0.14, Math.PI], segments: 6, length: 2.2, r0: skeletal ? 0.11 : 0.3, r1: 0.05, color: hide, curl: 0.06, sway: 0.16, speed: 2.2, spikes: frost ? 0xd9f6ff : dark });
  kit.add(tail.tip, loft([[0, 0.05, 0.03], [0.12, 0.2, 0.05], [0.26, 0.12, 0.04], [0.46, 0.01, 0.01]], 7), frost ? 0xd9f6ff : dark, [0, 0, 0], [Math.PI / 2, 0, 0]);

  for (const s of [-1, 1] as const) {
    wing(kit, body, { at: [s * 0.3, 0.36, 0.34], side: s, span: 3.1, chord: 1.75, bone: skeletal ? hide : dark, membrane, rest: 0.4, speed: 4.2, glow: skeletal ? 0.15 : 0,
      detail: fire && stage === 2 ? (shoulder, wrist) => {
        // The inner and outer vanes share the hinge but are bound to different bones.
        for (const [joint, span] of [[shoulder, 1.395], [wrist, 1.705]] as const) {
          for (let i = 0; i < 4; i++) {
            const x = span * (0.134 + i * 0.213), l = 1.14 - i * 0.127;
            kit.add(joint, plate([[0, 0.15], [0.249, -0.091], [0.124, -l], [-0.125, -0.456], [-0.164, -0.074]], 0.081), 0x6e1b2d, [s * x, 0.084, -0.126], [Math.PI / 2, -s * 0.134, 0]);
            kit.add(joint, jewel(0.067, 0.307), i % 2 ? 0xffc039 : 0xff7823, [s * x, 0.139, -0.43], [Math.PI / 2, -s * 0.207, 0], 0.98);
            kit.add(joint, spike(0.097, 0.376 - i * 0.049), 0xf7bd58, [s * x, 0.074, 0.041], [0.71, 0, -0.56 * s]);
          }
          kit.add(joint, limb(0.084, 0.029, span), 0x421b30, [0, 0.094, 0.126], [0, s * Math.PI / 2, 0]);
        }
      } : wingInlay(kit, stage, s, 3.1, skeletal ? 0x31203f : frost ? 0x366cb7 : shadow ? 0x251739 : 0x792532, eye) });
    if (fire && stage === 2) {
      for (let i = 0; i < 4; i++) {
        const x = s * (0.36 - i * 0.028), z = 0.487 - i * 0.3;
        kit.add(body, leaf(0.201, 0.565), i % 2 ? 0x842039 : 0xb93527, [x, -0.019, z], [-0.739, 0, -s * 0.366]);
        kit.add(body, leaf(0.091, 0.322), 0xff972a, [x + s * 0.101, 0.093, z], [-0.812, 0, -s * 0.358], 0.52);
      }
      for (let i = 0; i < 4; i++) {
        const joint = neck.joints[i], w = 0.3 - i * 0.028;
        kit.add(joint, leaf(0.118, 0.433), 0x651f28, [s * w, 0.062, 0.164], [-0.922, 0, -s * 0.568]);
        kit.add(joint, jewel(0.084, 0.178), 0xffab31, [s * w, -0.053, 0.168], [-1.405, s * 0.22, -s * 0.86], 0.67);
      }
      for (let i = 0; i < 5; i++) kit.add(tail.joints[i], leaf(0.107, 0.426 - i * 0.046), 0xff7a21, [s * (0.216 - 0.029 * i), 0.074, 0.126], [0.74, 0, -s * 0.692], 0.57);
      kit.add(tail.tip, leaf(0.182, 0.73), 0xffc332, [s * 0.049, 0, 0], [1.49, 0, -s * 0.546], 0.9);
    }
    leg(kit, body, { at: [s * 0.42, -0.1, 0.46], length: 1.05, thick: skeletal ? 0.075 : 0.16, color: hide, foot: hide, claw: horns, phase: s > 0 ? 0 : Math.PI });
    leg(kit, body, { at: [s * 0.4, -0.08, -0.55], length: 1.05, thick: skeletal ? 0.08 : 0.19, color: hide, foot: hide, claw: horns, phase: s > 0 ? Math.PI : 0 });
  }
  return kit.finish(stage ? 3.3 : 2.8);
}

export const fireDragon = (color: number, stage = 0): CreatureRig => dragon(color, 'fire', stage);
export const frostWyrm = (color: number, stage = 0): CreatureRig => dragon(color, 'frost', stage);
export const shadowDragon = (_color: number): CreatureRig => dragon(0x3a2f66, 'shadow');
export const boneDragon = (color: number): CreatureRig => dragon(color, 'bone');

/** Nine swaying heads on a squat, wingless body. */
export function hydra(color: number, stage = 0): CreatureRig {
  const kit = new Kit();
  const dark = shade(color, 0.5), belly = 0xe8d68a;
  const body = kit.joint(kit.root, [0, 0.85, 0]);
  breathe(kit, body, 0.85, 0.2);
  kit.add(body, hull([[-1.15, 0.24, 0.22], [-0.8, 0.56, 0.48], [-0.2, 0.68, 0.6, 0.04], [0.35, 0.74, 0.62, 0.05], [0.68, 0.5, 0.44, 0.08], [0.85, 0.2, 0.2, 0.1]], 12), color);
  for (let i = 0; i < 4; i++) kit.add(body, hull([[-0.14, 0.3, 0.06], [0, 0.46, 0.12], [0.18, 0.34, 0.06]], 8), belly, [0, -0.44, 0.5 - i * 0.3]);
  for (let i = 0; i < 4; i++) kit.add(body, rock(0.16), dark, [(i % 2 ? 0.28 : -0.3), 0.5, 0.05 - i * 0.24]);
  const HEADS = 9;
  for (let i = 0; i < HEADS; i++) {
    const spread = (i / (HEADS - 1)) * 2 - 1, row = i % 2;
    const neck = chain(kit, body, {
      at: [spread * 0.5, 0.26 + row * 0.18, 0.5 - row * 0.25], aim: [0.6 + row * 0.4 + (1 - Math.abs(spread)) * 0.25, spread * 0.85],
      segments: 4, length: 1.35 + row * 0.5, r0: 0.18, r1: 0.11, color, curl: -0.22, sway: 0.2, speed: 1.6 + (i % 3) * 0.35, phase: i * 1.9,
    });
    reptileHead(kit, neck.tip, { size: 0.74, color, belly, eye: 0xf2ff5a, horn: 0xf0e6cc, phase: i * 1.3, stage: i === 4 || stage === 2 ? stage : 0 });
  }
  if (stage > 0) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    kit.add(body, leaf(0.18, 0.42 + stage * 0.24), i % 2 ? 0xe8d68a : 0x165143, [s * 0.54, 0.13, 0.27 - i * 0.27], [-0.7, 0, -s * 0.9]);
  }
  const tail = chain(kit, body, { at: [0, -0.05, -1], aim: [-0.2, Math.PI], segments: 5, length: 1.7, r0: 0.3, r1: 0.06, color, curl: 0.08, sway: 0.18, spikes: dark });
  kit.add(tail.tip, spike(0.13, 0.4), dark, [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) {
    leg(kit, body, { at: [s * 0.62, -0.1, 0.35], length: 0.78, thick: 0.19, color, foot: color, claw: 0xf0e6cc, phase: s > 0 ? 0 : Math.PI, speed: 5 });
    leg(kit, body, { at: [s * 0.6, -0.1, -0.7], length: 0.78, thick: 0.2, color, foot: color, claw: 0xf0e6cc, phase: s > 0 ? Math.PI : 0, speed: 5 });
  }
  return kit.finish(stage ? 3.3 : 2.8);
}
