// The houses squads are trained in, on 4 x 6 m. Every people builds three ways: a hall for
// those who fight hand to hand, something raised for those who shoot, something round for those
// who cast. The emblem on the roof tells which squad it is, the sign in front its calling.
import { Color } from 'three';
import type { FactionId } from '../../../shared/actor-types.ts';
import { banner, barrel, BEAM, BONE, butts, cone, crate, door, footing, HAY, HOLY, IRON, IVORY, lit, PALE, PLASTER, ROOF, STONE, WOOD } from './building-models.ts';
import { Figure, STILL } from './figure.ts';
import { boards, brace, chimney, coursedStone, dressWindow, facing, tiledGable } from './masonry.ts';
import { bark, roundStone, tiledRound } from './round-masonry.ts';
import { block, bone, chip, cloth, egg, hoop, loft, plate, strand, thorn, turned } from './sculpt.ts';
import { raiseEmblem } from './squad-emblems.ts';
import { callingSign } from './squad-signs.ts';

export type Calling = 'melee' | 'ranged' | 'mage';
interface Site { fig: Figure; level: number; /** Height of the walls. */ tall: number; roof: number; color: number }
/** Where the sign goes, and how large it can be there. */
type Spot = [x: number, y: number, z: number, size: number];
type Builder = (site: Site) => Spot;

const GOLD = 0xe6b93f, LIT = 0xffd07a, SIDES = [-1, 1] as const;

/** Wooden legs under a raised floor, with braces between them and a ladder in front. */
function stilts(fig: Figure, w: number, d: number, z: number, h: number, wood: number, lean = 0.12): void {
  for (const s of SIDES) for (const f of SIDES) fig.add(bone([s * (w / 2 + lean), 0.2, z + f * (d / 2 + lean)], [s * w / 2, h, z + f * d / 2], 0.15, 0.13, 6), wood);
  for (const s of SIDES) for (const f of SIDES) fig.add(bone([s * w / 2, 0.5, z - f * d / 2], [s * w / 2, h - 0.15, z + f * d / 2], 0.06, 0.06, 5), wood);
  fig.add(block(w + 0.5, 0.18, d + 0.5, 0.15).translate(0, h, z), WOOD);
  for (const s of SIDES) fig.add(bone([s * 0.28, 0.25, z + d / 2 + 0.95], [s * 0.28, h + 0.3, z + d / 2 + 0.2], 0.06, 0.06, 5), BEAM);
  for (let i = 0; i < 5; i++) { const t = (i + 0.6) / 5; fig.add(bone([-0.3, 0.25 + (h - 0.1) * t, z + d / 2 + 0.95 - 0.72 * t], [0.3, 0.25 + (h - 0.1) * t, z + d / 2 + 0.95 - 0.72 * t], 0.045, 0.045, 5), WOOD); }
}
/** Swords and a dummy in the yard of the melee squads. */
function drill(fig: Figure, x: number, z: number, color: number): void {
  fig.add(bone([x, 0.2, z], [x, 1.5, z], 0.07, 0.06, 5), BEAM).add(bone([x - 0.45, 1.12, z], [x + 0.45, 1.12, z], 0.055, 0.055, 5), BEAM);
  fig.add(loft([[0.62, 0.17], [0.75, 0.24], [1.1, 0.26], [1.24, 0.14]], 8).translate(x, 0, z), HAY).add(egg(0.17, 0.19, 0.17, 7, 4).translate(x, 1.5, z), HAY);
  fig.add(turned(loft([[0, 0.05], [0.03, 0.24], [0.08, 0.22]], 9), Math.PI / 2).translate(x - 0.42, 1, z + 0.08), color);
}
/** A plinth with a light that never goes out, for the casters. */
function font(fig: Figure, x: number, z: number, color: number): void {
  fig.add(loft([[0, 0.3], [0.1, 0.32], [0.2, 0.16], [0.6, 0.14], [0.72, 0.3], [0.78, 0.28]], 8).translate(x, 0.25, z), PALE);
  fig.add(egg(0.25, 0.25, 0.25, 8, 5).translate(x, 1.3, z), color, STILL, 0.9);
}
/** A striped awning over the door, in the squad's own colour. */
function awning(fig: Figure, x: number, y: number, z: number, w: number, color: number): void {
  for (let i = 0; i < 5; i++) fig.add(turned(cloth(w / 5, w / 5, 0.75, 1, 0.02, 0), -1.05).translate(x + (i - 2) * w / 5, y, z), i % 2 ? 0xfaf2e0 : color);
  for (const s of SIDES) fig.add(bone([x + s * w * 0.48, 0.25, z + 0.66], [x + s * w * 0.48, y - 0.36, z + 0.66], 0.045, 0.045, 5), BEAM);
}

const holyHall: Builder = ({ fig, tall, roof }) => {
  fig.add(block(2.7, 0.8, 4.2, 0.1).translate(0, 0.65, -0.55), STONE);
  fig.add(block(2.5, tall, 4, 0.05).translate(0, 0.3 + tall / 2, -0.55), PLASTER);
  for (const x of [-1.2, 1.2]) for (const z of [-2.45, -0.55, 1.36]) fig.add(block(0.2, tall, 0.2, 0.15).translate(x, 0.3 + tall / 2, z), BEAM);
  tiledGable(fig, 3.7, 4.9, tall + 0.1, 1.95, roof, PLASTER, -0.5);
  lit(fig, 0, tall + 0.85, 1.7, 0.4, 0.5);
  // Timber framing: a tie beam under each gable, a rail and slanted braces on every face.
  for (const z of [-2.8, 1.7]) fig.add(block(2.6, 0.2, 0.2, 0.15).translate(0, tall + 0.2, z), BEAM);
  for (const s of SIDES) {
    fig.add(block(0.16, 0.16, 3.9, 0.15).translate(s * 1.38, tall * 0.5 + 0.1, -0.55), BEAM);
    brace(fig, s * 0.98, 1.85, 1.68, 1.1, s * -0.4);
    fig.add(block(0.2, tall - 0.5, 0.2, 0.15).translate(s * 1.3, 0.8 + (tall - 0.5) / 2, 1.62), BEAM);
    brace(fig, s * 1.39, tall * 0.7 + 0.3, 0.55, 1.05, 0.75, Math.PI / 2);
    dressWindow(fig, s * 1.42, 1.75, -1.3, 0.5, 0.6, s * Math.PI / 2, 0x3f6fd8);
    lit(fig, s * 1.4, 1.75, -1.3, 0.5, 0.6, Math.PI / 2);
  }
  chimney(fig, 0.95, tall + 0.4, -1.9, 1.95, STONE);
  door(fig, 0, 0.3, 1.72, 0.95, 1.5);
  return [0, tall + 1.85, 0.5, 1.15];
};

/** A slim shooting tower: stone below, a jettied timber gallery with loopholes above. */
const holyRange: Builder = ({ fig, level, tall, roof }) => {
  const h = tall + 1.5;
  fig.add(block(2, h, 2, 0.06).translate(0, 0.2 + h / 2, -1.5), 0x8f8981);
  for (const [x, z, a] of [[0, -0.46, 0], [-1.04, -1.5, -Math.PI / 2], [1.04, -1.5, Math.PI / 2], [0, -2.54, Math.PI]] as const) coursedStone(fig, 2.05, 0.3, h, 5, [STONE, 0xbdb6ac, 0x9c9184], level + a, facing(x, z, a));
  fig.add(block(2.8, 1.15, 2.8, 0.06).translate(0, h + 0.75, -1.5), PLASTER).add(block(2.95, 0.2, 2.95, 0.12).translate(0, h + 0.2, -1.5), BEAM);
  for (const s of SIDES) {
    for (const f of SIDES) { fig.add(block(0.2, 1.2, 0.2, 0.15).translate(s * 1.34, h + 0.78, -1.5 + f * 1.34), BEAM); fig.add(bone([s * 1, h - 0.6, -1.5 + f * 1], [s * 1.35, h + 0.15, -1.5 + f * 1.35], 0.09, 0.09, 5), BEAM); }
    fig.add(block(0.12, 0.75, 0.16, 0.2).translate(s * 0.62, h + 0.8, -0.1), 0x2e2a36).add(block(0.16, 0.75, 0.12, 0.2).translate(s * 1.4, h + 0.8, -1.5), 0x2e2a36);
  }
  tiledRound(fig, 0, h + 1.28, -1.5, [[0, 2.15], [0.55, 1.35], [1.1, 0.7], [1.5, 0.24]], roof, { rows: 5, size: 0.6 });
  // A lean-to for bows and bolts in front.
  fig.add(block(2.6, 1.5, 1.7, 0.06).translate(0, 1.05, 0.3), PLASTER);
  for (const s of SIDES) fig.add(block(0.18, 1.55, 0.18, 0.15).translate(s * 1.24, 1.05, 1.1), BEAM);
  for (let i = 0; i < 3; i++) fig.add(turned(block(3.1, 0.13, 0.85, 0.12), 0.42).translate(0, 2.32 - i * 0.27, -0.12 + i * 0.62), i % 2 ? new Color(roof).multiplyScalar(0.82).getHex() : roof);
  door(fig, -0.55, 0.3, 1.18, 0.8, 1.15);
  lit(fig, 0.62, 1.15, 1.16, 0.5, 0.45);
  return [0, h + 2.55, -1.5, 0.95];
};

/** A white chapel: a round nave under a dome, columns at the door and a bell on the roof. */
const holyChapel: Builder = ({ fig, level, tall, roof }) => {
  fig.add(loft([[0.2, 1.75], [0.45, 1.7], [tall + 0.4, 1.55], [tall + 0.6, 1.75]], 14).translate(0, 0, -0.95), 0xe0d6c2);
  roundStone(fig, 0, -0.95, 1.68, 1.55, 0.4, tall + 0.4, 5, HOLY, level);
  fig.add(loft([[tall + 0.4, 1.6], [tall + 0.46, 1.86], [tall + 0.64, 1.86], [tall + 0.7, 1.6]], 14).translate(0, 0, -0.95), GOLD);
  tiledRound(fig, 0, tall + 0.66, -0.95, [[0, 1.74], [0.55, 1.62], [1.05, 1.25], [1.42, 0.7], [1.6, 0.2]], roof, { rows: 6, size: 0.52, tip: 0.05 });
  fig.add(loft([[0, 0.34], [0.12, 0.4], [0.3, 0.34]], 10).translate(0, tall + 2.15, -0.95), GOLD);
  // Porch on four columns.
  fig.add(block(2.4, 0.22, 1.6, 0.12).translate(0, 0.35, 1.05), PALE);
  for (const x of [-0.98, -0.52, 0.52, 0.98]) fig.add(loft([[0, 0.17], [0.1, 0.17], [0.16, 0.12], [1.5, 0.105], [1.58, 0.17], [1.68, 0.17]], 9).translate(x, 0.44, 1.62), 0xfffaf0);
  tiledGable(fig, 2.6, 1.7, 2.12, 0.85, roof, 0xfffaf0, 1.05);
  fig.add(turned(loft([[-0.05, 0.2], [0.05, 0.2]], 10), Math.PI / 2).translate(0, 2.45, 1.86), LIT, STILL, 0.8);
  door(fig, 0, 0.42, 0.62, 0.95, 1.45);
  for (const s of SIDES) for (const z of [-1.5, -0.5]) lit(fig, s * 1.6, 1.7, z, 0.4, 0.9, Math.PI / 2 + s * (z + 1) * 0.6);
  return [0, tall + 2.35, -0.95, 1];
};

const ivoryTower: Builder = ({ fig, level, tall, roof }) => {
  fig.add(loft([[0.2, 1.55], [0.5, 1.5], [tall + 0.6, 1.3], [tall + 0.8, 1.5], [tall + 1, 1.45]], 12).translate(0, 0, -0.9), 0xb4b2cc);
  roundStone(fig, 0, -0.9, 1.5, 1.32, 0.5, tall + 0.58, 5, IVORY, level);
  fig.add(loft([[tall + 0.62, 1.4], [tall + 0.66, 1.6], [tall + 0.84, 1.6], [tall + 0.88, 1.4]], 12).translate(0, 0, -0.9), GOLD);
  // The great cone is cut short; the sign of the school floats over the opening.
  tiledRound(fig, 0, tall + 0.95, -0.9, [[0, 1.72], [0.6, 1.15], [1.15, 0.72], [1.35, 0.62]], roof, { rows: 5, size: 0.6 });
  fig.add(loft([[1.3, 0.62], [1.38, 0.74], [1.52, 0.74], [1.56, 0.6]], 12).translate(0, tall + 0.95, -0.9), GOLD);
  fig.add(loft([[0.2, 0.95], [1.7, 0.85], [1.85, 1], [2, 0.95]], 10).translate(0.7, 0, 0.9), 0xa9a7c4);
  roundStone(fig, 0.7, 0.9, 0.94, 0.86, 0.35, 1.68, 3, IVORY, level + 4, 0.75);
  // Crystals grow out of the plinth, and a ring of runes circles the tower.
  for (const [cx, cz, k] of [[-1.35, 0.55, 0.5], [-1.62, 0.1, 0.36], [1.5, -1.7, 0.45]] as const) fig.add(turned(loft([[0, k * 0.24], [k * 0.8, k * 0.34], [k * 1.8, 0.02]], 5), 0.12, cx, cx * -0.14).translate(cx, 0.25, cz), 0x9fb4ff, STILL, 0.7);
  for (let i = 0; i < 7; i++) fig.add(block(0.12, 0.3, 0.08, 0.3).rotateY(i * 0.9 + 0.45).translate(Math.sin(i * 0.9 + 0.45) * 1.52, tall + 0.32, Math.cos(i * 0.9 + 0.45) * 1.52 - 0.9), 0x8fa8ff, STILL, 0.8);
  cone(fig, 0.7, 1.95, 0.9, 0.98, 1.5, roof);
  door(fig, -0.45, 0.3, 0.62, 0.85, 1.4);
  lit(fig, 0, tall - 0.1, 0.48, 0.45, 0.6);
  lit(fig, 0.7, 1.25, 1.78, 0.35, 0.45);
  return [0, tall + 2.5, -0.9, 1.05];
};

/** A square keep with a flat roof and battlements: the only house of the tower that is not round. */
const ivoryKeep: Builder = ({ fig, level, tall, roof }) => {
  const h = tall + 0.5;
  fig.add(block(3, h, 3.7, 0.05).translate(0, 0.2 + h / 2, -0.7), 0xb4b2cc);
  for (const [x, z, a, w] of [[0, 1.18, 0, 3.05], [-1.53, -0.7, -Math.PI / 2, 3.7], [1.53, -0.7, Math.PI / 2, 3.7], [0, -2.58, Math.PI, 3.05]] as const) coursedStone(fig, w, 0.3, h, 5, IVORY, level + a, facing(x, z, a));
  fig.add(block(3.4, 0.24, 4.1, 0.1).translate(0, h + 0.3, -0.7), GOLD).add(block(3.1, 0.16, 3.8, 0.05).translate(0, h + 0.42, -0.7), roof);
  for (const s of SIDES) {
    for (let i = 0; i < 4; i++) fig.add(block(0.26, 0.5, 0.5, 0.12).translate(s * 1.52, h + 0.7, -2.35 + i * 1.1), 0xf6f4ff);
    for (const z of [-2.6, 1.2]) for (const x of [0.55]) fig.add(block(0.5, 0.5, 0.26, 0.12).translate(s * x, h + 0.7, z), 0xf6f4ff);
    // Corner turrets with little cones.
    fig.add(loft([[0.2, 0.46], [h, 0.4], [h + 0.2, 0.52], [h + 0.75, 0.5]], 9).translate(s * 1.5, 0, 1.15), 0xe4e2f2);
    cone(fig, s * 1.5, h + 0.9, 1.15, 0.52, 1.05, roof);
    lit(fig, s * 0.8, h - 0.55, 1.22, 0.4, 0.6);
    fig.add(turned(cloth(0.42, 0.42, 1.25, 1, 0.03, 0), 0, s * Math.PI / 2).translate(s * 1.58, h, -0.7), 0x6a5cff);
  }
  door(fig, 0, 0.3, 1.22, 1.05, 1.5);
  return [0, h + 0.5, -0.8, 1.25];
};

const furyLonghouse: Builder = ({ fig, tall, roof }) => {
  fig.add(loft([[0.2, 1.5, 2.2], [0.5, 1.55, 2.25], [1.5, 1.4, 2.1], [1.7, 1.2, 2]], 12, 0.5).translate(0, 0, -0.5), 0x5c3620);
  for (const s of SIDES) for (let i = 0; i < 3; i++) fig.add(bone([s * 1.52, 0.5 + i * 0.36, -2.75], [s * 1.52, 0.5 + i * 0.36, 1.75], 0.19, 0.17, 7), i % 2 ? 0x86522f : 0x9a6138);
  boards(fig, 2.7, 0.3, 1.75, 0.36, 0x8a5633, facing(0, 1.66, 0));
  // Hides laid over each other like great scales, laced along the ridge.
  tiledGable(fig, 3.7, 4.7, 1.45, tall * 0.95, roof, 0x7a4a2c, -0.5, 0, 3, 1.15);
  for (let i = 0; i < 6; i++) for (const s of SIDES) fig.add(turned(block(0.07, 0.62, 0.07, 0.2), 0, 0, s * 0.8).translate(s * 0.12, 1.62 + tall * 0.95, -2.6 + i * 0.84), 0xe8d8b0);
  // Tusks arch over the hide roof like ribs.
  for (const z of [-2.2, -0.6, 1.1]) for (const s of SIDES) fig.add(strand([[s * 1.68, 0.4, z], [s * 1.72, 1.9, z], [s * 0.95, 1.75 + tall * 0.62, z], [s * -0.12, 2.15 + tall * 0.95, z]], 0.17, 0.04, 6, 7), BONE);
  fig.add(loft([[0, 0.55, 0.12], [1, 0.5, 0.12], [1.5, 0.14, 0.1]], 8, 0.5).translate(0, 0.3, 1.74), 0x2e1c1c);
  return [0, 1.5 + tall * 0.95, 0.35, 1.2];
};

/** A hut on tall crooked legs: from up there a javelin flies twice as far. */
const furyPerch: Builder = ({ fig, tall, roof }) => {
  const h = tall + 0.35, z = -0.9;
  stilts(fig, 2.5, 2.6, z, h, 0x7a4a2c, 0.3);
  fig.add(loft([[h + 0.1, 1.2], [h + 1, 1.12]], 9).translate(0, 0, z), 0x5c3620);
  for (let i = 0; i < 12; i++) { const a = i * 0.5236; if (i !== 0) fig.add(bone([Math.sin(a) * 1.24, h + 0.05, Math.cos(a) * 1.24 + z], [Math.sin(a) * 1.18, h + 1.05 + (i % 3) * 0.08, Math.cos(a) * 1.18 + z], 0.17, 0.12, 6), i % 2 ? 0x86522f : 0x9a6138); }
  tiledRound(fig, 0, h + 1, z, [[0, 1.85], [0.5, 1.2], [1, 0.62], [1.3, 0.3]], roof, { rows: 3, size: 0.95, tip: 0.1 });
  for (const a of [0.8, 2.2, 4.1, 5.5]) fig.add(strand([[Math.sin(a) * 1.75, h + 0.9, Math.cos(a) * 1.75 + z], [Math.sin(a) * 1.2, h + 1.75, Math.cos(a) * 1.2 + z], [Math.sin(a) * 0.95, h + 2.5, Math.cos(a) * 0.95 + z]], 0.12, 0.02, 6, 6), BONE);
  // Shields of hide hang from the rail, meat dries underneath.
  for (const s of SIDES) fig.add(turned(loft([[0, 0.42], [0.06, 0.4], [0.12, 0.14]], 9), 0, 0, s * -Math.PI / 2).translate(s * 1.5, h + 0.05, z), 0xb0452a);
  fig.add(bone([-1.1, 1.35, z], [1.1, 1.35, z], 0.05, 0.05, 5), BEAM);
  for (const x of [-0.7, -0.2, 0.35, 0.8]) fig.add(plate([[-0.12, 0], [0.12, 0], [0.15, -0.5], [0, -0.68], [-0.13, -0.46]], 0.07, 0.02).translate(x, 1.34, z), x > 0 ? 0xa84a34 : 0xc26a44);
  return [0, h + 2.15, z, 1];
};

/** A tall tent of painted hides, poles crossed over the smoke hole. */
const furyTent: Builder = ({ fig, tall, roof, color }) => {
  const h = tall + 2.1, z = -0.75;
  fig.add(loft([[0.2, 1.86], [h * 0.35, 1.32], [h * 0.7, 0.72], [h, 0.3]], 11).translate(0, 0, z), 0x7a4a2c);
  tiledRound(fig, 0, 0.35, z, [[0, 1.98], [h * 0.33, 1.42], [h * 0.68, 0.8], [h - 0.4, 0.4]], roof, { rows: 4, size: 1.3, tip: 0.06 });
  // A painted band and hand prints in the squad's colour.
  fig.add(loft([[1.2, 1.76], [1.24, 1.84], [1.48, 1.72], [1.52, 1.6]], 12).translate(0, 0, z), color);
  for (let i = 0; i < 9; i++) { const a = i * 0.698 + 0.35; fig.add(turned(plate([[-0.14, 0], [0, -0.17], [0.14, 0], [0, 0.17]], 0.07), -0.35, a).translate(Math.sin(a) * 1.77, 1.36, Math.cos(a) * 1.77 + z), 0xf4e6c4); }
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; fig.add(bone([Math.sin(a) * 0.3, h - 0.45, Math.cos(a) * 0.3 + z], [Math.sin(a) * -0.55, h + 0.95, Math.cos(a) * -0.55 + z], 0.075, 0.05, 5), i % 2 ? 0x86522f : 0x9a6138); }
  fig.add(hoop([0, h - 0.2, z], [0, h + 0.05, z], 0.36, 9), 0xe8d8b0);
  // The door is the mouth of a skull.
  fig.add(loft([[0, 0.5, 0.2], [0.9, 0.45, 0.2], [1.35, 0.12, 0.18]], 8, 0.5).translate(0, 0.28, 1), 0x2e1c1c);
  fig.add(egg(0.62, 0.45, 0.4, 9, 5).translate(0, 1.95, 0.72), BONE);
  for (const s of SIDES) { fig.add(egg(0.16, 0.15, 0.08, 6, 4).translate(s * 0.24, 1.95, 1.08), color, STILL, 1); fig.add(strand([[s * 0.52, 1.8, 0.85], [s * 0.78, 1, 1.1], [s * 0.62, 0.25, 1.35]], 0.15, 0.05, 6, 6), BONE); fig.add(strand([[s * 0.5, 2.2, 0.7], [s * 0.95, 2.45, 0.75], [s * 1, 2.95, 0.95]], 0.13, 0.02, 6, 5), 0x4a3430); }
  return [0, h + 0.55, z, 0.95];
};

const wildOak: Builder = ({ fig, tall, roof }) => {
  fig.add(loft([[0.1, 1.7], [0.5, 1.4], [1.6, 1.2], [tall + 0.3, 1.35]], 11).translate(0, 0, -0.6), 0x86593a);
  bark(fig, 0, -0.6, 1.5, 1.28, 0.3, tall + 0.2, 11, 0x86593a);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.6;
    fig.add(strand([[Math.sin(a), 0.7, Math.cos(a) - 0.6], [Math.sin(a) * 1.4, 0.3, Math.cos(a) * 1.4 - 0.6], [Math.sin(a) * 1.75, 0.25, Math.cos(a) * 1.9 - 0.6]], 0.24, 0.06, 5, 4), 0x74492c);
  }
  // Two crowns of overlapping leaves, flat on top so the sign can stand there.
  tiledRound(fig, 0, tall, -0.6, [[0, 1.86], [0.45, 1.6], [0.95, 1.1]], roof, { rows: 2, size: 0.62, tip: 0.06 });
  tiledRound(fig, 0, tall + 0.65, -0.6, [[0, 1.46], [0.4, 1.1], [0.75, 0.5], [0.9, 0.05]], 0x74c05c, { rows: 3, size: 0.55, tip: 0.06 });
  for (const [fx, fy, fz, c] of [[0.95, 0.25, 0.95, 0xffb3d0], [-1.2, 0.3, 0.6, 0xfff0a0], [0.1, 1, 0.55, 0xffb3d0], [-0.6, 1.05, 0.3, 0xffffff]] as const) fig.add(egg(0.13, 0.09, 0.13, 6, 3).translate(fx, tall + fy, fz), c);
  for (const [x, y, z, k] of [[-1.35, 0.3, 1.5, 0.34], [-1.05, 0.3, 1.95, 0.24]] as const) {
    fig.add(bone([x, y, z], [x, y + k * 1.5, z], k * 0.35, k * 0.3, 6), PLASTER);
    fig.add(loft([[0, k * 0.9], [0.04, k * 1.1], [k * 0.6, k * 0.7], [k * 0.9, 0.05]], 8).translate(x, y + k * 1.4, z), 0xe2553c);
  }
  door(fig, 0, 0.3, 0.62, 0.9, 1.35);
  lit(fig, 0, 2.25, 0.72, 0.4, 0.4);
  return [0, tall + 1.4, -0.5, 1.2];
};

/** A hut high in a living tree, reached by a rope ladder. */
const wildTreehouse: Builder = ({ fig, tall, roof }) => {
  const h = tall + 0.7, z = -0.9;
  fig.add(strand([[0.1, 0.1, z], [-0.12, h * 0.5, z], [0.05, h + 0.2, z]], 0.62, 0.46, 9, 6), 0x86593a);
  for (let i = 0; i < 6; i++) { const a = i * 1.047; fig.add(strand([[Math.sin(a) * 0.4, 0.8, Math.cos(a) * 0.4 + z], [Math.sin(a) * 0.9, 0.35, Math.cos(a) * 0.9 + z], [Math.sin(a) * 1.5, 0.22, Math.cos(a) * 1.5 + z]], 0.2, 0.06, 5, 5), 0x74492c); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; fig.add(strand([[0, h - 0.9, z], [Math.sin(a) * 0.8, h - 0.4, Math.cos(a) * 0.8 + z], [Math.sin(a) * 1.45, h, Math.cos(a) * 1.45 + z]], 0.17, 0.1, 6, 5), 0x74492c); }
  fig.add(loft([[h, 1.62], [h + 0.05, 1.75], [h + 0.15, 1.75], [h + 0.18, 1.6]], 10).translate(0, 0, z), WOOD);
  // Railing of twisted withies round the platform, a round hut inside it.
  for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.31, b = a + 0.628; fig.add(bone([Math.sin(a) * 1.64, h + 0.1, Math.cos(a) * 1.64 + z], [Math.sin(a) * 1.68, h + 0.72, Math.cos(a) * 1.68 + z], 0.055, 0.045, 5), 0x74492c); if (i !== 9 && i !== 4) fig.add(bone([Math.sin(a) * 1.68, h + 0.62, Math.cos(a) * 1.68 + z], [Math.sin(b) * 1.68, h + 0.62, Math.cos(b) * 1.68 + z], 0.045, 0.045, 5), 0x8fae5a); }
  fig.add(loft([[h + 0.1, 1.08], [h + 1.2, 1]], 10).translate(0, 0, z), PLASTER);
  tiledRound(fig, 0, h + 1.1, z, [[0, 1.62], [0.42, 1.25], [0.85, 0.75], [1.15, 0.15]], roof, { rows: 4, size: 0.55, tip: 0.07 });
  lit(fig, 0, h + 0.72, z + 1.02, 0.42, 0.42);
  for (const s of SIDES) { fig.add(egg(0.62, 0.42, 0.6, 9, 5).translate(s * 1.35, h + 1.5, z - 0.7), s > 0 ? 0x74c05c : 0x5aa84a); fig.add(bone([s * 0.2, 0.25, z + 1.85], [s * 0.2, h + 0.1, z + 1.68], 0.03, 0.03, 4), 0xc9ab74); fig.add(egg(0.12, 0.16, 0.12, 7, 4).translate(s * 1.5, h - 0.35, z + 1.05), LIT, STILL, 0.9); }
  for (let i = 0; i < 7; i++) fig.add(chip(0.5, 0.06, 0.08).translate(0, 0.45 + i * (h - 0.4) / 7, z + 1.84 - i * 0.02), WOOD);
  return [0, h + 2.05, z, 0.95];
};

/** A giant toadstool with a door in its stalk and younger ones around it. */
const wildToadstool: Builder = ({ fig, tall, roof, color }) => {
  const z = -0.75, cap = new Color(color).lerp(new Color(roof), 0.25).getHex();
  fig.add(loft([[0.15, 1.4], [0.5, 1.2], [tall * 0.8, 0.95], [tall + 0.5, 1.12]], 12).translate(0, 0, z), 0xf4ecd8);
  for (let i = 0; i < 12; i++) { const a = i * 0.5236; if (Math.cos(a) < 0.9) fig.add(strand([[Math.sin(a) * 1.28, 0.35, Math.cos(a) * 1.28 + z], [Math.sin(a) * 1, tall * 0.8, Math.cos(a) * 1 + z], [Math.sin(a) * 1.1, tall + 0.45, Math.cos(a) * 1.1 + z]], 0.08, 0.05, 4, 5), 0xddd0b4); }
  // Gills below, a broad cap with pale spots above.
  fig.add(loft([[tall + 0.3, 1], [tall + 0.45, 1.95], [tall + 0.6, 2.05], [tall + 0.95, 1.8], [tall + 1.4, 1.15], [tall + 1.65, 0.3]], 15).translate(0, 0, z), cap);
  for (let i = 0; i < 15; i++) { const a = i * 0.4189; fig.add(turned(block(0.06, 0.12, 0.9, 0.2), 0.1, a).translate(Math.sin(a) * 1.45, tall + 0.4, Math.cos(a) * 1.45 + z), 0xf0dcc0); }
  for (const [a, r, k] of [[0.3, 1.5, 0.3], [1.4, 1.65, 0.24], [2.5, 1.4, 0.32], [3.7, 1.6, 0.26], [4.9, 1.45, 0.3], [5.6, 0.95, 0.2], [2, 0.8, 0.22]] as const) {
    // Lies flat on the cap, which falls away more steeply past its shoulder.
    const steep = r > 1.15 ? 0.6 : 0.29, high = r > 1.15 ? 0.95 + (1.8 - r) * 0.69 : 1.4 + (1.15 - r) * 0.29;
    fig.add(turned(egg(k, 0.09, k, 8, 3), steep * Math.cos(a), 0, -steep * Math.sin(a)).translate(Math.sin(a) * r, tall + high + 0.03, Math.cos(a) * r + z), 0xfff8e8);
  }
  for (const [x, dz, k] of [[-1.45, 1.5, 0.62], [1.5, -2.55, 0.7], [-1.62, -2.2, 0.45]] as const) {
    fig.add(loft([[0.2, k * 0.36], [k * 1.4, k * 0.26]], 8).translate(x, 0, dz), 0xf4ecd8);
    fig.add(loft([[k * 1.2, k * 0.4], [k * 1.35, k * 0.8], [k * 1.6, k * 0.66], [k * 1.95, k * 0.08]], 10).translate(x, 0, dz), k > 0.5 ? cap : roof);
  }
  door(fig, 0, 0.3, 0.45, 0.9, 1.35);
  for (const s of SIDES) { lit(fig, s * 1.02, 1.75, z + 0.35, 0.36, 0.4, s * 1.2); fig.add(strand([[s * 0.75, 0.25, 0.75], [s * 1.05, 0.7, 0.9], [s * 0.95, 1.15, 1.1]], 0.05, 0.04, 5, 5), 0x5a9a3c).add(egg(0.14, 0.18, 0.14, 7, 4).translate(s * 0.94, 1.25, 1.12), color, STILL, 0.9); }
  return [0, tall + 1.55, z, 1.05];
};

const HOUSES: Record<FactionId, Record<Calling, Builder>> = {
  holy: { melee: holyHall, ranged: holyRange, mage: holyChapel },
  ivory: { melee: ivoryKeep, ranged: ivoryKeep, mage: ivoryTower },
  fury: { melee: furyLonghouse, ranged: furyPerch, mage: furyTent },
  wild: { melee: wildOak, ranged: wildTreehouse, mage: wildToadstool },
};

/** The house of one squad. The roof leans toward the squad's own colour, but stays its people's. */
export function squadHouse(faction: FactionId, unit: string, color: number, calling: Calling, level: number): Figure {
  const fig = new Figure(), tall = 2 + level * 0.28, roof = new Color(ROOF[faction]).lerp(new Color(color), 0.28).getHex();
  footing(fig, 3.8, 5.8, level);
  const [x, y, z, size] = HOUSES[faction][calling]({ fig, level, tall, roof, color });
  raiseEmblem(fig, unit, color, x, y, z, size * (0.92 + level * 0.08));
  callingSign(fig, faction, calling, tall);
  const px = faction === 'wild' ? 1.2 : 1.3;
  if (calling === 'ranged') butts(fig, px, 2.15);
  else if (calling === 'mage') font(fig, px, 2.25, color);
  else { drill(fig, px, 2.2, color); awning(fig, 0, 2.05, 1.75, 1.5, color); }
  if (level >= 2) crate(fig, -1.35, 0.3, 2.2, 0.55);
  if (level === 3) barrel(fig, -1.3, 0.85, 2.2);
  banner(fig, 1.68, 0.2, 1.55, 3.9 + level * 0.35, color);
  if (unit === 'holy_knight' || unit === 'fury_wolfrider') paddock(fig);
  return fig;
}

/** A trough and a rail for the mounts. */
function paddock(fig: Figure): void {
  for (const z of [-2.4, -0.9, 0.6]) fig.add(bone([-1.75, 0.2, z], [-1.75, 1.05, z], 0.08, 0.07, 5), BEAM);
  for (const y of [0.55, 0.92]) fig.add(bone([-1.75, y, -2.6], [-1.75, y, 0.8], 0.055, 0.055, 5), WOOD);
  fig.add(block(0.5, 0.4, 1.1, 0.12).translate(-0.6, 0.45, 2.35), IRON).add(egg(0.22, 0.14, 0.48, 8, 4).translate(-0.6, 0.66, 2.35), HAY).add(thorn(0.03, 0.03, 4).translate(-0.6, 0.6, 2.35), HAY);
}
