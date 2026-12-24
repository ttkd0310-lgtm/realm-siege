// Places to visit outside the walls: the cave with its guardian, and the singing stones.
import { AdditiveBlending, CylinderGeometry, DoubleSide, Group, Mesh, ShaderMaterial } from 'three';
import type { BufferGeometry } from 'three';
import { BODY, INK, SHADE } from './comic-shading.ts';
import { Figure, fuse, STILL } from './figure.ts';
import { moss } from './scenery-details.ts';
import { block, bone, chip, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';

const ROCK = [0x77717a, 0x686370, 0x878088], BONE = 0xe9dfc6, RUNE = 0x5ff0dc, WOOD = 0x6b4630, IRON = 0x565d6e, GOLD = 0xffcf45;

function solid(geo: BufferGeometry): Group {
  const root = new Group();
  root.add(new Mesh(geo, BODY), new Mesh(geo, INK), new Mesh(geo, SHADE));
  return root;
}
const baked = (fig: Figure): BufferGeometry => fuse(fig.parts, 'static');

/** The hill with the hole in it, the same whether anyone is home or not. Opens toward +z. */
function caveRock(): Figure {
  const f = new Figure();
  const crag = (x: number, z: number, r: number, h: number, k: number): void => {
    f.add(loft([[-0.2, r * 1.15], [h * 0.3, r], [h * 0.36, r * 0.88], [h * 0.7, r * 0.72], [h * 0.76, r * 0.56], [h, r * 0.2]], 7).rotateY(k * 1.3).translate(x, 0, z), ROCK[k % 3]);
  };
  crag(-4, -0.4, 1.9, 5.4, 0);
  crag(4, -0.5, 1.9, 5, 1);
  crag(-2.4, -3, 2.6, 7, 2);
  crag(2.3, -3.2, 2.7, 6.6, 0);
  crag(0, -4.4, 2.8, 5.6, 1);
  // Lintel and brow over the mouth.
  f.add(turned(loft([[-3.6, 0.6], [-3, 1.15], [0, 1.45], [3, 1.1], [3.6, 0.5]], 7), 0, 0, Math.PI / 2).translate(0, 5, -0.9), ROCK[2]);
  f.add(egg(1.7, 0.8, 1.2, 7, 4).translate(-0.3, 6.1, -1.5), ROCK[1]);
  f.add(loft([[-0.1, 2.9, 0.6], [2, 2.9, 0.6], [3.6, 2.3, 0.6], [4.6, 0.7, 0.4]], 9).translate(0, 0, -1), 0x120d18);
  // Teeth of stone above and below.
  for (const [x, l] of [[-1.7, 1], [-0.9, 1.5], [0.1, 1.1], [0.9, 1.7], [1.7, 0.9]] as const) f.add(turned(thorn(0.3, l, 5), Math.PI).translate(x, 4.4 - Math.abs(x) * 0.25, 0), ROCK[0]);
  for (const [x, l] of [[-2.2, 1.1], [2.2, 1.3], [-1.6, 0.6]] as const) f.add(thorn(0.34, l, 5).translate(x, 0, 0.2), ROCK[0]);
  for (const [x, y, z, r] of [[-3.7, 5.2, -0.4, 0.9], [3.8, 4.8, -0.4, 0.8], [0.6, 6.7, -1.6, 1]] as const) f.add(egg(r, r * 0.3, r * 0.8, 7, 3).translate(x, y, z), 0x5c7a45);
  // Slabs and cracks on the crags, creepers over the mouth, a beast's skull on the brow and cold crystals.
  for (const [x, y, z, a, k] of [[-4.3, 2.4, 1.35, -0.25, 1], [-3.6, 3.7, 0.95, 0.1, 0.8], [4.2, 2.1, 1.3, 0.2, 1.1], [3.8, 3.5, 0.85, -0.1, 0.8], [-5.6, 1.4, 0.3, -1.1, 0.9], [5.6, 1.5, 0.2, 1.1, 0.9], [-2.6, 5.4, -0.9, 0.2, 0.9], [2.4, 5.3, -0.9, -0.2, 0.9]] as const) f.add(turned(chip(1.1 * k, 0.75 * k, 0.4), -0.15, a, a * 0.5).translate(x, y, z), ROCK[k > 0.95 ? 1 : 2]);
  for (const [x, l] of [[-1.9, 1.5], [-1.2, 0.9], [0.5, 1.2], [1.4, 1.9], [2.1, 1.1]] as const) { f.add(strand([[x, 5.7, 0.5], [x + 0.1, 5.1, 0.75], [x - 0.05, 5.4 - l, 0.6]], 0.08, 0.03, 4, 5), 0x4f7a3c); for (const t of [0.4, 0.9]) f.add(plate([[0, -0.2], [0.14, 0], [0, 0.18], [-0.14, 0]], 0.05).translate(x, 5.4 - l * t, 0.74), 0x74a04c); }
  f.add(egg(0.62, 0.55, 0.5, 8, 4).translate(0, 5.75, 0.5), BONE).add(egg(0.36, 0.3, 0.4, 7, 3).translate(0, 5.4, 0.85), BONE);
  for (const s of [-1, 1]) f.add(egg(0.15, 0.16, 0.08, 6, 3).translate(s * 0.24, 5.8, 0.93), 0x120d18).add(strand([[s * 0.5, 6, 0.4], [s * 1.2, 6.2, 0.4], [s * 1.5, 6.9, 0.6]], 0.18, 0.03, 5, 5), 0x4a3c34);
  for (const [x, z, h, a] of [[-5.2, 1.7, 1.3, 0.3], [-4.8, 2, 0.8, -0.4], [5.4, 1.8, 1.1, -0.3], [2.8, 1.1, 0.7, 0.4]] as const) f.add(turned(loft([[-0.1, 0.16], [h * 0.7, 0.2], [h, 0.01]], 5), 0.1, 0, a).translate(x, 0, z), 0x4fe0d0, STILL, 0.7);
  moss(f, [[-4.6, 0.12, 2.6, 0.9], [4.2, 0.1, 3, 1]], 0x5c7a45);
  for (const [x, z, r] of [[-3.6, 2, 0.6], [3.5, 2.3, 0.7], [4.6, 1.4, 0.4]] as const) f.add(egg(r, r * 0.75, r, 6, 3).translate(x, r * 0.3, z), ROCK[2]);
  return f;
}

function torchPoles(f: Figure): void {
  for (const s of [-1, 1]) f.add(bone([s * 3.2, 0, 1.4], [s * 3.1, 2.6, 1.5], 0.14, 0.11, 5), WOOD).add(loft([[2.5, 0.16], [2.85, 0.38], [2.95, 0.3]], 7).translate(s * 3.1, 0, 1.5), IRON);
}

/** Eyes in the dark, green torches and the remains of earlier visitors. */
function menace(): Figure {
  const f = new Figure();
  torchPoles(f);
  for (const s of [-1, 1]) {
    f.add(turned(egg(0.36, 0.17, 0.12, 7, 3), 0, 0, s * 0.35).translate(s * 0.7, 2.5, -0.35), 0xff5a2a, STILL, 2);
    f.add(loft([[2.85, 0.24], [3.15, 0.32], [3.6, 0.14], [4, 0.01]], 6).translate(s * 3.1, 0, 1.5), 0x74ff8a, STILL, 1.6);
    f.add(egg(0.34, 0.36, 0.38, 7, 4).translate(s * 3.1, 2.05, 1.72), BONE);
  }
  for (const [x, z, a] of [[-1.3, 1.9, 0.4], [0.9, 2.5, 1.9], [1.7, 1.5, 2.7], [-0.3, 3, 1]] as const) f.add(bone([x, 0.1, z], [x + Math.sin(a) * 1.1, 0.14, z + Math.cos(a) * 1.1], 0.09, 0.09, 5), BONE).add(egg(0.16, 0.12, 0.16, 6, 3).translate(x, 0.1, z), BONE);
  f.add(egg(0.36, 0.34, 0.4, 8, 4).translate(-1, 0.3, 2.7), BONE);
  for (const x of [-0.86, -1.14]) f.add(egg(0.09, 0.1, 0.06, 5, 3).translate(x, 0.34, 3.07), 0x1c1420);
  return f;
}

/** An open chest and dead torches: nothing left here but a story. */
function peace(): Figure {
  const f = new Figure();
  torchPoles(f);
  f.add(block(1.7, 0.8, 1, 0.08).translate(0, 0.4, 1), WOOD).add(turned(block(1.7, 0.22, 1, 0.1), -1.1).translate(0, 1.15, 0.4), 0x7d5232);
  for (const x of [-0.6, 0.6]) f.add(block(0.16, 0.84, 1.06, 0.1).translate(x, 0.41, 1), IRON);
  return f.add(egg(0.66, 0.2, 0.34, 8, 3).translate(0, 0.78, 1), GOLD, STILL, 0.5);
}

let parts: { rock: BufferGeometry; menace: BufferGeometry; peace: BufferGeometry } | null = null;

/** A cave about 13 m wide and 9 m high, so its lord does not dwarf it. */
export function makeLair(): { root: Group; setCleared(on: boolean): void } {
  parts ??= { rock: baked(caveRock()), menace: baked(menace()), peace: baked(peace()) };
  const root = new Group(), wild = solid(parts.menace), calm = solid(parts.peace);
  calm.visible = false;
  root.scale.setScalar(1.3);
  root.add(solid(parts.rock), wild, calm);
  return { root, setCleared: on => { wild.visible = !on; calm.visible = on; } };
}

function songStone(): Figure {
  const f = new Figure();
  f.add(loft([[-0.4, 0.52, 0.34], [0.3, 0.5, 0.34], [1.5, 0.4, 0.28], [1.85, 0.26, 0.2], [2.05, 0.08, 0.08]], 7), 0x7f8794);
  f.add(strand([[0, 0.4, 0.36], [0, 1, 0.35], [0, 1.6, 0.29]], 0.05, 0.05, 5, 4), RUNE, STILL, 1.6);
  for (const [y, s] of [[1.42, 1], [1.12, -1], [0.82, 1]] as const) f.add(strand([[0, y, 0.33], [s * 0.13, y + 0.1, 0.33], [s * 0.22, y + 0.02, 0.29]], 0.045, 0.04, 5, 4), RUNE, STILL, 1.6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    f.add(egg(0.2, 0.15, 0.17, 6, 3).translate(Math.sin(a) * 0.95, 0.04, Math.cos(a) * 0.95), 0x8f97a4);
  }
  // Weathered chips, moss and grass at the foot, a band of gold around the middle.
  for (const [x, y, z, a] of [[-0.36, 0.7, 0.18, -0.8], [0.3, 1.35, 0.16, 0.9], [-0.2, 1.7, -0.16, 2.6], [0.34, 0.5, -0.2, 2]] as const) f.add(turned(chip(0.24, 0.2, 0.09), 0, a, 0.2).translate(x, y, z), 0x9aa2ae);
  f.add(loft([[0.2, 0.53, 0.37], [0.24, 0.56, 0.4], [0.34, 0.55, 0.39], [0.38, 0.51, 0.35]], 7), 0xc9a04a);
  moss(f, [[-0.12, 1.98, -0.04, 0.24], [-0.45, 0.08, 0.3, 0.3]]);
  for (let i = 0; i < 7; i++) f.add(turned(plate([[-0.06, 0], [0.06, 0], [0.02, 0.42]], 0.04), 0.4, i * 0.9).translate(Math.sin(i * 0.9) * 0.66, 0, Math.cos(i * 0.9) * 0.66), i % 2 ? 0x6fa046 : 0x8cc058);
  return f.add(egg(0.75, 0.02, 0.75, 14, 2).translate(0, 0.16, 0), RUNE, STILL, 0.5);
}

let stone: BufferGeometry | null = null;

/** A light over each stone that can be seen from far off; brightest at its foot. */
const beam = new Mesh(new CylinderGeometry(0.5, 0.85, 9, 10, 1, true).translate(0, 4.5, 0), new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  vertexShader: 'varying float h; void main() { h = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'varying float h; void main() { gl_FragColor = vec4(.35, 1., .75, .5 * (1. - h) * (1. - h)); }',
}));

/** A rune-cut standing stone, three metres tall, that glows with its song. */
export function makeSongStone(): Group {
  const root = solid(stone ??= baked(songStone()));
  root.add(beam.clone());
  root.scale.setScalar(1.55);
  return root;
}
