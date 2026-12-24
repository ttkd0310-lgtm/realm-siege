// What flies through the air in a common attack. Every missile points along +Z and is about
// the size of the hand that threw it; colours are part of the model.
import type { BufferGeometry } from 'three';
import type { Missile } from './attack-styles.ts';
import type { Shape } from './comic-marks.ts';
import { Figure, fuse, STILL } from './figure.ts';
import { bone, egg, hoop, loft, plate, strand, thorn, turned } from './sculpt.ts';

export interface MissileLook {
  /** Metres per second, and the longest a flight may take. */ speed: number; longest: number;
  /** Height of the curve as a share of the distance. */ arc: number;
  trail: number; wide: number; magic: boolean;
  spin?: [x: number, y: number, z: number, perSecond: number];
  hit: [shape: Shape, size: number, life: number];
  /** Stays tied to the hand by a rope, which hangs a moment after the hit. */ rope?: boolean;
}

export const MISSILES: Record<Missile, MissileLook> = {
  arrow: { speed: 80, longest: 0.5, arc: 0.1, trail: 5, wide: 0.5, magic: false, hit: ['star', 0.6, 0.18] },
  bolt: { speed: 105, longest: 0.42, arc: 0.03, trail: 8, wide: 0.75, magic: false, hit: ['star', 0.8, 0.2] },
  javelin: { speed: 58, longest: 0.6, arc: 0.12, trail: 5, wide: 0.7, magic: false, hit: ['star', 0.9, 0.24] },
  axe: { speed: 42, longest: 0.7, arc: 0.12, trail: 4, wide: 1.3, magic: false, spin: [1, 0, 0, 24], hit: ['slash', 1.1, 0.28] },
  rock: { speed: 45, longest: 0.95, arc: 0.3, trail: 3, wide: 2.4, magic: false, spin: [1, 0.4, 0, 6], hit: ['puff', 1.4, 0.5] },
  fire: { speed: 48, longest: 0.7, arc: 0.12, trail: 7, wide: 1.8, magic: true, spin: [0, 0, 1, 9], hit: ['puff', 0.95, 0.4] },
  frost: { speed: 62, longest: 0.6, arc: 0.06, trail: 6, wide: 1.2, magic: true, spin: [0, 0, 1, 7], hit: ['ice', 1.15, 0.4] },
  holy: { speed: 58, longest: 0.6, arc: 0.1, trail: 7, wide: 1.4, magic: true, spin: [0, 0, 1, 5], hit: ['cross', 1.1, 0.36] },
  venom: { speed: 40, longest: 0.8, arc: 0.24, trail: 4, wide: 1.3, magic: true, hit: ['puff', 1, 0.5] },
  wind: { speed: 60, longest: 0.6, arc: 0.03, trail: 6, wide: 1.8, magic: true, spin: [0, 0, 1, 14], hit: ['slash', 1.2, 0.3] },
  leaf: { speed: 50, longest: 0.65, arc: 0.14, trail: 5, wide: 1, magic: true, spin: [0, 0, 1, 12], hit: ['star', 0.85, 0.3] },
  void: { speed: 42, longest: 0.75, arc: 0.06, trail: 6, wide: 1.9, magic: true, spin: [0, 0, 1, -10], hit: ['star', 1.1, 0.42] },
  skull: { speed: 38, longest: 0.8, arc: 0.14, trail: 7, wide: 1.6, magic: true, hit: ['claw', 1, 0.36] },
  net: { speed: 36, longest: 0.8, arc: 0.2, trail: 2, wide: 1, magic: false, spin: [0, 0, 1, 8], hit: ['wave', 1.2, 0.35] },
  harpoon: { speed: 46, longest: 0.7, arc: 0.1, trail: 0, wide: 0.55, magic: false, rope: true, hit: ['star', 1.5, 0.34] },
  magic: { speed: 60, longest: 0.7, arc: 0.18, trail: 6, wide: 1.3, magic: true, hit: ['star', 0.85, 0.28] },
  spark: { speed: 90, longest: 0.4, arc: 0, trail: 4, wide: 1, magic: true, hit: ['star', 0.9, 0.26] },
  // Aimed skills of the heroes; how they fly is told by the server, see hero-shots.ts.
  crescent: { speed: 30, longest: 1, arc: 0, trail: 5, wide: 2, magic: true, hit: ['star', 1.5, 0.28] },
  orb: { speed: 34, longest: 1, arc: 0, trail: 5, wide: 3, magic: true, hit: ['star', 1.5, 0.28] },
  greataxe: { speed: 26, longest: 1, arc: 0, trail: 0, wide: 1, magic: true, hit: ['star', 1.5, 0.28] },
  lance: { speed: 55, longest: 1, arc: 0, trail: 9, wide: 2, magic: true, hit: ['star', 1.5, 0.28] },
};

/** A shape lofted along +Z instead of up. */
const along = (rings: Parameters<typeof loft>[0], sides = 7): BufferGeometry => turned(loft(rings, sides), Math.PI / 2);

const DRAW: Record<Missile, (f: Figure) => void> = {
  arrow: f => {
    f.add(bone([0, 0, -0.7], [0, 0, 0.6], 0.045, 0.045, 5), 0xd8b88a).add(along([[0.5, 0.13], [0.95, 0.01]], 4), 0xe8eef8, STILL, 0.3).add(hoop([0, 0, 0.42], [0, 0, 0.52], 0.075, 5), 0x8a2f26);
    for (const a of [0, 2.1, 4.2]) f.add(plate([[0, 0], [0.18, -0.1], [0.18, -0.36], [0, -0.28]], 0.03).rotateX(Math.PI / 2).translate(0, 0, -0.35).rotateZ(a), 0xf4f0e4);
  },
  bolt: f => { f.add(bone([0, 0, -0.6], [0, 0, 0.6], 0.075, 0.075, 5), 0x7a5232).add(along([[0.5, 0.2], [0.62, 0.17], [1.15, 0.01]], 4), 0xf4f8ff, STILL, 0.5).add(along([[-0.75, 0.16], [-0.5, 0.05]], 4), 0xc23a3a); },
  javelin: f => { f.add(bone([0, 0, -1.2], [0, 0, 0.9], 0.07, 0.07, 6), 0x8a5a34).add(along([[0.8, 0.08], [1.05, 0.2], [1.75, 0.01]], 4), 0xd8dde8, STILL, 0.3).add(egg(0.12, 0.12, 0.22, 6, 3).translate(0, 0, 0.7), 0xd8432a); },
  axe: f => {
    f.add(bone([0, -0.65, 0], [0, 0.6, 0], 0.07, 0.06, 5), 0x7a5232).add(egg(0.1, 0.12, 0.1, 6, 3).translate(0, -0.68, 0), 0xd8432a);
    for (const h of [-0.4, -0.2]) f.add(hoop([0, h, 0], [0, h + 0.1, 0], 0.1, 5), 0x4a2e1c);
    for (const s of [-1, 1]) f.add(turned(plate([[0, 0.22], [0.5, 0.05], [0.58, 0.45], [0.5, 0.85], [0, 0.6]], 0.12), 0, s > 0 ? Math.PI / 2 : -Math.PI / 2), 0xff8a3a, STILL, 0.7);
  },
  rock: f => { f.add(egg(0.62, 0.55, 0.6, 7, 4), 0x8a7f74).add(egg(0.4, 0.4, 0.36, 6, 3).translate(0.3, 0.22, 0.2), 0xa0958a).add(egg(0.34, 0.3, 0.36, 5, 3).translate(-0.3, -0.18, 0.24), 0x766c62).add(egg(0.3, 0.12, 0.3, 6, 3).translate(-0.1, 0.48, -0.12), 0x7f9a52); },
  fire: f => { f.add(egg(0.36, 0.36, 0.4, 8, 5).translate(0, 0, 0.1), 0xffd64a, STILL, 1.4); for (let i = 0; i < 5; i++) { const a = i * 1.257; f.add(strand([[Math.sin(a) * 0.24, Math.cos(a) * 0.24, 0.15], [Math.sin(a + 0.5) * 0.36, Math.cos(a + 0.5) * 0.36, -0.4], [Math.sin(a + 1) * 0.12, Math.cos(a + 1) * 0.12, -1]], 0.2, 0.02, 5, 4), i % 2 ? 0xff5a1a : 0xff8a22, STILL, 1); } },
  frost: f => { f.add(along([[-0.7, 0.04], [0, 0.26], [1, 0.01]], 5), 0xc8f4ff, STILL, 0.9); for (const a of [0.5, 2.6, 4.7]) f.add(along([[-0.5, 0.02], [-0.1, 0.13], [0.45, 0.01]], 4).translate(Math.sin(a) * 0.28, Math.cos(a) * 0.28, -0.1), 0x6fcaf4, STILL, 0.8); },
  holy: f => { for (const a of [0, Math.PI / 2]) f.add(plate([[0, 0.7], [0.13, 0.13], [0, -0.7], [-0.13, 0.13]], 0.16).rotateZ(a), 0xffe27a, STILL, 1.2); f.add(egg(0.24, 0.24, 0.42, 7, 4), 0xfffbe0, STILL, 1.6); },
  venom: f => { f.add(egg(0.36, 0.36, 0.46, 8, 5), 0xa6e83a, STILL, 0.7).add(egg(0.2, 0.2, 0.24, 6, 3).translate(0.12, 0.2, -0.45), 0x7fc42a, STILL, 0.5).add(egg(0.13, 0.13, 0.15, 6, 3).translate(-0.12, 0, -0.75), 0xc8f46a, STILL, 0.7); },
  wind: f => { for (const a of [0, 2.094, 4.189]) f.add(plate([[0, 0], [0.5, 0.25], [0.85, 0.75], [0.35, 0.5]], 0.09).rotateZ(a), 0xd4fff2, STILL, 0.9); },
  leaf: f => { for (const a of [0, 2.094, 4.189]) f.add(turned(plate([[0, 0.5], [0.2, 0.1], [0, -0.42], [-0.2, 0.1]], 0.07), Math.PI / 2 - 0.4).translate(0, 0.22, 0).rotateZ(a), a ? 0x7be05a : 0xc8f46a, STILL, 0.45); },
  void: f => { f.add(egg(0.34, 0.34, 0.34, 8, 5), 0x1a0c2c); for (let i = 0; i < 4; i++) { const a = i * 1.571; f.add(strand([[Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0.1], [Math.sin(a + 0.8) * 0.56, Math.cos(a + 0.8) * 0.56, -0.05], [Math.sin(a + 1.7) * 0.66, Math.cos(a + 1.7) * 0.66, -0.3]], 0.12, 0.02, 5, 5), 0xb878ff, STILL, 1.2); } },
  skull: f => {
    f.add(egg(0.34, 0.36, 0.36, 8, 5), 0xf2ecd4, STILL, 0.5).add(egg(0.22, 0.15, 0.2, 7, 3).translate(0, -0.3, 0.12), 0xe0d6b8, STILL, 0.4);
    for (const s of [-1, 1]) f.add(egg(0.1, 0.12, 0.08, 6, 3).translate(s * 0.14, 0.02, 0.33), 0x2a1038).add(strand([[s * 0.16, 0.1, -0.2], [s * 0.3, 0.2, -0.6], [s * 0.1, 0.05, -1.1]], 0.16, 0.02, 5, 4), 0x9affd0, STILL, 0.9);
  },
  net: f => { for (let i = 0; i < 6; i++) { const a = i * 1.047; f.add(bone([0, 0, 0.1], [Math.sin(a) * 0.8, Math.cos(a) * 0.8, -0.1], 0.04, 0.04, 4), 0xe8d8b0).add(bone([Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0], [Math.sin(a + 1.047) * 0.5, Math.cos(a + 1.047) * 0.5, 0], 0.035, 0.035, 4), 0xe8d8b0).add(egg(0.1, 0.1, 0.1, 5, 3).translate(Math.sin(a) * 0.8, Math.cos(a) * 0.8, -0.1), 0x6a6470); } },
  harpoon: f => {
    f.add(bone([0, 0, -1.7], [0, 0, 1], 0.1, 0.1, 6), 0x5a3a26).add(along([[0.8, 0.14], [1.1, 0.34], [2.1, 0.01]], 4), 0xe8edf5, STILL, 0.4);
    // Barbs that point back, and a red rag so the threat is seen from afar.
    for (const a of [0, 2.094, 4.189]) f.add(plate([[0.05, 0], [0.62, -0.75], [0.3, -0.3], [0.05, -0.35]], 0.09).rotateX(Math.PI / 2).translate(0, 0, 1.35).rotateZ(a), 0xff5a2a, STILL, 0.9);
    for (const s of [-1, 1]) f.add(strand([[0, 0, 0.5], [s * 0.35, 0.1, 0], [s * 0.2, -0.05, -0.7]], 0.17, 0.03, 5, 4), 0xd8321f, STILL, 0.5);
  },
  magic: f => { f.add(turned(thorn(0.26, 0.7, 6), Math.PI / 2), 0xffffff, STILL, 1.2).add(turned(thorn(0.26, 0.5, 6), -Math.PI / 2), 0xe4eaff, STILL, 1); },
  spark: f => { f.add(egg(0.2, 0.2, 0.3, 6, 3), 0xffffff, STILL, 1.5); },
  // Lying flat, its belly forward.
  crescent: f => {
    const arc = (r: number, w: number): Array<[number, number]> => { const out: Array<[number, number]> = []; for (let i = 0; i <= 10; i++) { const a = (i / 10 - 0.5) * 2.7; out.push([Math.sin(a) * r, Math.cos(a) * r - r * 0.5]); } for (let i = 9; i > 0; i--) { const a = (i / 10 - 0.5) * 2.7; out.push([Math.sin(a) * r * 0.98, Math.cos(a) * r - r * 0.5 - w * Math.cos(a * 1.16)]); } return out; };
    f.add(plate(arc(2, 0.95), 0.3).rotateX(Math.PI / 2), 0xffc63a, STILL, 1).add(plate(arc(1.9, 0.45), 0.42).rotateX(Math.PI / 2), 0xfffbe0, STILL, 1.5);
  },
  orb: f => {
    f.add(egg(0.62, 0.62, 0.62, 10, 6), 0xdfe8ff, STILL, 1.5);
    for (let i = 0; i < 6; i++) { const a = i * 1.047; f.add(strand([[0, Math.sin(a) * 0.7, Math.cos(a) * 0.7], [0.25, Math.sin(a + 0.7) * 1, Math.cos(a + 0.7) * 1], [0, Math.sin(a + 1.4) * 1.15, Math.cos(a + 1.4) * 1.15]], 0.24, 0.03, 5, 5), i % 2 ? 0x5a6cf0 : 0x9cc4ff, STILL, 1); }
  },
  // Turning flat about its middle.
  greataxe: f => {
    f.add(bone([0, 0, -1.5], [0, 0, 1.4], 0.13, 0.11, 6), 0x7a4a2a).add(egg(0.24, 0.24, 0.3, 7, 4).translate(0, 0, -1.5), 0xd8432a);
    for (const s of [-1, 1]) f.add(plate([[s * 0.08, 0.5], [s * 0.95, 0.2], [s * 1.25, 0.9], [s * 0.95, 1.65], [s * 0.08, 1.25]], 0.24, 0.06).rotateX(Math.PI / 2), 0xc4ccda, STILL, 0.25).add(plate([[s * 0.98, 0.12], [s * 1.38, 0.9], [s * 0.98, 1.74], [s * 1.14, 0.9]], 0.3).rotateX(Math.PI / 2), 0xff8a2a, STILL, 1.2);
  },
  lance: f => {
    f.add(bone([0, 0, -1.7], [0, 0, 1.1], 0.09, 0.09, 6), 0xe8d8a0, STILL, 0.5).add(along([[0.8, 0.1], [1.1, 0.38], [2.3, 0.01]], 4), 0xd8ff7a, STILL, 1.3);
    for (const a of [0, 2.1, 4.2]) f.add(plate([[0, 0], [0.42, -0.2], [0.42, -0.85], [0, -0.6]], 0.06).rotateX(Math.PI / 2).translate(0, 0, -0.9).rotateZ(a), 0x7be05a, STILL, 0.7);
  },
};

export function missileGeometry(kind: Missile): BufferGeometry {
  const fig = new Figure();
  DRAW[kind](fig);
  return fuse(fig.parts, 'static');
}
