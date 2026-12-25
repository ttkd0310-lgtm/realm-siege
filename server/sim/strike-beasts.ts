// Beasts that make the night harder the longer they are left alone: toadstools that take root and
// weaken the wall, crabs that drag shooters off it, moths that breed in the yard, drakes that grow on
// the fallen, and chests that make every archer forget the rest of the horde.
import { findActor } from '../../shared/actor-catalog.ts';
import { isInsideCastle, outwardOf, sideFacing } from '../../shared/castle-layout.ts';
import { isPerched, isRanged } from './combat.ts';
import { applyStatus, round1 } from './damage.ts';
import { notePrep } from './deeds.ts';
import { stepToward } from './movement.ts';
import { nearestHouse } from './strike-forces.ts';
import { ST, type Entity } from './sim-types.ts';
import { dragDown } from './wall-watch.ts';
import { plainSkills, type World } from './world.ts';

/** How far from the wall a toadstool takes root, how far its spores drift, and for how long it stays. */
const ROOT_OUT = 13, SPORE_REACH = 18, SPORE_WEAK = 0.45, ROOTED_SECONDS = 45, SPROUT_EVERY = 11, SPROUTS = 3;
const GRAB_OUT = 2.8, GRAB_REACH = 8, GRAB_EVERY = 6, DOWN_SECONDS = 10;
const BROOD_SECONDS = 4, BROOD = 4, SMOKE_SECONDS = 6;
/** How often a moth breeds before it turns on the troops itself. */
export const BROODS = 2;
const FEED_REACH = 15, FEED_TO_GROW = 3;
const LURE_REACH = 28, LURE_OUT = 24;
const CHILD_SECONDS = 60;
/** What a slain chest spills for every player. */
export const mimicGold = (night: number): number => 10 + 4 * night;

function child(world: World, e: Entity, id: string): void {
  const def = findActor(id);
  if (!def || !world.canSpawn()) return;
  const s = world.spawn(def, -1, e.x + (world.rng() - 0.5) * 3, e.z + (world.rng() - 0.5) * 3, 1, null, world.monsterHp);
  // A limited lifetime marks it as a summons, which pays nothing.
  s.lifetime = CHILD_SECONDS;
  s.dmg *= world.monsterDmg;
}

/** Runs the special part of a beast for one tick. True means it has nothing else to do this tick. */
export function actBeast(world: World, e: Entity, dt: number): boolean {
  switch (e.def.behavior) {
    case 'rooter': return actSpore(world, e);
    case 'grabber': grab(world, e); return false;
    case 'breeder': return actMoth(world, e, dt);
    default: return false;
  }
}

function actSpore(world: World, e: Entity): boolean {
  if (e.phase === 0) {
    if (world.frenzy || isInsideCastle(e.x, e.z) || outwardOf(sideFacing(e.x, e.z), e.x, e.z) > ROOT_OUT) return false;
    e.phase = 1;
    e.trickUntil = world.time + ROOTED_SECONDS;
    e.trickAt = world.time + SPROUT_EVERY;
    world.emit(['s', 'poisonCloud', round1(e.x), round1(e.z), 4]);
  }
  // Pulled out of the ground at last, it goes on like any other monster.
  if (e.phase === 2) return false;
  if (world.frenzy || world.time >= e.trickUntil) { e.phase = 2; return false; }
  if (world.preps.has('fungi')) notePrep(world, 'fungi', 1, e);
  else if (world.time >= e.trickAt && e.casts < SPROUTS) {
    e.casts++;
    e.trickAt = world.time + SPROUT_EVERY;
    child(world, e, 'm_sporeling');
  }
  return true;
}

/** Called from the think step, which is shorter than the statuses last. */
export function thinkBeast(world: World, e: Entity): void {
  if (e.def.behavior === 'rooter' && e.phase === 1 && !world.preps.has('fungi')) {
    world.hash.forEachNear(e.x, e.z, SPORE_REACH, o => { if (o.team !== e.team) applyStatus(o, 'weak', 1, SPORE_WEAK, e); });
  }
  if (e.def.behavior === 'lure' && outwardOf(sideFacing(e.x, e.z), e.x, e.z) < LURE_OUT) {
    if (world.preps.has('mimics')) notePrep(world, 'mimics', 1, e);
    else world.hash.forEachNear(e.x, e.z, LURE_REACH, o => { if (o.team !== e.team && isRanged(o) && o.def.cls !== 'hero') applyStatus(o, 'taunt', 1, 1, e); });
  }
}

function grab(world: World, e: Entity): void {
  if (world.time < e.trickAt || isInsideCastle(e.x, e.z)) return;
  if (outwardOf(sideFacing(e.x, e.z), e.x, e.z) > GRAB_OUT + e.radius) return;
  const prey = world.hash.nearest(e.x, e.z, GRAB_REACH, o => o.team !== e.team && isPerched(o));
  if (!prey) return;
  if (world.preps.has('crabs')) { notePrep(world, 'crabs', 1, e); return; }
  e.trickAt = world.time + GRAB_EVERY;
  e.attackFlash = 0.35;
  dragDown(world, prey, e.x, e.z, DOWN_SECONDS);
}

function actMoth(world: World, e: Entity, dt: number): boolean {
  if (e.casts >= BROODS || world.frenzy) { e.flying = true; return false; }
  if (e.phase === 0) {
    const house = nearestHouse(world, e);
    if (!house) return false;
    // Each settles on a side of its own, or the whole pack would sit on one spot.
    const a = e.id * 2.4, r = 1.5 + Math.max(house.w, house.d) / 2;
    if (!stepToward(e, house.x + Math.cos(a) * r, house.z + Math.sin(a) * r, dt, 0.4)) return true;
    e.phase = 1;
    e.flying = false;
    e.trickAt = world.time + BROOD_SECONDS;
    world.emit(['g', round1(e.x), round1(e.z), 2.5, BROOD_SECONDS]);
    if (world.preps.has('moths')) { applyStatus(e, 'stun', SMOKE_SECONDS); notePrep(world, 'moths', 1, e); }
    return true;
  }
  if (world.time < e.trickAt) return true;
  e.casts++;
  e.phase = 0;
  e.flying = true;
  if (world.preps.has('moths')) return true;
  for (let i = 0; i < BROOD; i++) child(world, e, 'm_mothling');
  world.emit(['s', 'curse', round1(e.x), round1(e.z), 3]);
  return true;
}

const GROWN: Readonly<Record<string, string>> = { m_drake: 'm_drake2', m_drake2: 'm_drake3', m_drake3: 'm_drake4' };

/** A monster has fallen: the nearest drake eats it. */
export function feedDrakes(world: World, fallen: Entity): void {
  // Summons and fellow beasts of the same litter are no food, so nothing breeds its own dinner.
  if (fallen.lifetime >= 0 || fallen.def.id in GROWN) return;
  const drake = world.hash.nearest(fallen.x, fallen.z, FEED_REACH, o => o.def.id in GROWN && o !== fallen);
  if (!drake) return;
  if (world.preps.has('drakes')) { notePrep(world, 'drakes', 1, drake); return; }
  drake.casts++;
  if (drake.casts < FEED_TO_GROW) return;
  drake.casts = 0;
  grow(world, drake);
}

function grow(world: World, e: Entity): void {
  const next = findActor(GROWN[e.def.id]);
  if (!next) return;
  const old = e.def, share = Math.min(1, e.hp / e.maxHp + 0.25);
  e.maxHp = Math.round((e.maxHp * next.hp) / old.hp);
  e.hp = Math.round(e.maxHp * share);
  e.dmg *= next.dmg / old.dmg;
  e.def = next;
  e.radius = 0.45 * next.scale;
  e.siege = next.siege;
  e.speed = next.speed;
  e.range = next.range;
  e.reachK = 1;
  e.interval = next.interval;
  e.flying = next.flying;
  e.skills = plainSkills(next);
  e.target = null;
  world.emit(['s', 'warCry', round1(e.x), round1(e.z), 3]);
  if (next.flying) world.emit(['a', 'Rồng đã mọc cánh, bay vào đốt nhà!']);
}

export function spillGold(world: World): void {
  const gold = mimicGold(world.night);
  for (const p of world.players) p.gold += gold;
  world.emit(['a', `Rương quỷ vỡ, mỗi người nhặt được ${gold} vàng.`]);
}

/** Whom a shooter under the spell of a chest must shoot at. */
export function lureOf(e: Entity): Entity | null {
  return e.statusTime[ST.taunt] > 0 && e.tauntBy?.alive && e.tauntBy.def.behavior === 'lure' ? e.tauntBy : null;
}
