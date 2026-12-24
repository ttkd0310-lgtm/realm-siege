// Old powers of the wood: a stag-bodied god with a grove in its antlers, and a bent willow
// whose branches hang to its knees.
import { cloth, egg, loft, plate, strand } from '../comic/sculpt.ts';
import { ball, blow, breathe, horn, hull, Kit, leg, limb, shade, spike } from './creature-kit.ts';
import type { CreatureRig, V3 } from './creature-kit.ts';
import { mushrooms, runes, SIDES } from './creature-details.ts';
import { giantFrame } from './creature-giants.ts';

const leaf = (w: number, l: number): ReturnType<typeof plate> => plate([[0, 0], [w, l * 0.4], [0, l], [-w, l * 0.4]], w * 0.4, 0.02);

/** Four legs of woven root, the trunk of a giant, a skull for a face and antlers in full leaf. */
export function forestGod(color: number): CreatureRig {
  const kit = new Kit(), bark = 0x7a5a3c, dark = 0x4f3828, moss = 0x86b84a, green = color, light = 0xb8ff7a, bone = 0xf0e6cc;
  const body = kit.joint(kit.root, [0, 1.12, 0]);
  breathe(kit, body, 1.12, 0.3);
  kit.add(body, hull([[-1.05, 0.2, 0.2, 0.06], [-0.8, 0.42, 0.4, 0.02], [-0.25, 0.4, 0.38], [0.3, 0.46, 0.48], [0.62, 0.34, 0.42, 0.06]], 11), bark);
  // Roots twist along the barrel, moss lies over the back like a saddle cloth.
  for (const s of SIDES) {
    for (const [y, k] of [[0.18, 0.4], [-0.08, 0.46], [-0.26, 0.36]] as const) kit.add(body, strand([[s * k * 0.9, y + 0.1, 0.55], [s * k * 1.02, y - 0.06, 0.1], [s * k * 0.96, y + 0.1, -0.35], [s * k * 0.8, y, -0.85]], 0.075, 0.04, 5, 8), y > 0 ? dark : shade(bark, 1.15));
    for (let i = 0; i < 6; i++) kit.add(body, leaf(0.13, 0.42), i % 2 ? green : moss, [s * 0.34, 0.26, 0.32 - i * 0.23], [0, 0, s * -2.6]);
    leg(kit, body, { at: [s * 0.32, -0.1, 0.42], length: 1.08, thick: 0.13, color: bark, foot: dark, phase: s > 0 ? 0 : Math.PI, speed: 5 });
    leg(kit, body, { at: [s * 0.32, -0.08, -0.72], length: 1.08, thick: 0.145, color: bark, foot: dark, phase: s > 0 ? Math.PI : 0, speed: 5 });
  }
  kit.add(body, egg(0.36, 0.14, 0.72, 10, 4), moss, [0, 0.36, -0.28]);
  mushrooms(kit, body, [[[0.22, 0.44, -0.55], 0.16, 0], [[-0.2, 0.46, -0.3], 0.2, 0], [[0.08, 0.46, -0.8], 0.12, 0]], 0xe06a3a);
  for (let i = 0; i < 5; i++) kit.add(body, leaf(0.12, 0.6), i % 2 ? green : moss, [(i - 2) * 0.05, 0.16, -1], [-2.2, (i - 2) * 0.35, 0]);

  // The upper half rises where the neck of a stag would be.
  const trunk = kit.joint(body, [0, 0.3, 0.42]);
  kit.animate(p => { trunk.rotation.y = Math.sin(p.time * 0.9) * 0.06 + blow(p, 0, b => b * 0.34); trunk.rotation.x = blow(p, 0.04, b => 0.04 + b * 0.16); });
  kit.add(trunk, loft([[-0.25, 0.34, 0.32], [0.1, 0.27, 0.23], [0.5, 0.42, 0.3, 0, 0.03], [0.8, 0.5, 0.3], [0.98, 0.2, 0.18]], 10), bark);
  kit.add(trunk, ball(0.13), light, [0, 0.54, 0.3], [0, 0, 0], 1.8);
  for (const s of SIDES) {
    kit.add(trunk, strand([[s * 0.42, 0.86, 0.1], [s * 0.22, 0.66, 0.33], [s * 0.12, 0.36, 0.32], [s * 0.26, 0, 0.26]], 0.07, 0.04, 5, 7), dark);
    kit.add(trunk, strand([[s * 0.1, 0.54, 0.34], [s * 0.26, 0.42, 0.33], [s * 0.3, 0.2, 0.24]], 0.03, 0.012, 4, 5), light, [0, 0, 0], [0, 0, 0], 1.4);
  }
  // A mantle of leaves over shoulders and back.
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i - 4) * 0.42, r = 0.4 + row * 0.02;
    kit.add(trunk, leaf(0.14, 0.44), [green, moss, shade(green, 1.25)][(i + row) % 3], [Math.sin(a) * r * 1.2, 0.98 - row * 0.24, Math.cos(a) * r * 0.75], [Math.PI - 0.45, a + Math.PI, 0]);
  }
  const arm = (s: 1 | -1): { shoulder: ReturnType<Kit['joint']>; hand: ReturnType<Kit['joint']> } => {
    const shoulder = kit.joint(trunk, [s * 0.52, 0.8, 0]);
    kit.add(shoulder, egg(0.24, 0.2, 0.24, 8, 4), moss);
    kit.add(shoulder, limb(0.15, 0.11, 0.55), bark, [0, 0, 0], [Math.PI / 2, 0, s * 0.2]);
    const elbow = kit.joint(shoulder, [s * 0.11, -0.54, 0], [-0.75, 0, 0]);
    kit.add(elbow, limb(0.11, 0.17, 0.52), bark, [0, 0, 0], [Math.PI / 2, 0, 0]);
    kit.add(elbow, strand([[s * 0.1, 0, 0.06], [s * -0.1, -0.2, 0.13], [s * 0.12, -0.42, 0.12]], 0.04, 0.03, 5, 5), 0x5a9a3c);
    const hand = kit.joint(elbow, [0, -0.6, 0]);
    kit.add(hand, egg(0.19, 0.17, 0.2, 7, 4), dark);
    for (const k of [-0.12, 0, 0.12]) kit.add(hand, horn([[k, -0.05, 0.1], [k * 1.6, -0.18, 0.28], [k * 1.4, -0.36, 0.3]], 0.055), dark);
    return { shoulder, hand };
  };
  const right = arm(1), left = arm(-1);
  // A staff cut from a living tree: a hook of wood round a green light.
  kit.add(right.hand, strand([[0, 0, -1.1], [0.03, 0, 0], [0, 0.04, 1.1], [0, 0.4, 1.55], [0, 0.66, 1.2], [0, 0.46, 1]], 0.085, 0.045, 6, 14), bark, [0, 0, 0], [0.35, 0, 0]);
  kit.add(right.hand, ball(0.17, 1), light, [0, -0.02, 1.36], [0, 0, 0], 1.8);
  for (const [z, a] of [[0.7, 0.8], [0.95, -0.9], [0.5, -0.6]] as const) kit.add(right.hand, leaf(0.1, 0.32), moss, [0, -0.2, z], [0.2, 0, a]);
  for (let i = 0; i < 3; i++) { const a = i * 2.1; const wisp = kit.addMoving(left.hand, ball(0.07), light, [Math.sin(a) * 0.3, -0.35, Math.cos(a) * 0.3], [0, 0, 0], 2); kit.animate(p => { const t = p.time * 1.6 + a; wisp.position.set(Math.sin(t) * 0.32, -0.36 + Math.sin(t * 2) * 0.07, Math.cos(t) * 0.32); }); }
  kit.animate(p => {
    right.shoulder.rotation.x = blow(p, -0.15 + Math.sin(p.time * 1.2) * 0.05, b => -1.5 + b * 1.25);
    left.shoulder.rotation.x = blow(p, -0.45 + Math.sin(p.time * 1.1 + 1) * 0.08, b => -0.9 - b * 0.4);
  });

  const head = kit.joint(trunk, [0, 1.06, 0.1]);
  head.scale.setScalar(1.25);
  kit.animate(p => { head.rotation.y = Math.sin(p.time * 0.7) * 0.2; head.rotation.x = 0.06 + blow(p, 0, b => b * 0.15); });
  kit.add(head, limb(0.17, 0.15, 0.3), dark, [0, -0.2, -0.04], [-Math.PI / 2, 0, 0]);
  // The long skull of a stag.
  kit.add(head, hull([[-0.16, 0.15, 0.15], [0.02, 0.2, 0.18, 0.02], [0.2, 0.15, 0.13], [0.46, 0.09, 0.085, -0.05], [0.62, 0.08, 0.06, -0.08], [0.66, 0.04, 0.03, -0.08]], 9), bone, [0, 0.14, 0], [0.35, 0, 0]);
  for (const s of SIDES) {
    kit.add(head, ball(0.065), 0x1a1420, [s * 0.135, 0.13, 0.17]);
    kit.add(head, ball(0.04), light, [s * 0.15, 0.13, 0.2], [0, 0, 0], 2.6);
    kit.add(head, plate([[0, -0.05], [s * 0.34, 0.06], [0, 0.08]], 0.06), bark, [s * 0.16, 0.16, -0.04], [0, 0, s * -0.2]);
    for (let i = 0; i < 3; i++) kit.add(head, strand([[s * 0.06 * i, -0.02, 0.24 - i * 0.06], [s * 0.09 * i, -0.3, 0.26], [s * 0.05 * i, -0.62 + i * 0.1, 0.2]], 0.06, 0.012, 5, 4), i % 2 ? moss : 0x6f9a3a);
    // Antlers as wide as the god is tall, hung with leaves and lights.
    const beam: V3[] = [[s * 0.1, 0.3, -0.02], [s * 0.5, 0.62, -0.18], [s * 0.96, 1.05, -0.12], [s * 1, 1.62, 0.1]];
    kit.add(head, strand(beam, 0.095, 0.03, 6, 10), bone);
    for (const [a, b, c] of [[[0.36, 0.52, -0.13], [0.42, 0.86, 0.06], [0.36, 1.1, 0.24]], [[0.72, 0.8, -0.16], [0.64, 1.2, -0.06], [0.6, 1.5, 0.08]], [[0.9, 0.98, -0.13], [1.26, 1.12, 0], [1.44, 1.4, 0.12]]] as V3[][]) kit.add(head, horn([[s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], [s * c[0], c[1], c[2]]], 0.06), bone);
    [[0.5, 0.66, -0.2, 0.2], [0.98, 1.1, -0.14, 0.24], [1.02, 1.6, 0.08, 0.2], [0.62, 1.44, 0.04, 0.16], [1.36, 1.3, 0.08, 0.15]].forEach(([x, y, z, r], i) => {
      kit.add(head, egg(r, r * 0.72, r, 7, 4), i % 2 ? green : moss, [s * x, y, z]);
    });
    const lamp = kit.joint(head, [s * 1.2, 1.06, 0]);
    kit.add(lamp, limb(0.014, 0.014, 0.3, 4), dark, [0, 0, 0], [Math.PI / 2, 0, 0]);
    kit.add(lamp, ball(0.085), light, [0, -0.36, 0], [0, 0, 0], 2);
    kit.animate(p => { lamp.rotation.z = Math.sin(p.time * 1.8 + s) * 0.2; });
  }
  runes(kit, head, [[[0, 0.35, 0.06], 0.1]], light, 1.8);
  return kit.finish(3.1);
}

/** A stooped willow with a lantern: roots for legs, a hollow face and curtains of leaves. */
export function elderWillow(color: number): CreatureRig {
  const kit = new Kit(), bark = 0x8a7458, dark = 0x5e4c3a, moss = color, tones = [0x9fbf52, 0x84a844, 0xb8d468, 0x748f3a];
  const g = giantFrame(kit, { skin: bark, cloth: moss, width: 1.3, legLength: 0.52, torso: 1.05, armThick: 0.13, belly: 0.35, wrap: 0x6a8a3a });
  // Roots spread from the hips like the hem of a skirt.
  for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.35, x = Math.sin(a), z = Math.cos(a); kit.add(g.body, strand([[x * 0.4, 0.12, z * 0.34], [x * 0.72, -0.22, z * 0.62], [x * 0.98, -0.46, z * 0.86]], 0.13, 0.03, 6, 6), i % 2 ? dark : bark); }
  for (let i = 0; i < 9; i++) { const a = i * 0.698, y = 0.35 + (i % 3) * 0.24; kit.add(g.body, plate([[-0.06, -0.3], [0.05, -0.24], [0.08, 0.24], [0, 0.32], [-0.08, 0.16]], 0.09, 0.03), i % 2 ? dark : shade(bark, 1.15), [Math.sin(a) * 0.62, y, Math.cos(a) * 0.52], [0, a, 0]); }
  // A hollow in the chest where an owl has made its home.
  kit.add(g.body, egg(0.2, 0.24, 0.08, 8, 4), 0x2a2020, [0.04, 0.62, 0.52]);
  kit.add(g.body, egg(0.11, 0.14, 0.08, 7, 4), 0xc9a878, [0.04, 0.58, 0.56]);
  for (const s of SIDES) { kit.add(g.body, ball(0.035), 0xffd24a, [0.04 + s * 0.045, 0.63, 0.63], [0, 0, 0], 1.6); kit.add(g.body, spike(0.03, 0.09), 0xc9a878, [0.04 + s * 0.06, 0.69, 0.57]); }
  mushrooms(kit, g.body, [[[-0.52, 0.5, 0.34], 0.2, 0.6], [[-0.58, 0.28, 0.26], 0.15, 0.7]], 0xe8c25a);
  kit.add(g.head, loft([[-0.3, 0.32, 0.28], [0, 0.34, 0.32], [0.3, 0.3, 0.28], [0.5, 0.38, 0.36], [0.62, 0.16, 0.16]], 9), bark);
  kit.add(g.head, strand([[0, 0.22, 0.3], [0, 0.04, 0.52], [0.02, -0.08, 0.36]], 0.1, 0.06, 6, 5), dark);
  kit.add(g.head, cloth(0.4, 0.16, 0.85, 3, 0.06, 0.02), 0xc8d49a, [0, -0.1, 0.36]);
  for (const s of SIDES) {
    kit.add(g.head, ball(0.06), 0xffe88a, [s * 0.15, 0.18, 0.3], [0, 0, 0], 2);
    kit.add(g.head, egg(0.2, 0.06, 0.1, 7, 3), 0xc8d49a, [s * 0.16, 0.29, 0.32], [0, 0, s * -0.25]);
  }
  // The crown: a low dome with long strings of leaves that sway.
  for (const [i, [x, y, z, r]] of ([[0, 0.92, -0.05, 0.62], [-0.5, 0.74, 0, 0.42], [0.5, 0.76, -0.06, 0.44], [0, 0.72, -0.48, 0.42]] as const).entries()) kit.add(g.head, egg(r, r * 0.62, r, 9, 5), tones[i], [x, y, z]);
  for (let i = 0; i < 13; i++) {
    const a = 0.62 + (i / 12) * (Math.PI * 2 - 1.24), x = Math.sin(a), z = Math.cos(a), long = 1.15 + (i % 3) * 0.22, string = kit.joint(g.head, [x * 0.74, 0.86, z * 0.62 - 0.05]);
    kit.add(string, strand([[0, 0, 0], [x * 0.26, -0.12, z * 0.22], [x * 0.32, -long * 0.6, z * 0.28], [x * 0.26, -long, z * 0.24]], 0.11, 0.03, 5, 7, 0.6), tones[i % 4]);
    for (let k = 0; k < 4; k++) kit.add(string, leaf(0.09, 0.28), tones[(i + k + 1) % 4], [x * 0.33, -0.28 - k * long * 0.2, z * 0.29], [Math.PI, a, (k % 2 ? 1 : -1) * 0.5]);
    kit.animate(p => { string.rotation.x = Math.sin(p.time * 1.4 + i * 0.8) * 0.1 - (p.moving ? z * 0.12 : 0); string.rotation.z = Math.cos(p.time * 1.2 + i) * 0.08; });
  }
  // It walks with a lantern on a crook.
  kit.add(g.leftHand, strand([[0, 0.04, -0.8], [0, 0, 0.3], [0, 0.1, 1.2], [0, -0.16, 1.5], [0, -0.42, 1.3]], 0.06, 0.035, 6, 10), dark);
  const lamp = kit.joint(g.leftHand, [0, -0.4, 1.3]);
  kit.add(lamp, loft([[-0.14, 0.09], [-0.1, 0.14], [0.1, 0.13], [0.2, 0.03]], 6), 0xffd86a, [0, 0, 0], [-Math.PI / 2, 0, 0], 1.6);
  kit.animate(p => { lamp.rotation.y = Math.sin(p.time * 2) * 0.2; });
  return kit.finish(2.7);
}
