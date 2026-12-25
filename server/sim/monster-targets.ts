// Whom and what a monster goes for. The order is the same for all: whoever taunts it, fighters
// outside the walls, the wall, fighters in the courtyard, houses, and the keep last of all.
// A kind only differs in how far it lets itself be drawn away and in what prey it likes best.
import { isBossKind } from '../../shared/actor-catalog.ts';
import type { ActorDef } from '../../shared/actor-types.ts';
import {
  isInsideCastle, outwardOf, STRUCTURE_SPOTS, structureAt, STRUCTURES_PER_SIDE, type StructureSpot,
} from '../../shared/castle-layout.ts';
import type { Side } from '../../shared/game-constants.ts';
import { canTarget, distance, isRanged } from './combat.ts';
import { isAirborne } from './damage.ts';
import { BROODS } from './strike-beasts.ts';
import type { Building, Entity } from './sim-types.ts';
import type { World } from './world.ts';

/**
 * hunter: slips past the front to get at shooters and mages.
 * breaker: has business with the wall and only fights those who stand in its way.
 * support: heals, curses or summons from behind the others.
 */
type Role = 'fighter' | 'hunter' | 'breaker' | 'support';
const HUNTERS = new Set(['m_headless', 'm_gargoyle', 'm_leaper', 'm_wraith']);
const SUPPORT = new Set(['m_priest', 'm_warlock', 'm_necro', 'm_banshee', 'm_silencer']);

const FIELD_AGGRO = 9, YARD_AGGRO = 24, FLYER_AGGRO = 70, IN_THE_WAY = 3;
const BUILDING_AGGRO = 13;
/** A monster shot from afar goes after the shooter this far and this long. */
const GRUDGE_REACH = 20, GRUDGE_SECONDS = 3;
/** In metres of distance: what makes one target better than another. */
const KEEP_TARGET = 3, PER_CHASER = 1.2, SOFT_PREY = 8, WOUNDED = 3;
/** Monsters look this far along the wall for a piece that is already cracking. */
const CRACK_REACH = 13, CRACK_WORTH = 16, WALL_ROOM = 7;
const TALLY_SECONDS = 0.4;
/** Support waits for the front at most this long, so that a night never stalls. */
const PATIENCE = 12, PACK_REACH = 26;

export function roleOf(e: Entity): Role {
  const def: ActorDef = e.def;
  if (HUNTERS.has(def.id)) return 'hunter';
  if (SUPPORT.has(def.id)) return 'support';
  switch (def.behavior) {
    case 'ram': case 'bomber': case 'siege': case 'grabber': case 'lure': case 'rooter': return 'breaker';
    // At work they only turn on who comes right up to them.
    case 'crew': return e.plot !== null ? 'breaker' : 'fighter';
    // Until the ladder stands or the tunnel is dug there is a job to do.
    case 'ladder': case 'burrower': return e.trickUsed ? 'fighter' : 'breaker';
    default: return def.siege >= 4 && !isBossKind(def) ? 'breaker' : 'fighter';
  }
}

/** Counts who is after whom, now and then, so that the horde spreads out instead of piling on one. */
function tally(world: World): void {
  const t = world.tally;
  if (world.time - t.at < TALLY_SECONDS && world.time >= t.at) return;
  t.at = world.time;
  t.foes.clear();
  t.walls.clear();
  for (const e of world.entities) {
    if (!e.alive || e.team !== 1) continue;
    if (e.target?.alive) t.foes.set(e.target, (t.foes.get(e.target) ?? 0) + 1);
    else if (e.targetStructure >= 0) t.walls.set(e.targetStructure, (t.walls.get(e.targetStructure) ?? 0) + 1);
  }
}

/** The best target in reach; the lower the score the better. */
function best(world: World, e: Entity, reach: number, role: Role, accept: (o: Entity) => boolean): Entity | null {
  let pick: Entity | null = null, pickScore = Infinity;
  const melee = !isRanged(e);
  world.hash.forEachNear(e.x, e.z, reach, (o, d2) => {
    if (o.team === e.team || !canTarget(e, o) || !accept(o)) return;
    let score = Math.sqrt(d2) - WOUNDED * (1 - o.hp / o.maxHp);
    if (o === e.target) score -= KEEP_TARGET;
    else if (melee) score += PER_CHASER * Math.max(0, (world.tally.foes.get(o) ?? 0) - 2);
    if (role === 'hunter' && isRanged(o)) score -= SOFT_PREY;
    if (score < pickScore) { pick = o; pickScore = score; }
  });
  return pick;
}

export function pickUnitTarget(world: World, e: Entity): Entity | null {
  tally(world);
  const role = roleOf(e), inside = isInsideCastle(e.x, e.z), behavior = e.def.behavior;
  const sameSide = (o: Entity): boolean => !o.onWall && isInsideCastle(o.x, o.z) === inside;
  if (e.tauntBy?.alive && canTarget(e, e.tauntBy) && (isRanged(e) || isAirborne(e) || sameSide(e.tauntBy))) return e.tauntBy;

  if (behavior === 'burner' || behavior === 'thief' || (behavior === 'breeder' && e.casts < BROODS)) return null;
  if (isAirborne(e) && !isBossKind(e.def)) return best(world, e, FLYER_AGGRO, role, () => true);
  if (inside) {
    if (e.strike === 'moles') return best(world, e, IN_THE_WAY + e.radius, role, sameSide);
    // Those who came over the wall turn on the shooters up there; the rest fight who is in the yard.
    if (behavior === 'leaper' || behavior === 'climber') return best(world, e, YARD_AGGRO, role, o => o.onWall || sameSide(o));
    const reach = isRanged(e) ? Math.max(e.range + 3, YARD_AGGRO) : YARD_AGGRO;
    return best(world, e, reach, role, sameSide) ?? (isRanged(e) ? best(world, e, e.range + 3, role, o => o.onWall) : null);
  }

  if (role === 'breaker') return behavior === 'siege' ? null : best(world, e, IN_THE_WAY + e.radius, role, sameSide);
  const onField = best(world, e, isRanged(e) ? e.range + 3 : FIELD_AGGRO, role, sameSide) ?? grudge(world, e, sameSide);
  if (onField) return onField;
  if (behavior === 'climber') return best(world, e, 7, role, o => o.onWall);
  return isRanged(e) ? best(world, e, e.range + 3, role, o => o.onWall) : null;
}

/** Whoever has just hurt it, if it can walk there. */
function grudge(world: World, e: Entity, sameSide: (o: Entity) => boolean): Entity | null {
  const o = e.hurtBy;
  return o?.alive && world.time - e.hurtAt < GRUDGE_SECONDS && canTarget(e, o) && sameSide(o) && distance(e, o) < GRUDGE_REACH ? o : null;
}

export function pickBuilding(world: World, e: Entity): Building | null {
  let pick: Building | null = null;
  let pickD = BUILDING_AGGRO * BUILDING_AGGRO;
  for (const b of world.buildings) {
    if (!b.alive || b.slot >= 0 || b.razedOn === world.night) continue;
    const d = (b.x - e.x) ** 2 + (b.z - e.z) ** 2;
    if (d < pickD) { pick = b; pickD = d; }
  }
  return pick;
}

/** The piece of wall to strike: straight ahead, or one close by that is about to give way. */
export function pickWall(world: World, e: Entity, side: Side, t: number): StructureSpot {
  const ahead = structureAt(side, t);
  if (isBossKind(e.def)) return ahead;
  let pick = ahead, pickScore = Infinity;
  for (let i = 0; i < STRUCTURES_PER_SIDE; i++) {
    const spot = STRUCTURE_SPOTS[side * STRUCTURES_PER_SIDE + i], s = world.structures[spot.id];
    const away = Math.max(0, Math.abs(spot.t - t) - spot.halfLength);
    if (away > CRACK_REACH) continue;
    const mine = e.targetStructure === spot.id;
    if (spot !== ahead && !mine && (world.tally.walls.get(spot.id) ?? 0) >= WALL_ROOM) continue;
    const score = away + (s.hp / s.maxHp) * CRACK_WORTH - (mine ? KEEP_TARGET : 0);
    if (score < pickScore) { pick = spot; pickScore = score; }
  }
  return pick;
}

/** True while a healer or curser out in the field should let the front line get ahead. */
export function waitsForFront(world: World, e: Entity, side: Side, dt: number): boolean {
  if (e.waited > PATIENCE || !SUPPORT.has(e.def.id)) return false;
  const out = outwardOf(side, e.x, e.z);
  let ahead = 0, behind = 0;
  world.hash.forEachNear(e.x, e.z, PACK_REACH, o => {
    if (o.team !== e.team || o === e || isRanged(o) || o.speed <= 0) return;
    if (outwardOf(side, o.x, o.z) < out - 2) ahead++; else behind++;
  });
  if (ahead >= 2 || behind === 0) return false;
  e.waited += dt;
  return true;
}
