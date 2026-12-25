// Where each squad member stands: melee squads gather by the gate of their side, flyers hover
// over it. Ranged units and mages are up on the wall, see wall-watch.ts.
import { standsOnWall } from '../../shared/actor-catalog.ts';
import { sidePoint } from '../../shared/castle-layout.ts';
import type { Side } from '../../shared/game-constants.ts';
import { frontOf } from '../../shared/house-place.ts';
import type { Building } from './sim-types.ts';
import { updateWall } from './wall-watch.ts';
import type { World } from './world.ts';

const isWallSquad = (b: Building): boolean => !!b.unit && standsOnWall(b.unit);

/** Being at home there is worth less than one squad too few, so no attacked side is left empty. */
const AT_HOME = 0.7, STAY = 0.1;

/** The attacked side with the fewest ground squads, rather the one its house faces. */
function neediestSide(world: World, b: Building, placed: readonly Building[]): Side {
  // Nobody knows yet where the horde will come from: guard the side of one's own house.
  if (world.attackSides.length === 0) return frontOf(b.x, b.z).sides[0];
  const count = (s: Side): number => placed.filter(o => o !== b && o.side === s && !isWallSquad(o)).length;
  const home = frontOf(b.x, b.z).sides;
  const cost = (s: Side): number => count(s) - (home.includes(s) ? AT_HOME : 0) - (s === b.side ? STAY : 0);
  return world.attackSides.reduce((best, s) => (cost(s) < cost(best) ? s : best), world.attackSides[0]);
}

/** Sends one ground squad to where it is needed, unless its player chose a side. */
export function followAttack(world: World, b: Building): void {
  if (b.unit && !b.pinned && !isWallSquad(b)) b.side = neediestSide(world, b, world.buildings.filter(o => o.alive && o.unit));
}

/** Morning: every ground squad without a chosen side moves to the sides the next night attacks. */
export function followAttacks(world: World): void {
  const squads = world.buildings.filter(b => b.alive && b.unit && !isWallSquad(b)), placed = squads.filter(b => b.pinned);
  for (const b of squads) {
    if (b.pinned) continue;
    b.side = neediestSide(world, b, placed);
    placed.push(b);
  }
  updatePosts(world);
}

/** Recomputes every post. Cheap, so it simply runs whenever squads change. */
export function updatePosts(world: World): void {
  for (let s = 0; s < 4; s++) {
    world.buildings.filter(b => b.alive && b.unit && b.side === s && !isWallSquad(b)).forEach(placeGroundSquad);
  }
  updateWall(world);
}

function placeGroundSquad(b: Building, index: number): void {
  const sortie = b.stance === 'sortie';
  const flying = b.unit?.flying ?? false;
  // Squads fan out left and right of the gate so they do not stand in one pile.
  const lane = (index % 2 === 0 ? 1 : -1) * Math.ceil(index / 2) * 5;
  const depth = flying ? (sortie ? 12 : -5) : (sortie ? 9 : -7);
  b.members.forEach((m, i) => {
    const row = Math.floor(i / 4);
    const col = (i % 4) - 1.5;
    if (b.rally) {
      m.postX = b.rally[0] + col * 1.3;
      m.postZ = b.rally[1] + row * 1.3;
      return;
    }
    const [x, z] = sidePoint(b.side, lane + col * 1.3, depth + (sortie ? row : -row) * 1.3);
    m.postX = x;
    m.postZ = z;
  });
}
