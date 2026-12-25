// Automatic behaviour of the defenders. Players choose where a squad is posted and
// whether melee squads hold inside or fight outside; see squad-orders.ts.
import { isInsideCastle, sideFacing } from '../../shared/castle-layout.ts';
import { standsOnWall } from '../../shared/actor-catalog.ts';
import { KEEP_RADIUS, type Side } from '../../shared/game-constants.ts';
import { HANDS_ON_SECONDS, OWN_SKILLS_SECONDS } from '../../shared/hero-growth.ts';
import { attackEntity, attackReady, canTarget, distance, isRanged } from './combat.ts';
import { driveHero } from './hero-control.ts';
import { gateWaypoint, separate, stepToward } from './movement.ts';
import { applyStatus } from './damage.ts';
import { lureOf } from './strike-beasts.ts';
import { tryAutoSkill } from './skill-casting.ts';
import { perkOf } from './stat-modifiers.ts';
import { ST, type Entity } from './sim-types.ts';
import { walkWall } from './wall-watch.ts';
import type { World } from './world.ts';

const SORTIE_LEASH = 30;
const FLYER_LEASH = 34;
const HOLD_SEARCH = 60;
const HERO_AURA_RADIUS = 10;
/** So long after the last order a hero goes to the defence of the castle by itself. */
const HERO_IDLE_SECONDS = 4;

function pickTarget(world: World, e: Entity): Entity | null {
  const lure = lureOf(e);
  if (lure && canTarget(e, lure) && distance(e, lure) <= e.range + lure.radius) return lure;
  if (e.onWall) return world.hash.nearest(e.x, e.z, e.range, o => canTarget(e, o));
  if (e.def.cls === 'hero') {
    const g = world.players[e.owner]?.growth;
    if (g?.focus && !canTarget(e, g.focus)) g.focus = null;
    // Steering away frees the hero to strike others until the chosen one is in reach again.
    if (g?.focus && (g.steerX === 0 && g.steerZ === 0 || distance(e, g.focus) <= e.range + g.focus.radius)) return g.focus;
    const reach = e.hasOrder && !g?.hunting || isRanged(e) ? e.range : Math.max(e.range, 12);
    const idle = !e.hasOrder && (!g || world.time > g.handsOnUntil + HERO_IDLE_SECONDS);
    // Left to itself, the hero saves the keep first, then looks for whatever else got into the castle.
    const saving = idle && world.time - world.keepHitAt < 3 ? world.hash.nearest(0, 0, KEEP_RADIUS + 12, o => canTarget(e, o)) : null;
    return saving ?? world.hash.nearest(e.x, e.z, reach, o => canTarget(e, o))
      ?? (idle && world.phase === 'night' ? world.hash.nearest(e.x, e.z, HOLD_SEARCH + 30, o => canTarget(e, o) && isInsideCastle(o.x, o.z, -0.5)) : null);
  }
  // Under orders to go somewhere: strike only what is in reach on the way.
  if (e.marchUntil > 0) return world.hash.nearest(e.x, e.z, e.range + 1, o => canTarget(e, o));
  // Shooters whose wall has fallen fight on in the courtyard, whatever the orders.
  const hold = e.home ? e.home.stance === 'hold' || standsOnWall(e.def) : false;
  if (e.flying) {
    const leash = hold ? e.range + 16 : FLYER_LEASH;
    return nearestToSelf(world, e, e.postX, e.postZ, leash, () => true);
  }
  if (hold) {
    // Behind the gate: fight whatever got into the courtyard, or anything in reach.
    return world.hash.nearest(e.x, e.z, HOLD_SEARCH, o =>
      canTarget(e, o) && (isInsideCastle(o.x, o.z, -0.5) || Math.hypot(o.x - e.x, o.z - e.z) <= e.range + 2.5));
  }
  // Graveyard guards stay at their own gate even when enemies break in elsewhere.
  if (world.players[e.owner]?.ghosts.includes(e)) return nearestToSelf(world, e, e.postX, e.postZ, 10, () => true);
  // Out on a sortie; if nothing is near the post, fall back to defend the courtyard.
  return nearestToSelf(world, e, e.postX, e.postZ, SORTIE_LEASH, () => true)
    ?? world.hash.nearest(e.x, e.z, HOLD_SEARCH + 30, o => canTarget(e, o) && isInsideCastle(o.x, o.z, -0.5));
}

/** Closest valid enemy to the unit among those within `leash` of its post. */
function nearestToSelf(world: World, e: Entity, px: number, pz: number, leash: number, accept: (o: Entity) => boolean): Entity | null {
  let best: Entity | null = null;
  let bestD = Infinity;
  world.hash.forEachNear(px, pz, leash, o => {
    if (!canTarget(e, o) || !accept(o)) return;
    const d = (o.x - e.x) ** 2 + (o.z - e.z) ** 2;
    if (d < bestD) { best = o; bestD = d; }
  });
  return best;
}

export function thinkPlayerUnit(world: World, e: Entity): void {
  if (e.hidden) { e.target = null; return; }
  e.target = pickTarget(world, e);
  tryAutoSkill(world, e);
  if (e.def.cls === 'hero') {
    const aura = perkOf(world.players, e, 'heroAura');
    if (aura > 0) world.hash.forEachNear(e.x, e.z, HERO_AURA_RADIUS, o => { if (o.team === 0 && o !== e) applyStatus(o, 'haste', 1.2, aura, e); });
  }
}

export function actPlayerUnit(world: World, e: Entity, dt: number): void {
  if (e.statusTime[ST.stun] > 0) return;
  let t = e.target;
  if (t && !canTarget(e, t)) t = e.target = null;

  if (e.marchUntil > 0 && e.marchUntil <= world.time) e.marchUntil = 0;
  if (e.onWall) {
    // Ordered elsewhere they run first and shoot once they are there.
    if (e.marchUntil > 0) { walkWall(world, e, dt); return; }
    if (t && attackReady(e) && distance(e, t) <= e.range + t.radius) attackEntity(world, e, t);
    // They shoot on the run, with a short stop for each shot.
    if (e.attackFlash <= 0) walkWall(world, e, dt);
    return;
  }

  const routeSide: Side = e.home?.side ?? sideFacing(e.x, e.z);
  const walk = (x: number, z: number, stop: number): boolean => {
    if (e.flying) return stepToward(e, x, z, dt, stop);
    const [wx, wz] = gateWaypoint(e, x, z, e.home ? routeSide : sideFacing(x, z));
    const direct = wx === x && wz === z;
    const arrived = stepToward(e, wx, wz, dt, direct ? stop : 0.3);
    return direct && arrived;
  };

  if (e.def.cls === 'hero') {
    const drive = driveHero(world, e, dt);
    if (drive === 'dash') return;
    const focus = world.players[e.owner]?.growth.focus;
    if (drive !== 'free' && !e.hasOrder && !(drive === 'hold' && focus && focus === t)) {
      // The player has the reins: strike whatever is in reach, but never wander off after it.
      if (t && attackReady(e) && distance(e, t) <= e.range + t.radius + e.radius * 0.5) attackEntity(world, e, t);
      return;
    }
  }

  if (e.def.cls === 'hero' && e.hasOrder) {
    const g = world.players[e.owner]?.growth;
    if (g) {
      g.handsOnUntil = world.time + HANDS_ON_SECONDS;
      g.ownSkillsUntil = world.time + OWN_SKILLS_SECONDS;
      if (g.hunting && t) {
        const reach = e.range + t.radius + e.radius * 0.5;
        if (distance(e, t) > reach) walk(t.x, t.z, reach * 0.9);
        else if (attackReady(e)) attackEntity(world, e, t);
        separate(world, e);
        return;
      }
    }
    if (walk(e.orderX, e.orderZ, 0.3)) e.hasOrder = false;
    if (t && attackReady(e) && distance(e, t) <= e.range + t.radius) attackEntity(world, e, t);
    separate(world, e);
    return;
  }

  if (e.marchUntil > 0) {
    if (t && attackReady(e) && distance(e, t) <= e.range + t.radius + e.radius * 0.5) attackEntity(world, e, t);
    if (walk(e.postX, e.postZ, 1.2)) e.marchUntil = 0;
    separate(world, e);
    return;
  }

  if (t) {
    const reach = e.range + t.radius + e.radius * 0.5;
    if (distance(e, t) <= reach) {
      if (attackReady(e)) attackEntity(world, e, t);
    } else {
      walk(t.x, t.z, reach * 0.9);
    }
  } else if (e.def.cls !== 'hero') {
    walk(e.postX, e.postZ, 0.4);
  }
  separate(world, e);
}
