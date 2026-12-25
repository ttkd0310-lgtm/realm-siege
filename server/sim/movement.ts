// Movement helpers: straight-line steering, gate routing for the defenders and
// the rule that ground monsters cannot pass an intact wall.
import {
  isInsideCastle, outwardOf, sideFacing, sidePoint, structureAt, tangentOf,
} from '../../shared/castle-layout.ts';
import { aroundCliffs, CLIFFS, outOfCliffs } from '../../shared/terrain-sides.ts';
import { GATE_HALF_WIDTH, WORLD_HALF, type Side } from '../../shared/game-constants.ts';
import { isAirborne } from './damage.ts';
import { ST, type Entity } from './sim-types.ts';
import type { World } from './world.ts';

/** Monsters with nobody to fight hurry across the open fields, so that a night does not open with a long wait. */
export const MARCH_FROM = 60;
const MARCH_SPEED = 1.8;
/** Troops under orders to go somewhere run. */
const ORDERED_SPEED = 1.4;

export function effectiveSpeed(e: Entity): number {
  if (e.statusTime[ST.stun] > 0 || e.statusTime[ST.root] > 0) return 0;
  const speed = e.marchUntil > 0 ? e.speed * ORDERED_SPEED : e.team === 1 && !e.target && Math.max(Math.abs(e.x), Math.abs(e.z)) > MARCH_FROM ? e.speed * MARCH_SPEED : e.speed;
  return (e.statusTime[ST.slow] > 0 ? speed * (1 - e.statusPower[ST.slow]) : speed) * e.pace;
}

const CLIFFS_FROM = CLIFFS[0].x1;

/** Moves toward a point, on foot around the cliffs of the gorge; returns true once within `stop` metres of it. */
export function stepToward(e: Entity, tx: number, tz: number, dt: number, stop = 0): boolean {
  if (Math.min(e.x, tx) < CLIFFS_FROM && !isAirborne(e)) {
    const [vx, vz] = aroundCliffs(e.x, e.z, tx, tz);
    if (vx !== tx || vz !== tz) { straight(e, vx, vz, dt, 0); return false; }
  }
  return straight(e, tx, tz, dt, stop);
}

function straight(e: Entity, tx: number, tz: number, dt: number, stop: number): boolean {
  const dx = tx - e.x, dz = tz - e.z;
  const d = Math.hypot(dx, dz);
  if (d <= stop + 0.02) return true;
  e.facing = Math.atan2(dx, dz);
  const speed = effectiveSpeed(e);
  if (speed <= 0) return false;
  const step = Math.min(d - stop, speed * dt);
  e.x += (dx / d) * step;
  e.z += (dz / d) * step;
  return d - step <= stop + 0.02;
}

/**
 * Ground defenders cross the wall line only through a gate. Returns the next
 * point to walk to on the way to (tx, tz).
 */
export function gateWaypoint(e: Entity, tx: number, tz: number, preferredSide: Side): [number, number] {
  const inside = isInsideCastle(e.x, e.z);
  if (inside === isInsideCastle(tx, tz)) return [tx, tz];
  const side = inside ? preferredSide : sideFacing(e.x, e.z);
  const inCorridor = Math.abs(tangentOf(side, e.x, e.z)) < GATE_HALF_WIDTH - 0.4 && Math.abs(outwardOf(side, e.x, e.z)) < 4.2;
  if (inside) return inCorridor ? sidePoint(side, 0, 3.5) : sidePoint(side, 0, -3.5);
  return inCorridor ? sidePoint(side, 0, -3.5) : sidePoint(side, 0, 3.5);
}

/** Undoes a move that would carry a ground monster through an intact wall or gate. */
export function blockAtWalls(world: World, e: Entity, prevX: number, prevZ: number): void {
  const wasInside = isInsideCastle(prevX, prevZ);
  const nowInside = isInsideCastle(e.x, e.z);
  if (wasInside === nowInside) return;
  const ox = nowInside ? prevX : e.x;
  const oz = nowInside ? prevZ : e.z;
  const side = sideFacing(ox, oz);
  const spot = structureAt(side, tangentOf(side, e.x, e.z));
  if (!world.isBreached(spot.id)) {
    e.x = prevX;
    e.z = prevZ;
  }
}

/** Pushes an entity apart from overlapping allies so crowds spread out. */
export function separate(world: World, e: Entity): void {
  let px = 0, pz = 0;
  const air = isAirborne(e);
  world.hash.forEachNear(e.x, e.z, e.radius + 1.6, (o, d2) => {
    if (o === e || o.team !== e.team || o.onWall || isAirborne(o) !== air) return;
    const min = e.radius + o.radius;
    if (d2 >= min * min) return;
    if (d2 < 1e-4) {
      px += world.rng() - 0.5;
      pz += world.rng() - 0.5;
      return;
    }
    const d = Math.sqrt(d2);
    const f = ((min - d) / d) * 0.35;
    px += (e.x - o.x) * f;
    pz += (e.z - o.z) * f;
  });
  e.x = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, e.x + px));
  e.z = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, e.z + pz));
  if (!air && e.x < CLIFFS_FROM) [e.x, e.z] = outOfCliffs(e.x, e.z);
}
