// What sets one monster kind apart from another besides its numbers: leaping, climbing,
// ladders, tunnels, auras, death effects, and the random traits of elites.
import { isInsideCastle, outwardOf, sideFacing, sidePoint, structureAt, tangentOf } from '../../shared/castle-layout.ts';
import { findActor } from '../../shared/actor-catalog.ts';
import { ELITE_HP, type EliteTrait } from '../../shared/wave-table.ts';
import { applyStatus, damageStructure, dealDamage, round1 } from './damage.ts';
import { notePrep } from './deeds.ts';
import { ST, type Climb, type Entity } from './sim-types.ts';
import { feedDrakes, spillGold } from './strike-beasts.ts';
import { drumsAwait, scald } from './strike-forces.ts';
import type { World } from './world.ts';

const HOP_INSIDE = -3;
const CLIMB_REACH = 14;
const CLIMB_EVERY = 0.45;
const LADDER_SECONDS = 30;
const BURROW_WARNING = 3;
const ACID_PULSES = 6;
const ACID_RADIUS = 5;
const SPAWN_LIFETIME = 60;
const ELITE_AURA_RADIUS = 9;

export const isElite = (e: Entity): boolean => e.traits.length > 0;
const has = (e: Entity, t: EliteTrait): boolean => e.traits.includes(t);

/** Turns a fresh monster into an elite. */
export function makeElite(world: World, e: Entity, traits: EliteTrait[], extraHp = 1): void {
  e.traits = traits;
  e.maxHp = Math.round(e.maxHp * ELITE_HP * extraHp);
  e.hp = e.maxHp;
  e.dmg *= 1.6;
  e.radius *= 1.45;
  if (has(e, 'plated')) e.block += 3 + world.night;
  if (has(e, 'warded')) e.magRes = Math.max(e.magRes, 0.6);
  if (has(e, 'stoneskin')) e.physRes = Math.max(e.physRes, 0.6);
}

/** Auras of kinds and elites; called from the think step, which is shorter than the statuses last. */
export function tickAuras(world: World, e: Entity): void {
  const aura = e.def.aura;
  if (aura) {
    const enemies = aura.to === 'enemies', hushed = enemies && aura.status === 'silence' && world.preps.has('hushers');
    world.hash.forEachNear(e.x, e.z, aura.radius, o => {
      if (hushed) { if (o.team !== e.team) notePrep(world, 'hushers', 1, e); return; }
      if ((o.team !== e.team) === enemies && o !== e) applyStatus(o, aura.status, aura.seconds, aura.power, e);
    });
  }
  if (e.traits.length === 0) return;
  const haste = has(e, 'chieftain'), guard = has(e, 'sheltering');
  if (haste || guard) {
    world.hash.forEachNear(e.x, e.z, ELITE_AURA_RADIUS, o => {
      if (o.team !== e.team || o === e) return;
      if (haste) applyStatus(o, 'haste', 1, 0.3, e);
      if (guard) applyStatus(o, 'guard', 1, 0.3, e);
    });
  }
  if (has(e, 'blazing')) {
    world.hash.forEachNear(e.x, e.z, 3, o => { if (o.team !== e.team && !o.onWall) applyStatus(o, 'dot', 2, 8 + 3 * world.night, e); });
  }
}

/** Puts a monster on the courtyard side of the wall it stands at. */
function hopWall(world: World, e: Entity): void {
  const side = sideFacing(e.x, e.z);
  [e.x, e.z] = sidePoint(side, Math.max(-27, Math.min(27, tangentOf(side, e.x, e.z))), HOP_INSIDE);
  e.trickUsed = true;
  world.emit(['s', 'boneDust', round1(e.x), round1(e.z), 2]);
  scald(world, e);
}

/** A ladder or a kneeling king that lets the horde over the wall. */
export function addClimb(world: World, prop: Entity, seconds: number): void {
  const side = sideFacing(prop.x, prop.z);
  world.climbs.push({ side, t: tangentOf(side, prop.x, prop.z), until: world.time + seconds, prop, nextAt: 0 });
}

function climbFor(world: World, e: Entity): Climb | null {
  if (world.climbs.length === 0) return null;
  world.climbs = world.climbs.filter(c => c.until > world.time && c.prop.alive);
  const side = sideFacing(e.x, e.z), t = tangentOf(side, e.x, e.z);
  return world.climbs.find(c => c.side === side && Math.abs(c.t - t) < CLIMB_REACH) ?? null;
}

/**
 * A special way past the wall for a monster outside it. Returns true when the monster
 * spent this tick on it, or a point to walk to instead of the nearest wall.
 */
export function wallTrick(world: World, e: Entity): true | [number, number] | null {
  const side = sideFacing(e.x, e.z);
  const t = tangentOf(side, e.x, e.z), out = outwardOf(side, e.x, e.z);
  switch (e.def.behavior) {
    case 'leaper': case 'thief':
      if (out > 3) return null;
      hopWall(world, e);
      return true;
    case 'climber':
      // Bites whoever stands above; with nobody there it climbs over.
      if (out > 2.4 || e.target?.alive) return null;
      hopWall(world, e);
      return true;
    case 'burrower':
      if (e.trickUsed || out > 26) return null;
      burrow(world, e);
      return true;
    case 'ladder': {
      if (e.trickUsed || out > 2.6) return null;
      const def = findActor('m_ladderprop');
      e.trickUsed = true;
      if (!def || !world.canSpawn()) return null;
      const [x, z] = sidePoint(side, t, 1.6);
      const prop = world.spawn(def, -1, x, z);
      prop.lifetime = LADDER_SECONDS;
      prop.facing = Math.atan2(-x, -z);
      addClimb(world, prop, LADDER_SECONDS);
      return true;
    }
    case 'ram':
      // The gate, unless something is already open.
      return out < 40 && !world.isBreached(structureAt(side, 0).id) ? sidePoint(side, 0, 1 + e.radius * 0.9) : null;
    case 'normal': {
      if (e.def.hp >= 1000) return null;
      const c = climbFor(world, e);
      if (!c) return null;
      if (Math.abs(c.t - t) < 1.6 && out < 3.4) {
        if (world.time < c.nextAt) return true;
        c.nextAt = world.time + CLIMB_EVERY;
        hopWall(world, e);
        return true;
      }
      return sidePoint(side, c.t, 1.4);
    }
    default: return null;
  }
}

/** Dives now and comes up in the courtyard, with the ground shaking there first. */
export function burrow(world: World, e: Entity): void {
  e.trickUsed = true;
  const a = world.rng() * Math.PI * 2, d = 11 + world.rng() * 8;
  let x = round1(Math.cos(a) * d), z = round1(Math.sin(a) * d);
  // Those sent for the houses come up right beside one.
  const houses = e.strike === 'moles' ? world.buildings.filter(b => b.alive && b.slot < 0) : [];
  const house = houses[Math.floor(world.rng() * houses.length)];
  if (house) { x = round1(house.x + Math.cos(a) * 4); z = round1(house.z + Math.sin(a) * 4); }
  applyStatus(e, 'invuln', BURROW_WARNING, 1, null);
  e.statusTime[ST.root] = BURROW_WARNING;
  world.emit(['s', 'boneDust', round1(e.x), round1(e.z), 3]);
  world.emit(['g', x, z, 3.5, BURROW_WARNING]);
  world.later(BURROW_WARNING, () => {
    if (!e.alive) return;
    e.x = x;
    e.z = z;
    world.emit(['s', 'groundSlam', x, z, 3.5]);
    world.hash.forEachNear(x, z, 3.5, o => { if (o.team !== e.team && !o.onWall) dealDamage(world, o, e.dmg, 'phys', e); });
    drumsAwait(world, e);
  });
}

/** Refuses the first death of an undying elite. */
export function cheatsDeath(world: World, e: Entity): boolean {
  if (!has(e, 'undying') || e.lifeUsed) return false;
  e.lifeUsed = true;
  e.hp = Math.round(e.maxHp * 0.5);
  world.emit(['s', 'curse', round1(e.x), round1(e.z), 4]);
  return true;
}

export function onMonsterDeath(world: World, e: Entity): void {
  feedDrakes(world, e);
  if (e.def.behavior === 'lure') spillGold(world);
  const d = e.def.onDeath;
  if (d?.spawn) spawnAround(world, e, d.spawn, d.count ?? 1);
  if (d?.acid) spillAcid(world, e, d.acid);
  if (d?.enrage) {
    const twin = world.hash.nearest(e.x, e.z, 30, o => o !== e && o.def.id === d.enrage && o.statusTime[ST.haste] <= 0);
    if (twin) {
      applyStatus(twin, 'haste', 20, 0.8, twin);
      applyStatus(twin, 'guard', 20, 0.3, twin);
      world.emit(['s', 'warCry', round1(twin.x), round1(twin.z), 4]);
    }
  }
  if (has(e, 'splitting')) {
    for (let i = 0; i < 2 && world.canSpawn(); i++) {
      const s = world.spawn(e.def, -1, e.x + i * 2 - 1, e.z, 1, null, (e.maxHp / e.def.hp) * 0.2);
      s.lifetime = SPAWN_LIFETIME * 2;
    }
  }
}

/** Extra monsters pay nothing: a limited lifetime marks them as summons. */
export function spawnAround(world: World, e: Entity, id: string, count: number, spread = 3): void {
  const def = findActor(id);
  if (!def) return;
  const inside = isInsideCastle(e.x, e.z);
  for (let i = 0; i < count && world.canSpawn(); i++) {
    let x = e.x + (world.rng() - 0.5) * spread * 2, z = e.z + (world.rng() - 0.5) * spread * 2;
    if (isInsideCastle(x, z) !== inside) { x = e.x; z = e.z; }
    const s = world.spawn(def, -1, x, z, 1, null, world.monsterHp);
    s.lifetime = SPAWN_LIFETIME;
  }
}

function spillAcid(world: World, e: Entity, amount: number): void {
  const x = e.x, z = e.z;
  const side = sideFacing(x, z);
  world.emit(['s', 'poisonCloud', round1(x), round1(z), ACID_RADIUS]);
  const nearWall = Math.abs(outwardOf(side, x, z)) < ACID_RADIUS;
  for (let i = 1; i <= ACID_PULSES; i++) {
    world.later(i, () => {
      if (nearWall) damageStructure(world, structureAt(side, tangentOf(side, x, z)).id, (amount * world.monsterDmg) / ACID_PULSES, null, e.def.id);
      world.hash.forEachNear(x, z, ACID_RADIUS, o => { if (o.team === 0 && !o.onWall) dealDamage(world, o, amount / 20, 'magic', null, { ignoreBlock: true }); });
    });
  }
}
