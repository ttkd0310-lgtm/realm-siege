// Four-legged beasts: griffin, unicorn, chimera and behemoth.
import { crest, mantle, wingInlay } from './mythic-details.ts';
import type { Group } from 'three';
import { block, loft, plate, strand, turned } from '../comic/sculpt.ts';
import { ball, blow, box, breathe, chain, feather, horn, hull, Kit, leg, limb, rock, shade, spike, wing } from './creature-kit.ts';
import type { CreatureRig } from './creature-kit.ts';

interface Frame {
  color: number;
  /** Shoulder height. */
  height: number;
  length: number;
  girth: number;
  legThick: number;
  stride?: number;
  foot?: number;
  claw?: number;
}

/** Torso on four stepping legs. Returns the body joint that heads, wings and tails attach to. */
function quadruped(kit: Kit, f: Frame): Group {
  const body = kit.joint(kit.root, [0, f.height, 0]), l = f.length, g = f.girth;
  // Layered flank guards end above the leg joints so the stride stays clear.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const guard = plate([[-0.201, 0.15], [0.193, 0.167], [0.22, -0.123], [0, -0.364], [-0.201, -0.107]], 0.09);
      kit.add(body, guard, i === 1 ? 0xddd0ac : shade(f.color, 0.42), [s * (0.91 + i * 0.088) * g, 0.084, l * (i * 0.181 - 0.12)], [0, s * Math.PI / 2, 0]);
    }
  }
  breathe(kit, body, f.height, 0.3);
  kit.add(body, hull([[-l * 0.64, g * 0.35, g * 0.4, 0.05], [-l * 0.5, g * 0.85, g * 0.9], [-l * 0.1, g * 0.8, g * 0.82, 0.02], [l * 0.28, g * 1.1, g * 1.15], [l * 0.5, g * 0.9, g * 0.98, 0.04], [l * 0.62, g * 0.4, g * 0.45, 0.1]], 11), f.color);
  for (const s of [-1, 1]) {
    const at = (z: number): [number, number, number] => [s * g * 0.78, -g * 0.25, z];
    leg(kit, body, { at: at(l * 0.36), length: f.height - g * 0.25, thick: f.legThick, color: f.color, foot: f.foot, claw: f.claw, phase: s > 0 ? 0 : Math.PI, speed: f.stride });
    leg(kit, body, { at: at(-l * 0.42), length: f.height - g * 0.25, thick: f.legThick * 1.15, color: f.color, foot: f.foot, claw: f.claw, phase: s > 0 ? Math.PI : 0, speed: f.stride });
  }
  return body;
}

/** Lion body, eagle head and wings. */
export function griffin(color: number, stage = 0): CreatureRig {
  const kit = new Kit(), fur = 0xd9a045, white = 0xfaf5e6, beak = 0xffc02e;
  const body = quadruped(kit, { color: fur, height: 0.98, length: 1.45, girth: 0.34, legThick: 0.11, foot: 0xf0c060, claw: 0x3a2530 });
  kit.add(body, rock(0.42), white, [0, 0.08, 0.56]);
  // A ruff of feathers where the eagle meets the lion.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    kit.add(body, feather(0.24, 0.5), i % 2 ? white : 0xe9dcc0, [Math.sin(a) * 0.26, 0.16 + Math.cos(a) * 0.26, 0.62], [Math.cos(a) * 0.45, Math.sin(a) * -0.45, 0]);
  }
  const neck = chain(kit, body, { at: [0, 0.22, 0.62], aim: [0.95, 0], segments: 2, length: 0.56, r0: 0.28, r1: 0.22, color: white, curl: -0.45, sway: 0.07 });
  const head = kit.joint(neck.tip, [0, 0, 0], [0.15, 0, 0]);
  kit.add(head, rock(0.29), white, [0, 0.06, 0.1]);
  for (const s of [-1, 1]) {
    kit.add(head, feather(0.19, 0.589), 0x3860bd, [s * 0.151, 0.196, 0.08], [0.58, -s * 0.71, 0]);
    kit.add(head, feather(0.135, 0.46), beak, [s * 0.151, 0.24, 0.125], [0.8, -s * 0.61, 0]);
  }
  kit.add(head, horn([[0, 0.08, 0.26], [0, 0.1, 0.5], [0, -0.1, 0.64]], 0.15), beak);
  kit.add(head, limb(0.08, 0.03, 0.24), shade(beak, 0.7), [0, -0.08, 0.24]);
  for (const s of [-1, 1] as const) {
    kit.add(head, ball(0.055), 0xffb300, [s * 0.2, 0.13, 0.24], [0, 0, 0], 1.6);
    kit.add(head, limb(0.05, 0.02, 0.24), 0xb98a3a, [s * 0.21, 0.23, 0.12], [0.3, s * -0.3, 0]);
    kit.add(head, spike(0.09, 0.42), fur, [s * 0.16, 0.24, -0.04], [-0.6, 0, s * -0.35]);
    wing(kit, body, { at: [s * 0.24, 0.3, 0.28], side: s, span: 2.9, chord: 1.25, bone: 0xb9853a, membrane: color, feathers: true, rest: 0.45, speed: 4.6, detail: wingInlay(kit, stage, s, 2.9, 0x593926, beak) });
  }
  kit.animate(p => { head.rotation.x = blow(p, 0.15 + Math.sin(p.time * 1.2) * 0.06, b => -0.1 + b * 0.6); });
  const tail = chain(kit, body, { at: [0, 0.08, -0.85], aim: [0.1, Math.PI], segments: 4, length: 1.15, r0: 0.075, r1: 0.05, color: fur, curl: 0.25, sway: 0.25 });
  kit.add(tail.tip, spike(0.15, 0.42), 0x8a5a26, [0, 0, 0], [Math.PI / 2, 0, 0]);
  crest(kit, head, stage, 0xa26029, 0xffdf52);
  return kit.finish(2.3);
}

/** A white war-horse with a shining horn and a flowing mane. */
export function unicorn(color: number, stage = 0): CreatureRig {
  const kit = new Kit(), coat = 0xfcfaf4, mane = 0xa9b8ff, gold = 0xf2c548;
  const body = quadruped(kit, { color: coat, height: 1.18, length: 1.45, girth: 0.37, legThick: 0.105, stride: 9, foot: gold });
  const neck = chain(kit, body, { at: [0, 0.16, 0.56], aim: [1, 0], segments: 3, length: 0.95, r0: 0.29, r1: 0.18, color: coat, curl: -0.12, sway: 0.05 });
  neck.joints.slice(0, -1).forEach((j, i) => {
    kit.add(j, strand([[0, 0.14, 0.24], [0.04, 0.4, 0.06], [0.12, 0.36, -0.3]], 0.15, 0.03, 6, 5), i % 2 ? mane : 0xd7c4ff, [0, 0, 0], [0, 0, 0], 0.15);
  });
  const head = kit.joint(neck.tip, [0, 0, 0], [1.25, 0, 0]);
  kit.add(head, hull([[-0.12, 0.13, 0.14], [0.02, 0.2, 0.2], [0.24, 0.16, 0.16], [0.5, 0.11, 0.11, -0.02], [0.62, 0.1, 0.09, -0.02], [0.68, 0.05, 0.04, -0.02]], 9), coat);
  kit.add(head, spike(0.075, 0.95, 7), 0xffe98a, [0, 0.15, 0.12], [-0.75, 0, 0], 1.5);
  kit.add(head, loft([[0, 0.118], [0.09, 0.145], [0.168, 0.077]], 8), gold, [0, 0.144, 0.124], [-0.75, 0, 0]);
  for (const s of [-1, 1]) kit.add(head, feather(0.21, 0.59), 0x516bdf, [s * 0.121, 0.071, 0.026], [0.5, -s * 0.7, 0]);
  kit.add(head, strand([[0, 0.18, 0.02], [0.07, 0.24, 0.2], [0.1, 0.12, 0.36]], 0.1, 0.02, 5, 4), mane, [0, 0, 0], [0, 0, 0], 0.15);
  for (const s of [-1, 1]) {
    kit.add(head, ball(0.045), 0x3a5ad0, [s * 0.16, 0.06, 0.18]);
    kit.add(head, spike(0.055, 0.22), coat, [s * 0.11, 0.17, -0.04], [-0.4, 0, s * -0.2]);
    // Barding: a gold-edged breast cloth.
    kit.add(body, turned(plate([[-0.42, 0.16], [0.42, 0.16], [0.36, -0.3], [0, -0.42], [-0.36, -0.3]], 0.06, 0.05), 0, s * Math.PI / 2), 0x4a6ad8, [s * 0.38, 0.06, -0.1]);
    kit.add(body, ball(0.09), gold, [s * 0.44, 0.02, -0.1], [0, 0, 0], 0.4);
  }
  kit.animate(p => { head.rotation.x = blow(p, 1.25 + Math.sin(p.time * 1.5) * 0.05, b => 0.85 + b * 0.6); });
  for (let i = -1; i <= 1; i++) chain(kit, body, { at: [i * 0.05, 0.14, -0.88], aim: [-0.35, Math.PI + i * 0.2], segments: 4, length: 1.15, r0: 0.12, r1: 0.03, color: i ? mane : 0xd7c4ff, curl: -0.18, sway: 0.3, speed: 3, phase: i });
  kit.add(body, ball(0.01), color);
  mantle(kit, body, stage, [0.31, 0.13, 0.41], gold, 0x413e85, 0x99ecff);
  if (stage === 2) for (const s of [-1, 1]) {
    kit.add(head, horn([[s * 0.1, 0.16, 0.1], [s * 0.37, 0.45, -0.06], [s * 0.52, 0.72, -0.37]], 0.064), gold);
    for (let i = 0; i < 5; i++) kit.add(body, feather(0.27, 1.18 - i * 0.135), i % 2 ? mane : coat, [s * 0.26, 0.21, 0.31], [0.53, -s * (0.53 + i * 0.22), 0], 0.2);
  }
  return kit.finish(2.5);
}

/** Three threats on one body: a lion's head, a goat's head and a serpent for a tail. */
export function chimera(color: number, stage = 0): CreatureRig {
  const kit = new Kit(), dark = shade(color, 0.45), mane = 0x8a2f1c, goatFur = 0xd8d0be, snakeSkin = 0x5fa83c;
  const body = quadruped(kit, { color, height: 1, length: 1.55, girth: 0.39, legThick: 0.13, foot: color, claw: 0xf0e6cc });
  const lionNeck = chain(kit, body, { at: [-0.16, 0.14, 0.62], aim: [0.55, 0.2], segments: 2, length: 0.5, r0: 0.3, r1: 0.26, color, curl: -0.25, sway: 0.08 });
  const lion = kit.joint(lionNeck.tip);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    kit.add(lion, spike(0.13, 0.44), i % 2 ? mane : 0xb8461f, [Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0], [Math.cos(a) * 1.15 - 0.35 * Math.abs(Math.cos(a)) , 0, -Math.sin(a) * 1.35 - (Math.cos(a) < 0 ? Math.sign(Math.sin(a) || 1) * 1.2 : 0)]);
  }
  kit.add(lion, rock(0.31), color, [0, 0.02, 0.12]);
  for (const s of [-1, 1]) kit.add(lion, horn([[s * 0.175, 0.24, 0.16], [s * 0.371, 0.443, 0.005], [s * 0.41, 0.656, 0.176]], 0.081), 0xffdb83);
  kit.add(lion, hull([[0, 0.17, 0.13], [0.16, 0.15, 0.11], [0.24, 0.07, 0.06]], 8), 0xf0c890, [0, -0.04, 0.32]);
  kit.add(lion, ball(0.06), 0x2a1c1c, [0, 0.05, 0.55]);
  const lionJaw = kit.joint(lion, [0, -0.15, 0.2]);
  kit.add(lionJaw, hull([[0, 0.15, 0.05], [0.18, 0.14, 0.06], [0.32, 0.06, 0.03]], 8), dark);
  const goatNeck = chain(kit, body, { at: [0.2, 0.24, 0.42], aim: [1.1, -0.35], segments: 3, length: 0.85, r0: 0.19, r1: 0.14, color: goatFur, curl: -0.3, sway: 0.1, phase: 2 });
  const goat = kit.joint(goatNeck.tip);
  kit.add(goat, hull([[-0.1, 0.12, 0.13], [0.04, 0.18, 0.17], [0.3, 0.12, 0.11, -0.02], [0.44, 0.09, 0.08, -0.03], [0.5, 0.04, 0.04, -0.03]], 8), goatFur);
  kit.add(goat, spike(0.06, 0.26), 0x8a8272, [0, -0.1, 0.3], [Math.PI - 0.2, 0, 0]);
  for (const s of [-1, 1] as const) {
    kit.add(lion, ball(0.055), 0xffe04a, [s * 0.14, 0.12, 0.36], [0, 0, 0], 1.8);
    kit.add(lion, spike(0.03, 0.13), 0xfff3da, [s * 0.09, -0.12, 0.48], [Math.PI, 0, 0]);
    kit.add(goat, ball(0.04), 0xff5a3d, [s * 0.14, 0.07, 0.16], [0, 0, 0], 1.8);
    kit.add(goat, horn([[s * 0.09, 0.14, 0], [s * 0.2, 0.42, -0.16], [s * 0.36, 0.36, -0.42], [s * 0.4, 0.12, -0.38]], 0.085), 0x4a3a38);
    wing(kit, body, { at: [s * 0.26, 0.34, 0.05], side: s, span: 2.2, chord: 1.2, bone: dark, membrane: 0x9a3a2a, rest: 0.5, speed: 5, detail: wingInlay(kit, stage, s, 2.2, dark, 0xff9f35) });
  }
  kit.animate(p => {
    lionJaw.rotation.x = blow(p, 0.1, b => 0.45 - b * 0.4);
    goat.rotation.x = blow(p, 0, b => b * 0.6);
  });
  // The tail is a snake that rears over the back.
  const snake = chain(kit, body, { at: [0, 0.12, -0.9], aim: [1.2, Math.PI], segments: 6, length: 1.9, r0: 0.15, r1: 0.1, color: snakeSkin, curl: 0.34, sway: 0.3, speed: 2.6 });
  kit.add(snake.tip, hull([[-0.05, 0.1, 0.08], [0.1, 0.19, 0.1], [0.28, 0.12, 0.07], [0.38, 0.04, 0.03]], 8), snakeSkin);
  for (const s of [-1, 1]) kit.add(snake.tip, ball(0.04), 0xfff36b, [s * 0.11, 0.07, 0.2], [0, 0, 0], 2);
  crest(kit, lion, stage, 0x762833, 0xffac33);
  crest(kit, goat, stage, 0x352739, 0xfb5643, 0.67);
  return kit.finish(2.4);
}

/** A walking siege engine: armour plates, tusks and a ram's horns. */
export function behemoth(color: number, stage = 0): CreatureRig {
  const kit = new Kit(), armour = 0x7d8494, trim = 0xd8432a, ivory = 0xf0e6cc;
  const body = quadruped(kit, { color, height: 1.08, length: 1.7, girth: 0.58, legThick: 0.22, stride: 4.5, foot: shade(color, 0.7), claw: ivory });
  for (let i = 0; i < 4; i++) {
    const w = 0.6 - Math.abs(i - 1) * 0.05;
    kit.add(body, loft([[-0.06, w * 0.96, 0.24], [0, w, 0.27], [0.1, w * 0.82, 0.24], [0.17, w * 0.4, 0.14]], 11), i % 2 ? trim : armour, [0, 0.4 - Math.abs(i - 1) * 0.03, 0.55 - i * 0.44], [-0.1, 0, 0]);
    kit.add(body, spike(0.13, 0.5), ivory, [0, 0.52, 0.52 - i * 0.44], [-0.3, 0, 0]);
    for (const s of [-1, 1]) kit.add(body, spike(0.09, 0.34), ivory, [s * 0.44, 0.44, 0.52 - i * 0.44], [-0.2, 0, s * -0.8]);
  }
  const head = kit.joint(body, [0, 0.06, 1]);
  kit.add(head, hull([[-0.2, 0.3, 0.3], [0.05, 0.42, 0.4, 0.02], [0.35, 0.36, 0.32], [0.62, 0.28, 0.22, -0.06], [0.76, 0.24, 0.18, -0.08], [0.84, 0.1, 0.08, -0.08]], 10), color);
  kit.add(head, block(0.6, 0.16, 0.42, 0.35), armour, [0, 0.34, 0.24], [0.25, 0, 0]);
  for (const s of [-1, 1]) {
    kit.add(head, plate([[0, 0.083], [s * 0.331, 0.211], [s * 0.273, 0.017], [0, -0.117]], 0.063), trim, [0, 0.136, 0.702], [-0.63, s * 0.39, 0]);
  }
  kit.add(head, horn([[0, 0.3, 0.52], [0, 0.6, 0.68], [0, 0.88, 0.6]], 0.13), ivory);
  for (const s of [-1, 1]) {
    kit.add(head, horn([[s * 0.26, -0.18, 0.6], [s * 0.4, -0.24, 0.94], [s * 0.34, 0.1, 1.2]], 0.105), ivory);
    kit.add(head, horn([[s * 0.36, 0.26, 0.06], [s * 0.78, 0.4, -0.08], [s * 0.94, 0.06, 0.12], [s * 0.78, -0.12, 0.4]], 0.17), 0x5a4a44);
    kit.add(head, ball(0.065), 0xffb03a, [s * 0.32, 0.12, 0.44], [0, 0, 0], 2);
    kit.add(head, ball(0.045), 0x17101c, [s * 0.11, -0.02, 0.82]);
  }
  kit.animate(p => { head.rotation.x = blow(p, Math.sin(p.time * 1.1) * 0.05, b => b * 0.55); });
  const tail = chain(kit, body, { at: [0, 0.1, -1.05], aim: [-0.3, Math.PI], segments: 4, length: 1.2, r0: 0.24, r1: 0.11, color, sway: 0.15, spikes: ivory });
  kit.add(tail.tip, rock(0.28), armour);
  for (let i = 0; i < 5; i++) kit.add(tail.tip, spike(0.09, 0.3), ivory, [0, 0, 0], [0, 0, i * 1.257]);
  mantle(kit, body, stage, [0.5, 0.27, 0.52], ivory, 0x452938, 0xff6121);
  if (stage === 2) for (const s of [-1, 1]) {
    kit.add(head, horn([[s * 0.28, 0.22, 0.39], [s * 0.52, 0.58, 0.23], [s * 0.41, 0.93, 0.52]], 0.128), ivory);
    kit.add(head, spike(0.084, 0.45), trim, [s * 0.15, 0.36, 0.24], [-0.52, 0, -s * 0.4]);
  }
  kit.add(body, box(0.02, 0.02, 0.02), color);
  return kit.finish(2.3);
}
