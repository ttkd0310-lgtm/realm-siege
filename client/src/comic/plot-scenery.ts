// What a plot of the horde (shared/plots.ts) leaves lying about before and after its gang has come.
// Everything is in metres around the spot, with +Z towards the castle.
import type { PlotId } from '../../../shared/plots.ts';
import { Figure, STILL } from './figure.ts';
import { hash } from './landscape.ts';
import { block, bone, cloth, egg, loft, plate, strand, thorn, turned, type V3 } from './sculpt.ts';

const WOOD = 0xa8713f, PALE = 0xd09a5a, BEAM = 0x6b4429, IRON = 0x525a6e, BONE = 0xf0e6cc, RED = 0xd23a2c, ROPE = 0xe2c07a, SOOT = 0x2c2734, ROCK = 0xa39586, DIRT = 0x7a5638;
const VENOM = 0xa8f03a, SILK = 0xf2eaff, OURS = 0x3f8cff, SIDES = [-1, 1] as const;

function log(f: Figure, x: number, y: number, z: number, long: number, r: number, turn: number, tone = WOOD): void {
  const dx = Math.cos(turn) * long / 2, dz = Math.sin(turn) * long / 2;
  f.add(bone([x - dx, y, z - dz], [x + dx, y, z + dz], r, r * 0.94, 7), tone);
  for (const s of SIDES) f.add(egg(r * 0.72, r * 0.72, r * 0.72, 7, 3).translate(x + s * dx * 1.015, y, z + s * dz * 1.015), 0xf0c98a);
}
const stump = (f: Figure, x: number, z: number, r = 0.7): void => { f.add(loft([[-0.2, r * 1.25], [0.25, r], [0.75, r * 0.92]], 8).translate(x, 0, z), BEAM).add(loft([[0.72, r * 0.86], [0.8, r * 0.8]], 8).translate(x, 0, z), 0xf0c98a); };
function stake(f: Figure, x: number, z: number, h: number, lean = 0): void { f.add(bone([x, -0.3, z], [x + lean, h, z], 0.13, 0.1, 5), BEAM); }
function skullStake(f: Figure, x: number, z: number, h: number, eyes: number): void {
  stake(f, x, z, h);
  f.add(egg(0.38, 0.37, 0.36, 8, 4).translate(x, h + 0.2, z), BONE).add(block(0.4, 0.22, 0.3, 0.25).translate(x, h - 0.1, z + 0.1), BONE);
  for (const s of SIDES) f.add(egg(0.1, 0.12, 0.06, 5, 3).translate(x + s * 0.15, h + 0.2, z + 0.32), eyes, STILL, 1.6);
}
function track(f: Figure, x: number, z: number, turn: number): void {
  const at = (g: ReturnType<typeof egg>) => g.rotateY(turn).translate(x, 0.05, z);
  f.add(at(egg(0.42, 0.05, 0.55, 8, 2)), 0x3a2a2c);
  for (const s of [-1, 0, 1]) f.add(at(egg(0.13, 0.05, 0.24, 5, 2).translate(s * 0.32, 0, 0.72)), 0x3a2a2c);
}

/** Nobody has looked closer yet: something large under a tarpaulin, and tracks leading up to it. */
export function unknownTrace(): Figure {
  const f = new Figure();
  f.add(loft([[-0.1, 2.5, 1.9], [0.35, 2.35, 1.75], [1.5, 1.7, 1.2, 0.2], [2.2, 0.9, 0.7, 0.35], [2.5, 0.2, 0.2, 0.3]], 9), 0x8d6a86);
  for (const [x, z] of [[-2.3, 0.6], [2.2, 0.9], [0.4, 1.95], [-0.8, -1.8], [1.9, -1.2]] as const) f.add(bone([x * 1.2, -0.1, z * 1.2], [x, 0.5, z], 0.09, 0.07, 5), BEAM);
  f.add(strand([[-1.9, 0.9, 1], [0, 1.75, 1.35], [1.9, 0.9, 1.1]], 0.09, 0.09, 5, 7), ROPE).add(strand([[-1.2, 0.8, -1.2], [0.2, 2.35, 0.1], [1.2, 0.6, 1.5]], 0.09, 0.09, 5, 7), ROPE);
  // Whatever is below did not quite fit.
  f.add(strand([[1.5, 1.2, 0.8], [2.3, 1.6, 1.1], [2.5, 2.4, 1]], 0.22, 0.03, 6, 5), BONE);
  for (let i = 0; i < 7; i++) track(f, -1.2 + (i % 2) * 1.1 + i * 0.1, 3 + i * 1.15, 0.12 * (i % 3 - 1) + Math.PI);
  skullStake(f, -3.1, 1.6, 2.1, 0xffd04a);
  return f;
}

/** `far` is towards the horde. The hero stands in the ring of four metres, so the middle stays passable. */
const TRACES: Record<PlotId, () => Figure> = {
  tower: () => {
    const f = new Figure();
    for (const [x, z] of [[-5.2, 1.5], [-3.6, -3.4], [5, 2.4], [3.4, -4], [6.2, -1.2], [-6.4, -1.4]] as const) stump(f, x, z, 0.55 + hash(x, z) * 0.3);
    for (const [x, y] of [[-0.85, 0.42], [0, 0.42], [0.85, 0.42], [-0.42, 1.14], [0.42, 1.14], [0, 1.86]] as const) log(f, 4.4 + y * 0.1, y, -0.6 + x, 4.6, 0.42, 0.08, y > 1.5 ? PALE : WOOD);
    // Half a frame already stands.
    for (const s of SIDES) { stake(f, -2 + s * 1.5, -1.2, 4.4 - (s > 0 ? 1.6 : 0)); stake(f, -2 + s * 1.5, 1.2, 3.2 + s * 0.6); }
    log(f, -2, 1.5, 1.2, 3.4, 0.16, 0, PALE); log(f, -2, 1.7, -1.2, 3.4, 0.16, 0, PALE); log(f, -2, 2.8, 1.2, 3.2, 0.14, 0.05, PALE);
    for (const [x, z] of [[-4.6, 0.4], [-0.4, 2.6]] as const) f.add(turned(loft([[-0.16, 0.85], [-0.1, 1.05], [0.1, 1.05], [0.16, 0.85]], 11), 1.15, 0, 0.2).translate(x, 0.75, z), BEAM).add(egg(0.34, 0.3, 0.34, 7, 3).translate(x, 0.8, z), IRON);
    return f;
  },
  spores: () => {
    const f = new Figure(), tones = [0x1f8c86, 0xd8509a, 0x8a4fd0];
    f.add(loft([[-0.05, 2.6, 2.3], [0.08, 2.4, 2.1], [0.16, 1.3, 1.1]], 13), 0x4a3a56);
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4, d = 0.7 + Math.sqrt(i) * 1.02, x = Math.sin(a) * d, z = Math.cos(a) * d, h = 0.35 + hash(i, 3) * 0.75, r = 0.26 + hash(i, 5) * 0.32;
      f.add(bone([x, -0.1, z], [x, h, z], r * 0.33, r * 0.26, 5), 0xf2dcb0).add(loft([[-0.04, r * 0.96], [0.03, r]], 9).translate(x, h, z), VENOM, STILL, 1.2);
      f.add(loft([[0.03, r], [r * 0.4, r * 0.86], [r * 0.75, r * 0.15]], 9).translate(x, h, z), tones[i % 3]);
    }
    return f;
  },
  flood: () => dam(),
  poison: () => {
    const f = new Figure();
    // Dead fish, spilled jars and a warning nobody meant to give.
    for (const [x, z, a] of [[-2.6, 1.4, 0.4], [-1.2, 2.9, 1.9], [1.9, 2.5, 2.7], [3.1, 0.6, 0.9], [0.4, 3.7, 1.2]] as const) {
      const at = (g: ReturnType<typeof egg>) => g.rotateY(a).translate(x, 0.2, z);
      f.add(at(egg(0.24, 0.2, 0.6, 7, 4)), 0xb8a8d8).add(at(plate([[0, 0], [0.34, 0.3], [0.34, -0.3]], 0.08).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(0, 0, -0.5)), 0x8a6ab8);
      for (const s of SIDES) f.add(at(block(0.05, 0.14, 0.05).rotateZ(s * 0.8).translate(0.02, 0.17, 0.36)), SOOT);
    }
    for (const [x, z, r, tone] of [[-3.6, -1, 0.75, 0xc46aff], [3.5, -1.6, 0.85, VENOM], [2.4, -3, 0.55, 0xc46aff]] as const) {
      f.add(loft([[0, r * 0.6], [r * 0.7, r], [r * 1.5, r * 0.7], [r * 1.7, r * 0.44], [r * 2, r * 0.52]], 10).translate(x, 0, z), 0x7a5a4a).add(loft([[r * 1.92, r * 0.42], [r * 2.04, r * 0.4]], 10).translate(x, 0, z), tone, STILL, 1.3);
      f.add(egg(r * 1.5, 0.06, r * 1.2, 9, 2).translate(x + r * 0.8, 0.07, z + r), tone, STILL, 0.8);
    }
    skullStake(f, -2.2, -2.6, 2.4, VENOM);
    for (const [x, z] of [[4.4, 1.6], [-4.6, 1.8]] as const) for (let i = 0; i < 4; i++) f.add(strand([[x, 0, z], [x + (i - 1.5) * 0.35, 0.9, z], [x + (i - 1.5) * 0.95, 0.55, z + 0.2]], 0.08, 0.02, 4, 5), 0x7a6a4a);
    return f;
  },
  battery: () => {
    const f = new Figure();
    f.add(loft([[-0.5, 3.4, 3], [0.25, 3.1, 2.7], [0.42, 2.7, 2.3]], 12, 0.6), DIRT).add(loft([[0.4, 2.5, 2.1], [0.5, 2.4, 2]], 12, 0.6), 0x9a7450);
    for (const x of [-1.5, -0.5, 0.5, 1.5]) log(f, x, 0.56, 0, 3.2, 0.13, Math.PI / 2, PALE);
    const ball = (x: number, y: number, z: number): void => { f.add(egg(0.4, 0.4, 0.4, 8, 5).translate(x, y, z), SOOT); };
    for (const [x, z] of [[0, 0], [0.8, 0], [0.4, 0.7]] as const) ball(3.6 + x, 0.4, -1.4 + z);
    ball(4, 1.05, -1.15);
    // Stakes that point straight at the houses.
    for (let i = 0; i < 4; i++) { stake(f, -0.15 * i, 3.4 + i * 0.9, 1.7 - i * 0.22); f.add(plate([[0, 0.24], [0.62, 0], [0, -0.24]], 0.08).translate(-0.15 * i, 1.5 - i * 0.22, 3.4 + i * 0.9), RED); }
    f.add(loft([[0, 0.5], [0.45, 0.66], [0.9, 0.66], [1.35, 0.5]], 10).translate(-3.7, 0, -1), RED).add(loft([[-0.09, 0.67], [0.09, 0.67]], 10).translate(-3.7, 0.7, -1), IRON);
    return f;
  },
  drum: () => {
    const f = new Figure();
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; skullStake(f, Math.sin(a) * 4.7, Math.cos(a) * 4.7, 2 + (i % 2) * 0.6, 0xff5a2a); }
    f.add(turned(loft([[-0.5, 1.5], [-0.35, 1.75], [0.35, 1.75], [0.5, 1.5]], 14), 0.35).translate(0, 0.95, -1), RED).add(turned(loft([[0.48, 1.42], [0.56, 1.4]], 14), 0.35).translate(0, 0.95, -1), 0xf8e6b8);
    for (const s of SIDES) f.add(bone([s * 0.6, 1.7, -1.4], [s * 2, 2.1, 0.6], 0.12, 0.1, 5), BEAM).add(egg(0.32, 0.3, 0.32, 7, 4).translate(s * 0.55, 1.75, -1.45), BONE);
    // The hide still has its trousers on.
    f.add(cloth(1.6, 1.8, 2, 2, 0.12, 0.2).translate(3.3, 2.5, 0.8), 0xb58a58).add(cloth(1.5, 1.5, 0.95, 2, 0.12, 0.1).translate(3.3, 1.35, 0.9), 0x3f6fd0);
    for (const s of SIDES) stake(f, 3.3 + s * 1.1, 0.7, 2.7);
    log(f, 3.3, 2.65, 0.7, 2.6, 0.11, 0, PALE);
    return f;
  },
  // The cliffs hide the way between them from most sides, so these two are made to be seen from above.
  rockfall: () => {
    const f = new Figure();
    // +X is the northern cliff, whose face looks at the player. The slab stands loose on its lip.
    f.add(egg(2.7, 2.5, 2.6, 9, 6).translate(9.2, 9.4, 0), 0xc4b4a0).add(egg(1.3, 1.2, 1.2, 7, 4).translate(8, 10.8, 1.1), 0xa39586).add(egg(1.1, 1, 1, 6, 4).translate(8.6, 8.5, -2.4), 0x978b82);
    for (const z of [-1.5, 0, 1.5]) f.add(plate([[0, 0], [1.5, 0], [0, 1.2]], 0.6).rotateY(Math.PI).translate(7.2, 7.2, z), PALE);
    for (const [z, y] of [[-2.6, 8.6], [2.6, 8.9]] as const) f.add(strand([[8.4, y + 1.4, z * 0.8], [3, 7.4, z * 1.3], [-7.6, 8, z * 1.5]], 0.15, 0.15, 5, 9), ROPE).add(bone([-7.8, 5.6, z * 1.5], [-7.8, 9, z * 1.5], 0.24, 0.18, 6), BEAM);
    f.add(bone([11.6, 6.6, -1.8], [8.4, 11, -0.8], 0.26, 0.2, 6), BEAM).add(bone([11.8, 6.6, 1.9], [9, 11.2, 0.9], 0.26, 0.2, 6), BEAM);
    // Glowing cracks run down the face below it.
    for (const [z, k] of [[-2.4, 0.8], [-0.2, 1.1], [2.1, 0.9]] as const) f.add(plate([[-0.32, 6.8], [0.36, 6.8], [0.1, 5], [0.55, 3.7], [0, 0.7], [-0.16, 3.5], [0.02, 4.8]], 0.5).scale(k, 1, 1).rotateY(-Math.PI / 2).translate(6.7, 0.2, z), 0xff9a2e, STILL, 1.1);
    for (let i = 0; i < 12; i++) { const r = 0.25 + hash(i, 3) * 0.45; f.add(egg(r, r * 0.8, r, 6, 3).translate(1 + hash(i, 5) * 5, r * 0.4, (hash(i, 7) - 0.5) * 8), i % 2 ? ROCK : 0x8a7e76); }
    return f;
  },
  webs: () => {
    const f = new Figure(), hubs = [[0, 8.7, -2.6], [0.4, 8.3, 2.9]] as const;
    // Two great wheels of silk lie over the way from cliff to cliff.
    for (const [hx, hy, hz] of hubs) {
      const end = (i: number): V3 => { const a = i * Math.PI / 5 + 0.2, c = Math.cos(a), q = Math.sin(a); return [hx + c * (Math.abs(c) > 0.5 ? 8.6 : 5), hy + Math.abs(c) * 0.5, hz + q * 3.4]; };
      for (let i = 0; i < 10; i++) {
        const p = end(i), n = end(i + 1), at = (v: V3, k: number): V3 => [hx + (v[0] - hx) * k, hy + (v[1] - hy) * k - 0.35 * k * (1 - k), hz + (v[2] - hz) * k];
        f.add(bone([hx, hy, hz], p, 0.11, 0.09, 4), SILK, STILL, 0.45);
        for (const k of [0.3, 0.56, 0.82]) f.add(bone(at(p, k), at(n, k), 0.08, 0.08, 4), SILK, STILL, 0.45);
      }
    }
    for (const [x, y, z, r] of [[-3.6, 6.3, 0.2, 0.8], [3.2, 6.6, 1.2, 0.9], [0.4, 5.9, -1.4, 0.7]] as const) {
      f.add(bone([x, y + r * 1.6, z], [x, 8.5, z], 0.08, 0.08, 4), SILK, STILL, 0.4).add(egg(r, r * 1.75, r, 9, 5).translate(x, y, z), SILK);
      for (const s of SIDES) f.add(strand([[x - r, y + s * r * 0.6, z + r * 0.3], [x, y + s * r * 0.3, z + r * 1.05], [x + r, y + s * r * 0.75, z + r * 0.3]], 0.07, 0.07, 4, 5), 0xc9b4e8);
    }
    // One of them went in with its boots on, and snores.
    f.add(block(0.34, 0.2, 0.56).translate(-3.6, 4.8, 0.3), 0x5a3a26);
    for (const [x, y, z, r] of [[-9, 7.6, 1.4, 0.75], [-8.4, 7.4, 2.6, 0.55], [9.2, 7.6, -1, 0.8], [9.8, 7.4, 0.5, 0.55], [8.6, 7.4, 1.6, 0.5]] as const) f.add(egg(r, r * 1.1, r, 8, 4).translate(x, y + r * 0.7, z), 0xf4e8ff, STILL, 0.3).add(egg(r * 0.4, r * 0.45, r * 0.2, 6, 3).translate(x, y + r * 0.9, z + r * 0.86), 0x8a3fd0, STILL, 1);
    return f;
  },
};
export const traceModel = (id: PlotId | null): Figure => (id ? TRACES[id]() : unknownTrace());

/** Logs across the stream; the water stands high behind it and the bed below lies dry. */
export function dam(): Figure {
  const f = new Figure();
  // It runs along Z here, since the stream passes the castle sideways.
  for (let row = 0; row < 5; row++) for (const s of [-1, 1]) log(f, s * (0.62 - row * 0.08), -1.5 + row * 0.66, hash(row, s) * 0.6 - 0.3, 9.6 - row * 0.2, 0.37, Math.PI / 2, [WOOD, PALE, 0xb97a42][(row + s + 1) % 3]);
  for (const z of [-4.4, -2.2, 0, 2.2, 4.4]) for (const s of SIDES) f.add(bone([s * 1.9, -1.9, z], [s * 0.55, 2.5, z], 0.2, 0.15, 6), BEAM).add(thorn(0.17, 0.5, 5).translate(s * 0.52, 2.45, z), PALE);
  for (let i = 0; i < 9; i++) f.add(egg(0.55, 0.3, 0.6, 6, 3).translate((i % 2 ? 1 : -1) * 0.9, -0.5 + hash(i, 2) * 1.2, -4 + i), i % 3 ? DIRT : 0x7fa64a);
  // Fish on dry land, on the side the water has left.
  for (const [x, z, a] of [[3.4, -0.8, 0.5], [4.6, 1.2, 2.2], [6, -0.4, 1.3], [7.4, 0.9, 0.2]] as const) {
    f.add(egg(0.24, 0.2, 0.62, 7, 4).rotateX(0.35).rotateY(a).translate(x, -1.1, z), 0xf0a04a).add(plate([[0, 0], [0.4, 0.34], [0.4, -0.34]], 0.08).rotateY(a + Math.PI / 2).translate(x - Math.sin(a) * 0.5, -0.95, z - Math.cos(a) * 0.5), 0xffc46a);
  }
  return f;
}
export function brokenDam(): Figure {
  const f = new Figure();
  for (const s of SIDES) for (let i = 0; i < 4; i++) log(f, (i - 1.5) * 0.8, -1 + i * 0.42, s * (4.2 + (i % 2) * 0.5), 2.6, 0.34, Math.PI / 2 + s * 0.2 * i, [WOOD, PALE][i % 2]);
  for (const s of SIDES) f.add(bone([s * 1.4, -1.9, 4.4 * s], [s * 0.3, 1.9, 4.9 * s], 0.2, 0.12, 6), BEAM);
  for (let i = 0; i < 7; i++) log(f, 3 + i * 1.7, -0.7, (hash(i, 3) - 0.5) * 5, 2.8, 0.28, hash(i, 5) * 3, i % 2 ? WOOD : PALE);
  return f;
}

/** What is left of any work that was stopped or torn down, with our pennant on top of it. */
export function wreckage(): Figure {
  const f = new Figure();
  f.add(egg(2.7, 0.1, 2.3, 11, 2), 0x3a3038);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.7 + hash(i, 4) * 1.6; log(f, Math.sin(a) * r, 0.24 + (i % 3) * 0.24, Math.cos(a) * r, 1.7 + hash(i, 6) * 1.3, 0.17, a * 1.7, i % 3 ? 0x4a3434 : WOOD); }
  f.add(turned(loft([[-0.14, 0.75], [-0.09, 0.95], [0.09, 0.95], [0.14, 0.75]], 11), 0.5, 0, 0.35).translate(1.5, 0.6, 0.9), BEAM);
  f.add(egg(0.42, 0.4, 0.4, 8, 4).translate(-1.4, 0.5, 1.2), BONE);
  for (const s of SIDES) f.add(plate([[-0.1, 0.1], [0.1, -0.1], [0.12, -0.06], [-0.06, 0.12]], 0.06).translate(-1.4 + s * 0.16, 0.54, 1.6), SOOT);
  f.add(bone([0, 0, 0], [0.15, 4.4, 0], 0.13, 0.09, 6), BEAM).add(plate([[0, 0.75], [2.1, 0.5], [1.65, 0], [2.1, -0.5], [0, -0.75]], 0.1).translate(0.16, 3.6, 0), OURS).add(plate([[0.62, 0.36], [1.2, 0.36], [1.2, 0], [0.91, -0.36], [0.62, 0]], 0.18).translate(0.16, 3.6, 0), 0xffcf4a);
  return f;
}

/** A trap of ours: kegs with a blue ribbon, and a fuse that runs back towards the wall. */
export function trapKegs(): Figure {
  const f = new Figure();
  for (const [x, z] of [[-3.1, 2.6], [3.1, 2.6], [0, -3.6]] as const) {
    f.add(loft([[0, 0.44], [0.4, 0.6], [0.8, 0.6], [1.2, 0.44]], 10).translate(x, 0, z), WOOD);
    for (const y of [0.28, 0.92]) f.add(loft([[-0.06, 0.57], [0.06, 0.57]], 10).translate(x, y, z), OURS);
    f.add(egg(0.13, 0.16, 0.13, 6, 3).translate(x, 1.36, z), 0xffd04a, STILL, 1.8);
  }
  f.add(strand([[-3.1, 1.2, 2.6], [-1.6, 0.12, 3.8], [0, 0.12, 5.2], [0.3, 0.12, 8]], 0.08, 0.08, 4, 10), ROPE).add(strand([[3.1, 1.2, 2.6], [1.6, 0.12, 3.9], [0, 0.12, 5.2]], 0.08, 0.08, 4, 8), ROPE).add(strand([[0, 1.2, -3.6], [-1.4, 0.12, -1], [0, 0.12, 5.2]], 0.08, 0.08, 4, 8), ROPE);
  return f;
}
/** A squad of ours lies in these bushes, and is not very good at it. */
export function ambushBush(): Figure {
  const f = new Figure();
  for (const [x, z, r, tone] of [[-1.9, 0.2, 1.15, 0x3f8a4a], [0, 0.5, 1.35, 0x55a854], [1.9, 0.1, 1.2, 0x37784a], [-0.9, -0.9, 1.1, 0x2f6a44], [1, -0.9, 1.15, 0x4a9a4e]] as const) f.add(egg(r, r * 0.78, r * 0.9, 8, 4).translate(x, r * 0.5, z), tone);
  for (const x of [-1.2, 0.35, 1.5]) f.add(egg(0.36, 0.34, 0.36, 8, 4).translate(x, 1.42, -0.35), 0xc4cddb).add(loft([[-0.05, 0.5], [0.04, 0.48]], 10).translate(x, 1.36, -0.35), 0x9aa6ba);
  f.add(bone([-0.4, 0.4, -0.6], [-0.3, 3, -0.7], 0.08, 0.06, 5), BEAM).add(plate([[0, 0.36], [1.15, 0], [0, -0.36]], 0.08).translate(-0.28, 2.6, -0.7), OURS);
  return f;
}

/** Silk hung over a stretch of the western wall while the nest is alive. */
export function wallWebs(): Figure {
  const f = new Figure();
  for (const x of [-17, -8.5, 8.5, 17]) {
    const hub: V3 = [x, 4.6, 0.5];
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + x, b = a + 0.9, r = 2.9 + hash(i, x) * 0.9, p: V3 = [x + Math.sin(a) * r, 4.6 + Math.cos(a) * r * 0.86, 0.25];
      f.add(bone(hub, p, 0.075, 0.075, 4), SILK, STILL, 0.4);
      for (const k of [0.4, 0.75]) f.add(bone([x + Math.sin(a) * r * k, 4.6 + Math.cos(a) * r * 0.86 * k, 0.4], [x + Math.sin(b) * 3.3 * k, 4.6 + Math.cos(b) * 3.3 * 0.86 * k, 0.4], 0.06, 0.06, 4), SILK, STILL, 0.4);
    }
  }
  return f;
}

/** A wall of water with foam on its lip and half the dam in it. */
export function floodCrest(): Figure {
  const f = new Figure();
  for (let i = -3; i <= 3; i++) {
    const h = 3.4 - Math.abs(i) * 0.4;
    f.add(loft([[-0.4, 1.5, 2.3], [h * 0.45, 1.35, 1.6, 0, 0.3], [h * 0.8, 1.2, 0.9, 0, 1.1], [h, 0.9, 0.4, 0, 1.7]], 8).translate(i * 1.75, 0, -Math.abs(i) * 0.5), i % 2 ? 0x2f9fd0 : 0x46b8e0);
    for (const s of SIDES) f.add(egg(0.72, 0.5, 0.62, 7, 4).translate(i * 1.75 + s * 0.45, h + 0.05, 1.75 - Math.abs(i) * 0.5), 0xf4ffff, STILL, 0.25);
    f.add(egg(0.9, 0.42, 0.7, 7, 3).translate(i * 1.75, 0.3, 2.3 - Math.abs(i) * 0.5), 0xd8f8ff, STILL, 0.2);
  }
  for (const [x, y, z, a] of [[-3, 2.4, 0.9, 0.4], [1.6, 2.9, 0.6, 2.4], [4, 1.8, 0.6, 1.2]] as const) log(f, x, y, z, 2.8, 0.26, a, WOOD);
  return f;
}
export function rollingSlab(): Figure {
  return new Figure().add(egg(2.5, 2.35, 2.4, 9, 6), 0xb8a998).add(egg(1.2, 1.1, 1.1, 7, 4).translate(1.4, 1.2, 0.6), 0x978b82).add(egg(1, 0.9, 1, 6, 4).translate(-1.4, -0.9, -0.9), 0x8a7e76)
    .add(plate([[-0.14, 1.1], [0.2, 0.3], [0.05, -1.2], [-0.2, -0.1]], 0.2).translate(0.2, 0.3, 2.4), 0xffb03a, STILL, 1);
}
