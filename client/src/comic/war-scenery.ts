// The land around the castle tells its own story: a burnt village, an old graveyard, a farm and
// the bones of an earlier siege, one in each corner between the roads, where no lane of the horde runs.
// Inside, stores and weapon racks line the foot of the walls. Each place is one fused mesh, lighter from afar.
import { Group } from 'three';
import { Figure, STILL } from './figure.ts';
import { hash } from './landscape.ts';
import { coursedStone, boards, dressWindow, facing, tiledGable, tint } from './masonry.ts';
import { bark, roundStone, tiledRound } from './round-masonry.ts';
import { assemble } from './scenery-place.ts';
import type { Prop } from './scenery-place.ts';
import { bucket, cask, crateFace, engrave, flowers, hungShield, moss, rubble, sailFrame, spokes } from './scenery-details.ts';
import { blade, block, bone, chip, cloth, egg, hoop, loft, plate, strand, thorn, turned } from './sculpt.ts';

const WOOD = 0x8a5a34, BEAM = 0x5e3c24, CHAR = 0x352a2e, STONE = 0xa29b92, PALE = 0xc9c1b4, IRON = 0x565d6e, BONE = 0xe9dfc6, HAY = 0xe0bd62, PLASTER = 0xdfd0b2, EMBER = 0xff7a1c;
const F = (): Figure => new Figure();
const courses = (stone: number): number[] => [stone, tint(stone, 0.84), tint(stone, 1.12)];

// --- Village
const burntHouse = (): Figure => {
  const f = F().add(block(6, 0.5, 5, 0.1).translate(0, 0.25, 0), STONE);
  f.add(block(0.4, 2.6, 4.6, 0.1).translate(-2.7, 1.6, 0), PLASTER).add(block(5.4, 1.5, 0.4, 0.1).translate(0, 1.1, -2.2), PLASTER).add(block(1.6, 2.4, 0.4, 0.1).translate(-1.9, 1.5, 2.2), PLASTER);
  for (const [x, z, h] of [[-2.7, -2.2, 4], [-2.7, 2.2, 3.6], [2.7, -2.2, 2.2], [2.7, 2.2, 1.4]] as const) f.add(bone([x, 0, z], [x + 0.1, h, z], 0.2, 0.15, 5), CHAR);
  f.add(bone([-2.7, 4, -2.2], [-0.2, 5.6, -2.1], 0.16, 0.13, 5), CHAR).add(bone([-2.7, 3.6, 2.2], [-0.2, 5.3, 2], 0.16, 0.13, 5), CHAR).add(bone([-0.2, 5.6, -2.2], [-0.2, 5.2, 2.1], 0.16, 0.12, 5), CHAR);
  for (const z of [-1.2, 0, 1.1]) f.add(bone([-2.8, 3.9, z], [-0.3, 5.4, z], 0.1, 0.1, 4), CHAR);
  f.add(turned(block(3, 0.18, 0.4, 0.2), 0, 0.6, 0.35).translate(1.2, 1, 0.6), CHAR).add(turned(block(2.6, 0.18, 0.4, 0.2), 0.2, -0.4, -0.2).translate(0.9, 0.7, -0.8), CHAR);
  // Bared laths, a gaping window, stones of the hearth and what is left of the roof on the floor.
  for (const [x, y, z, lean] of [[-1.9, 1.7, 2.46, 0.7], [-1.9, 1.7, 2.45, -0.7]] as const) f.add(turned(chip(0.18, 2, 0.1), 0, 0, lean).translate(x, y, z), CHAR);
  f.add(chip(0.1, 1.1, 1).translate(-2.94, 1.9, 0.6), 0x1c1722).add(chip(0.14, 0.14, 1.3).translate(-2.96, 1.3, 0.6), CHAR).add(chip(0.12, 1.1, 0.12).translate(-2.98, 1.9, 0.6), CHAR);
  for (const [x, y] of [[-0.8, 1.86], [0.6, 1.8], [1.9, 1.84]] as const) f.add(turned(chip(1, 0.4, 0.44), 0, 0, 0.3 * x).translate(x, y, -2.2), tint(PLASTER, 0.82));
  rubble(f, 0.9, 0.4, 13, 3.4, 0x6a4038);
  coursedStone(f, 1.3, 0.6, 5, 7, courses(STONE), 4, facing(2.3, -1.78, 0));
  for (const [x, z, k] of [[0.5, 0.3, 0.7], [1, 0, 0.5], [0.2, -0.1, 0.45]] as const) f.add(thorn(k * 0.3, k, 5).translate(x, 0.7, z), 0xffb03a, STILL, 1.2);
  return f.add(egg(0.8, 0.25, 0.6, 7, 3).translate(0.6, 0.5, 0.2), EMBER, STILL, 0.8).add(loft([[0.4, 0.8], [3, 0.6], [5.4, 0.5], [5.7, 0.65]], 6, 0.8).translate(2.3, 0, -2.4), STONE);
};
const windmill = (): Figure => {
  const f = F().add(loft([[0, 2.7], [0.5, 2.6], [6.4, 1.7], [6.6, 1.95], [7, 1.9]], 10), PLASTER);
  tiledRound(f, 0, 6.9, 0, [[0, 2.35], [1.4, 1.4], [2.6, 0.08]], 0xa8473a, { rows: 4, size: 0.95 });
  roundStone(f, 0, 0, 2.72, 2.5, 0, 1.5, 3, courses(STONE), 5, 1.25);
  f.add(hoop([0, 3.9, 0], [0, 4.12, 0], 2.2, 10), BEAM).add(chip(0.1, 1.9, 0.08).translate(0, 1.2, 2.96), WOOD);
  for (const [y, z] of [[4.9, 2], [3.1, 2.3]] as const) { f.add(chip(0.7, 0.85, 0.1).translate(0, y, z), 0xffd27a, STILL, 0.8); dressWindow(f, 0, y, z, 0.7, 0.85, 0, 0x4a6a8a); }
  for (let i = 0; i < 9; i++) f.add(turned(chip(0.6, 0.35, 0.08), 0, i * 0.7 + 0.5).translate(Math.sin(i * 0.7 + 0.5) * (2.45 - (i % 3) * 0.24), 2.1 + (i % 3) * 1.35, Math.cos(i * 0.7 + 0.5) * (2.45 - (i % 3) * 0.24)), tint(PLASTER, 0.84));
  flowers(f, 2.2, 2.4, 7, 0xef6a50, 0.6);
  f.add(loft([[0.2, 0.7, 0.2], [1.8, 0.7, 0.2], [2.3, 0.3, 0.2]], 7, 0.6).translate(0, 0, 2.74), BEAM).add(bone([0, 6.4, 1.4], [0, 6.4, 3], 0.28, 0.22, 7), BEAM);
  for (let i = 0; i < 4; i++) {
    const a = 0.45 + (i * Math.PI) / 2, len = i === 1 ? 2.7 : 5, s = Math.sin(a), c = Math.cos(a);
    f.add(bone([0, 6.4, 2.9], [s * len, 6.4 + c * len, 2.9], 0.15, 0.1, 5), BEAM);
    if (i !== 1) sailFrame(f, 6.4, 2.95, a, 4.8 - i * 0.4);
    // One sail is torn off, the others hang in rags.
    if (i !== 1) f.add(turned(plate([[0.1, 1], [1.2, 1.1], [1.15, 4.4 - i * 0.6], [0.7, 4.7 - i * 0.5], [0.1, 4.8]], 0.06), 0, 0, -a).translate(0, 6.4, 2.85), 0xe6dcc6);
  }
  return f;
};
const fence = (): Figure => {
  const f = F();
  for (let i = 0; i < 6; i++) f.add(turned(block(0.22, 1.3 - (i % 3) * 0.2, 0.2, 0.2), 0, 0, (hash(i, 3) - 0.5) * 0.4).translate(i * 1.3 - 3.2, 0.6, 0), WOOD);
  for (let i = 0; i < 6; i++) f.add(chip(0.07, 0.07, 0.06).translate(i * 1.3 - 3.2, 0.85, 0.22), IRON).add(thorn(0.13, 0.16, 4).translate(i * 1.3 - 3.2, 1.2 - (i % 3) * 0.1, 0), tint(WOOD, 0.75));
  flowers(f, 1.4, 0.5, 5, 0xffd84f, 0.7);
  return f.add(block(6.6, 0.16, 0.12, 0.2).translate(0, 0.85, 0.12), BEAM).add(turned(block(4, 0.16, 0.12, 0.2), 0, 0, 0.12).translate(-1, 0.4, 0.12), BEAM);
};
const well = (): Figure => {
  const f = F();
  roundStone(f, 0, 0, 1.24, 1.2, 0, 1.12, 3, courses(STONE), 2, 0.85);
  tiledGable(f, 2.9, 2.3, 2.75, 0.95, 0xa8473a, BEAM, 0, 0, 3, 0.6);
  bucket(f, 0.1, 2.5, 0, 0.9);
  moss(f, [[0.9, 1.14, 0.5, 0.3], [-0.5, 1.14, -0.9, 0.26]]);
  return f.add(bone([-1.15, 2.5, 0], [1.4, 2.5, 0], 0.1, 0.1, 6), WOOD).add(loft([[0, 1.25], [1.1, 1.2], [1.15, 0.9], [0.8, 0.85]], 9), STONE).add(egg(0.85, 0.08, 0.85, 9, 3).translate(0, 0.85, 0), 0x3f7f9c)
  .add(bone([-1.15, 0, 0], [-1.15, 2.8, 0], 0.13, 0.12, 5), BEAM).add(bone([1.15, 0, 0], [1.15, 2.8, 0], 0.13, 0.12, 5), BEAM);
};

// --- Graveyard
const deadTree = (): Figure => {
  const f = F().add(strand([[0, 0, 0], [0.2, 1.8, 0], [-0.2, 3.6, 0.2], [0.3, 5.6, 0]], 0.55, 0.14, 6), 0x5a4a48);
  bark(f, 0.03, 0, 0.6, 0.46, 0, 2, 6, 0x5a4a48);
  // A hollow, clawing roots and a crow that waits.
  f.add(egg(0.2, 0.3, 0.1, 6, 3).translate(0.12, 1.6, 0.44), 0x1c1420);
  for (const a of [0.4, 1.9, 3.3, 4.9]) f.add(strand([[Math.sin(a) * 0.35, 0.35, Math.cos(a) * 0.35], [Math.sin(a) * 0.95, 0.14, Math.cos(a) * 0.95], [Math.sin(a + 0.3) * 1.5, -0.05, Math.cos(a + 0.3) * 1.5]], 0.2, 0.05, 5, 4), 0x4e403f);
  f.add(egg(0.17, 0.17, 0.3, 6, 4).translate(2.28, 4.75, 0.45), 0x241f2c).add(egg(0.13, 0.13, 0.13, 6, 3).translate(2.28, 4.95, 0.66), 0x241f2c).add(turned(thorn(0.05, 0.18, 4), Math.PI / 2).translate(2.28, 4.93, 0.76), 0xe0a52a);
  for (const [y, x, up, z] of [[2.4, 2.4, 2.2, 0.5], [3.2, -2.5, 1.8, -0.4], [4.2, 1.7, 1.7, -0.9], [3.7, -0.9, 2, 1.6]] as const) {
    f.add(strand([[0, y, 0], [x * 0.5, y + up * 0.3, z * 0.5], [x, y + up, z]], 0.22, 0.04, 5), 0x5a4a48);
    f.add(strand([[x * 0.5, y + up * 0.3, z * 0.5], [x * 0.95, y + up * 0.25, z + 0.4]], 0.1, 0.03, 4), 0x5a4a48);
  }
  return f;
};
const grave = (): Figure => { const f = F(); engrave(f, 0); return f.add(turned(loft([[0, 0.55, 0.2], [1, 0.55, 0.2], [1.35, 0.35, 0.18], [1.5, 0.08, 0.12]], 8, 0.7), -0.1, 0, 0.07), PALE).add(egg(0.75, 0.22, 1.1, 7, 3).translate(0, 0.05, 1.1), 0x6b5a48); };
const cross = (): Figure => { const f = F(); moss(f, [[0.3, 1.42, 0, 0.2]]); flowers(f, 0, 1, 5, 0xb8a0ec, 0.5); return f.add(block(0.8, 0.25, 0.6, 0.15).translate(0, 0.08, 0), tint(STONE, 0.85)).add(turned(loft([[-0.05, 0.3], [0, 0.34], [0.05, 0.3]], 9), Math.PI / 2, 0, -0.12).translate(0.05, 1.25, 0), tint(STONE, 0.9)).add(turned(block(0.28, 1.9, 0.26, 0.2), 0, 0, -0.12).translate(0, 0.9, 0), STONE).add(turned(block(1.1, 0.28, 0.26, 0.2), 0, 0, -0.12).translate(0.06, 1.25, 0), STONE).add(egg(0.75, 0.22, 1.1, 7, 3).translate(0, 0.05, 1.1), 0x6b5a48); };
const crypt = (): Figure => {
  const f = F().add(block(6, 0.6, 7, 0.08).translate(0, 0.3, 0), STONE).add(block(4.6, 3.4, 5.4, 0.05).translate(0, 2.2, -0.4), PALE);
  tiledGable(f, 6.3, 6.8, 3.85, 2.1, 0x59606e, PALE, -0.1, 0, 4, 0.95);
  for (const s of [-1, 1]) coursedStone(f, 5, 0.65, 3.75, 5, courses(PALE), s + 5, facing(s * 2.56, -0.4, s * Math.PI / 2));
  // Two steps, bars across the dark, a carved skull in the gable, urns and ivy.
  f.add(block(3, 0.3, 1.2, 0.1).translate(0, 0.12, 3.9), tint(STONE, 1.1));
  for (const x of [-0.5, 0, 0.5]) f.add(bone([x, 0.6, 2.86], [x, 2.7, 2.86], 0.05, 0.05, 4), IRON);
  f.add(egg(0.42, 0.46, 0.16, 8, 4).translate(0, 4.75, 3.05), BONE);
  for (const s of [-1, 1]) f.add(egg(0.1, 0.12, 0.06, 5, 3).translate(s * 0.15, 4.8, 3.2), 0x1c1420).add(loft([[0.6, 0.2], [0.8, 0.34], [1.1, 0.3], [1.2, 0.18], [1.3, 0.26]], 7).translate(s * 2.8, 0, 2.9), 0x8f897f).add(strand([[s * 2.5, 0.6, 1.4], [s * 2.6, 2, 0.9], [s * 2.55, 3.4, 1.3]], 0.09, 0.03, 4, 6), 0x4f7a3c);
  moss(f, [[-2.4, 0.62, 2.8, 0.6], [2.2, 0.62, -3.2, 0.7]]);
  for (const x of [-1.9, 1.9]) f.add(loft([[0.6, 0.48], [0.9, 0.36], [3.6, 0.32], [3.9, 0.5]], 8).translate(x, 0, 2.7), PALE);
  f.add(loft([[0.6, 0.95, 0.2], [2.4, 0.95, 0.2], [3.1, 0.3, 0.2]], 8, 0.6).translate(0, 0, 2.52), 0x1c1722).add(egg(0.32, 0.4, 0.2, 7, 4).translate(0, 1.9, 2.72), 0x7dffb0, STILL, 1.3);
  return f;
};
const lantern = (): Figure => F().add(loft([[0, 0.3], [0.12, 0.28], [0.2, 0.14]], 7), STONE).add(loft([[2.68, 0.3], [2.74, 0.3], [2.9, 0.05]], 6).translate(0.7, 0, 0), IRON).add(loft([[1.98, 0.2], [2.06, 0.24]], 6).translate(0.7, 0, 0), IRON).add(bone([0, 0, 0], [0, 2.7, 0], 0.12, 0.09, 5), IRON).add(bone([0, 2.7, 0], [0.7, 2.8, 0], 0.08, 0.07, 5), IRON).add(egg(0.26, 0.34, 0.26, 6, 4).translate(0.7, 2.35, 0), 0x7dffb0, STILL, 1.4);

// --- The old siege
const giantBones = (): Figure => {
  const f = F().add(strand([[0, 0.5, 5], [0, 1.1, 2], [0, 1.2, -2], [0, 0.5, -5.5]], 0.5, 0.34, 6, 9), BONE);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const z = 3.6 - i * 1.35, reach = 2.7 - Math.abs(i - 2) * 0.32, broken = i === 3 && s > 0;
    f.add(strand([[0, 1.1, z], [s * reach, broken ? 1.6 : 2.3, z], ...(broken ? [] : [[s * reach * 0.95, 4, z - 0.2], [s * 0.8, 5 - i * 0.2, z - 0.3]] as [number, number, number][])], 0.3, 0.1, 5, 8), BONE);
  }
  f.add(egg(1.7, 1.5, 1.9, 8, 5).translate(0.4, 1.3, 7.4), BONE).add(block(1.7, 0.7, 1.5, 0.25).translate(0.5, 0.4, 8.7), BONE);
  for (let i = 0; i < 6; i++) f.add(turned(thorn(0.14, 0.45, 4), Math.PI).translate(i * 0.26 - 0.15, 0.95, 9.35 - Math.abs(i - 2.5) * 0.06), 0xfff6e0);
  for (let i = 0; i < 7; i++) f.add(turned(thorn(0.26, 0.9, 5), -0.3).translate(0, 1.35 - Math.abs(i - 3) * 0.08, 3.6 - i * 1.25), tint(BONE, 0.88));
  moss(f, [[0, 1.75, 1.2, 0.6], [0.8, 2.7, 7.2, 0.6], [-2, 2.7, 0.9, 0.35]]);
  f.add(bone([-1, 2.4, 7.6], [-2.2, 4.6, 7], 0.08, 0.07, 5), BEAM).add(plate([[0, 0], [0.1, -0.35], [0.45, -0.2]], 0.05).translate(-2.2, 4.6, 7), 0x9c3a34);
  for (const s of [-1, 1]) f.add(egg(0.46, 0.5, 0.3, 6, 4).translate(0.4 + s * 0.75, 1.5, 9.05), 0x1c1420).add(turned(thorn(0.42, 2.6, 6), 0.5, 0, -s * 1).translate(0.4 + s * 1.3, 2.2, 7), 0x6b5a4c);
  return f;
};
const fallenArms = (): Figure => {
  const f = F();
  for (let i = 0; i < 7; i++) {
    const x = hash(i, 5) * 6 - 3, z = hash(i, 6) * 6 - 3, lean = (hash(i, 7) - 0.5) * 0.9;
    if (i % 3 === 2) f.add(turned(loft([[0, 0.1], [0.05, 0.85], [0.2, 0.7], [0.28, 0.2]], 9), 0.25, 0, lean).translate(x, 0.1, z), i % 2 ? 0x9c3a34 : 0x3d5fa8);
    else if (i % 3 === 1) f.add(turned(blade(0.3, 2, 0.08), 0, 0, Math.PI + lean).translate(x, 1.7, z), 0xb9c2d0).add(turned(block(0.9, 0.16, 0.2, 0.2), 0, 0, lean).translate(x, 1.75, z), IRON);
    else f.add(bone([x, 0, z], [x + lean * 2, 3, z], 0.08, 0.07, 5), BEAM).add(turned(thorn(0.18, 0.7, 5), 0, 0, -lean * 0.6).translate(x + lean * 2, 2.95, z), IRON);
  }
  return f;
};
const tornBanner = (): Figure => F().add(turned(bone([0, 0, 0], [0, 5.4, 0], 0.14, 0.1, 5), 0, 0, 0.14), BEAM).add(turned(plate([[0, 0], [2, -0.1], [1.9, -1.1], [1.3, -0.9], [1.5, -2.2], [0.8, -1.6], [0.5, -2.7], [0, -2.4]], 0.06), 0, 0, 0.1).translate(-0.72, 5.1, 0), 0x9c2f33);
const wreckedEngine = (): Figure => {
  const f = F();
  for (const s of [-1, 1]) f.add(turned(block(0.4, 0.5, 5, 0.15), 0.1, 0, 0).translate(s * 1.2, 0.8, 0), WOOD).add(bone([s * 1.2, 0.8, 0.8], [s * 1, 3.4, -0.2], 0.2, 0.16, 5), WOOD);
  f.add(turned(loft([[-0.15, 0.8], [-0.1, 1], [0.1, 1], [0.15, 0.8]], 10), 0, 0, Math.PI / 2).translate(-1.7, 1, 1.6), BEAM).add(turned(loft([[-0.15, 0.8], [-0.1, 1], [0.1, 1], [0.15, 0.8]], 10), 0.15).translate(2.9, 0.15, 1.2), BEAM);
  spokes(f, -1.86, 1, 1.6, 0.9);
  for (const t of [0.2, 0.45, 0.7]) f.add(hoop([0.2 + 1.6 * t, 1 + 1.2 * t, 1.2 - 4.2 * t], [0.24 + 1.6 * t, 1.04 + 1.2 * t, 1.05 - 4.2 * t], 0.25, 6), 0xc9ab74);
  for (const z of [-1.6, -0.6, 1.8]) f.add(turned(chip(2.4, 0.12, 0.5), 0.1, z * 0.12).translate(0, 1 - z * 0.1, z), z > 0 ? tint(WOOD, 0.75) : WOOD);
  f.add(strand([[1, 3.3, -0.2], [0.4, 2.2, -0.4], [0.7, 0.2, -1.2]], 0.05, 0.05, 4, 6), 0xc9ab74);
  moss(f, [[-2.8, 1.12, -1.8, 0.45]]);
  return f.add(bone([0.2, 1, 1.2], [1.8, 2.2, -3], 0.22, 0.14, 6), BEAM).add(egg(0.8, 0.7, 0.8, 7, 4).translate(-2.8, 0.5, -1.8), STONE).add(egg(0.65, 0.6, 0.65, 7, 4).translate(-2.2, 0.4, -3.1), STONE);
};

// --- Farm
const wheat = (): Figure => {
  const f = F().add(block(8, 0.3, 6.4, 0.1).translate(0, 0.02, 0), 0x7d5c3c);
  for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) {
    const x = i * 0.92 - 3.7 + hash(i, r) * 0.25, h = 0.9 + hash(r, i) * 0.45;
    f.add(turned(loft([[0, 0.12, 0.1], [h * 0.6, 0.34, 0.24], [h, 0.06, 0.05]], 5), (hash(i, r + 9) - 0.5) * 0.3, 0, (hash(i + 4, r) - 0.5) * 0.3).translate(x, 0.1, r * 1.3 - 2.6), i % 3 ? HAY : 0xd0a548);
  }
  // Poppies between the rows and furrows along the edge.
  flowers(f, -1.5, 0.6, 6, 0xd8432a, 1.6);
  flowers(f, 2.4, -1.2, 5, 0xd8432a, 1.2);
  for (const z of [-3.05, 3.05]) f.add(chip(7.6, 0.16, 0.28).translate(0, 0.2, z), 0x6a4c30);
  return f;
};
const barn = (): Figure => {
  const f = F().add(block(6, 3.2, 5, 0.04).translate(0, 1.6, 0), 0x9c3f35);
  tiledGable(f, 7.1, 6, 3.05, 2.5, 0x6a5560, 0x9c3f35, 0, 0, 4, 1);
  boards(f, 5.9, 0.1, 3.05, 0.75, 0x9c3f35, facing(0, 2.78, 0));
  for (const s of [-1, 1]) { boards(f, 4.9, 0.1, 3, 0.85, 0x9c3f35, facing(s * 3.32, 0, s * Math.PI / 2)); f.add(chip(0.2, 3.1, 0.2).translate(s * 3, 1.55, 2.82), 0xe8dcc4); }
  f.add(block(2.4, 2.5, 0.2, 0.05).translate(0, 1.25, 2.82), 0xe8dcc4).add(chip(2.8, 0.2, 0.2).translate(0, 2.62, 2.92), BEAM);
  f.add(turned(block(0.2, 3.1, 0.24, 0.1), 0, 0, 0.75).translate(0, 1.25, 2.94), 0x9c3f35).add(turned(block(0.2, 3.1, 0.24, 0.1), 0, 0, -0.75).translate(0, 1.25, 2.94), 0x9c3f35);
  f.add(bone([0, 5.2, 2.6], [0, 5.2, 3.6], 0.1, 0.09, 5), BEAM).add(chip(0.7, 0.9, 0.12).translate(1.85, 0.45, 3), HAY);
  return f.add(egg(0.45, 0.45, 0.15, 7, 4).translate(0, 4.1, 2.76), 0xffd27a, STILL, 1);
};
const hay = (): Figure => {
  const f = F();
  for (const x of [-0.42, 0.42]) f.add(hoop([x - 0.06, 1, 0], [x + 0.06, 1, 0], 1.09, 11), 0x9a7a3a);
  for (let i = 0; i < 9; i++) f.add(turned(chip(0.05, 0.6, 0.05), 1.3, i * 1.3, 0.3).translate(Math.sin(i * 2.1) * 1.2, 0.08 + (i % 3) * 0.1, Math.cos(i * 2.1) * 1.3), 0xf0d27a);
  for (const s of [-1, 1]) f.add(turned(loft([[-0.02, 0.24], [0.02, 0.24]], 7), 0, 0, Math.PI / 2).translate(s * 0.95, 1, 0), 0x9a7a3a);
  return f.add(turned(loft([[-0.9, 0.95], [-0.8, 1.05], [0.8, 1.05], [0.9, 0.95]], 11), 0, 0, Math.PI / 2).translate(0, 1, 0), HAY).add(turned(loft([[-0.92, 0.5], [0.92, 0.5]], 9), 0, 0, Math.PI / 2).translate(0, 1, 0), 0xc79a40);
};
const scarecrow = (): Figure => F().add(bone([0, 0, 0], [0, 2.6, 0], 0.1, 0.1, 5), BEAM).add(bone([-1.2, 1.9, 0], [1.2, 2.05, 0], 0.09, 0.09, 5), BEAM).add(cloth(0.35, 0.6, 1.2).translate(0, 2.05, 0), 0x56739c)
  .add(egg(0.36, 0.4, 0.36, 7, 4).translate(0, 2.6, 0), HAY).add(loft([[2.8, 0.7], [2.88, 0.7], [2.9, 0.34], [3.4, 0.2]], 8), 0x5e4632)
  // A stitched face, straw for hands, a patch and a crow that has seen through it.
  .add(chip(0.09, 0.09, 0.05).translate(-0.13, 2.66, 0.34), 0x2a1c1c).add(chip(0.09, 0.09, 0.05).translate(0.13, 2.66, 0.34), 0x2a1c1c).add(chip(0.24, 0.04, 0.05).translate(0, 2.48, 0.34), 0x2a1c1c).add(hoop([0, 2.92, 0], [0, 3.02, 0], 0.345, 8), 0xc8452f)
  .add(turned(thorn(0.18, 0.5, 5), 0, 0, 1.6).translate(-1.05, 1.92, 0), HAY).add(turned(thorn(0.18, 0.5, 5), 0, 0, -1.6).translate(1.05, 2.04, 0), HAY).add(chip(0.24, 0.24, 0.05).translate(0.12, 1.5, 0.12), 0xc8452f)
  .add(egg(0.15, 0.15, 0.26, 6, 4).translate(0.8, 2.24, 0), 0x241f2c).add(egg(0.11, 0.11, 0.11, 6, 3).translate(0.8, 2.42, 0.18), 0x241f2c).add(turned(thorn(0.045, 0.16, 4), Math.PI / 2).translate(0.8, 2.4, 0.27), 0xe0a52a);
const cart = (): Figure => {
  const f = F().add(turned(block(2, 0.2, 3.2, 0.1), 0.12).translate(0, 1, 0), WOOD).add(egg(0.95, 0.6, 1.3, 7, 4).translate(0, 1.35, 0.1), HAY);
  for (const s of [-1, 1]) { spokes(f, s * 1.32, 0.85, 0.4, 0.76); f.add(turned(chip(0.1, 0.5, 3.1), 0.12).translate(s * 0.98, 1.3, 0), tint(WOOD, 0.8)); for (const z of [-1.3, 0, 1.3]) f.add(chip(0.14, 0.7, 0.14).translate(s * 1.05, 1.32 - z * 0.12, z), BEAM); }
  for (const s of [-1, 1]) f.add(turned(loft([[-0.1, 0.7], [-0.07, 0.85], [0.07, 0.85], [0.1, 0.7]], 10), 0, 0, Math.PI / 2).translate(s * 1.2, 0.85, 0.4), BEAM).add(bone([s * 0.7, 0.8, -1.5], [s * 0.6, 0.3, -3.2], 0.09, 0.07, 5), BEAM);
  return f;
};

// --- Stores along the foot of the walls
const barrels = (): Figure => {
  const f = F();
  for (const [x, y, z] of [[0, 0, 0], [0.95, 0, 0.1], [0.5, 1.1, 0]] as const) cask(f, x, y, z, y ? 0x9c6a3c : WOOD);
  return f;
};
const crates = (): Figure => {
  const f = F(), slat = 0x6e4526;
  crateFace(f, 0, 0.5, 0.5, 0.98, 0.92, 0, slat);
  crateFace(f, 1, 0.4, 0.53, 0.78, 0.72, 0, slat);
  crateFace(f, 0.2 + Math.sin(0.5) * 0.38, 1.3, Math.cos(0.5) * 0.38, 0.68, 0.62, 0.5, slat);
  crateFace(f, 1.43, 0.4, 0.1, 0.78, 0.72, Math.PI / 2, slat);
  return f.add(block(1, 0.95, 0.95, 0.08).translate(0, 0.5, 0), WOOD).add(block(0.8, 0.75, 0.8, 0.08).translate(1, 0.4, 0.1), 0x9c6a3c).add(turned(block(0.7, 0.65, 0.7, 0.08), 0, 0.5).translate(0.2, 1.3, 0), 0x9c6a3c);
};
const rack = (): Figure => {
  const f = F().add(block(2.6, 0.14, 0.16, 0.2).translate(0, 1.3, 0), BEAM).add(block(0.16, 1.6, 0.3, 0.2).translate(-1.2, 0.8, 0), BEAM).add(block(0.16, 1.6, 0.3, 0.2).translate(1.2, 0.8, 0), BEAM);
  for (let i = 0; i < 4; i++) f.add(bone([i * 0.55 - 0.8, 0, 0.35], [i * 0.55 - 0.8, 2.4, -0.1], 0.05, 0.05, 4), WOOD).add(thorn(0.14, 0.55, 5).translate(i * 0.55 - 0.8, 2.35, -0.1), 0xc2cad6);
  hungShield(f, -0.52, 0.85, 0.3, 0x3d6fc4);
  hungShield(f, 0.6, 0.85, 0.3, 0xb8432a);
  return f;
};
const straw = (): Figure => F().add(chip(0.08, 0.84, 0.96).translate(-0.4, 0.4, 0), 0x9a7a3a).add(chip(0.08, 0.84, 0.96).translate(0.4, 0.4, 0), 0x9a7a3a).add(turned(chip(0.08, 0.74, 0.86), 0, 0.2).translate(0.2, 1.1, 0), 0x9a7a3a).add(bone([-0.9, 0, 0.6], [-0.55, 1.9, 0.35], 0.04, 0.04, 4), WOOD).add(plate([[-0.18, 0], [-0.12, 0], [-0.1, 0.4], [-0.03, 0.05], [0.03, 0.05], [0.1, 0.4], [0.12, 0], [0.18, 0], [0, -0.1]], 0.05).translate(-0.55, 1.95, 0.35), IRON).add(block(1.5, 0.8, 0.9, 0.12).translate(0, 0.4, 0), HAY).add(turned(block(1.4, 0.7, 0.8, 0.12), 0, 0.2).translate(0.2, 1.1, 0), 0xd0a548);

const SITES: ReadonlyArray<{ x: number; z: number; props: Prop[] }> = [
  { x: 56, z: -50, props: [[windmill, 6, -7, -0.5, 1.25], [burntHouse, -6, 2, 0.4, 1.1], [burntHouse, 9, 9, -0.9], [well, 1, 5], [fence, -8, 10, 0.2], [fence, -1, 12, -0.1], [deadTree, -11, -6, 1, 0.9], [cart, 3, 0, 2.2]] },
  { x: -56, z: -50, props: [[crypt, -4, -7, 0.5, 1.2], [deadTree, 6, -6, 0, 1.2], [deadTree, -11, 5, 2, 1], [lantern, 1, -1], [lantern, 9, 8, 2],
    ...Array.from({ length: 15 }, (_, i): Prop => [i % 3 ? grave : cross, (i % 5) * 3.4 - 5 + hash(i, 81), Math.floor(i / 5) * 4.6 + 1 + hash(i, 82), (hash(i, 83) - 0.5) * 0.7, 0.85 + hash(i, 84) * 0.4])] },
  { x: -55, z: 47, props: [[giantBones, 0, -2, 0.9, 1.25], [wreckedEngine, -11, 9, -0.6], [fallenArms, 8, 6], [fallenArms, -7, -10, 2], [fallenArms, 5, -11, 4], [tornBanner, 7, -6, 0.3], [tornBanner, -10, -2, -0.6, 0.85]] },
  { x: 56, z: 47, props: [[barn, 7, -5, -0.6, 1.1], [wheat, -5, -3, 0.1], [wheat, -5, 5, 0.1], [wheat, 5, 6, 0.1], [scarecrow, 0, 1, 0.4], [hay, 3, -9, 0.5], [hay, 5.4, -10, 1], [hay, 12, 2, 0.2], [cart, -11, -8, 0.8], [fence, -9, -9.500, 0.1], [fence, -11, 2, 1.6]] },
];

/** Everything that stands still around and inside the castle. */
export function makeScenery(wallFoot: number): Group {
  const root = new Group();
  for (const site of SITES) {
    const place = assemble(site.props);
    place.position.set(site.x, -0.05, site.z);
    // The shadow would otherwise be drawn even with the whole place out of sight.
    place.children[2].frustumCulled = true;
    root.add(place);
  }
  const kinds = [barrels, rack, crates, straw], stores: Prop[] = [];
  for (let side = 0; side < 4; side++) for (const along of [-24, -18.5, -12, 12, 18.5, 24]) {
    const id = side * 10 + along, a = along + hash(id, 91) * 2 - 1, turn = [0, -Math.PI / 2, Math.PI, Math.PI / 2][side];
    const [x, z] = [[a, -wallFoot], [wallFoot, a], [a, wallFoot], [-wallFoot, a]][side];
    stores.push([kinds[Math.floor(hash(id, 92) * 4)], x, z, turn, 0.95]);
  }
  root.add(assemble(stores));
  return root;
}
