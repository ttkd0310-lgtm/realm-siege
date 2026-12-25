// The land in play. It is the same for both sides until somebody changes it: a trap that is sprung
// (plots.ts) or a boss. Numbers and places are in shared/terrain-sides.ts.
import { isBossKind } from '../../shared/actor-catalog.ts';
import { outwardOf, sideFacing, sidePoint, tangentOf } from '../../shared/castle-layout.ts';
import type { Side } from '../../shared/game-constants.ts';
import {
  BLAST_SHARE, BOSS_LAND_SHARE, BURN_SECONDS, DRUM_PACE, FALL_SHARE, FIRE_SHARE, freshTerrain, GORGE, HILL_OURS, inForest, inGorge, inPass, inWater, onBridge, onHill,
  ROCK_SHARE, RUBBLE_PACE, STREAM, WADE_PACE, WET_SECONDS,
} from '../../shared/terrain-sides.ts';
import { stagger } from './boss-moves.ts';
import { applyStatus, dealDamage, isAirborne } from './damage.ts';
import type { Entity } from './sim-types.ts';
import type { World } from './world.ts';

const LOOK_EVERY = 0.25;
/** The fire takes its share of a body's health in this time. */
const SCORCH_SECONDS = 5;
const ROLL_SECONDS = 1.2;

export function resetTerrain(world: World): void {
  world.terrain = freshTerrain();
  world.burning = 0;
}

/** A change of reach is always undone exactly. */
function setReach(e: Entity, k: number): void {
  if (e.reachK === k) return;
  e.range = (e.range / e.reachK) * k;
  e.reachK = k;
}

export function tickTerrain(world: World): void {
  if (world.phase !== 'night' || world.time < world.nextLook) return;
  world.nextLook = world.time + LOOK_EVERY;
  for (const e of world.entities) if (e.alive && !e.lair) lookAt(world, e);
  if (world.burning > 0) burn(world);
}

/** Marks one body with what the ground under it does. */
function lookAt(world: World, e: Entity): void {
  const side = sideFacing(e.x, e.z), out = outwardOf(side, e.x, e.z), t = tangentOf(side, e.x, e.z), { state } = world.terrain[side];
  e.pace = e.team === 1 && world.drumming && !isBossKind(e.def) ? DRUM_PACE : 1;
  if (out > 0 && state === 1 && !isAirborne(e)) {
    if (side === 1 && inWater(out, t)) { e.pace *= WADE_PACE; e.wetUntil = world.time + WET_SECONDS; }
    if (side === 3 && e.team === 1 && inGorge(out, t)) e.pace *= RUBBLE_PACE;
  }
  // Fists do not grow longer on a hill.
  if (e.def.range > 6) setReach(e, side === 2 && e.team === 0 && state === 1 ? HILL_OURS : 1);
}

/** Everyone of the horde on that piece of land is hurt by a share of what it can bear. */
function strikeLand(world: World, side: Side, within: (out: number, t: number) => boolean, share: number, knock = true): void {
  for (const e of [...world.entities]) {
    if (!e.alive || e.team !== 1 || e.lair || isAirborne(e) || sideFacing(e.x, e.z) !== side) continue;
    if (!within(outwardOf(side, e.x, e.z), tangentOf(side, e.x, e.z))) continue;
    const boss = isBossKind(e.def);
    if (knock) { if (boss) stagger(world, e); else applyStatus(e, 'stun', 2); }
    // Dealt past armour, so the share is what it says for every kind.
    const wound = e.maxHp * (boss ? BOSS_LAND_SHARE * (knock ? 1 : share / FIRE_SHARE) : share);
    dealDamage(world, e, wound / Math.max(0.1, 1 - e.physRes), 'phys', null, { ignoreBlock: true });
  }
}

/** Turns the land of one side on the horde for the rest of the night; `then` runs the moment it comes down. */
export function turnLand(world: World, side: Side, then: () => void): void {
  world.terrain[side].state = 1;
  world.emit(['e', side]);
  if (side === 0) world.burning = world.time + BURN_SECONDS;
  if (side === 1) strikeLand(world, 1, (out, t) => inWater(out, t) || onBridge(out, t), FALL_SHARE);
  if (side === 2) strikeLand(world, 2, onHill, BLAST_SHARE);
  if (side !== 3) { then(); return; }
  world.later(ROLL_SECONDS, () => { strikeLand(world, 3, inPass, ROCK_SHARE); then(); });
}

function burn(world: World): void {
  if (world.time >= world.burning) { world.burning = 0; return; }
  strikeLand(world, 0, inForest, FIRE_SHARE * (LOOK_EVERY / SCORCH_SECONDS), false);
}

/** Fire from any other source: a dragon that sets the wood alight does the castle a favour. */
export function setAlight(world: World): void {
  if (world.terrain[0].state !== 0) return;
  world.terrain[0].state = 1;
  world.burning = world.time + BURN_SECONDS;
  world.emit(['e', 0]);
}

/** The bridge while it stands, and the gorge, lead everyone on foot through one narrow way; null once past it. */
export function landRoute(world: World, e: Entity, side: Side, out: number, t: number): [number, number] | null {
  if (isAirborne(e) || world.frenzy || isBossKind(e.def)) return null;
  if (side === 1) return world.terrain[1].state === 0 && out > STREAM.out ? funnel(e, side, out, t, STREAM.out + STREAM.half, STREAM.bridge - 1) : null;
  if (side === 3) return out > GORGE.near ? funnel(e, side, out, t, GORGE.far, GORGE.pass - 1.5) : null;
  return null;
}

/** Into a narrow way: to its mouth first, then straight through. */
function funnel(e: Entity, side: Side, out: number, t: number, mouth: number, half: number): [number, number] {
  const lane = ((e.id % 9) / 4 - 1) * half;
  return out > mouth + 2 && Math.abs(t) > half ? sidePoint(side, lane, mouth + 1) : sidePoint(side, Math.max(-half, Math.min(half, t)), mouth - 20);
}
