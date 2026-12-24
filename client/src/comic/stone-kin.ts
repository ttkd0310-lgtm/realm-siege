// Bodies without flesh: the gate guardian, the living hill, the four-armed idol, the walking
// fire and the ice giant. They share nothing but their weight.
import { shade } from '../creatures/creature-kit.ts';
import { Figure, STILL } from './figure.ts';
import type { Rig } from './figure.ts';
import { block, bone, chip, cloth, egg, hoop, loft, plate, strand, thorn, turned, type V3 } from './sculpt.ts';

const SIDES = [-1, 1] as const, DARK = 0x1c1826;
type Geo = ReturnType<typeof bone>;
const ring = (n: number, r: number, turn = 0): Array<[number, number, number]> => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + turn; return [Math.sin(a) * r, Math.cos(a) * r, a]; });

/** A piece of the castle that got up: battlements for shoulders, a lit gate in its chest. */
export function gateGolem(): Figure {
  const fig = new Figure(), c = 0xa2a8b8, d = 0x747a8c, light = 0x7fe0ff;
  for (const s of SIDES) {
    const leg: Rig = [0.62, 0, s * 0.5, 0], arm: Rig = [1.36, 0, s * -0.32, s > 0 ? 1 : 0.15];
    fig.add(block(0.32, 0.36, 0.34, 0.12).translate(s * 0.24, 0.48, 0), d, leg).add(block(0.4, 0.3, 0.52, 0.12).translate(s * 0.25, 0.15, 0.05), c, leg);
    // A round turret on each shoulder.
    fig.add(loft([[0, 0.27], [0.06, 0.31], [0.3, 0.28], [0.36, 0.35], [0.46, 0.35]], 10).translate(s * 0.62, 1.2, 0), c, arm);
    for (const [x, z, a] of ring(5, 0.28, 0.3)) fig.add(turned(chip(0.14, 0.16, 0.12), 0, a).translate(s * 0.62 + x, 1.73, z), shade(c, 1.15), arm);
    fig.add(block(0.27, 0.42, 0.28, 0.14).translate(s * 0.7, 0.98, 0.08), d, arm).add(block(0.4, 0.4, 0.42, 0.14).translate(s * 0.7, 0.66, 0.24), c, arm);
    fig.add(hoop([s * 0.7, 0.86, 0.17], [s * 0.7, 0.92, 0.15], 0.24, 8), light, arm, 0.9);
  }
  fig.add(block(0.62, 0.3, 0.44, 0.12).translate(0, 0.76, 0), d);
  fig.add(loft([[0.84, 0.36, 0.28], [0.92, 0.42, 0.33], [1.4, 0.48, 0.36], [1.52, 0.4, 0.3]], 8, 0.4), c);
  // The gate and its portcullis.
  fig.add(loft([[0, 0.24, 0.09], [0.32, 0.24, 0.09], [0.5, 0.08, 0.08]], 8, 0.4).translate(0, 0.9, 0.32), d).add(loft([[0, 0.17, 0.11], [0.3, 0.17, 0.11], [0.42, 0.05, 0.1]], 8, 0.4).translate(0, 0.92, 0.33), light, STILL, 1.3);
  for (const x of [-0.09, 0, 0.09]) fig.add(chip(0.035, 0.42, 0.04).translate(x, 1.12, 0.45), DARK);
  for (const y of [1.04, 1.2]) fig.add(chip(0.34, 0.035, 0.04).translate(0, y, 0.45), DARK);
  // Courses of masonry on flanks and back.
  for (const s of SIDES) for (const [y, z] of [[1, 0.1], [1.2, -0.08], [1.38, 0.08]] as const) fig.add(turned(chip(0.26, 0.14, 0.06), 0, s * 1.35).translate(s * (0.4 + (y - 1) * 0.16), y, z), shade(c, y > 1.1 && y < 1.3 ? 0.84 : 1.14));
  for (const [x, y] of [[-0.18, 1.02], [0.16, 1.04], [0, 1.22], [-0.2, 1.4], [0.2, 1.4]] as const) fig.add(chip(0.26, 0.14, 0.06).translate(x, y, -0.33), x ? shade(c, 1.14) : d);
  // A squat watch-house for a head, banner on top.
  fig.add(block(0.42, 0.34, 0.4, 0.1).translate(0, 1.68, 0.06), c).add(block(0.52, 0.1, 0.5, 0.15).translate(0, 1.88, 0.06), d);
  for (const [x, z] of [[-0.2, 0.26], [0.2, 0.26], [0, 0.26], [-0.2, -0.12], [0.2, -0.12]] as const) fig.add(chip(0.12, 0.13, 0.12).translate(x, 1.98, z), shade(c, 1.15));
  fig.add(chip(0.32, 0.07, 0.05).translate(0, 1.7, 0.26), DARK);
  for (const s of SIDES) fig.add(egg(0.055, 0.035, 0.03, 6, 3).translate(s * 0.09, 1.7, 0.29), light, STILL, 2.2);
  fig.add(bone([0, 1.9, -0.06], [0, 2.44, -0.06], 0.028, 0.02, 5), 0x7a5232).add(plate([[0, 0], [-0.36, -0.06], [-0.24, -0.15], [-0.36, -0.26], [0, -0.26]], 0.05, 0.03).translate(0, 2.42, -0.06), 0x6a5cff);
  // Its left arm carries a door for a shield.
  const shield: Rig = [1.36, 0, 0.32, 0.15];
  fig.add(turned(plate([[-0.34, 0.5], [0, 0.66], [0.34, 0.5], [0.34, -0.56], [-0.34, -0.56]], 0.1, 0.03), 0, -0.3).translate(-0.72, 0.78, 0.52), 0x8a5f3c, shield);
  for (const y of [-0.34, 0.24]) fig.add(turned(chip(0.72, 0.08, 0.14).translate(0, y, 0), 0, -0.3).translate(-0.72, 0.78, 0.53), 0x5a6072, shield);
  fig.add(turned(egg(0.12, 0.12, 0.07, 8, 3).translate(0, -0.04, 0.08), 0, -0.3).translate(-0.72, 0.78, 0.52), 0xd8b45a, shield);
  return fig;
}

/** A hillside on the march: no legs, only a landslide, with a sapling growing on its back. */
export function earthElemental(): Figure {
  const fig = new Figure(), c = 0x96693c, d = 0x6a4628, moss = 0x6aa844, light = 0xffc04a;
  // Boulders roll under it in place of feet.
  for (const [i, [x, z, a]] of ring(8, 0.5).entries()) fig.add(turned(egg(0.27 - (i % 3) * 0.04, 0.22, 0.25, 6, 4), i, a).translate(x * 1.1, 0.2, z), i % 2 ? c : d, [0.2, z, i % 2 ? 0.5 : -0.5, 0]);
  fig.add(loft([[0.1, 0.5, 0.46], [0.4, 0.44, 0.4], [0.75, 0.42, 0.38, 0, 0.04], [1.15, 0.62, 0.46, 0, 0.1], [1.45, 0.5, 0.36, 0, 0.1], [1.6, 0.2, 0.2, 0, 0.1]], 8), c);
  for (const [x, y, z, k] of [[0.3, 0.72, 0.34, 0.2], [-0.26, 0.9, 0.42, 0.22], [0.12, 1.14, 0.5, 0.2], [-0.38, 1.22, 0.36, 0.2], [0.42, 1.2, 0.3, 0.2], [0.26, 0.9, -0.34, 0.24], [-0.28, 1.2, -0.3, 0.24]] as const) fig.add(turned(block(k * 1.4, k * 1.2, k, 0.28), x, y * 3, z).translate(x, y, z), y > 1 ? shade(c, 1.2) : d);
  // Seams of amber run between the stones.
  for (const line of [[[-0.36, 1.06, 0.5], [-0.08, 1, 0.56], [0.06, 0.72, 0.44]], [[0.34, 1.04, 0.46], [0.1, 0.96, 0.55], [0.06, 0.72, 0.44]]] as V3[][]) fig.add(strand(line, 0.045, 0.03, 4, 5), light, STILL, 1.4);
  // The head sits low between the shoulders, a jaw of slate below two lit pits.
  fig.add(turned(block(0.46, 0.3, 0.4, 0.3), 0.15).translate(0, 1.52, 0.42), c).add(block(0.5, 0.11, 0.2, 0.3).translate(0, 1.63, 0.58), moss).add(block(0.36, 0.14, 0.26, 0.25).translate(0, 1.33, 0.56), d);
  for (const s of SIDES) {
    fig.add(egg(0.06, 0.045, 0.04, 6, 3).translate(s * 0.12, 1.53, 0.63), light, STILL, 2.2);
    const arm: Rig = [1.38, 0.05, s * -0.45, s > 0 ? 1 : 0.7];
    // Arms long enough to walk on.
    fig.add(egg(0.32, 0.28, 0.32, 7, 4).translate(s * 0.66, 1.38, 0.04), c, arm).add(egg(0.29, 0.13, 0.29, 8, 3).translate(s * 0.66, 1.58, 0.02), moss, arm);
    fig.add(turned(block(0.28, 0.42, 0.3, 0.25), 0.1, 0, s * 0.25).translate(s * 0.8, 1, 0.1), d, arm);
    fig.add(loft([[0, 0.3, 0.32], [0.16, 0.36, 0.38], [0.42, 0.28, 0.3], [0.6, 0.16, 0.18]], 7, 0.7).translate(s * 0.86, 0.22, 0.3), c, arm);
    for (const k of [-0.18, 0, 0.18]) fig.add(turned(chip(0.16, 0.2, 0.18), 0.2, k).translate(s * 0.86 + k, 0.26, 0.64 - Math.abs(k) * 0.3), shade(c, 1.18), arm);
    fig.add(strand([[s * 0.7, 1.5, 0.24], [s * 0.9, 1.1, 0.32], [s * 0.96, 0.74, 0.3]], 0.04, 0.02, 4, 5), moss, arm);
  }
  // The sapling.
  fig.add(strand([[-0.1, 1.4, -0.16], [-0.16, 1.8, -0.26], [-0.04, 2.14, -0.22]], 0.08, 0.04, 6, 5), 0x7a5232);
  for (const [x, y, z, k] of [[-0.04, 2.3, -0.22, 0.3], [-0.3, 2.06, -0.3, 0.2], [0.2, 2.08, -0.14, 0.18]] as const) fig.add(egg(k, k * 0.8, k, 7, 4).translate(x, y, z), k > 0.25 ? 0x7cc050 : 0x5a9a3c);
  for (const [x, z] of [[0.28, -0.24], [0.4, -0.02], [-0.4, -0.08]] as const) fig.add(turned(plate([[-0.04, 0], [0.04, 0], [0, 0.26]], 0.04), -0.2, x * 3).translate(x, 1.46, z), moss);
  return fig;
}

/** A temple statue with four arms and a sun behind its head. */
export function stoneIdol(): Figure {
  const fig = new Figure(), c = 0xc8baa0, d = 0x948670, gold = 0xe6b93f, light = 0xffd24a;
  for (const s of SIDES) {
    const leg: Rig = [0.8, 0, s * 0.42, 0];
    fig.add(loft([[0, 0.2, 0.28, 0, 0.05], [0.1, 0.2, 0.27, 0, 0.04], [0.2, 0.15, 0.16], [0.5, 0.19, 0.2], [0.8, 0.21, 0.22]], 8, 0.7).translate(s * 0.24, 0, 0), c, leg);
    for (const y of [0.24, 0.52]) fig.add(hoop([s * 0.24, y, 0], [s * 0.24, y + 0.08, 0], 0.205, 9), gold, leg);
    fig.add(turned(cloth(0.34, 0.44, 0.52, 2, 0.05, 0.05), 0, s * 1.4).translate(s * 0.36, 0.92, 0), 0x3f8f8a, [0.92, 0, s * 0.12, 0]);
  }
  fig.add(cloth(0.34, 0.42, 0.72, 2, 0.05, 0.02).translate(0, 0.92, 0.28), 0xc2432e).add(cloth(0.36, 0.5, 0.7, 3, 0.05, 0.08).translate(0, 0.92, -0.26), 0xc2432e);
  fig.add(loft([[0.76, 0.34, 0.27], [0.92, 0.35, 0.28], [1.1, 0.31, 0.25], [1.4, 0.5, 0.34], [1.62, 0.44, 0.28], [1.7, 0.18, 0.17]], 10, 0.8), c);
  fig.add(loft([[0.84, 0.36, 0.29], [0.87, 0.4, 0.33], [0.97, 0.4, 0.33], [1, 0.35, 0.28]], 10, 0.85), gold).add(egg(0.1, 0.1, 0.07, 8, 4).translate(0, 0.92, 0.35), 0x3fc0b0, STILL, 0.8);
  // A collar of gold plates and an eye open on the chest.
  for (const [x, z, a] of ring(9, 0.3, 0)) if (z > -0.12) fig.add(turned(plate([[-0.09, 0.12], [0.09, 0.12], [0.06, -0.1], [0, -0.16], [-0.06, -0.1]], 0.06, 0.02), -0.35, a).translate(x * 1.15, 1.58, z), Math.abs(a) < 0.1 ? 0x3fc0b0 : gold);
  fig.add(turned(plate([[-0.17, 0], [0, 0.1], [0.17, 0], [0, -0.1]], 0.06, 0.03), -0.1).translate(0, 1.28, 0.34), d).add(egg(0.055, 0.075, 0.04, 6, 4).translate(0, 1.28, 0.39), light, STILL, 1.8);
  // A long calm face under a stepped crown, with a sun of stone behind it.
  fig.add(loft([[-0.24, 0.13, 0.13, 0, 0.04], [-0.12, 0.2, 0.19, 0, 0.02], [0.12, 0.22, 0.21], [0.2, 0.2, 0.2]], 8, 0.6).translate(0, 1.94, 0.06), c);
  fig.add(chip(0.07, 0.2, 0.09).translate(0, 1.94, 0.28), shade(c, 1.12)).add(chip(0.17, 0.05, 0.05).translate(0, 1.79, 0.25), d);
  for (const s of SIDES) { fig.add(chip(0.11, 0.05, 0.04).translate(s * 0.1, 1.97, 0.255), light, STILL, 2).add(chip(0.15, 0.05, 0.07).translate(s * 0.1, 2.04, 0.26), d).add(chip(0.07, 0.3, 0.1).translate(s * 0.24, 1.86, 0.06), gold); }
  for (const [y, r] of [[2.12, 0.27], [2.22, 0.21], [2.32, 0.14]] as const) fig.add(block(r * 2, 0.11, r * 1.9, 0.12).translate(0, y + 0.03, 0.05), y > 2.2 && y < 2.3 ? d : gold);
  fig.add(turned(loft([[-0.05, 0.4], [-0.03, 0.46], [0.03, 0.46], [0.05, 0.4]], 14), Math.PI / 2).translate(0, 2, -0.2), d);
  for (const [i, [x, y, a]] of ring(10, 0.42).entries()) fig.add(turned(plate([[-0.09, 0], [0.09, 0], [0, i % 2 ? 0.26 : 0.38]], 0.07, 0.02), 0, 0, -a).translate(x, 2 + y, -0.2), gold);
  // Two arms strike, two are raised in blessing.
  for (const s of SIDES) {
    const low: Rig = [1.5, 0, s * -0.3, s > 0 ? 1 : 0.6], high: Rig = [1.56, -0.08, s * 0.1, -0.35];
    fig.add(egg(0.21, 0.18, 0.22, 8, 4).translate(s * 0.52, 1.5, 0.04), c, low).add(bone([s * 0.52, 1.46, 0.04], [s * 0.72, 1.04, 0.1], 0.14, 0.12, 7), c, low).add(bone([s * 0.72, 1.04, 0.1], [s * 0.64, 0.82, 0.44], 0.13, 0.15, 7), c, low);
    fig.add(block(0.32, 0.3, 0.32, 0.22).translate(s * 0.64, 0.78, 0.52), d, low).add(hoop([s * 0.68, 0.92, 0.26], [s * 0.665, 0.88, 0.34], 0.17, 8), gold, low);
    fig.add(bone([s * 0.44, 1.56, -0.1], [s * 0.94, 1.52, -0.12], 0.12, 0.1, 7), c, high).add(bone([s * 0.94, 1.52, -0.12], [s * 0.98, 1.98, 0.02], 0.1, 0.09, 7), c, high);
    fig.add(plate([[-0.1, 0], [0.1, 0], [0.12, 0.2], [0.03, 0.3], [-0.12, 0.2]], 0.08, 0.02).translate(s * 0.98, 2, 0.02), c, high).add(hoop([s * 0.95, 1.6, -0.1], [s * 0.96, 1.7, -0.07], 0.13, 8), gold, high);
    fig.add(egg(0.1, 0.13, 0.1, 7, 4).translate(s * 0.98, 2.46, 0.02), light, high, 1.5);
  }
  return fig;
}

/** Fire wearing a broken shell of rock: slabs float round a molten core and its head is a blaze. */
export function lavaFiend(): Figure {
  const fig = new Figure(), shell = 0x5c3434, dark = 0x38202a, hot = 0xffd24a, lava = 0xff7a1c;
  // A tail of melting rock in place of legs.
  fig.add(loft([[0.02, 0.5, 0.46], [0.08, 0.56, 0.52], [0.16, 0.36, 0.34], [0.42, 0.22, 0.2], [0.78, 0.2, 0.18], [1.1, 0.34, 0.26], [1.42, 0.38, 0.27], [1.58, 0.16, 0.15]], 10), lava, STILL, 0.8);
  for (const [i, [x, z, a]] of ring(7, 0.46, 0.2).entries()) fig.add(turned(block(0.24, 0.16, 0.2, 0.25), 0.3, a).translate(x, 0.1, z), i % 2 ? shell : dark, [0.1, z, i % 2 ? 0.2 : -0.2, 0]);
  for (const [i, [x, z, a]] of ring(5, 0.26, 0.6).entries()) fig.add(turned(plate([[-0.14, 0.16], [0.12, 0.2], [0.15, -0.14], [-0.02, -0.22], [-0.15, -0.1]], 0.1, 0.04), -0.15, a).translate(x, 0.5 + (i % 2) * 0.26, z), i % 2 ? dark : shell);
  // Slabs of cooled crust over the chest and back.
  for (const s of SIDES) {
    fig.add(turned(plate([[0.02, 0.2], [s * 0.3, 0.24], [s * 0.36, -0.02], [s * 0.18, -0.26], [0.02, -0.12]], 0.14, 0.06), -0.1, s * 0.3).translate(s * 0.04, 1.32, 0.28), shell);
    fig.add(turned(plate([[0, 0.24], [s * 0.3, 0.26], [s * 0.32, -0.1], [s * 0.08, -0.3]], 0.14, 0.06), 0.1, s * -0.3).translate(s * 0.05, 1.3, -0.26), dark);
    // Basalt columns stand on the shoulders like organ pipes.
    for (const [k, h] of [[0, 0.56], [0.15, 0.4], [0.28, 0.24]] as const) fig.add(turned(loft([[0, 0.1], [h * 0.92, 0.09], [h, 0.05]], 6), -0.2, 0, s * (-0.25 - k)).translate(s * (0.42 + k), 1.46 - k * 0.4, -0.08), k === 0.15 ? shell : dark, [1.42, 0, 0, s > 0 ? 0.4 : 0.1]);
    const arm: Rig = [1.42, 0, s * -0.4, s > 0 ? 1 : 0.6];
    fig.add(egg(0.24, 0.21, 0.24, 7, 4).translate(s * 0.54, 1.4, 0), shell, arm).add(bone([s * 0.56, 1.36, 0], [s * 0.76, 0.98, 0.06], 0.1, 0.1), lava, arm, 0.8);
    fig.add(loft([[0, 0.13], [0.1, 0.21], [0.36, 0.25], [0.46, 0.18]], 7, 0.8).rotateX(2.2).translate(s * 0.76, 1.02, 0.08), dark, arm);
    fig.add(egg(0.2, 0.18, 0.2, 7, 4).translate(s * 0.76, 0.72, 0.42), lava, arm, 0.9);
    for (const k of [-0.13, 0, 0.13]) fig.add(turned(thorn(0.07, 0.28, 5), 1.9).translate(s * 0.76 + k, 0.7, 0.52), dark, arm);
    for (const [x, y] of [[0.8, 0.44], [0.72, 0.3]] as const) fig.add(egg(0.04, 0.07, 0.04, 5, 3).translate(s * x, y, 0.42), hot, arm, 1.6);
  }
  fig.add(egg(0.14, 0.16, 0.1, 7, 4).translate(0, 1.2, 0.3), hot, STILL, 1.8);
  // The head: a jawbone of slag, and flames where the skull should be.
  fig.add(loft([[-0.12, 0.13, 0.13, 0, 0.06], [0, 0.21, 0.2, 0, 0.03], [0.08, 0.22, 0.2]], 8).translate(0, 1.72, 0.06), dark);
  fig.add(loft([[0, 0.18, 0.17], [0.16, 0.22, 0.2, 0, -0.02], [0.4, 0.15, 0.15, 0, -0.1], [0.62, 0.07, 0.07, 0, -0.2], [0.82, 0.01, 0.01, 0, -0.28]], 9).translate(0, 1.76, 0.06), lava, STILL, 1.1);
  fig.add(loft([[0, 0.12, 0.13], [0.18, 0.13, 0.13, 0, -0.02], [0.4, 0.06, 0.06, 0, -0.08], [0.52, 0.01, 0.01, 0, -0.12]], 8).translate(0, 1.78, 0.14), hot, STILL, 1.6);
  for (const s of SIDES) {
    fig.add(chip(0.1, 0.06, 0.05).translate(s * 0.1, 1.86, 0.27), DARK).add(strand([[s * 0.17, 1.8, 0.02], [s * 0.4, 1.94, 0], [s * 0.46, 2.24, 0.12]], 0.09, 0.015, 6, 5), dark);
    fig.add(strand([[s * 0.14, 1.9, -0.02], [s * 0.26, 2.16, -0.12], [s * 0.18, 2.42, -0.28]], 0.09, 0.01, 5, 5), lava, STILL, 1.2);
  }
  return fig;
}

/** Grown, not carved: a hunched giant of crystal whose right arm is one long shard. */
export function iceGolem(): Figure {
  const fig = new Figure(), c = 0xa8dcf6, deep = 0x5fa8e0, frost = 0xeefbff, light = 0x3f9fff;
  const shard = (r: number, l: number): Geo => loft([[0, r * 0.7], [l * 0.3, r], [l * 0.72, r * 0.72], [l, 0.015]], 5);
  for (const s of SIDES) {
    const leg: Rig = [0.6, 0, s * 0.5, 0];
    fig.add(loft([[0, 0.24, 0.28, 0, 0.04], [0.14, 0.2, 0.22], [0.34, 0.13, 0.14], [0.62, 0.2, 0.2]], 6).translate(s * 0.27, 0, 0), deep, leg);
    for (const a of [-0.7, 0, 0.7]) fig.add(turned(shard(0.08, 0.3), 1.25, a + s * 0.2).translate(s * 0.27, 0.09, 0.14), frost, leg);
  }
  fig.add(loft([[0.5, 0.26, 0.24], [0.68, 0.34, 0.3], [0.95, 0.34, 0.3, 0, 0.03], [1.3, 0.56, 0.42, 0, 0.08], [1.5, 0.44, 0.34, 0, 0.06], [1.6, 0.2, 0.18, 0, 0.06]], 7), c);
  fig.add(egg(0.17, 0.22, 0.1, 6, 4).translate(0, 1.16, 0.42), light, STILL, 1.4);
  for (const [x, y, a] of [[-0.24, 1.3, 0.35], [0.24, 1.3, -0.35], [-0.14, 0.92, 0.2], [0.14, 0.92, -0.2]] as const) fig.add(turned(plate([[-0.1, 0.12], [0.08, 0.17], [0.12, -0.06], [0, -0.2], [-0.12, -0.05]], 0.12, 0.05), 0, x, a).translate(x, y, 0.38), y > 1 ? frost : deep);
  // A range of peaks along the back, tallest in the middle.
  for (const [x, y, z, r, l, lx, lz] of [[0, 1.4, -0.2, 0.2, 1.05, -0.5, 0], [-0.26, 1.36, -0.16, 0.17, 0.8, -0.45, 0.4], [0.26, 1.36, -0.16, 0.17, 0.74, -0.45, -0.4], [-0.1, 1.08, -0.28, 0.15, 0.6, -0.95, 0.15], [0.14, 1.04, -0.28, 0.14, 0.52, -1, -0.2], [0.46, 1.34, -0.02, 0.13, 0.5, -0.2, -0.75], [-0.48, 1.34, -0.02, 0.15, 0.62, -0.2, 0.75]] as const) fig.add(turned(shard(r, l), lx, 0, lz).translate(x, y, z), l > 0.7 ? c : frost, STILL, l > 1 ? 0.25 : 0);
  // The head juts forward under a brow of icicles.
  fig.add(loft([[-0.2, 0.12, 0.13, 0, 0.06], [-0.06, 0.2, 0.2, 0, 0.03], [0.1, 0.21, 0.2], [0.22, 0.1, 0.1]], 7).translate(0, 1.6, 0.36), c).add(turned(block(0.44, 0.1, 0.18, 0.3), 0.15).translate(0, 1.7, 0.5), frost);
  for (const x of [-0.12, -0.04, 0.05, 0.13]) fig.add(turned(thorn(0.04, 0.2 + (x > 0 ? 0.06 : 0), 4), Math.PI - 0.15).translate(x, 1.46, 0.52), frost);
  for (const s of SIDES) fig.add(egg(0.055, 0.035, 0.03, 6, 3).translate(s * 0.1, 1.62, 0.565), light, STILL, 2.4);
  const right: Rig = [1.36, 0.04, -0.3, 1], left: Rig = [1.36, 0.04, 0.4, 0.3];
  fig.add(egg(0.24, 0.22, 0.24, 6, 4).translate(0.58, 1.34, 0.04), c, right).add(bone([0.6, 1.3, 0.04], [0.8, 0.96, 0.12], 0.14, 0.12, 5), deep, right);
  fig.add(turned(loft([[-0.1, 0.12], [0.1, 0.2, 0.16], [0.7, 0.15, 0.1], [1.35, 0.01]], 5), 1.35, 0.05).translate(0.8, 0.92, 0.16), frost, right, 0.12);
  for (const [z, l] of [[0.3, 0.36], [0.6, 0.28]] as const) fig.add(turned(shard(0.08, l), 0.7, 0, -0.5).translate(0.86, 0.92, z), c, right);
  fig.add(egg(0.22, 0.2, 0.22, 6, 4).translate(-0.58, 1.34, 0.04), c, left).add(bone([-0.6, 1.3, 0.04], [-0.8, 0.9, 0.1], 0.14, 0.13, 5), deep, left);
  fig.add(loft([[0, 0.16, 0.18], [0.14, 0.25, 0.27], [0.36, 0.2, 0.22], [0.5, 0.12, 0.13]], 6).translate(-0.82, 0.46, 0.26), c, left);
  for (const k of [-0.14, 0, 0.14]) fig.add(turned(shard(0.055, 0.28), 2.1).translate(-0.82 + k, 0.58, 0.42), frost, left);
  return fig;
}
