// Every building a player can put up. Each fits the ground given in shared/placement-rules.ts
// at all levels, stands on y = 0 and shows its front to +Z. Roofs carry the owner's faction
// colour, banners the colour of the unit that lives there.
import { Matrix4, TorusGeometry } from 'three';
import type { FactionId } from '../../../shared/actor-types.ts';
import type { BuildingKind } from '../../../shared/building-catalog.ts';
import { Figure, STILL } from './figure.ts';
import { boards, brace, chimney, coursedStone, facing, tiledGable, tint } from './masonry.ts';
import { bark, roundStone, tiledRound } from './round-masonry.ts';
import { block, bone, cloth, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';

export const WOOD = 0x8a5a34, BEAM = 0x5e3c24, STONE = 0xaaa39a, PALE = 0xcfc8bc, IRON = 0x565d6e, GOLD = 0xe8b93c, BONE = 0xf0e6cc, HAY = 0xe0bd62, LIT = 0xffd27a, PLASTER = 0xf3e6cc;
export const ROOF: Record<FactionId, number> = { holy: 0xe3ab2f, ivory: 0x5f78e8, fury: 0xcf4430, wild: 0x4fa04a };

/** Every building stands on a base that grows richer with its level. */
export function footing(fig: Figure, w: number, d: number, level: number): void {
  fig.add(block(w, 0.3, d, 0.3).translate(0, 0.15, 0), level === 1 ? 0x9a8d78 : level === 2 ? STONE : PALE);
  if (level === 3) {
    fig.add(block(w - 0.1, 0.1, d - 0.1, 0.3).translate(0, 0.3, 0), GOLD);
    fig.add(block(w - 0.42, 0.14, d - 0.42, 0.3).translate(0, 0.31, 0), 0xe4dccb);
  }
  // Flagstones before the door.
  coursedStone(fig, w - 0.5, -d / 2 + 0.2, -d / 2 + 1.05, 2, level === 3 ? [0xf0e9da, 0xfffaf0, 0xd6ccb8] : [0xb8ae9f, 0xcac1b2, 0x9c9184], level, new Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, level === 3 ? 0.36 : 0.28, 0));
  if (level === 1) return;
  // Lamp posts at the front, and at all four corners once the house is at its best.
  for (const s of [-1, 1]) for (const f of level === 3 ? [1, -1] : [1]) {
    const x = s * (w / 2 - 0.22), z = f * (d / 2 - 0.22);
    fig.add(bone([x, 0.2, z], [x, 1.75, z], 0.09, 0.07, 5), level === 3 ? GOLD : BEAM);
    fig.add(egg(0.24, 0.26, 0.24, 7, 4).translate(x, 1.95, z), LIT, STILL, 0.9);
    fig.add(egg(0.08, 0.1, 0.08, 6, 3).translate(x, 2.22, z), level === 3 ? GOLD : IRON);
  }
}

/** A pointed round roof with a flared eave and a gilt knob. */
export function cone(fig: Figure, x: number, y: number, z: number, r: number, h: number, color: number): void {
  tiledRound(fig, x, y, z, [[0, r * 1.15], [h * 0.32, r * 0.7], [h * 0.66, r * 0.34], [h, 0.05]], color, { rows: r > 1.2 ? 5 : 4, size: r > 1.2 ? 0.66 : 0.52 });
  fig.add(egg(0.12, 0.14, 0.12, 6, 3).translate(x, y + h, z), GOLD);
}
/** An arched door facing +Z. */
export function door(fig: Figure, x: number, y: number, z: number, w: number, h: number): void {
  fig.add(block(w * 1.5, 0.16, 0.42, 0.2).translate(x, y + 0.04, z + 0.18), PALE);
  for (const k of [0.24, 0.62]) fig.add(block(w * 0.78, 0.09, 0.06, 0.2).translate(x, y + h * k, z + 0.15), IRON);
  fig.add(loft([[0, w * 0.62, 0.1], [h * 0.72, w * 0.62, 0.1], [h * 1.08, w * 0.2, 0.09]], 8, 0.45).translate(x, y, z), BEAM);
  fig.add(loft([[0, w * 0.46, 0.14], [h * 0.68, w * 0.46, 0.14], [h * 0.95, w * 0.14, 0.12]], 8, 0.45).translate(x, y, z), 0xa06a3c);
  fig.add(egg(0.05, 0.05, 0.04, 5, 3).translate(x + w * 0.24, y + h * 0.42, z + 0.15), GOLD);
}
export function lit(fig: Figure, x: number, y: number, z: number, w: number, h: number, side = 0): void {
  fig.add(block(w + 0.16, h + 0.16, 0.12, 0.2).rotateY(side).translate(x, y, z), BEAM);
  fig.add(block(w, h, 0.18, 0.2).rotateY(side).translate(x, y, z), LIT, STILL, 0.75);
  // Lead between the panes.
  fig.add(block(0.05, h, 0.24, 0.1).rotateY(side).translate(x, y, z), BEAM).add(block(w, 0.05, 0.24, 0.1).rotateY(side).translate(x, y, z), BEAM);
}
/** A pole with a long flag, flying toward -X. */
export function banner(fig: Figure, x: number, y: number, z: number, h: number, color: number): void {
  fig.add(bone([x, y, z], [x, y + h, z], 0.07, 0.055, 5), BEAM);
  fig.add(egg(0.1, 0.12, 0.1, 6, 3).translate(x, y + h + 0.08, z), GOLD);
  fig.add(plate([[0, 0], [-0.7, 0.06], [-1.5, -0.04], [-1.2, -0.42], [-1.5, -0.86], [-0.7, -0.78], [0, -0.86]], 0.1, 0.06).translate(x, y + h - 0.08, z), color);
}
export function crate(fig: Figure, x: number, y: number, z: number, k: number): void {
  fig.add(block(k, k, k, 0.12).translate(x, y + k / 2, z), WOOD);
  for (const s of [-1, 1]) fig.add(block(k * 0.16, k * 1.02, k * 1.12, 0.2).translate(x + s * k * 0.42, y + k / 2, z), BEAM);
  fig.add(block(k * 1.04, k * 0.16, k * 1.04, 0.2).translate(x, y + k * 0.5, z), BEAM);
}
export function barrel(fig: Figure, x: number, y: number, z: number): void {
  fig.add(loft([[0, 0.2], [0.3, 0.27], [0.6, 0.2]], 8).translate(x, y, z), WOOD);
  for (const h of [0.14, 0.42]) fig.add(loft([[h, 0.24], [h + 0.02, 0.27], [h + 0.07, 0.27], [h + 0.09, 0.24]], 8).translate(x, y, z), IRON);
}

/** Pale stone of the mages' towers. */
export const IVORY = [0xe4e2f2, 0xf6f4ff, 0xc8c5e0];
const FORGE = [0x9a928a, 0xb4aca2, 0x7f7871];
export const HOLY = [0xf6efdf, 0xfffaf0, 0xe0d6c2];

/** Straw butts at the side of the house, where the archers practise. */
export function butts(fig: Figure, x: number, z: number): void {
  for (const [r, c, o] of [[0.5, HAY, 0], [0.38, 0xf6f0e2, 0.05], [0.25, 0xd8402e, 0.1], [0.11, 0xffe05a, 0.15]] as const) fig.add(turned(loft([[0, r * 0.9], [0.03, r], [0.1, r], [0.13, r * 0.9]], 11), Math.PI / 2 - 0.2).translate(x, 0.95, z + o), c);
  for (const s of [-1, 1]) fig.add(bone([x + s * 0.32, 0.25, z + 0.1], [x + s * 0.12, 1.3, z - 0.1], 0.05, 0.05, 5), BEAM);
  fig.add(bone([x + 0.1, 1, z + 0.12], [x + 0.35, 1.2, z + 0.75], 0.02, 0.02, 4), WOOD);
}
/** Crossed swords behind a shield, leaning by a door. */
function armsRack(fig: Figure, x: number, z: number, color: number): void {
  fig.add(turned(loft([[0, 0.06], [0.03, 0.42], [0.09, 0.4], [0.14, 0.12]], 10), Math.PI / 2 - 0.25).translate(x, 0.8, z), color);
  fig.add(egg(0.1, 0.1, 0.08, 6, 3).translate(x, 0.84, z + 0.15), 0xd6dce6);
  for (const s of [-1, 1]) fig.add(turned(plate([[-0.05, 0], [0.05, 0], [0.05, 1], [0, 1.15], [-0.05, 1]], 0.05), -0.1, 0, s * 0.5).translate(x - s * 0.36, 0.4, z - 0.02), 0xd6dce6);
}

/** A den for one mythical beast, on 8 x 8 m. */
export function beastDen(faction: FactionId, color: number, level: number): Figure {
  const fig = new Figure(), accent = ROOF[faction], rock = faction === 'holy' ? 0xe6dfd0 : faction === 'ivory' ? 0xb8bad2 : faction === 'fury' ? 0x8a6a58 : 0x8a8a72;
  footing(fig, 7.7, 7.7, level);
  // A horseshoe of rock around a hollow lined with straw.
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 0.72 + (i / 8) * Math.PI * 1.56 - Math.PI / 2 + Math.PI / 2, tall = 1.5 + Math.sin((i / 8) * Math.PI) * 2.3 + (i % 2) * 0.35;
    fig.add(loft([[0, 1.05], [tall * 0.35, 1.1], [tall * 0.8, 0.75], [tall, 0.25]], 7).rotateY(i).translate(Math.sin(a + 0.36) * 2.72, 0.2, -Math.cos(a + 0.36) * -2.62), i % 2 ? rock : tint(rock, 0.66));
    // Moss lies on every other crest.
    if (i % 2) fig.add(egg(0.4, 0.2, 0.38, 7, 3).translate(Math.sin(a + 0.36) * 2.72, 0.14 + tall, Math.cos(a + 0.36) * 2.62), faction === 'fury' ? 0x5c4a3c : 0x7f9a52);
  }
  // Loose stones lie around the ring; twigs stick out of the nest.
  for (let i = 0; i < 7; i++) {
    const a = 0.9 + i * 0.75;
    fig.add(turned(block(0.5, 0.34, 0.42, 0.25), 0.2, i, 0.2).translate(Math.sin(a) * 3.3, 0.42, Math.cos(a) * 3.2), tint(rock, 0.8));
  }
  for (let i = 0; i < 14; i++) fig.add(turned(bone([0, 0, 0], [0, 0.9, 0], 0.05, 0.03, 4), 1.25, i * 0.45).translate(Math.sin(i * 0.45) * 1.55, 0.5, Math.cos(i * 0.45) * 1.55), i % 2 ? BEAM : 0xc79a40);
  fig.add(loft([[0, 2], [0.12, 2.1], [0.35, 1.7], [0.3, 1]], 12).translate(0, 0.28, 0), HAY);
  for (const [x, z, k] of [[-0.6, 0.3, 0.42], [0.35, -0.1, 0.5], [0.1, 0.75, 0.36]] as const) if (level > 1 || k > 0.45) fig.add(egg(k, k * 1.25, k, 9, 5).translate(x, 0.5 + k, z), color);
  for (const s of [-1, 1]) {
    if (faction === 'holy') {
      fig.add(loft([[0, 0.42], [0.2, 0.42], [0.3, 0.3], [3, 0.26], [3.1, 0.42], [3.3, 0.42]], 9).translate(s * 2.7, 0.25, 2.7), 0xfaf4e6);
      fig.add(egg(0.34, 0.34, 0.34, 8, 5).translate(s * 2.7, 3.85, 2.7), 0xffe07a, STILL, 0.9);
    } else if (faction === 'ivory') fig.add(turned(loft([[0, 0.3], [0.9, 0.5], [2.9, 0.05]], 6), 0.1, 0, s * -0.2).translate(s * 2.7, 0.25, 2.6), 0x9fb4ff, STILL, 0.8);
    else if (faction === 'fury') fig.add(strand([[s * 3, 0.3, 2.6], [s * 3.2, 2.2, 2.8], [s * 2.1, 3.7, 2.9], [s * 0.7, 4, 2.8]], 0.36, 0.05, 7, 8), BONE);
    else {
      fig.add(strand([[s * 3, 0.3, 2.6], [s * 3.1, 2.4, 2.4], [s * 1.8, 3.6, 2.4], [s * -0.2, 3.7, 2.4]], 0.32, 0.1, 6, 8), 0x7a5236);
      for (let i = 0; i < 3; i++) fig.add(egg(0.55, 0.42, 0.5, 7, 3).translate(s * (0.9 + i * 0.85), 3.75 - i * 0.35, 2.4), i % 2 ? accent : 0x74bf56);
    }
    banner(fig, s > 0 ? 3.5 : -2.1, 0.2, s > 0 ? -2.9 : -3.3, 5 + level * 0.4, s > 0 ? color : accent);
  }
  return fig;
}

/** A watchtower on a wall slot, about 3.4 m wide. */
function watchtower(level: number, roof: number): Figure {
  const fig = new Figure(), h = 2 + level * 0.7;
  fig.add(loft([[0, 1.5], [0.3, 1.45], [h - 0.4, 1.25], [h, 1.62], [h + 0.15, 1.62]], 11), level === 3 ? 0xb0a898 : 0x7d776f);
  roundStone(fig, 0, 0, 1.46, 1.26, 0.3, h - 0.42, 2 + level, level === 3 ? [0xe2dccf, 0xf4efe4, 0xc6bfb0] : [STONE, 0xbdb6ac, 0x8f8981], level, 0.9);
  fig.add(loft([[h + 0.02, 1.55], [h + 0.06, 1.72], [h + 0.22, 1.72], [h + 0.26, 1.5]], 11), level === 3 ? GOLD : WOOD);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.63;
    fig.add(bone([Math.sin(a) * 1.4, h + 0.2, Math.cos(a) * 1.4], [Math.sin(a) * 1.3, h + 1.5, Math.cos(a) * 1.3], 0.1, 0.09, 5), BEAM);
  }
  cone(fig, 0, h + 1.45, 0, 1.6, 1.9, roof);
  // The bolt thrower that does the shooting.
  fig.add(bone([0, h + 0.75, -0.6], [0, h + 0.85, 1.4], 0.12, 0.09, 5), WOOD);
  fig.add(strand([[-0.95, h + 0.75, 0.75], [0, h + 0.88, 1.35], [0.95, h + 0.75, 0.75]], 0.09, 0.09, 5, 7), IRON);
  fig.add(egg(0.2, 0.2, 0.2, 6, 3).translate(0, h + 0.5, 0), IRON);
  fig.add(block(0.16, 0.8, 0.12, 0.3).translate(0, h * 0.5, 1.34), 0x2e2a36);
  return fig;
}

export function supportBuilding(kind: BuildingKind, faction: FactionId, level: number): Figure {
  if (kind === 'tower') return watchtower(level, ROOF[faction]);
  const fig = new Figure(), roof = ROOF[faction];
  switch (kind) {
    case 'forge': {
      footing(fig, 4.8, 4.8, level);
      fig.add(block(3.2, 2.2, 2.9, 0.06).translate(-0.4, 1.4, -0.7), 0x6a635d);
      for (const [x, z, a, len] of [[-0.4, 0.82, 0, 3.4], [-2.08, -0.7, -Math.PI / 2, 3], [1.28, -0.7, Math.PI / 2, 3]] as const) coursedStone(fig, len, 0.35, 2.45, 4, FORGE, 7 + a, facing(x, z, a));
      tiledGable(fig, 4.1, 3.8, 2.45, 1.5, roof, 0xb0a89e, -0.7, -0.4);
      fig.add(loft([[0.2, 0.95], [1.6, 0.85], [3, 0.55], [4.6 + level * 0.3, 0.48], [4.8 + level * 0.3, 0.66], [5.1 + level * 0.3, 0.6]], 9, 0.7).translate(1.6, 0, -1.2), 0x5c4038);
      roundStone(fig, 1.6, -1.2, 0.78, 0.5, 1.55, 4.4 + level * 0.3, 6, [0xa06248, 0xb8755a, 0x864e3c], 5, 0.62);
      fig.add(egg(0.36, 0.2, 0.36, 7, 3).translate(1.6, 5.1 + level * 0.3, -1.2), 0xff7a1c, STILL, 1.4);
      // The open furnace is the building's focal point, day and night.
      fig.add(loft([[0, 0.9, 0.3], [0.9, 0.9, 0.3], [1.5, 0.35, 0.28]], 9, 0.5).translate(-0.8, 0.3, 0.75), 0x4a4048);
      fig.add(loft([[0.1, 0.62, 0.36], [0.8, 0.62, 0.36], [1.2, 0.2, 0.33]], 9, 0.5).translate(-0.8, 0.3, 0.75), 0xff7a1c, STILL, 1.3);
      fig.add(loft([[0, 0.3], [0.1, 0.32], [0.3, 0.17], [0.42, 0.2]], 8).translate(0.7, 0.3, 1.55), BEAM);
      fig.add(block(0.9, 0.22, 0.34, 0.25).translate(0.72, 0.82, 1.55), IRON);
      fig.add(turned(thorn(0.15, 0.4, 6), 0, 0, Math.PI / 2).translate(0.3, 0.84, 1.55), IRON);
      fig.add(turned(block(0.18, 0.5, 0.2, 0.2), 0, 0, 0.3).translate(0.85, 1.15, 1.55), WOOD);
      barrel(fig, 1.75, 0.3, 1.7);
      break;
    }
    case 'academy': {
      footing(fig, 4.8, 4.8, level);
      fig.add(loft([[0.2, 2], [0.6, 1.95], [2.9, 1.7], [3.1, 1.95], [3.4, 1.9]], 13), 0xc2b79c);
      roundStone(fig, 0, 0, 1.98, 1.74, 0.55, 2.92, 5, [PLASTER, 0xfffaf0, 0xdccfb2], 3);
      fig.add(loft([[3, 1.8], [3.05, 2.05], [3.25, 2.05], [3.3, 1.8]], 13), GOLD);
      // An observatory dome with its telescope out.
      tiledRound(fig, 0, 3.3, 0, [[0, 1.86], [0.7, 1.76], [1.4, 1.25], [1.8, 0.6], [1.95, 0.05]], roof, { rows: 5, size: 0.62 });
      fig.add(turned(loft([[0, 0.3], [0.1, 0.33], [1.1, 0.27], [1.15, 0.38], [1.9, 0.34], [1.95, 0.4], [2.1, 0.36]], 9), 0.75).translate(0, 4.1, 0.5), GOLD);
      fig.add(turned(egg(0.3, 0.06, 0.3, 8, 3), 0.75).translate(0, 5.62, 1.95), 0x9fe0ff, STILL, 0.9);
      for (const a of [-0.95, 0.95, 2.4, 3.9]) lit(fig, Math.sin(a) * 1.92, 2, Math.cos(a) * 1.92, 0.45, 0.8, a);
      door(fig, 0, 0.3, 1.9, 1, 1.6);
      for (const [i, c] of [0xc23a3a, 0x3f7fd0, 0x4fa04a].entries()) fig.add(turned(block(0.75, 0.2, 0.55, 0.15), 0, i * 0.5).translate(1.75, 0.42 + i * 0.2, 1.7), c);
      break;
    }
    case 'catapult': {
      footing(fig, 4.8, 4.8, level);
      for (const s of [-1, 1]) {
        fig.add(block(0.3, 0.4, 3.8, 0.15).translate(s * 0.95, 0.85, 0), WOOD);
        for (const z of [-1.25, 1.25]) {
          fig.add(turned(loft([[-0.14, 0.5], [-0.1, 0.62], [0.1, 0.62], [0.14, 0.5]], 11), 0, 0, Math.PI / 2).translate(s * 1.35, 0.9, z), BEAM);
          fig.add(egg(0.2, 0.16, 0.16, 6, 3).translate(s * 1.52, 0.9, z), IRON);
          for (let i = 0; i < 4; i++) fig.add(turned(block(0.08, 1.14, 0.1, 0.2), i * 0.785).translate(s * 1.5, 0.9, z), WOOD);
          fig.add(turned(loft([[-0.09, 0.6], [-0.06, 0.67], [0.06, 0.67], [0.09, 0.6]], 11), 0, 0, Math.PI / 2).translate(s * 1.35, 0.9, z), IRON);
        }
        fig.add(bone([s * 0.95, 1, 0.9], [s * 0.85, 2.9, 0.2], 0.15, 0.13, 5), WOOD);
        fig.add(bone([s * 0.95, 1, -0.7], [s * 0.85, 2.9, 0.2], 0.13, 0.13, 5), WOOD);
      }
      fig.add(bone([-1.1, 2.9, 0.2], [1.1, 2.9, 0.2], 0.17, 0.17, 6), IRON);
      fig.add(bone([0, 1.1, 1.4], [0, 4.6, -1.7], 0.18, 0.13, 6), BEAM);
      // Rope windings on the arm, a slung net and the winch that draws it back.
      for (const t of [0.3, 0.38, 0.62, 0.7, 0.9]) fig.add(turned(loft([[-0.07, 0.2], [-0.03, 0.25], [0.03, 0.25], [0.07, 0.2]], 7), -0.72).translate(0, 1.1 + t * 3.5, 1.4 - t * 3.1), 0xd8c08a);
      fig.add(bone([-1.05, 1.15, -1.5], [1.05, 1.15, -1.5], 0.16, 0.16, 7), BEAM).add(bone([0, 1.2, -1.5], [0, 4.3, -1.6], 0.035, 0.035, 4), 0xd8c08a);
      for (const s of [-1, 1]) for (const a of [0, 1.571]) fig.add(turned(block(0.09, 0.9, 0.09, 0.2), a + 0.4).translate(s * 1.18, 1.15, -1.5), WOOD);
      boards(fig, 3.4, -0.85, 0.85, 0.5, WOOD, new Matrix4().makeRotationY(Math.PI / 2).multiply(new Matrix4().makeRotationX(-Math.PI / 2)).setPosition(0, 0.98, 0));
      fig.add(loft([[0, 0.2], [0.2, 0.52], [0.4, 0.58], [0.38, 0.4]], 9).translate(0, 4.4, -1.75), WOOD);
      fig.add(egg(0.4, 0.38, 0.4, 7, 4).translate(0, 4.85, -1.75), STONE);
      fig.add(block(1, 0.75, 0.7, 0.15).translate(0, 1.1, 1.45), IRON);
      for (const [x, y, z] of [[1.7, 0.6, -1.8], [2, 0.6, -1.15], [1.8, 1.1, -1.5]] as const) fig.add(egg(0.34, 0.32, 0.34, 7, 4).translate(x, y, z), STONE);
      if (level > 1) banner(fig, -1.9, 0.2, -1.8, 3.4, roof);
      break;
    }
    case 'library': {
      footing(fig, 3.8, 4.8, level);
      fig.add(block(2.6, 3.2, 3.2, 0.05).translate(0, 1.9, -0.4), 0xe4d6c0);
      for (const x of [-1.25, 1.25]) for (const z of [-1.95, 1.15]) fig.add(block(0.22, 3.2, 0.22, 0.15).translate(x, 1.9, z), BEAM);
      fig.add(block(2.8, 0.2, 3.4, 0.2).translate(0, 2, -0.4), BEAM);
      coursedStone(fig, 2.7, 0.3, 1, 2, FORGE, 9, facing(0, 1.3, 0));
      for (const s of [-1, 1]) { coursedStone(fig, 3.2, 0.3, 1, 2, FORGE, 11 + s, facing(s * 1.42, -0.4, s * Math.PI / 2)); brace(fig, s * 0.72, 2.55, 1.32, 0.9, s * 0.6); brace(fig, s * 1.42, 2.7, 0.6, 1, 0.6, Math.PI / 2); }
      tiledGable(fig, 3.6, 4.3, 3.45, 2, roof, 0xe4d6c0, -0.4);
      chimney(fig, -0.85, 4, -1.5, 1.9, STONE);
      for (const s of [-1, 1]) { lit(fig, s * 0.72, 2.75, 1.22, 0.5, 0.8); lit(fig, s * 1.42, 2.75, -0.4, 0.6, 0.8, Math.PI / 2); }
      door(fig, 0, 0.3, 1.25, 0.95, 1.4);
      // An open book over the door.
      for (const s of [-1, 1]) {
        fig.add(turned(block(0.72, 0.92, 0.12, 0.1), 0, s * 0.35, 0).translate(s * 0.36, 4.35, 1.75), 0x7a3fb0);
        fig.add(turned(block(0.62, 0.8, 0.14, 0.1), 0, s * 0.35, 0).translate(s * 0.34, 4.35, 1.82), 0xfaf3e0);
      }
      for (const [i, c] of [0xc23a3a, 0x3f7fd0, 0xe0a030, 0x4fa04a].entries()) fig.add(turned(block(0.7, 0.18, 0.5, 0.15), 0, i * 0.6).translate(1.3, 0.4 + i * 0.18, 1.8), c);
      break;
    }
    case 'drill_yard': {
      footing(fig, 5.8, 5.8, level);
      fig.add(loft([[0, 2.55], [0.1, 2.5]], 14, 0.6).translate(0, 0.28, 0), 0xe0c288);
      for (let i = 0; i < 12; i++) {
        const t = i / 12 * 4, side = Math.floor(t), u = (t % 1) * 5 - 2.5, [x, z] = side === 0 ? [u, -2.6] : side === 1 ? [2.6, u] : side === 2 ? [-u, 2.6] : [-2.6, -u];
        if (side === 2 && Math.abs(x) < 1) continue;
        fig.add(bone([x, 0.2, z], [x, 1.35, z], 0.11, 0.1, 5), BEAM);
      }
      for (const y of [0.7, 1.12]) { fig.add(block(5.2, 0.13, 0.1, 0.2).translate(0, y, -2.6), WOOD); for (const s of [-1, 1]) fig.add(block(0.1, 0.13, 5.2, 0.2).translate(s * 2.6, y, 0), WOOD); }
      // Straw men to hit, and a target to shoot at.
      for (const [x, z] of [[-1.3, -1], [0.1, -1.4]] as const) {
        fig.add(bone([x, 0.2, z], [x, 1.9, z], 0.09, 0.09, 5), BEAM);
        fig.add(bone([x - 0.7, 1.5, z], [x + 0.7, 1.5, z], 0.12, 0.12, 5), HAY);
        fig.add(loft([[0.8, 0.26], [1.2, 0.36], [1.7, 0.3], [1.8, 0.1]], 8).translate(x, 0, z), HAY);
        fig.add(egg(0.26, 0.28, 0.26, 8, 4).translate(x, 2.08, z), 0xc9986a);
        fig.add(loft([[0, 0.3], [0.06, 0.34], [0.12, 0.26], [0.3, 0.08]], 8).translate(x, 2.2, z), IRON);
      }
      // Bindings on the straw men, and a rack of practice arms.
      for (const [x, z] of [[-1.3, -1], [0.1, -1.4]] as const) for (const y of [1, 1.36]) fig.add(loft([[y, 0.34], [y + 0.03, 0.38], [y + 0.08, 0.38], [y + 0.11, 0.33]], 8).translate(x, 0, z), BEAM);
      fig.add(block(0.14, 0.14, 2.2, 0.2).translate(-2.1, 1.25, 0.7), BEAM);
      for (let i = 0; i < 4; i++) fig.add(bone([-1.75, 0.3, i * 0.5 - 0.05], [-2.15, 2, i * 0.5 - 0.05], 0.045, 0.045, 4), WOOD).add(turned(i % 2 ? thorn(0.11, 0.4, 5) : block(0.12, 0.34, 0.3, 0.2), 0, 0, 0.22).translate(-2.16, 2, i * 0.5 - 0.05), IRON);
      butts(fig, 1.6, -1.2);
      armsRack(fig, 1.7, 1.5, roof);
      fig.add(turned(cloth(1.6, 1.5, 0.9, 2, 0.05, 0.03), 0).translate(-1.7, 2.6, -2.55), roof);
      for (const s of [-1, 1]) fig.add(bone([-1.7 + s * 0.85, 0.2, -2.6], [-1.7 + s * 0.85, 2.75, -2.6], 0.08, 0.07, 5), BEAM);
      if (level > 1) banner(fig, 2.5, 0.2, -2.5, 3.6 + level * 0.3, roof);
      break;
    }
    case 'sigil_forge': {
      footing(fig, 4.8, 4.8, level);
      // An open round kiln-temple: a ring of pillars around a floating engraved stone.
      fig.add(loft([[0.2, 2], [0.45, 2], [0.5, 1.8], [0.7, 1.75]], 12, 0.9), 0x8f8780);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        fig.add(loft([[0.6, 0.26], [0.75, 0.2], [2.7, 0.17], [2.9, 0.28]], 7).translate(Math.sin(a) * 1.55, 0, Math.cos(a) * 1.55), PLASTER);
      }
      fig.add(loft([[2.75, 1.7], [2.8, 1.85], [2.98, 1.85], [3.02, 1.7]], 12), GOLD);
      tiledRound(fig, 0, 3, 0, [[0, 2.02], [0.35, 1.6], [0.78, 0.7]], roof, { rows: 3, size: 0.62 });
      for (let i = 0; i < 6; i++) fig.add(block(0.3, 0.34, 0.08, 0.3).rotateY(i * 1.047).translate(Math.sin(i * 1.047) * 1.98, 0.4, Math.cos(i * 1.047) * 1.98), 0x5fe0d0, STILL, 0.9);
      fig.add(loft([[0.6, 0.62], [0.8, 0.7], [1.15, 0.5], [1.3, 0.62]], 8), 0x4a4048);
      fig.add(loft([[1.55, 0.05], [2, 0.42], [2.5, 0.05]], 6), 0x5fe0d0, STILL, 1.5);
      fig.add(egg(0.4, 0.3, 0.4, 7, 3).translate(0, 4 + level * 0.12, 0), 0x5fe0d0, STILL, 1.2);
      fig.add(block(0.9, 0.22, 0.34, 0.25).translate(1.6, 0.75, 1.75), IRON);
      fig.add(loft([[0.2, 0.3], [0.65, 0.2]], 8).translate(1.6, 0, 1.75), BEAM);
      if (level > 1) banner(fig, -1.9, 0.2, 1.8, 3.2, 0x2f9c8c);
      break;
    }
    case 'infirmary': {
      footing(fig, 3.8, 4.8, level);
      // A canvas tent with a herb cross.
      fig.add(loft([[0.2, 1.6, 2], [1.3, 1.5, 1.9], [1.4, 1.62, 2.02], [1.6, 1.55, 1.95], [2.6, 0.75, 1.75], [3.3, 0.12, 1.6]], 13, 0.45).translate(0, 0, -0.3), 0xfaf5ea);
      fig.add(loft([[1.36, 1.55, 1.95], [1.4, 1.7, 2.1], [1.58, 1.68, 2.08], [1.62, 1.5, 1.9]], 13, 0.45).translate(0, 0, -0.3), roof);
      fig.add(loft([[0, 0.55, 0.12], [1.1, 0.4, 0.12], [1.6, 0.08, 0.1]], 7).translate(0, 0.3, 1.62), 0x5a4a58);
      // Seams along the canvas, guy ropes and their pegs.
      for (const s of [-1, 1]) for (const z of [-1.7, -0.3, 1.1]) {
        fig.add(strand([[s * 1.6, 1.55, z], [s * 0.98, 2.3, z], [s * 0.1, 3.32, z]], 0.05, 0.05, 4, 4), 0xd8cfb8);
        fig.add(bone([s * 1.58, 1.5, z], [s * 1.78, 0.32, z + 0.1], 0.03, 0.03, 4), 0xc9b48a).add(turned(thorn(0.07, 0.3, 4), Math.PI).translate(s * 1.78, 0.5, z + 0.1), BEAM);
      }
      for (let i = 0; i < 9; i++) fig.add(turned(plate([[-0.17, 0.05], [0.17, 0.05], [0, -0.28]], 0.06), 0, i < 1 ? 0 : 0).translate(i * 0.36 - 1.44, 1.36, 1.76 - Math.abs(i - 4) ** 2 * 0.012), i % 2 ? 0xfaf5ea : roof);
      fig.add(block(0.26, 0.95, 0.14, 0.2).translate(0, 2.55, 1.62), 0x4fb05a, STILL, 0.35);
      fig.add(block(0.95, 0.26, 0.14, 0.2).translate(0, 2.6, 1.62), 0x4fb05a, STILL, 0.35);
      fig.add(loft([[0, 0.3], [0.1, 0.36], [0.42, 0.42], [0.46, 0.3]], 9).translate(1.2, 0.3, 1.75), IRON);
      fig.add(egg(0.32, 0.08, 0.32, 8, 3).translate(1.2, 0.76, 1.75), 0x7dff9a, STILL, 0.9);
      for (const [x, c] of [[-1.5, 0xe2553c], [-1.2, 0x4f8fe0], [-0.95, 0xe8b93c]] as const) fig.add(loft([[0, 0.1], [0.2, 0.13], [0.3, 0.05], [0.4, 0.06]], 7).translate(x, 0.3, 1.95), c, STILL, 0.4);
      break;
    }
    case 'holy_chapel': {
      footing(fig, 5.8, 5.8, level);
      fig.add(block(2.9, 2.8, 4.2, 0.05).translate(0, 1.7, -0.6), 0xc9c0ac);
      for (const s of [-1, 1]) coursedStone(fig, 4.2, 0.35, 3, 5, HOLY, 5 + s, facing(s * 1.56, -0.6, s * Math.PI / 2));
      coursedStone(fig, 2.9, 0.35, 3, 5, HOLY, 8, facing(0, -2.82, Math.PI));
      tiledGable(fig, 3.8, 4.7, 3.05, 2, roof, 0xfaf4e6, -0.7);
      for (const s of [-1, 1]) for (const z of [-2, -0.5]) {
        fig.add(loft([[0, 0.5, 0.35], [1.8, 0.35, 0.25], [2.4, 0.1, 0.12]], 7, 0.5).translate(s * 1.75, 0.3, z), 0xe0d8c6);
        lit(fig, s * 1.62, 1.9, z + 0.75, 0.45, 1, Math.PI / 2);
      }
      // Bell tower over the door.
      fig.add(block(1.9, 5.2, 1.5, 0.06).translate(0, 2.8, 1.7), 0xcfc6b2);
      coursedStone(fig, 1.95, 0.35, 5.1, 8, HOLY, 12, facing(0, 2.52, 0));
      for (const s of [-1, 1]) coursedStone(fig, 1.5, 3.2, 5.1, 3, HOLY, 14 + s, facing(s * 1.03, 1.7, s * Math.PI / 2));
      fig.add(block(2.15, 0.25, 1.75, 0.2).translate(0, 5.3, 1.7), GOLD);
      tiledRound(fig, 0, 5.4, 1.7, [[0, 1.25], [0.5, 1], [1.3, 0.52], [2.65, 0.05]], roof, { rows: 5, size: 0.52 });
      fig.add(block(0.16, 1, 0.14, 0.2).translate(0, 8.5, 1.7), GOLD);
      fig.add(block(0.62, 0.16, 0.14, 0.2).translate(0, 8.65, 1.7), GOLD);
      fig.add(loft([[0, 0.36], [0.06, 0.38], [0.35, 0.22], [0.5, 0.06]], 9).translate(0, 4.3, 2.6), GOLD);
      door(fig, 0, 0.3, 2.62, 1.1, 1.8);
      for (let i = 0; i < 8; i++) fig.add(turned(plate([[-0.05, 0.14], [0.05, 0.14], [0.13, 0.42], [0, 0.52], [-0.13, 0.42]], 0.08, 0.03), 0, 0, i * 0.785).translate(0, 3.3, 2.82), i % 2 ? 0xffd76b : 0xff8a9a, STILL, 0.7);
      fig.add(turned(loft([[0, 0.5], [0.05, 0.55], [0.14, 0.55], [0.18, 0.48]], 12), Math.PI / 2).translate(0, 3.3, 2.6), 0x7fb4ff, STILL, 0.8);
      break;
    }
    case 'ivory_spire': {
      footing(fig, 5.8, 5.8, level);
      for (let i = 0; i < 3; i++) fig.add(loft([[0, 2.5 - i * 0.5], [0.05, 2.55 - i * 0.5], [0.3, 2.5 - i * 0.5]], 12).translate(0, 0.28 + i * 0.28, 0), i % 2 ? 0xb8bce0 : 0xe4e2f4);
      fig.add(loft([[1, 1.2], [1.4, 0.95], [3.6, 0.6], [4.1, 1.05], [4.3, 1]], 10), 0xa9a7c4);
      roundStone(fig, 0, 0, 0.98, 0.62, 1.4, 3.6, 5, IVORY, 6, 0.62);
      for (let i = 0; i < 8; i++) fig.add(block(0.18, 0.4, 0.08, 0.3).rotateY(i * 0.785).translate(Math.sin(i * 0.785) * 2.5, 0.5, Math.cos(i * 0.785) * 2.5), 0x9fb0ff, STILL, 0.9);
      fig.add(new TorusGeometry(1.3, 0.07, 6, 28).rotateX(Math.PI / 2 + 0.25).translate(0, 5.9, 0), GOLD);
      fig.add(loft([[3.95, 0.95], [4, 1.15], [4.18, 1.15], [4.22, 0.95]], 10), GOLD);
      fig.add(loft([[4.7, 0.05], [5.9, 0.85], [7.6, 0.05]], 6), 0x9fb0ff, STILL, 0.9);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.78, x = Math.sin(a), z = Math.cos(a);
        fig.add(strand([[x * 1, 4.2, z * 1], [x * 1.5, 5.4, z * 1.5], [x * 1, 6.7, z * 1]], 0.14, 0.03, 5, 6), GOLD);
        fig.add(loft([[0, 0.24], [0.4, 0.34], [1.5 + (i % 2) * 0.5, 0.03]], 6).translate(x * 2.2, 0.3, z * 2.2), 0x7f92f4, STILL, 0.6);
      }
      break;
    }
    case 'fury_arena': {
      footing(fig, 5.8, 5.8, level);
      fig.add(loft([[0, 2.3], [0.08, 2.25]], 14).translate(0, 0.3, 0), 0xd8a868);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        if (i === 0) continue;
        fig.add(block(1.3, 1.5 + (i % 2) * 0.3, 0.45, 0.12).rotateY(a).translate(Math.sin(a) * 2.45, 1, Math.cos(a) * 2.45), i % 2 ? 0x9a5a3c : 0x86492f);
        if (i % 2) fig.add(strand([[Math.sin(a) * 2.6, 1.5, Math.cos(a) * 2.6], [Math.sin(a) * 2.75, 2.7, Math.cos(a) * 2.75], [Math.sin(a) * 1.9, 3.6, Math.cos(a) * 1.9]], 0.2, 0.03, 6, 6), BONE);
      }
      // Rings scored in the sand, blood-red pennants and a rail of spears.
      for (const r of [1.5, 0.7]) fig.add(loft([[0, r], [0.05, r + 0.03], [0.05, r - 0.08], [0, r - 0.1]], 16).translate(0, 0.36, 0), 0xb8824a);
      for (let i = 1; i < 12; i += 2) {
        const a = (i / 12) * Math.PI * 2;
        fig.add(cloth(0.62, 0.5, 0.95, 1, 0.03, 0.02).rotateY(a + Math.PI).translate(Math.sin(a) * 2.14, 1.7, Math.cos(a) * 2.14), i % 4 === 1 ? roof : 0xe0b060);
        for (const k of [-0.16, 0.16]) fig.add(bone([Math.sin(a + k) * 2.45, 1.4, Math.cos(a + k) * 2.45], [Math.sin(a + k) * 2.6, 2.5, Math.cos(a + k) * 2.6], 0.05, 0.02, 4), IRON);
      }
      fig.add(egg(0.75, 0.7, 0.65, 9, 5).translate(0, 3, -2.3), BONE);
      for (let i = 0; i < 5; i++) fig.add(turned(thorn(0.07, 0.26, 4), Math.PI).translate(i * 0.17 - 0.34, 2.5, -1.62), 0xfffaf0);
      fig.add(egg(0.45, 0.3, 0.4, 8, 3).translate(0, 2.45, -1.95), BONE);
      for (const s of [-1, 1]) {
        fig.add(egg(0.2, 0.22, 0.12, 6, 3).translate(s * 0.3, 3, -1.72), 0xff6a2a, STILL, 1.3);
        fig.add(strand([[s * 0.55, 3.3, -2.3], [s * 1.4, 3.5, -2.2], [s * 1.6, 4.4, -2.1]], 0.22, 0.03, 6, 6), 0x4a3430);
        fig.add(bone([s * 0.75, 0.3, 2.5], [s * 0.75, 2.1, 2.5], 0.13, 0.11, 5), BEAM);
        fig.add(loft([[0, 0.14], [0.15, 0.3], [0.4, 0.2, 0.2, 0.03], [0.8, 0.02]], 7).translate(s * 0.75, 2.1, 2.5), 0xff8a2a, STILL, 1.3);
      }
      banner(fig, 2.5, 0.2, -1.6, 4.4, roof);
      break;
    }
    case 'wild_grove': {
      footing(fig, 5.8, 5.8, level);
      fig.add(loft([[0.1, 1.5], [0.6, 1], [2.2, 0.72], [3.6, 0.85], [4.4, 0.5]], 10), 0x86593a);
      bark(fig, 0, 0, 1.02, 0.78, 0.4, 4, 12, 0x86593a);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.3, x = Math.sin(a), z = Math.cos(a);
        fig.add(strand([[x * 0.8, 0.9, z * 0.8], [x * 1.7, 0.45, z * 1.7], [x * 2.5, 0.25, z * 2.5]], 0.3, 0.06, 6, 5), 0x74492c);
        if (i % 2) fig.add(strand([[x * 0.4, 3.2, z * 0.4], [x * 1.3, 4, z * 1.3], [x * 1.8, 4.8, z * 1.8]], 0.26, 0.1, 5, 4), 0x74492c);
      }
      for (const [x, y, z, k, c] of [[0, 6.2, 0, 1.9, 0x5fae48], [1.5, 5.2, 0.6, 1.25, 0x4c963c], [-1.5, 5.1, 0.5, 1.25, 0x529e40], [0.1, 5, -1.5, 1.25, 0x468a38], [0.2, 5.1, 1.5, 1.15, 0x74c258], [-0.5, 7.4, 0.2, 1.05, 0x8ad468]] as const) tiledRound(fig, x, y - k * 0.6, z, [[0, k * 0.95], [k * 0.5, k * 1.02], [k * 1, k * 0.8], [k * 1.32, k * 0.4], [k * 1.45, 0.05]], c, { rows: 4, size: 0.72, tip: 0.06 });
      // A gentle face, a glowing heart and fruit in the leaves.
      fig.add(egg(0.3, 0.42, 0.16, 8, 4).translate(0, 1.5, 0.82), 0xb8ff6a, STILL, 1.1);
      for (const s of [-1, 1]) fig.add(egg(0.13, 0.17, 0.08, 6, 3).translate(s * 0.3, 2.65, 0.7), 0xe8ffb0, STILL, 1);
      for (const [x, y, z] of [[1.6, 5.4, 1.8], [-1.2, 5.7, 1.6], [0.5, 6.9, 1.6], [-0.2, 4.8, 2.6]] as const) fig.add(egg(0.2, 0.22, 0.2, 7, 4).translate(x, y, z), 0xffb43a, STILL, 0.6);
      break;
    }
    default: {
      footing(fig, 4.6, 4.6, level);
      fig.add(block(3, 2.2, 3, 0.06).translate(0, 1.4, 0), PLASTER);
      tiledGable(fig, 3.9, 4, 2.45, 1.7, roof, PLASTER);
      door(fig, 0, 0.3, 1.55, 0.95, 1.5);
    }
  }
  return fig;
}
