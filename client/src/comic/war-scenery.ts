// The land around the castle tells its own story: a burnt village, an old graveyard, a farm and
// the bones of an earlier siege, one in each corner between the roads, where no lane of the horde runs.
// Inside, stores and weapon racks line the foot of the walls. Each place is one fused mesh.
import { Group, Mesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BODY, INK, SHADE } from './comic-shading.ts';
import { Figure, fuse, STILL } from './figure.ts';
import { banner, graveyard, harvest, siegeRelics, spires, standard, STANDARDS, undergrowth } from './region-models.ts';
import { hash, REGIONS } from './landscape.ts';
import { blade, block, bone, cloth, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';

const WOOD = 0x8a5a34, BEAM = 0x5e3c24, CHAR = 0x352a2e, STONE = 0xa29b92, PALE = 0xc9c1b4, IRON = 0x565d6e, BONE = 0xe9dfc6, HAY = 0xe0bd62, PLASTER = 0xdfd0b2, EMBER = 0xff7a1c;
type Prop = [make: () => Figure, x: number, z: number, turn?: number, size?: number];
const F = (): Figure => new Figure();

// --- Village
const burntHouse = (): Figure => {
  const f = F().add(block(6, 0.5, 5, 0.1).translate(0, 0.25, 0), STONE);
  f.add(block(0.4, 2.6, 4.6, 0.1).translate(-2.7, 1.6, 0), PLASTER).add(block(5.4, 1.5, 0.4, 0.1).translate(0, 1.1, -2.2), PLASTER).add(block(1.6, 2.4, 0.4, 0.1).translate(-1.9, 1.5, 2.2), PLASTER);
  for (const [x, z, h] of [[-2.7, -2.2, 4], [-2.7, 2.2, 3.6], [2.7, -2.2, 2.2], [2.7, 2.2, 1.4]] as const) f.add(bone([x, 0, z], [x + 0.1, h, z], 0.2, 0.15, 5), CHAR);
  f.add(bone([-2.7, 4, -2.2], [-0.2, 5.6, -2.1], 0.16, 0.13, 5), CHAR).add(bone([-2.7, 3.6, 2.2], [-0.2, 5.3, 2], 0.16, 0.13, 5), CHAR).add(bone([-0.2, 5.6, -2.2], [-0.2, 5.2, 2.1], 0.16, 0.12, 5), CHAR);
  for (const z of [-1.2, 0, 1.1]) f.add(bone([-2.8, 3.9, z], [-0.3, 5.4, z], 0.1, 0.1, 4), CHAR);
  f.add(turned(block(3, 0.18, 0.4, 0.2), 0, 0.6, 0.35).translate(1.2, 1, 0.6), CHAR).add(turned(block(2.6, 0.18, 0.4, 0.2), 0.2, -0.4, -0.2).translate(0.9, 0.7, -0.8), CHAR);
  for (let i = 0; i < 7; i++) {
    const x = 0.6 + Math.cos(i * 2.4) * 0.63, z = 0.2 + Math.sin(i * 2.4) * 0.55;
    f.add(loft([[0, 0.23], [0.31, 0.36], [0.78, 0.17, 0.18, 0.12], [1.08 + hash(i, 7) * 0.75, 0.02, 0.02, -0.07]], 5)
      .translate(x, 0.47, z), i % 2 ? 0xff5418 : 0xffb42e, STILL, 1.25);
  }
  return f.add(egg(0.8, 0.25, 0.6, 7, 3).translate(0.6, 0.5, 0.2), EMBER, STILL, 0.8).add(loft([[0.4, 0.8], [3, 0.6], [5.4, 0.5], [5.7, 0.65]], 6, 0.8).translate(2.3, 0, -2.4), STONE);
};
const windmill = (): Figure => {
  const f = F().add(loft([[0, 2.7], [0.5, 2.6], [6.4, 1.7], [6.6, 1.95], [7, 1.9]], 10), PLASTER).add(loft([[6.9, 2.1], [8.4, 1.3], [9.4, 0.1]], 10), 0xa8473a);
  f.add(loft([[0.2, 0.7, 0.2], [1.8, 0.7, 0.2], [2.3, 0.3, 0.2]], 7, 0.6).translate(0, 0, 2.45), BEAM).add(bone([0, 6.4, 1.4], [0, 6.4, 3], 0.28, 0.22, 7), BEAM);
  for (let i = 0; i < 3; i++) f.add(loft([[0, 2.68 - i * 0.41], [0.31, 2.68 - i * 0.41]], 10).translate(0, 0.55 + 2.8 * i, 0), 0x773623);
  for (let j = 0; j < 10; j++) {
    const s = Math.sin(j * 0.628), c = Math.cos(j * 0.628);
    f.add(bone([s * 2.58, 0.2, c * 2.58], [s * 1.79, 6.75, c * 1.79], 0.135, 0.114, 5), 0x744127);
  }
  return f;
};

const sails = (): Figure => {
  const f = F();
  for (let i = 0; i < 4; i++) {
    const a = 0.45 + (i * Math.PI) / 2, len = i === 1 ? 2.7 : 5, s = Math.sin(a), c = Math.cos(a);
    f.add(bone([0, 0, 0], [s * len, c * len, 0], 0.15, 0.1, 5), BEAM);
    // One sail is torn off, the others hang in rags.
    if (i !== 1) f.add(turned(plate([[0.1, 1], [1.2, 1.1], [1.15, 4.4 - i * 0.6], [0.7, 4.7 - i * 0.5], [0.1, 4.8]], 0.06), 0, 0, -a).translate(0, 0, -0.05), 0xe6dcc6);
  }
  return f;
};
const fence = (): Figure => {
  const f = F();
  for (let i = 0; i < 6; i++) f.add(turned(block(0.22, 1.3 - (i % 3) * 0.2, 0.2, 0.2), 0, 0, (hash(i, 3) - 0.5) * 0.4).translate(i * 1.3 - 3.2, 0.6, 0), WOOD);
  return f.add(block(6.6, 0.16, 0.12, 0.2).translate(0, 0.85, 0.12), BEAM).add(turned(block(4, 0.16, 0.12, 0.2), 0, 0, 0.12).translate(-1, 0.4, 0.12), BEAM);
};
const well = (): Figure => F().add(loft([[0, 1.25], [1.1, 1.2], [1.15, 0.9], [0.8, 0.85]], 9), STONE).add(egg(0.85, 0.08, 0.85, 9, 3).translate(0, 0.85, 0), 0x3f7f9c)
  .add(bone([-1.15, 0, 0], [-1.15, 2.8, 0], 0.13, 0.12, 5), BEAM).add(bone([1.15, 0, 0], [1.15, 2.8, 0], 0.13, 0.12, 5), BEAM)
  .add(turned(block(1.7, 0.14, 2.2, 0.1), 0, 0, 0.6).translate(-0.7, 3.1, 0), 0xa8473a).add(turned(block(1.7, 0.14, 2.2, 0.1), 0, 0, -0.6).translate(0.7, 3.1, 0), 0xa8473a);

// --- Graveyard
const deadTree = (): Figure => {
  const f = F().add(strand([[0, 0, 0], [0.2, 1.8, 0], [-0.2, 3.6, 0.2], [0.3, 5.6, 0]], 0.55, 0.14, 6), 0x5a4a48);
  for (const [y, x, up, z] of [[2.4, 2.4, 2.2, 0.5], [3.2, -2.5, 1.8, -0.4], [4.2, 1.7, 1.7, -0.9], [3.7, -0.9, 2, 1.6]] as const) {
    f.add(strand([[0, y, 0], [x * 0.5, y + up * 0.3, z * 0.5], [x, y + up, z]], 0.22, 0.04, 5), 0x5a4a48);
    f.add(strand([[x * 0.5, y + up * 0.3, z * 0.5], [x * 0.95, y + up * 0.25, z + 0.4]], 0.1, 0.03, 4), 0x5a4a48);
  }
  return f;
};
const grave = (): Figure => F().add(turned(loft([[0, 0.55, 0.2], [1, 0.55, 0.2], [1.35, 0.35, 0.18], [1.5, 0.08, 0.12]], 8, 0.7), -0.1, 0, 0.07), PALE).add(egg(0.75, 0.22, 1.1, 7, 3).translate(0, 0.05, 1.1), 0x6b5a48);
const cross = (): Figure => F().add(turned(block(0.28, 1.9, 0.26, 0.2), 0, 0, -0.12).translate(0, 0.9, 0), STONE).add(turned(block(1.1, 0.28, 0.26, 0.2), 0, 0, -0.12).translate(0.06, 1.25, 0), STONE).add(egg(0.75, 0.22, 1.1, 7, 3).translate(0, 0.05, 1.1), 0x6b5a48);
const crypt = (): Figure => {
  const f = F().add(block(6, 0.6, 7, 0.08).translate(0, 0.3, 0), STONE).add(block(4.6, 3.4, 5.4, 0.05).translate(0, 2.2, -0.4), PALE);
  f.add(turned(loft([[-3.1, 0.2], [-3, 3.1], [3, 3.1], [3.1, 0.2]], 3), Math.PI / 2, 0, 0).translate(0, 4.9, -0.2), 0x59606e);
  for (const x of [-1.9, 1.9]) f.add(loft([[0.6, 0.48], [0.9, 0.36], [3.6, 0.32], [3.9, 0.5]], 8).translate(x, 0, 2.7), PALE);
  f.add(loft([[0.6, 0.95, 0.2], [2.4, 0.95, 0.2], [3.1, 0.3, 0.2]], 8, 0.6).translate(0, 0, 2.25), 0x1c1722).add(egg(0.32, 0.4, 0.2, 7, 4).translate(0, 1.9, 2.5), 0x7dffb0, STILL, 1.3);
  return f;
};
const lantern = (): Figure => F().add(bone([0, 0, 0], [0, 2.7, 0], 0.12, 0.09, 5), IRON).add(bone([0, 2.7, 0], [0.7, 2.8, 0], 0.08, 0.07, 5), IRON).add(egg(0.26, 0.34, 0.26, 6, 4).translate(0.7, 2.35, 0), 0x7dffb0, STILL, 1.4);

// --- The old siege
const giantBones = (): Figure => {
  const f = F().add(strand([[0, 0.5, 5], [0, 1.1, 2], [0, 1.2, -2], [0, 0.5, -5.5]], 0.5, 0.34, 6, 9), BONE);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const z = 3.6 - i * 1.35, reach = 2.7 - Math.abs(i - 2) * 0.32, broken = i === 3 && s > 0;
    f.add(strand([[0, 1.1, z], [s * reach, broken ? 1.6 : 2.3, z], ...(broken ? [] : [[s * reach * 0.95, 4, z - 0.2], [s * 0.8, 5 - i * 0.2, z - 0.3]] as [number, number, number][])], 0.3, 0.1, 5, 8), BONE);
  }
  f.add(egg(1.7, 1.5, 1.9, 8, 5).translate(0.4, 1.3, 7.4), BONE).add(block(1.7, 0.7, 1.5, 0.25).translate(0.5, 0.4, 8.7), BONE);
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
  return f.add(bone([0.2, 1, 1.2], [1.8, 2.2, -3], 0.22, 0.14, 6), BEAM).add(egg(0.8, 0.7, 0.8, 7, 4).translate(-2.8, 0.5, -1.8), STONE).add(egg(0.65, 0.6, 0.65, 7, 4).translate(-2.2, 0.4, -3.1), STONE);
};

// --- Farm
const wheat = (): Figure => {
  const f = F().add(block(8, 0.3, 6.4, 0.1).translate(0, 0.02, 0), 0x7d5c3c);
  for (let r = 0; r < 5; r++) for (let i = 0; i < 9; i++) {
    const x = i * 0.92 - 3.7 + hash(i, r) * 0.25, h = 0.9 + hash(r, i) * 0.45;
    f.add(turned(loft([[0, 0.12, 0.1], [h * 0.6, 0.34, 0.24], [h, 0.06, 0.05]], 5), (hash(i, r + 9) - 0.5) * 0.3, 0, (hash(i + 4, r) - 0.5) * 0.3).translate(x, 0.1, r * 1.3 - 2.6), i % 3 ? HAY : 0xd0a548);
  }
  return f;
};
const barn = (): Figure => {
  const f = F().add(block(6, 3.2, 5, 0.04).translate(0, 1.6, 0), 0x9c3f35);
  for (const s of [-1, 1]) f.add(turned(block(4, 0.25, 5.8, 0.1), 0, 0, -s * 0.62).translate(s * 1.62, 4.2, 0), 0x5b4a52);
  f.add(plate([[-2.9, 3.1], [2.9, 3.1], [0, 5.2]], 0.3).translate(0, 0, 2.3), 0x9c3f35).add(block(2.4, 2.5, 0.2, 0.05).translate(0, 1.25, 2.55), 0xe8dcc4);
  f.add(turned(block(0.2, 3.1, 0.24, 0.1), 0, 0, 0.75).translate(0, 1.25, 2.6), 0x9c3f35).add(turned(block(0.2, 3.1, 0.24, 0.1), 0, 0, -0.75).translate(0, 1.25, 2.6), 0x9c3f35);
  return f.add(egg(0.45, 0.45, 0.15, 7, 4).translate(0, 4, 2.55), 0xffd27a, STILL, 1);
};
const hay = (): Figure => F().add(turned(loft([[-0.9, 0.95], [-0.8, 1.05], [0.8, 1.05], [0.9, 0.95]], 11), 0, 0, Math.PI / 2).translate(0, 1, 0), HAY).add(turned(loft([[-0.92, 0.5], [0.92, 0.5]], 9), 0, 0, Math.PI / 2).translate(0, 1, 0), 0xc79a40);
const scarecrow = (): Figure => F().add(bone([0, 0, 0], [0, 2.6, 0], 0.1, 0.1, 5), BEAM).add(bone([-1.2, 1.9, 0], [1.2, 2.05, 0], 0.09, 0.09, 5), BEAM).add(cloth(0.35, 0.6, 1.2).translate(0, 2.05, 0), 0x56739c)
  .add(egg(0.36, 0.4, 0.36, 7, 4).translate(0, 2.6, 0), HAY).add(loft([[2.8, 0.7], [2.88, 0.7], [2.9, 0.34], [3.4, 0.2]], 8), 0x5e4632);
const cart = (): Figure => {
  const f = F().add(turned(block(2, 0.2, 3.2, 0.1), 0.12).translate(0, 1, 0), WOOD).add(egg(0.95, 0.6, 1.3, 7, 4).translate(0, 1.35, 0.1), HAY);
  for (const s of [-1, 1]) f.add(turned(loft([[-0.1, 0.7], [-0.07, 0.85], [0.07, 0.85], [0.1, 0.7]], 10), 0, 0, Math.PI / 2).translate(s * 1.2, 0.85, 0.4), BEAM).add(bone([s * 0.7, 0.8, -1.5], [s * 0.6, 0.3, -3.2], 0.09, 0.07, 5), BEAM);
  return f;
};

// --- Stores along the foot of the walls
const barrels = (): Figure => {
  const f = F();
  for (const [x, y, z] of [[0, 0, 0], [0.95, 0, 0.1], [0.5, 1.1, 0]] as const) f.add(loft([[0, 0.38], [0.5, 0.5], [1.05, 0.38]], 8).translate(x, y, z), WOOD).add(loft([[0.28, 0.48], [0.4, 0.5]], 8).translate(x, y, z), IRON);
  return f;
};
const crates = (): Figure => F().add(block(1, 0.95, 0.95, 0.08).translate(0, 0.5, 0), WOOD).add(block(0.8, 0.75, 0.8, 0.08).translate(1, 0.4, 0.1), 0x9c6a3c).add(turned(block(0.7, 0.65, 0.7, 0.08), 0, 0.5).translate(0.2, 1.3, 0), 0x9c6a3c);
const rack = (): Figure => {
  const f = F().add(block(2.6, 0.14, 0.16, 0.2).translate(0, 1.3, 0), BEAM).add(block(0.16, 1.6, 0.3, 0.2).translate(-1.2, 0.8, 0), BEAM).add(block(0.16, 1.6, 0.3, 0.2).translate(1.2, 0.8, 0), BEAM);
  for (let i = 0; i < 4; i++) f.add(bone([i * 0.55 - 0.8, 0, 0.35], [i * 0.55 - 0.8, 2.4, -0.1], 0.05, 0.05, 4), WOOD).add(thorn(0.14, 0.55, 5).translate(i * 0.55 - 0.8, 2.35, -0.1), 0xc2cad6);
  return f;
};
const straw = (): Figure => F().add(block(1.5, 0.8, 0.9, 0.12).translate(0, 0.4, 0), HAY).add(turned(block(1.4, 0.7, 0.8, 0.12), 0, 0.2).translate(0.2, 1.1, 0), 0xd0a548);

const SITES: ReadonlyArray<{ region: number; props: Prop[] }> = [
  { region: 1, props: [[windmill, 6, -7, -0.5, 1.25], [burntHouse, -6, 2, 0.4, 1.1], [burntHouse, 9, 9, -0.9], [well, 1, 5], [fence, -8, 10, 0.2], [fence, -1, 12, -0.1], [deadTree, -11, -6, 1, 0.9], [cart, 3, 0, 2.2]] },
  { region: 0, props: [[graveyard, 0, 0], [spires, -4, -7, 0.5, 1.2], [crypt, -4, -7, 0.5, 1.2], [deadTree, 6, -6, 0, 1.2], [deadTree, -11, 5, 2, 1], [lantern, 1, -1], [lantern, 9, 8, 2],
    ...Array.from({ length: 15 }, (_, i): Prop => [i % 3 ? grave : cross, (i % 5) * 3.4 - 5 + hash(i, 81), Math.floor(i / 5) * 4.6 + 1 + hash(i, 82), (hash(i, 83) - 0.5) * 0.7, 0.85 + hash(i, 84) * 0.4])] },
  { region: 2, props: [[siegeRelics, 0, 0], ...STANDARDS.map(([x, z]): Prop => [standard, x, z]), [giantBones, 0, -2, 0.9, 1.25], [wreckedEngine, -11, 9, -0.6], [fallenArms, 8, 6], [fallenArms, -7, -10, 2], [fallenArms, 5, -11, 4], [tornBanner, 7, -6, 0.3], [tornBanner, -10, -2, -0.6, 0.85]] },
  { region: 3, props: [[barn, 7, -5, -0.6, 1.1], [scarecrow, 0, 1, 0.4], [hay, 3, -9, 0.5], [hay, 5.4, -10, 1], [hay, 12, 2, 0.2], [cart, -11, -8, 0.8], [fence, -9, -9.500, 0.1], [fence, -11, 2, 1.6]] },
];

function assemble(props: ReadonlyArray<Prop>): Group {
  const geo = mergeGeometries(props.map(([make, x, z, turn = 0, size = 1]) => fuse(make().parts, 'static').scale(size, size, size).rotateY(turn).translate(x, 0, z)))!;
  const root = new Group(), shade = new Mesh(geo, SHADE);
  root.add(new Mesh(geo, BODY), new Mesh(geo, INK), shade);
  return root;
}

/** The mill, flags and wheat each pivot at their attachment, with matching ink and shadow. */
export function makeScenery(wallFoot: number) {
  const root = new Group();
  const mill = assemble([[sails, 0, 0]]);
  const cloth = assemble(STANDARDS.map(([x, z]) => [banner, x, z]));
  const field = assemble([[wheat, -5, -3, 0.1], [wheat, -5, 5, 0.1], [wheat, 5, 6, 0.1]]);
  const skirts = new Group();
  const gardens = assemble([[harvest, 0, 0]]);
  const gardenShadow = gardens.children[2];
  root.add(skirts);
  for (const site of SITES) {
    const [x, z] = REGIONS[site.region], place = assemble(site.props);
    place.position.set(x, -0.05, z);
    const brush = assemble([[() => undergrowth(site.region), 0, 0]]);
    brush.position.copy(place.position);
    brush.children[2].visible = false;
    skirts.add(brush);
    if (site.region === 1) {
      const hub = new Group();
      hub.position.set(6, 0, -7);
      hub.scale.setScalar(1.25);
      hub.rotation.y = -0.5;
      mill.position.set(0, 6.4, 2.9);
      hub.add(mill);
      place.add(hub);
    } else if (site.region === 2) {
      cloth.position.y = 7.15;
      place.add(cloth);
    } else if (site.region === 3) place.add(field, gardens);
    root.add(place);
  }
  const kinds = [barrels, rack, crates, straw], stores: Prop[] = [];
  for (let side = 0; side < 4; side++) for (const along of [-24, -18.5, -12, 12, 18.5, 24]) {
    const id = side * 10 + along, a = along + hash(id, 91) * 2 - 1, turn = [0, -Math.PI / 2, Math.PI, Math.PI / 2][side];
    const [x, z] = [[a, -wallFoot], [wallFoot, a], [a, wallFoot], [-wallFoot, a]][side];
    stores.push([kinds[Math.floor(hash(id, 92) * 4)], x, z, turn, 0.95]);
  }
  const supplies = assemble(stores);
  supplies.children[2].frustumCulled = false;
  root.add(supplies);
  return {
    root, skirts, gardenShadow,
    wind(time: number, strength: number): void {
      mill.rotation.z = strength * (0.13 * Math.sin(time * 0.83) + 0.041 * Math.sin(time * 1.91));
      // Shear in local space so every stalk and top seam stays fixed.
      cloth.matrixAutoUpdate = field.matrixAutoUpdate = false;
      cloth.matrix.makeShear(0, 0, 0, strength * (0.14 + 0.11 * Math.sin(time * 2.4)), 0, 0).setPosition(cloth.position);
      field.matrix.makeShear(0, 0, strength * 0.19 * Math.sin(time * 2.1), 0, 0, 0);
      cloth.matrixWorldNeedsUpdate = field.matrixWorldNeedsUpdate = true;
    },
  };
}
