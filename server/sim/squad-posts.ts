// Where each squad member stands: melee squads gather by the gate of their side, flyers hover
// over it. Ranged units and mages are up on the wall, see wall-watch.ts.
import { standsOnWall } from '../../shared/actor-catalog.ts';
import { sidePoint } from '../../shared/castle-layout.ts';
import type { Side } from '../../shared/game-constants.ts';
import type { Building } from './sim-types.ts';
import { updateWall } from './wall-watch.ts';
import type { World } from './world.ts';

const isWallSquad = (b: Building): boolean => !!b.unit && standsOnWall(b.unit);

/** The attacked side with the fewest ground squads; a tie keeps the squad where it is. */
function neediestSide(world: World, b: Building, placed: readonly Building[]): Side {
  const count = (s: Side): number => placed.filter(o => o !== b && o.side === s && !isWallSquad(o)).length;
  let best = b.side, bestCount = world.attackSides.includes(b.side) ? count(b.side) : Infinity;
  for (const s of world.attackSides) if (count(s) < bestCount) { best = s; bestCount = count(s); }
  return best;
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
    const [x, z] = sidePoint(b.side, lane + col * 1.3, depth + (sortie ? row : -row) * 1.3);
    m.postX = x;
    m.postZ = z;
  });
}
