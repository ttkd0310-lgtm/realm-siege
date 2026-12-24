// The round sign on the front of a squad house. The emblem on the roof names the squad; the sign
// tells from the far end of the yard whether the house trains blades, bows or casters.
import type { FactionId } from '../../../shared/actor-types.ts';
import type { Figure } from './figure.ts';
import { loft, plate, turned } from './sculpt.ts';
import type { Calling } from './squad-houses.ts';

/** One strong colour for each calling, the same in every faction. */
export const CALLING_COLOR: Record<Calling, number> = { melee: 0xc9302c, ranged: 0x2f8f4e, mage: 0x7a45c8 };
/** Leans back toward the sky, so that it faces the siege camera. */
const LEAN = 0.62, GOLD = 0xe6b93f, CREAM = 0xfff6e2;

/** Where each house has room in front, above its own wall height, and how large the sign can be there. */
const FRONTS: Record<FactionId, Record<Calling, [x: number, above: number, z: number, size: number]>> = {
  holy: { melee: [0, 0.95, 2, 0.85], ranged: [-0.3, 0.85, 0.15, 0.78], mage: [-0.3, 1, 0.85, 0.82] },
  ivory: { melee: [0, 0.6, 1.5, 0.85], ranged: [0, 0.6, 1.5, 0.85], mage: [-0.6, 0.75, 0.85, 0.82] },
  fury: { melee: [0, 0.65, 2.1, 0.85], ranged: [-0.3, 1.05, 1.05, 0.8], mage: [-0.3, 0.8, 0.8, 0.82] },
  wild: { melee: [0, 0.45, 1.45, 0.85], ranged: [-0.3, 1.3, 1, 0.8], mage: [-0.3, 0.75, 1.45, 0.82] },
};

const MARKS: Record<Calling, Array<Array<[number, number]>>> = {
  melee: [
    [[-0.08, -0.2], [0.08, -0.2], [0.08, 0.42], [0, 0.56], [-0.08, 0.42]],
    [[-0.27, -0.2], [0.27, -0.2], [0.27, -0.31], [-0.27, -0.31]],
    [[-0.06, -0.3], [0.06, -0.3], [0.06, -0.54], [-0.06, -0.54]],
  ],
  ranged: [
    [[-0.05, -0.5], [0.05, -0.5], [0.05, 0.2], [-0.05, 0.2]],
    [[-0.24, 0.16], [0.24, 0.16], [0, 0.56]],
    [[-0.2, -0.56], [0, -0.4], [0.2, -0.56], [0.2, -0.36], [0, -0.2], [-0.2, -0.36]],
  ],
  // Two crossed slivers: a star cut from one piece would wear down to a diamond in the lighter copies.
  mage: [
    [[0, 0.56], [0.15, 0], [0, -0.56], [-0.15, 0]],
    [[0, 0.15], [0.56, 0], [0, -0.15], [-0.56, 0]],
  ],
};

export function callingSign(fig: Figure, faction: FactionId, calling: Calling, tall: number): void {
  const [x, above, z, size] = FRONTS[faction][calling], y = tall + above;
  const out = (d: number): [number, number, number] => [x, y + d * Math.sin(LEAN), z + d * Math.cos(LEAN)];
  const disc = (r: number, d: number, color: number): void => {
    fig.add(turned(loft([[0, r], [0.1, r], [0.14, r * 0.9]], 12), Math.PI / 2 - LEAN).translate(...out(d)), color);
  };
  disc(1.08 * size, 0, GOLD);
  disc(0.92 * size, 0.08, CALLING_COLOR[calling]);
  for (const outline of MARKS[calling]) {
    fig.add(turned(plate(outline.map(([px, py]): [number, number] => [px * 1.35 * size, py * 1.35 * size]), 0.1), -LEAN).translate(...out(0.26)), CREAM);
  }
}
