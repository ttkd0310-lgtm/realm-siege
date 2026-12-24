// The horde: walk at the castle, break whatever blocks the way, pour through
// breaches and go for the keep. Whom it goes for is decided in monster-targets.ts.
import {
  isInsideCastle, outwardOf, sideFacing, sidePoint, STRUCTURE_SPOTS, STRUCTURES_PER_SIDE, tangentOf,
  type StructureSpot,
} from '../../shared/castle-layout.ts';
import { CASTLE_HALF, KEEP_RADIUS, type Side } from '../../shared/game-constants.ts';
import { attackEntity, attackObject, attackReady, canTarget, distance, isRanged } from './combat.ts';
import { pickBuilding, pickUnitTarget, pickWall, waitsForFront } from './monster-targets.ts';
import { damageBuilding, damageKeep, damageStructure, dealDamage, isAirborne, kill, round1 } from './damage.ts';
import { blockAtWalls, separate, stepToward } from './movement.ts';
import { tryAutoSkill } from './skill-casting.ts';
import { isBossKind } from '../../shared/actor-catalog.ts';
import { tickBoss } from './boss-phases.ts';
import { tickAuras, wallTrick } from './monster-tricks.ts';
import { actDenizen } from './wilds.ts';
import { ST, type Entity } from './sim-types.ts';
import type { World } from './world.ts';

const BREACH_SEARCH = 45;
/** Healers and cursers stop minding the front line this close to the wall. */
const WAIT_BEYOND = 6;
/** Shooters walk this close to a foe on the ground, where a melee hero notices them. */
const SHOOTER_CLOSE = 10;

export function thinkMonster(world: World, e: Entity): void {
  if (e.def.behavior === 'prop' || e.lair) return;
  tickAuras(world, e);
  if (isBossKind(e.def)) tickBoss(world, e);
  e.target = pickUnitTarget(world, e);
  e.targetBuilding = !e.target && !world.frenzy && !isBossKind(e.def) && isInsideCastle(e.x, e.z) && !isAirborne(e) ? pickBuilding(world, e) : null;
  if (e.target || e.targetBuilding) e.targetStructure = -1;
  tryAutoSkill(world, e);
}

/** Nearest destroyed wall or gate on a side, if any is close enough to walk to. */
function nearestBreach(world: World, side: Side, t: number): StructureSpot | null {
  let best: StructureSpot | null = null;
  let bestD = BREACH_SEARCH;
  const base = side * STRUCTURES_PER_SIDE;
  for (let i = 0; i < STRUCTURES_PER_SIDE; i++) {
    if (!world.isBreached(base + i)) continue;
    const spot = STRUCTURE_SPOTS[base + i];
    const d = Math.abs(spot.t - t);
    if (d < bestD) { best = spot; bestD = d; }
  }
  return best;
}

function explode(world: World, e: Entity): void {
  world.emit(['s', 'fireExplosion', round1(e.x), round1(e.z), 4]);
  world.hash.forEachNear(e.x, e.z, 4, o => { if (o.team !== e.team) dealDamage(world, o, 70, 'phys', e); });
  kill(world, e, null);
}

export function actMonster(world: World, e: Entity, dt: number): void {
  if (e.lair) { actDenizen(world, e, dt); return; }
  if (e.statusTime[ST.stun] > 0 || e.def.behavior === 'prop' || e.kneeling > world.time) return;
  const px = e.x, pz = e.z;
  const air = isAirborne(e);
  const bomber = e.def.behavior === 'bomber';
  let t = e.target;
  if (t && !canTarget(e, t)) t = e.target = null;

  // Bosses, and everything once the horde is in a frenzy, never stop for a
  // fight: they strike what is in reach and keep marching on the keep.
  const relentless = world.frenzy || isBossKind(e.def);
  if (t && relentless) {
    if (bomber && distance(e, t) <= 2.5) { explode(world, e); return; }
    if (attackReady(e) && distance(e, t) <= e.range + t.radius + e.radius * 0.5) attackEntity(world, e, t);
    t = null;
  }

  if (t) {
    const reach = e.range + t.radius + e.radius * 0.5;
    const d = distance(e, t);
    if (d <= reach) {
      if (bomber) { explode(world, e); return; }
      if (attackReady(e)) attackEntity(world, e, t);
      // Shooters keep closing in, so they end up inside the defenders' range
      // instead of trading shots from the edge of theirs forever.
      const close = t.onWall ? e.range * 0.7 : Math.min(e.range * 0.7, SHOOTER_CLOSE);
      if (isRanged(e) && d > close) stepToward(e, t.x, t.z, dt, close);
    } else {
      stepToward(e, t.x, t.z, dt, reach * 0.9);
    }
  } else if (e.targetBuilding?.alive) {
    const b = e.targetBuilding;
    const reach = e.range + Math.max(3, Math.min(b.w, b.d) / 2);
    if (Math.hypot(b.x - e.x, b.z - e.z) <= reach) {
      if (bomber) { damageBuilding(world, b, e.dmg); explode(world, e); return; }
      if (attackReady(e)) damageBuilding(world, b, attackObject(world, e, b.x, b.z));
    } else {
      stepToward(e, b.x, b.z, dt, reach * 0.9);
    }
  } else if (air || isInsideCastle(e.x, e.z)) {
    const reach = KEEP_RADIUS + e.range;
    if (Math.hypot(e.x, e.z) <= reach) {
      if (bomber) { damageKeep(world, e.dmg); explode(world, e); return; }
      // A boss already hits hard; its wall-breaking bonus does not apply to the keep,
      // so the defenders get a real last stand instead of losing in seconds.
      if (attackReady(e)) {
        const hit = attackObject(world, e, 0, 0);
        damageKeep(world, isBossKind(e.def) ? hit / e.siege : hit);
      }
    } else {
      stepToward(e, 0, 0, dt, reach * 0.9);
    }
  } else {
    if (advanceOnWall(world, e, dt, bomber) || !e.alive) return;
  }

  separate(world, e);
  if (!air) blockAtWalls(world, e, px, pz);
}

function advanceOnWall(world: World, e: Entity, dt: number, bomber: boolean): boolean {
  const side = sideFacing(e.x, e.z);
  const t = tangentOf(side, e.x, e.z);
  const out = outwardOf(side, e.x, e.z);
  if (out > WAIT_BEYOND && waitsForFront(world, e, side, dt)) return false;
  const breach = nearestBreach(world, side, t);
  if (breach) {
    const aligned = Math.abs(t - breach.t) <= breach.halfLength - 0.8;
    const [gx, gz] = aligned ? sidePoint(side, t, -4) : sidePoint(side, breach.t, 2.5);
    stepToward(e, gx, gz, dt, 0);
    return false;
  }
  // True means the monster has just crossed the wall by itself and must not be pushed back.
  const trick = wallTrick(world, e);
  if (trick === true) return true;
  if (trick) {
    const [tx, tz] = trick;
    if (e.def.behavior !== 'ram' || Math.hypot(tx - e.x, tz - e.z) > 0.8) { stepToward(e, tx, tz, dt, 0); return false; }
  }
  const limit = CASTLE_HALF - 0.6;
  const reach = isRanged(e) ? e.range - 2 : 1 + e.radius;
  // From far off it simply walks at the castle; close by it looks for the weakest piece.
  if (e.targetStructure < 0 || out < reach + 8) {
    const known = e.targetStructure;
    if (known < 0 || world.isBreached(known) || STRUCTURE_SPOTS[known].side !== side || e.thinkTimer <= dt) e.targetStructure = pickWall(world, e, side, Math.max(-limit, Math.min(limit, t))).id;
  }
  const spot = STRUCTURE_SPOTS[e.targetStructure];
  const edge = Math.max(0, spot.halfLength - 0.6);
  const wallT = Math.max(-limit, Math.min(limit, Math.max(spot.t - edge, Math.min(spot.t + edge, t))));
  if (out <= reach && Math.abs(t - wallT) < 1.5) {
    if (bomber) { damageStructure(world, spot.id, e.dmg, null); explode(world, e); return false; }
    if (attackReady(e)) {
      const [wx, wz] = sidePoint(side, wallT, 0);
      damageStructure(world, spot.id, attackObject(world, e, wx, wz), e);
    }
    return false;
  }
  const [gx, gz] = sidePoint(side, wallT, reach * 0.9);
  stepToward(e, gx, gz, dt, 0);
  return false;
}
