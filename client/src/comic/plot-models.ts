// The gangs that turn the land against the castle at night, and the works they leave standing.
// Same conventions as the troopers: feet on y = 0, facing +Z. A work is as wide as it is tall, so it reads as a target.
import { Figure, STILL, type Rig } from './figure.ts';
import { crab, spore } from './reserve/beasts.ts';
import { block, bone, cloth, egg, loft, plate, strand, thorn, turned, type V3 } from './sculpt.ts';
import { trooper } from './trooper.ts';
import { spider } from './war-models.ts';

const WOOD = 0xa8713f, PALE = 0xd09a5a, BEAM = 0x6b4429, IRON = 0x525a6e, BONE = 0xf0e6cc, HIDE = 0xb58a58, RED = 0xd23a2c, ROPE = 0xe2c07a, SOOT = 0x2c2734;
const VENOM = 0xa8f03a, SIDES = [-1, 1] as const;

function wheel(f: Figure, x: number, z: number, r: number, wide = 0.12): void {
  f.add(turned(loft([[-wide, r * 0.82], [-wide * 0.7, r], [wide * 0.7, r], [wide, r * 0.82]], 11), 0, 0, Math.PI / 2).translate(x, r, z), BEAM, [r, z, 0.5, 0]);
  f.add(egg(wide * 1.5, r * 0.32, r * 0.32, 7, 3).translate(x, r, z), IRON);
}
/** A skull with lit sockets, for whatever the horde is proud of. */
function skull(f: Figure, [x, y, z]: V3, r: number, eyes = 0xff5a2a, rig: Rig = STILL): void {
  f.add(egg(r, r * 0.95, r * 0.95, 8, 4).translate(x, y, z), BONE, rig).add(block(r * 1.1, r * 0.55, r * 0.8, 0.25).translate(x, y - r * 0.8, z + r * 0.25), BONE, rig);
  for (const s of SIDES) f.add(egg(r * 0.27, r * 0.3, r * 0.16, 6, 3).translate(x + s * r * 0.4, y - r * 0.05, z + r * 0.86), eyes, rig, 1.5);
}
function horns(f: Figure, [x, y, z]: V3, r: number, color = BONE): void {
  for (const s of SIDES) f.add(strand([[x + s * r * 0.7, y, z], [x + s * r * 1.9, y + r * 0.5, z], [x + s * r * 2.1, y + r * 1.8, z + r * 0.3]], r * 0.34, r * 0.05, 5, 5), color);
}

// ---- The gangs ----
/** Runs the building site: a great mallet, planks on his shoulder and a coil of rope. */
export function foreman(): Figure {
  const f = trooper({ house: 'm', body: 'bare', cloth: 0x7a4a2c, trim: RED, skin: 0xe0a070, head: 'horned', metal: IRON, beard: 0xd8702a, shoulders: 'fur', right: 'none', left: 'none', bulk: 1.35 });
  const arm: Rig = [1.24, 0, -0.42, 1];
  f.add(bone([0.46, 0.5, 0.36], [0.5, 1.72, 0.42], 0.05, 0.045, 6), BEAM, arm);
  f.add(block(0.4, 0.36, 0.66, 0.2).translate(0.5, 1.8, 0.42), PALE, arm);
  for (const s of SIDES) f.add(block(0.44, 0.4, 0.09, 0.2).translate(0.5, 1.8, 0.42 + s * 0.24), IRON, arm);
  for (const [i, tone] of [PALE, WOOD, 0xc08548].entries()) f.add(turned(block(0.17, 0.09, 2.5, 0.12), 0.08, 0.07 * (i - 1)).translate(-0.46 - i * 0.05, 1.5 + i * 0.1, 0.08), tone);
  for (const y of [0.98, 1.06]) f.add(turned(loft([[-0.05, 0.2], [0, 0.26], [0.05, 0.2]], 9), 1.3).translate(0.2, y, -0.3), ROPE);
  return f;
}

export function lampSpore(): Figure {
  const f = spore(4), neck = 1.3;
  for (const p of f.parts) { p.geo.computeBoundingBox(); if (p.rig === STILL && p.geo.boundingBox!.min.y > neck - 0.3) p.rig = [neck, 0, 0.05, 0.42]; }
  // A lantern on a stalk, held out before it to light the damp corners it likes.
  f.add(strand([[0, 1.9, 0.1], [0, 2.5, 0.4], [0, 2.4, 0.95]], 0.07, 0.04, 5, 6), 0x3fa79a).add(egg(0.2, 0.25, 0.2, 8, 4).translate(0, 2.18, 0.98), VENOM, STILL, 1.6);
  return f;
}

/** A crab that carries the logs of its dam on its back. */
export function spikeCrab(): Figure {
  const f = crab(4);
  for (const [i, x] of [-0.3, 0, 0.3].entries()) f.add(turned(bone([0, 0, -0.95], [0, 0, 0.75], 0.15, 0.14, 7), 0, 0.12 * (i - 1)).translate(x, 1.28 + (i === 1 ? 0.22 : 0), -0.28), i === 1 ? PALE : WOOD);
  for (const z of [-0.7, 0.1]) f.add(turned(loft([[-0.05, 0.5, 0.26], [0.05, 0.5, 0.26]], 10), Math.PI / 2).translate(0, 1.32, z), ROPE);
  return f;
}

export function hexer(): Figure {
  const f = trooper({ house: 'm', body: 'gown', cloth: 0x5a7a2c, trim: 0x7a3f9a, skin: 0xb8c47a, head: 'mask', eyes: VENOM, shoulders: 'fur', right: 'none', left: 'bottle', glow: VENOM });
  const arm: Rig = [1.24, 0, -0.42, 1];
  // The ladle is as long as its owner.
  f.add(bone([0.48, 0.35, 0.36], [0.56, 2.05, 0.4], 0.05, 0.04, 6), BEAM, arm).add(loft([[0, 0.1], [0.06, 0.26], [0.22, 0.28]], 9).translate(0.56, 2.02, 0.5), IRON, arm);
  f.add(egg(0.23, 0.1, 0.23, 8, 3).translate(0.56, 2.24, 0.5), VENOM, arm, 1.3);
  for (const [i, x] of [-0.24, 0, 0.24].entries()) f.add(loft([[0, 0.09], [0.16, 0.11], [0.22, 0.05], [0.3, 0.055]], 7).translate(x, 0.98 + (i % 2) * 0.12, -0.34), i % 2 ? 0xc46aff : VENOM, STILL, 0.7);
  return f;
}

export function gunner(): Figure {
  const f = trooper({ house: 'm', body: 'tunic', cloth: 0x4a4658, trim: 0xe8892a, skin: 0xd8946a, head: 'kettle', metal: IRON, beard: 0x33262a, legs: 0x3a3038, right: 'none', left: 'none', bulk: 1.3 });
  const arm: Rig = [1.24, 0, -0.42, 1];
  f.add(bone([0.46, 0.7, 0.36], [0.5, 1.9, 0.5], 0.04, 0.035, 5), BEAM, arm).add(egg(0.1, 0.15, 0.1, 7, 4).translate(0.5, 1.98, 0.52), 0xffb02e, arm, 1.7);
  f.add(egg(0.29, 0.29, 0.29, 9, 5).translate(-0.48, 0.92, 0.34), SOOT).add(egg(0.08, 0.08, 0.04, 6, 3).translate(-0.57, 1.02, 0.6), 0x8a90a8);
  // The powder keg on his back is the reason nobody walks behind him.
  f.add(loft([[-0.36, 0.22], [-0.2, 0.29], [0.2, 0.29], [0.36, 0.22]], 10).translate(0, 1.12, -0.44), WOOD);
  for (const y of [-0.2, 0.2]) f.add(loft([[-0.04, 0.295], [0.04, 0.295]], 10).translate(0, 1.12 + y, -0.44), IRON);
  f.add(strand([[0, 1.46, -0.44], [0.1, 1.66, -0.5], [0.02, 1.78, -0.6]], 0.03, 0.02, 4, 4), ROPE).add(egg(0.06, 0.07, 0.06, 5, 3).translate(0.02, 1.82, -0.62), 0xffd04a, STILL, 1.8);
  return f;
}

export function hordeDrummer(): Figure {
  const f = trooper({ house: 'm', body: 'bare', cloth: 0x8a3a2a, trim: 0xf0c060, skin: 0xd8a070, head: 'mohawk', hair: RED, shoulders: 'spikes', metal: IRON, right: 'none', left: 'none', bulk: 1.25 });
  f.add(turned(loft([[-0.3, 0.48], [-0.24, 0.55], [0.24, 0.55], [0.3, 0.48]], 12), 1.15).translate(0, 0.92, 0.66), RED);
  f.add(turned(loft([[0, 0.5], [0.05, 0.5]], 12), 1.15).translate(0, 1.03, 0.9), 0xf6e2b0);
  for (const s of SIDES) {
    const arm: Rig = [1.24, 0, s * -0.3, s > 0 ? 1 : 0.7];
    f.add(bone([s * 0.44, 0.86, 0.36], [s * 0.34, 1.3, 0.98], 0.04, 0.04, 5), BEAM, arm).add(egg(0.13, 0.12, 0.13, 7, 4).translate(s * 0.33, 1.34, 1.02), BONE, arm);
  }
  return f;
}

/** A slab of the gorge that got up, with the next boulder already on its shoulder. */
export function rockGiant(): Figure {
  const f = trooper({ house: 'm', body: 'stone', cloth: 0xa39586, trim: 0x7a6e66, head: 'golem', eyes: 0xffb03a, glow: 0xff8a2a, shoulders: 'big', metal: 0x8a7e74, bulk: 1.6, right: 'fists', left: 'fists' });
  const arm: Rig = [1.24, 0, -0.42, 1];
  f.add(egg(0.62, 0.55, 0.58, 7, 4).translate(0.5, 1.92, 0.02), 0xc2b4a2, arm).add(egg(0.32, 0.3, 0.3, 6, 3).translate(0.86, 2.18, 0.2), 0x958a80, arm);
  for (const [x, y, z, r] of [[-0.46, 1.5, -0.1, 0.24], [-0.2, 1.34, -0.34, 0.26], [0.2, 1.2, -0.36, 0.22]] as const) f.add(egg(r, r * 0.6, r, 6, 3).translate(x, y, z), 0x7fa64a);
  return f;
}

export function broodSpider(): Figure {
  const f = spider();
  for (const p of f.parts) if (!p.glow && p.color.b >= p.color.r) p.color.setHex(p.color.r > 0.08 ? 0x8a62b4 : 0x5b3a86);
  // Her young ride on her back.
  for (const [x, y, z, r] of [[0, 1.42, -0.62, 0.34], [0.34, 1.26, -0.46, 0.24], [-0.34, 1.26, -0.5, 0.25], [0.12, 1.24, -1, 0.24], [-0.2, 1.2, -0.95, 0.22]] as const) f.add(egg(r, r * 1.05, r, 7, 4).translate(x, y, z), 0xf4e8ff, STILL, 0.3);
  return f;
}

// ---- What they build ----
/** As high as the wall: a clad tower on wheels with its bridge already swinging down. */
export function siegeTower(): Figure {
  const f = new Figure(), top = 2.9;
  for (const s of SIDES) for (const z of [-0.55, 0.55]) wheel(f, s * 0.86, z, 0.34);
  f.add(block(1.7, 0.2, 1.7, 0.12).translate(0, 0.5, 0), BEAM);
  for (const s of SIDES) for (const z of SIDES) f.add(bone([s * 0.72, 0.5, z * 0.72], [s * 0.56, top + 0.5, z * 0.56], 0.1, 0.085, 6), BEAM);
  // Planks on every side, laid level so that its height can be read at once.
  for (let i = 0; i < 6; i++) {
    const y = 0.8 + i * 0.4, w = 1.42 - i * 0.052;
    f.add(block(w, 0.36, w, 0.08).translate(0, y, 0), [WOOD, PALE, 0xb97a42][i % 3]);
  }
  for (const [x, y, tone] of [[-0.36, 1.1, HIDE], [0.36, 1.45, RED], [-0.3, 1.95, 0x9a5a34], [0.34, 2.35, HIDE]] as const) f.add(cloth(0.62, 0.7, 0.72, 2, 0.05, 0.03).translate(x, y + 0.3, 0.76), tone);
  f.add(block(1.5, 0.14, 1.5, 0.1).translate(0, top, 0), BEAM);
  for (const s of SIDES) { for (const z of [-0.5, 0, 0.5]) f.add(block(0.12, 0.42, 0.3, 0.15).translate(s * 0.68, top + 0.26, z), z ? WOOD : PALE); f.add(block(0.3, 0.42, 0.12, 0.15).translate(s * 0.45, top + 0.26, -0.68), WOOD); }
  // The bridge, half down and hung on ropes, with teeth to bite the battlements.
  const bridge = (g: ReturnType<typeof block>) => g.rotateX(-0.62).translate(0, top + 0.05, 0.72);
  for (const x of [-0.4, -0.13, 0.14, 0.41]) f.add(bridge(block(0.25, 0.09, 1.15, 0.1).translate(x, 0, 0.56)), x < 0 ? PALE : WOOD);
  for (const s of SIDES) f.add(bridge(thorn(0.09, 0.34, 5).rotateX(Math.PI / 2).translate(s * 0.36, 0, 1.12) as ReturnType<typeof block>), IRON), f.add(bone([s * 0.5, top + 0.9, 0.45], [s * 0.48, top + 0.62, 1.5], 0.03, 0.03, 4), ROPE);
  skull(f, [0, 1.98, 0.92], 0.3);
  horns(f, [0, 2.1, 0.86], 0.3);
  f.add(bone([0, top, -0.55], [0, top + 1.5, -0.6], 0.05, 0.04, 5), BEAM).add(plate([[0, 0], [0.95, -0.16], [0.7, -0.38], [0.95, -0.6], [0, -0.68]], 0.06).translate(0.04, top + 1.45, -0.6), RED);
  return f;
}

export function sporeNest(): Figure {
  const f = new Figure();
  f.add(loft([[0, 1.5, 1.4], [0.16, 1.42, 1.3], [0.4, 0.9, 0.85]], 12), 0x4a3a56);
  const cap = (x: number, z: number, h: number, r: number, tone: number, lean = 0): void => {
    f.add(bone([x, 0, z], [x + lean, h, z], r * 0.34, r * 0.24, 7), 0xf2dcb0);
    f.add(loft([[-0.1, r * 0.4], [0, r * 0.98], [0.08, r]], 11).translate(x + lean, h, z), VENOM, STILL, 0.9);
    f.add(loft([[0.06, r], [r * 0.3, r * 0.94], [r * 0.66, r * 0.56], [r * 0.78, r * 0.12]], 11).translate(x + lean, h, z), tone);
    for (let i = 0; i < 5; i++) { const a = i * 2.4 + h; f.add(egg(r * 0.17, r * 0.08, r * 0.16, 6, 2).rotateX(0.7).translate(0, r * 0.46, r * 0.72).rotateY(a).translate(x + lean, h, z), 0xf6ffd0); }
  };
  cap(0, -0.1, 1.7, 1.02, 0x1f8c86, 0.08);
  cap(-0.95, 0.35, 0.95, 0.58, 0x8a4fd0, -0.1);
  cap(0.92, 0.45, 1.08, 0.62, 0xd8509a, 0.1);
  cap(0.35, 1, 0.5, 0.36, 0x1f8c86);
  cap(-0.5, -1, 0.7, 0.44, 0xd8509a);
  // Vents that breathe the fog.
  for (const [x, z] of [[-0.42, 0.98], [1.15, -0.35], [-1.2, -0.4]] as const) f.add(loft([[0, 0.26], [0.34, 0.17], [0.42, 0.22]], 8).translate(x, 0.1, z), 0x6a4a72).add(egg(0.15, 0.06, 0.15, 7, 3).translate(x, 0.52, z), VENOM, STILL, 1.6);
  return f;
}

export function cauldron(): Figure {
  const f = new Figure();
  for (let i = 0; i < 7; i++) { const a = i * 0.9; f.add(bone([Math.sin(a) * 0.95, 0.08, Math.cos(a) * 0.95], [Math.sin(a + 2.8) * 0.4, 0.2, Math.cos(a + 2.8) * 0.4], 0.12, 0.1, 6), i % 2 ? BEAM : WOOD); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257; f.add(loft([[0, 0.22], [0.22, 0.24], [0.6, 0.02]], 6).translate(Math.sin(a) * 0.62, 0.14, Math.cos(a) * 0.62), i % 2 ? 0xffb52e : 0xff6a24, STILL, 1.4); }
  f.add(loft([[0.42, 0.42], [0.55, 0.84], [0.95, 1.12], [1.4, 1.04], [1.62, 0.86], [1.72, 1], [1.8, 0.98]], 14), 0x3c3a4e);
  f.add(loft([[1.74, 0.84], [1.82, 0.84]], 14), VENOM, STILL, 1.25);
  for (const [x, z, r] of [[0.3, 0.2, 0.26], [-0.36, 0.1, 0.2], [0.02, -0.4, 0.17], [-0.1, 0.5, 0.14]] as const) f.add(egg(r, r * 0.8, r, 7, 4).translate(x, 1.86, z), 0xe0ff8a, STILL, 1.3);
  // It has boiled over on this side.
  f.add(strand([[0.5, 1.8, 0.84], [0.56, 1.45, 1.1], [0.52, 0.95, 1.12]], 0.15, 0.09, 6, 5), VENOM, STILL, 1.1).add(strand([[-0.2, 1.8, 0.96], [-0.22, 1.5, 1.12]], 0.12, 0.08, 6, 3), VENOM, STILL, 1.1);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; f.add(bone([Math.sin(a) * 1.55, 0, Math.cos(a) * 1.55], [0, 3.1, 0], 0.09, 0.07, 6), BEAM); }
  f.add(bone([0, 1.75, 0], [0, 3, 0], 0.035, 0.035, 4), IRON);
  skull(f, [0, 1.2, 1.12], 0.24, VENOM);
  skull(f, [0, 3.05, 0.12], 0.26, VENOM);
  return f;
}

/** A dragon-mouthed cannon behind baskets of earth. */
export function hillCannon(): Figure {
  const f = new Figure(), kick: Rig = [0.9, -0.6, 0, -0.22], tilt = (g: ReturnType<typeof bone>) => g.rotateX(-0.34).translate(0, 1.12, 0);
  for (const s of SIDES) { wheel(f, s * 0.72, -0.1, 0.56, 0.13); f.add(block(0.2, 0.34, 1.9, 0.15).translate(s * 0.42, 0.72, -0.42), WOOD); }
  const bronze = 0xd89838, dark = 0x8a5a2a;
  f.add(tilt(turned(loft([[-1.05, 0.3], [-0.9, 0.44], [-0.2, 0.42], [0.7, 0.32], [1.1, 0.31]], 12), Math.PI / 2)), bronze, kick);
  for (const [z, r] of [[-0.72, 0.48], [-0.1, 0.45], [0.55, 0.38]] as const) f.add(tilt(turned(loft([[-0.07, r], [0.07, r]], 12), Math.PI / 2).translate(0, 0, z)), dark, kick);
  // The muzzle is a head with its jaws open.
  f.add(tilt(turned(loft([[0, 0.34], [0.3, 0.52], [0.52, 0.46]], 11), Math.PI / 2).translate(0, 0, 1)), bronze, kick).add(tilt(turned(loft([[0, 0.34], [0.03, 0.34]], 11), Math.PI / 2).translate(0, 0, 1.52)), SOOT, kick);
  for (const s of SIDES) {
    f.add(tilt(strand([[s * 0.3, 0.34, 1.15], [s * 0.55, 0.66, 0.9], [s * 0.5, 0.98, 0.5]], 0.13, 0.02, 5, 5)), BONE, kick).add(tilt(egg(0.11, 0.12, 0.09, 6, 3).translate(s * 0.27, 0.46, 1.28)), 0xff5a2a, kick, 1.7);
    for (const y of SIDES) f.add(tilt(thorn(0.08, 0.26, 5).rotateX(Math.PI / 2 + y * 0.5).translate(s * 0.26, y * 0.3, 1.46)), BONE, kick);
  }
  for (const [x, z] of [[-1.35, 0.75], [1.35, 0.75], [-1.5, -0.2], [1.5, -0.2]] as const) {
    f.add(loft([[0, 0.38], [0.36, 0.44], [0.78, 0.38]], 10).translate(x, 0, z), HIDE).add(egg(0.36, 0.2, 0.36, 8, 3).translate(x, 0.8, z), 0x8a5a3a);
    for (const y of [0.2, 0.56]) f.add(loft([[-0.04, 0.45], [0.04, 0.45]], 10).translate(x, y, z), WOOD);
  }
  for (const [x, y, z] of [[1.1, 0.24, -1.15], [1.55, 0.24, -1.1], [1.3, 0.24, -1.5], [1.32, 0.6, -1.25]] as const) f.add(egg(0.25, 0.25, 0.25, 8, 4).translate(x, y, z), SOOT);
  f.add(loft([[0, 0.28], [0.22, 0.36], [0.5, 0.36], [0.72, 0.28]], 10).translate(-1.2, 0, -1.2), RED).add(loft([[-0.05, 0.37], [0.05, 0.37]], 10).translate(-1.2, 0.36, -1.2), IRON);
  return f;
}

export function warDrum(): Figure {
  const f = new Figure(), beat: Rig = [1.6, 0, 0, 0.12], face = (g: ReturnType<typeof bone>) => turned(g, Math.PI / 2).translate(0, 1.62, 0);
  for (const s of SIDES) {
    for (const z of SIDES) f.add(bone([s * 1.05, 0, z * 0.75], [s * 1.18, 2.15, 0], 0.13, 0.1, 6), BEAM);
    f.add(bone([s * 1.05, 0.3, -0.8], [s * 1.05, 0.3, 0.8], 0.1, 0.1, 6), WOOD).add(strand([[s * 1.18, 2.1, 0], [s * 1.55, 2.7, 0.1], [s * 1.2, 3.4, 0.2]], 0.17, 0.03, 6, 6), BONE);
    f.add(bone([s * 1.35, 0, 0.9], [s * 1.35, 1.35, 0.9], 0.06, 0.05, 5), BEAM);
    skull(f, [s * 1.35, 1.5, 0.92], 0.2);
  }
  f.add(face(loft([[-0.62, 0.98], [-0.45, 1.14], [0.45, 1.14], [0.62, 0.98]], 16)), RED, beat);
  for (const s of SIDES) f.add(face(loft([[-0.09, 1.07], [0.09, 1.07]], 16).translate(0, s * 0.52, 0)), 0xf0b83a, beat);
  f.add(face(loft([[0.6, 0.94], [0.69, 0.92]], 16)), 0xf8e6b8, beat).add(face(loft([[-0.69, 0.92], [-0.6, 0.94]], 16)), 0xf8e6b8, beat);
  // The painted mark of the horde, and pegs round the rim.
  f.add(plate([[-0.42, 0.2], [0, 0.42], [0.42, 0.2], [0.3, -0.22], [0.12, -0.44], [-0.12, -0.44], [-0.3, -0.22]], 0.05).translate(0, 1.62, 0.72), 0x6a1c22, beat);
  for (const s of SIDES) f.add(egg(0.1, 0.12, 0.03, 6, 3).translate(s * 0.16, 1.66, 0.76), 0xffa03a, beat, 1.3);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; f.add(thorn(0.08, 0.24, 5).rotateZ(-a).translate(Math.sin(a) * 1.1, 1.62 + Math.cos(a) * 1.1, 0), BONE, beat); }
  f.add(block(2.2, 0.16, 1.7, 0.1).translate(0, 0.08, 0), WOOD);
  return f;
}

/** Cocoons and egg sacs hung in a web between two rocks. */
export function webNest(): Figure {
  const f = new Figure(), silk = 0xf2eaff;
  for (const s of SIDES) f.add(loft([[0, 0.72, 0.6], [1, 0.6, 0.52, s * 0.1], [2.1, 0.36, 0.34, s * 0.22], [2.7, 0.08, 0.08, s * 0.3]], 7).translate(s * 1.5, 0, 0), s < 0 ? 0x857a8a : 0x978a96);
  const hub: V3 = [0, 1.35, 0], rim: V3[] = [[-1.55, 2.5, 0], [-0.7, 2.75, 0], [0.7, 2.7, 0], [1.6, 2.4, 0], [1.75, 1.2, 0], [1.25, 0.15, 0], [0, 0.05, 0.1], [-1.25, 0.15, 0], [-1.75, 1.3, 0]];
  rim.forEach((p, i) => {
    f.add(bone(hub, p, 0.045, 0.045, 4), silk, STILL, 0.35);
    const q = rim[(i + 1) % rim.length];
    for (const k of [0.42, 0.72]) f.add(bone([p[0] * k, hub[1] + (p[1] - hub[1]) * k, 0], [q[0] * k, hub[1] + (q[1] - hub[1]) * k, 0], 0.035, 0.035, 4), silk, STILL, 0.35);
  });
  f.add(egg(0.62, 0.74, 0.52, 10, 6).translate(0, 1.32, 0.16), 0xe6d4ff, STILL, 0.35);
  for (const [x, y, r] of [[0.1, 1.5, 0.17], [-0.24, 1.2, 0.15], [0.26, 1.08, 0.13], [-0.05, 0.92, 0.11]] as const) f.add(egg(r, r, 0.12, 7, 3).translate(x, y, 0.6), 0x8a3fd0, STILL, 1.1);
  // Somebody was here before.
  for (const [x, y] of [[-0.95, 0.85], [0.98, 1.75]] as const) f.add(egg(0.24, 0.5, 0.24, 8, 5).translate(x, y, 0.22), silk).add(egg(0.12, 0.13, 0.08, 6, 3).translate(x, y + 0.24, 0.42), 0xe0a070);
  for (const [x, z, r] of [[-0.7, 0.8, 0.3], [0.2, 1, 0.36], [0.85, 0.7, 0.28]] as const) f.add(egg(r, r * 1.1, r, 8, 4).translate(x, r * 0.8, z), 0xf4e8ff, STILL, 0.3);
  return f;
}

export const PLOT_MODELS = {
  m_foreman: foreman, m_lampspore: lampSpore, m_spikecrab: spikeCrab, m_hexer: hexer, m_gunner: gunner, m_drummer: hordeDrummer, m_rockgiant: rockGiant, m_broodspider: broodSpider,
  m_siegetower: siegeTower, m_sporenest: sporeNest, m_cauldron: cauldron, m_cannon: hillCannon, m_wardrum: warDrum, m_webnest: webNest,
} satisfies Record<string, () => Figure>;
/** Those who work with their hands at the spot while the others fight. */
export const PLOT_CREW: ReadonlySet<string> = new Set(['m_foreman', 'm_lampspore', 'm_spikecrab', 'm_hexer', 'm_gunner', 'm_drummer', 'm_rockgiant', 'm_broodspider']);
