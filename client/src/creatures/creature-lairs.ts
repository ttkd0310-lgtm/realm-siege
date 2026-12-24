// Guardians of the caves outside the castle: the cave lord, the spider mother and the lady of lost souls.
import { cloth, egg, loft, plate, strand } from '../comic/sculpt.ts';
import { ball, blow, breathe, horn, hull, Kit, limb, rock, shade, spike } from './creature-kit.ts';
import type { CreatureRig } from './creature-kit.ts';
import { giantFrame } from './creature-giants.ts';
import { barbs, mushrooms, SIDES } from './creature-details.ts';

const BONE = 0xf0e6cc;

/** A troll grown into its cave: stone hide, crystals on the back, a beast's skull for a helm. */
export function lairOgre(color: number): CreatureRig {
  const kit = new Kit(), hide = 0x7d8a7c, stone = 0x6a6a72, gem = 0x4fe0d0;
  const g = giantFrame(kit, { skin: hide, cloth: 0x5a4030, width: 1.35, legLength: 0.62, torso: 1, armThick: 0.19, belly: 0.8, claw: BONE, foot: stone });
  for (const [x, y, z, k, lean] of [[0, 1.05, -0.42, 0.62, 0], [-0.36, 0.95, -0.36, 0.46, 0.4], [0.38, 0.92, -0.36, 0.5, -0.45], [0.1, 0.62, -0.5, 0.36, -0.2], [-0.2, 0.55, -0.48, 0.3, 0.3]] as const) {
    kit.add(g.body, loft([[-0.12, k * 0.2], [k * 0.5, k * 0.27], [k * 1.25, 0.01]], 5), gem, [x, y, z], [-0.75, 0, lean], 0.75);
  }
  for (const s of [-1, 1]) {
    kit.add(g.body, rock(0.34), stone, [s * 0.76, 0.98, -0.02]);
    kit.add(g.body, rock(0.2), shade(stone, 1.25), [s * 0.92, 1.12, 0.14]);
  }
  // Stone grown into the hide, moss, cave fungus and small crystals on arms and brow.
  for (const [x, y, z, k] of [[-0.42, 0.62, 0.36, 0.13], [0.5, 0.5, 0.34, 0.15], [0.46, 0.76, 0.3, 0.1], [-0.56, 0.4, 0.2, 0.11], [0.3, 0.28, 0.62, 0.1]] as const) kit.add(g.body, egg(k, k * 0.85, k * 0.6, 6, 3), stone, [x, y, z], [0, Math.atan2(x, z), 0.4]);
  for (const s of SIDES) kit.add(g.body, egg(0.26, 0.08, 0.24, 7, 3), 0x6f8f4a, [s * 0.76, 1.29, -0.04]);
  mushrooms(kit, g.body, [[[-0.7, 1.3, 0.12], 0.2, 0.3], [[-0.84, 1.2, 0], 0.15, 0.6], [[0.82, 1.26, -0.1], 0.18, -0.4]], 0x8ae8d8);
  for (const [hand, s] of [[g.rightHand, 1], [g.leftHand, -1]] as const) for (const [y, z] of [[0.2, -0.16], [0.36, -0.12]] as const) kit.add(hand, spike(0.07, 0.3), gem, [s * 0.12, y, z], [-1.4, 0, s * -0.4], 0.75);
  // Trophies on a cord across the belly.
  kit.add(g.body, limb(0.05, 0.05, 1.15), 0x3e2a1c, [-0.48, 0.92, 0.32], [0.62, 0.72, 0]);
  for (const [x, y] of [[-0.24, 0.66], [0.1, 0.48]] as const) kit.add(g.body, egg(0.11, 0.13, 0.11, 7, 4), BONE, [x, y, 0.64]);
  kit.add(g.head, loft([[-0.2, 0.24, 0.22, 0, 0.08], [0, 0.32, 0.31, 0, 0.03], [0.22, 0.28, 0.27], [0.36, 0.14, 0.14]], 10), hide);
  kit.add(g.head, egg(0.3, 0.13, 0.22, 9, 4), shade(hide, 0.78), [0, -0.1, 0.17]);
  kit.add(g.head, loft([[0.2, 0.34, 0.33, 0, 0.02], [0.3, 0.31, 0.32, 0, 0.02], [0.46, 0.17, 0.2]], 9), BONE);
  kit.add(g.head, plate([[-0.1, 0.2], [0.1, 0.2], [0.05, -0.16], [-0.05, -0.16]], 0.12, 0.06), BONE, [0, 0.12, 0.36], [-0.15, 0, 0]);
  for (const s of [-1, 1]) {
    kit.add(g.head, ball(0.06), gem, [s * 0.16, 0.11, 0.32], [0, 0, 0], 2);
    kit.add(g.head, horn([[s * 0.26, 0.28, 0], [s * 0.6, 0.36, 0.08], [s * 0.68, 0.72, 0.2]], 0.12), 0x4a3c34);
    kit.add(g.head, horn([[s * 0.17, -0.1, 0.32], [s * 0.25, 0, 0.42], [s * 0.22, 0.2, 0.42]], 0.06), 0xfff3da);
  }
  // A stalagmite torn from the floor.
  kit.add(g.rightHand, loft([[-0.35, 0.1], [0.4, 0.14], [0.9, 0.3], [1.35, 0.42], [1.6, 0.34], [1.7, 0.12]], 7), stone, [0, 0, 0.05], [Math.PI / 2 - 0.1, 0, 0]);
  for (const [a, z] of [[0.4, 1.25], [2.5, 1.4], [4.4, 1.15]] as const) kit.add(g.rightHand, spike(0.11, 0.42), gem, [Math.sin(a) * 0.36, 0.14 + Math.cos(a) * 0.36, z], [0, 0, -a], 0.75);
  kit.add(g.leftHand, ball(0.01), color);
  return kit.finish(2.35);
}

/** A mother spider with a pale skull on her abdomen and her brood's eggs on her back. */
export function lairSpider(color: number): CreatureRig {
  const kit = new Kit(), shell = 0x6a5a92, dark = 0x463c68, mark = 0xff5a3a;
  const body = kit.joint(kit.root, [0, 0.95, 0]);
  breathe(kit, body, 0.95, 0.35);
  const tail = kit.joint(body, [0, 0.1, -0.35]);
  kit.add(tail, hull([[-1.75, 0.06, 0.06, 0.1], [-1.5, 0.42, 0.4, 0.2], [-0.9, 0.8, 0.74, 0.28], [-0.35, 0.62, 0.56, 0.16], [0.05, 0.22, 0.2]], 12), shell);
  // The skull is what the player sees first from above.
  kit.add(tail, plate([[-0.3, 0.32], [0, 0.42], [0.3, 0.32], [0.33, 0], [0.16, -0.16], [0.13, -0.38], [-0.13, -0.38], [-0.16, -0.16], [-0.33, 0]], 0.14, 0.08), BONE, [0, 1.02, -0.86], [-Math.PI / 2 + 0.12, 0, 0]);
  for (const s of [-1, 1]) {
    kit.add(tail, egg(0.1, 0.05, 0.12, 7, 3), mark, [s * 0.14, 1.13, -0.94], [0, 0, 0], 1.3);
    for (const [y, z, r] of [[0.62, -0.5, 0.2], [0.56, -1.12, 0.22], [0.3, -0.8, 0.17]] as const) kit.add(tail, ball(r), 0xdff2a0, [s * (0.55 + (r - 0.17) * 2), y, z], [0, 0, 0], 0.55);
  }
  // Bristles, bands of shell and threads of web between the eggs.
  for (const [x, y, z] of [[0.36, 0.86, -0.42], [0.5, 0.78, -0.84], [0.42, 0.74, -1.3], [0.16, 0.86, -1.42]] as const) for (const s of SIDES) kit.add(tail, spike(0.05, 0.34), 0x17101c, [s * x, y, z], [(z + 0.85) * 0.8, 0, -s * x * 1.4]);
  for (const [z, w, h, up] of [[-0.42, 0.67, 0.61, 0.18], [-1.28, 0.62, 0.58, 0.24]] as const) kit.add(tail, loft([[-0.05, w * 0.96, h * 0.96], [0, w * 1.05, h * 1.05], [0.05, w * 0.96, h * 0.96]], 12), dark, [0, up, z], [Math.PI / 2, 0, 0]);
  for (const s of SIDES) kit.add(tail, strand([[s * 0.62, 0.8, -0.46], [s * 0.8, 0.6, -0.8], [s * 0.72, 0.74, -1.12]], 0.02, 0.02, 4, 5), 0xf4f0ff);
  kit.animate(p => { tail.rotation.x = Math.sin(p.time * 1.6) * 0.06 + blow(p, 0, b => b * 0.2); });
  kit.add(body, hull([[-0.45, 0.24, 0.22], [0, 0.42, 0.34, 0.04], [0.4, 0.34, 0.28, 0.02], [0.6, 0.16, 0.16]], 10), dark);
  const head = kit.joint(body, [0, 0.02, 0.58]);
  kit.add(head, egg(0.33, 0.28, 0.32, 9, 5), shell, [0, 0.04, 0.08]);
  for (const s of [-1, 1]) {
    for (const [x, y, z, r] of [[0.1, 0.16, 0.34, 0.08], [0.23, 0.2, 0.24, 0.055], [0.08, 0.28, 0.22, 0.05]] as const) kit.add(head, ball(r), 0xffd23d, [s * x, y, z], [0, 0, 0], 1.8);
    kit.add(head, horn([[s * 0.12, -0.08, 0.32], [s * 0.24, -0.26, 0.56], [s * 0.05, -0.52, 0.52]], 0.09), BONE);
    kit.add(head, horn([[s * 0.16, 0.24, 0], [s * 0.3, 0.52, -0.04], [s * 0.18, 0.78, 0.06]], 0.07), 0x17101c);
    for (let i = 0; i < 4; i++) {
      const hip = kit.joint(body, [s * 0.3, 0.06, 0.36 - i * 0.24]), aim = [1.15, 0.42, -0.4, -1.2][i], out = s * [1.05, 1.5, 1.5, 1.15][i];
      kit.add(hip, strand([[0, 0, 0], [out * 0.45, 0.82, aim * 0.5], [out * 0.95, 0.24, aim * 0.95], [out * 1.2, -0.96, aim * 1.25]], 0.15, 0.03, 6, 9), i % 2 ? shell : dark);
      kit.add(hip, ball(0.13), mark, [out * 0.47, 0.8, aim * 0.52], [0, 0, 0], 0.25);
      barbs(kit, hip, [[out * 0.7, 0.62, aim * 0.72], [out * 0.92, 0.3, aim * 0.92], [out * 1.06, -0.3, aim * 1.08]], 0.035, BONE, s);
      kit.animate(p => {
        hip.rotation.y = p.moving ? Math.sin(p.time * 7 + i * Math.PI + (s > 0 ? Math.PI : 0)) * 0.22 : 0;
        // The front pair rears up to stab.
        hip.rotation.x = i === 0 ? blow(p, 0, b => -0.55 + b * 0.65) : 0;
      });
    }
  }
  kit.animate(p => { head.rotation.x = blow(p, Math.sin(p.time * 1.4) * 0.07, b => b * 0.35); });
  kit.add(head, ball(0.01), color);
  return kit.finish(2.3);
}

/** A queen's ghost: a torn gown over nothing, antlers of ice and hair that drifts as if under water. */
export function lairWraith(color: number): CreatureRig {
  const kit = new Kit(), gown = 0x3f6f8f, pale = 0xcdeef2, glow = 0x8affea, deep = 0x24384f;
  const body = kit.joint(kit.root, [0, 1.2, 0]);
  kit.animate(p => { body.position.y = 1.2 + Math.sin(p.time * 1.7) * 0.12; body.rotation.x = p.moving ? 0.22 : 0.04; });
  kit.add(body, loft([[-0.95, 0.5, 0.46, 0, -0.16], [-0.55, 0.44, 0.38, 0, -0.08], [-0.1, 0.27, 0.23], [0.2, 0.19, 0.16], [0.5, 0.28, 0.2], [0.68, 0.2, 0.15], [0.78, 0.09, 0.09]], 11), gown);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), rag = kit.joint(body, [x * 0.38, -0.55, z * 0.34 - 0.08]);
    kit.add(rag, strand([[0, 0, 0], [x * 0.16, -0.32, z * 0.16], [x * 0.1, -0.68 - (i % 3) * 0.12, z * 0.1 - 0.14]], 0.17, 0.015, 5, 5, 0.45), i % 2 ? gown : deep);
    kit.animate(p => { rag.rotation.x = Math.sin(p.time * 2.2 + i * 1.7) * 0.18 + (p.moving ? 0.3 : 0); });
  }
  kit.add(body, plate([[-0.12, 0.16], [0, 0.24], [0.12, 0.16], [0, -0.2]], 0.1, 0.05), glow, [0, 0.4, 0.22], [0, 0, 0], 1.4);
  kit.add(body, cloth(0.62, 1.1, 1.5, 4, 0.08, 0.4), deep, [0, 0.66, -0.2]);
  for (const s of [-1, 1]) {
    kit.add(body, loft([[0, 0.17], [0.12, 0.2], [0.3, 0.02]], 6), pale, [s * 0.32, 0.56, 0], [0, 0, -s * 0.9]);
    const arm = kit.joint(body, [s * 0.32, 0.58, 0.02]);
    kit.add(arm, strand([[0, 0, 0], [s * 0.3, -0.26, 0.12], [s * 0.36, -0.46, 0.5]], 0.11, 0.06, 6, 6), pale);
    for (let i = -1; i <= 1; i++) kit.add(arm, horn([[s * 0.36, -0.46, 0.5], [s * 0.38 + i * 0.1, -0.44, 0.72], [s * 0.36 + i * 0.13, -0.62, 0.9]], 0.05), pale);
    kit.add(arm, ball(0.12), glow, [s * 0.38, -0.36, 0.68], [0, 0, 0], 1.3);
    kit.animate(p => { arm.rotation.x = blow(p, Math.sin(p.time * 1.6 + s) * 0.14, b => -0.9 + b * 0.75); });
  }
  // Folds, frost along the shoulders, a rope of pearls and shards caught in the train.
  for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.35; kit.add(body, strand([[Math.sin(a) * 0.23, 0, Math.cos(a) * 0.2], [Math.sin(a) * 0.39, -0.42, Math.cos(a) * 0.34 - 0.05], [Math.sin(a) * 0.5, -0.9, Math.cos(a) * 0.46 - 0.15]], 0.03, 0.05, 4, 4), i % 2 ? shade(gown, 1.25) : shade(gown, 0.7)); }
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.32; kit.add(body, ball(0.032), 0xffffff, [Math.sin(a) * 0.25, 0.62 - Math.cos(a) * 0.12, 0.08 + Math.cos(a) * 0.14], [0, 0, 0], 0.4); }
  for (const s of SIDES) for (const [x, y, l, lean] of [[0.24, 0.68, 0.34, 0.35], [0.4, 0.62, 0.42, 0.8]] as const) kit.add(body, spike(0.06, l), 0xbff8ff, [s * x, y, -0.06], [-0.3, 0, -s * lean], 0.5);
  for (const [x, y] of [[-0.3, -0.2], [0.26, -0.35], [0, -0.55], [-0.16, 0.1], [0.2, 0.05]] as const) kit.add(body, plate([[-0.05, 0], [0, -0.12], [0.05, 0], [0, 0.12]], 0.06), glow, [x, y, -0.42 - (0.5 - y) * 0.12], [0.25, 0, x], 0.9);
  const head = kit.joint(body, [0, 0.96, 0.05]);
  head.scale.setScalar(1.25);
  kit.add(head, loft([[-0.2, 0.09, 0.1, 0, 0.06], [-0.04, 0.17, 0.18, 0, 0.02], [0.14, 0.17, 0.17], [0.25, 0.08, 0.09]], 10), pale);
  for (const s of [-1, 1]) {
    kit.add(head, egg(0.05, 0.035, 0.04, 6, 3), glow, [s * 0.075, 0.03, 0.18], [0, 0, s * 0.35], 2.2);
    kit.add(head, horn([[s * 0.1, 0.18, 0], [s * 0.36, 0.42, -0.04], [s * 0.34, 0.86, 0.04]], 0.06), 0xbff8ff, [0, 0, 0], [0, 0, 0], 0.5);
    kit.add(head, horn([[s * 0.3, 0.38, -0.03], [s * 0.54, 0.5, 0.04], [s * 0.58, 0.7, 0.1]], 0.04), 0xbff8ff, [0, 0, 0], [0, 0, 0], 0.5);
  }
  kit.add(head, egg(0.04, 0.06, 0.03, 6, 3), 0x1c2a3a, [0, -0.09, 0.18]);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i - 3) * 0.42, x = Math.sin(a), z = Math.cos(a), lock = kit.joint(head, [x * 0.12, 0.12, z * 0.12]);
    kit.add(lock, strand([[0, 0, 0], [x * 0.26, 0, z * 0.3], [x * 0.42, -0.36, z * 0.6], [x * 0.38, -0.8, z * 0.78]], 0.085, 0.012, 5, 7), i % 2 ? 0xe9fbff : 0xa9dce8);
    kit.animate(p => { lock.rotation.x = Math.sin(p.time * 1.5 + i) * 0.16; lock.rotation.z = Math.cos(p.time * 1.2 + i) * 0.1; });
  }
  kit.add(head, ball(0.01), color);
  return kit.finish(2.6);
}
