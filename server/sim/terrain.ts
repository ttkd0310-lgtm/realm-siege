// The land in play: what it does to everyone standing on it, how the horde uses it, and how a hero
// turns it. Numbers and places are in shared/terrain-sides.ts.
import { isBossKind } from '../../shared/actor-catalog.ts';
import { outwardOf, sideFacing, sidePoint, tangentOf } from '../../shared/castle-layout.ts';
import { SIDE_NAMES, TICK_SECONDS, type Side } from '../../shared/game-constants.ts';
import {
  BOSS_LAND_SHARE, BRIDGE_PACE, BURN_SECONDS, RUBBLE_PACE, canTurn, FALL_SHARE, FIRE_SHARE, FOREST, freshTerrain, GORGE, HILL, HILL_HORDE, HILL_LOST_SECONDS, HILL_OURS,
  inForest, inGorge, inPass, inWater, MARK_RADIUS, MARK_SECONDS, onBridge, onHill, ROCK_SHARE, STREAM, TERRAIN, WADE_PACE, WET_SECONDS, type TerrainDef,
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
  world.hillLost = 0;
  world.burning = 0;
}

/** Half a horde's archers would be useless without their usual reach, so a change of it is always undone exactly. */
function setReach(e: Entity, k: number): void {
  if (e.reachK === k) return;
  e.range = (e.range / e.reachK) * k;
  e.reachK = k;
}

export function tickTerrain(world: World): void {
  if (world.phase !== 'night') { if (world.terrain.some(t => t.progress > 0)) for (const t of world.terrain) t.progress = 0; return; }
  for (const def of TERRAIN) tickMark(world, def);
  if (world.time < world.nextLook) return;
  world.nextLook = world.time + LOOK_EVERY;
  let ours = 0, theirs = 0;
  for (const e of world.entities) {
    if (!e.alive || e.lair) continue;
    lookAt(world, e);
    if (isAirborne(e) || e.onWall || e.def.behavior === 'prop') continue;
    if (sideFacing(e.x, e.z) === 2 && onHill(outwardOf(2, e.x, e.z), e.x, HILL.top)) { if (e.team === 0) ours++; else theirs++; }
  }
  holdHill(world, ours, theirs);
  if (world.burning > 0) burn(world);
}

/** Marks one body with what the ground under it does. */
function lookAt(world: World, e: Entity): void {
  const side = sideFacing(e.x, e.z), out = outwardOf(side, e.x, e.z), t = tangentOf(side, e.x, e.z), land = world.terrain[side], air = isAirborne(e);
  e.pace = 1;
  e.hidden = false;
  e.covered = false;
  let reach = 1;
  if (out > 0 && !air) {
    // Whoever strikes from among the trees gives itself away until its next blow is due.
    if (side === 0 && e.team === 1 && land.state === 0 && inForest(out, t) && !isBossKind(e.def) && !world.frenzy && e.attackTimer <= 0) e.hidden = true;
    if (side === 1 && land.state !== 2) {
      if (land.state === 0 && onBridge(out, t)) { if (e.team === 1) e.pace = BRIDGE_PACE; }
      else if (inWater(out, t)) { e.pace = WADE_PACE; e.wetUntil = world.time + WET_SECONDS; }
    }
    if (side === 2 && e.team === 1 && land.holder !== 1 && onHill(out, t)) reach = HILL_HORDE;
    if (side === 3 && e.team === 1 && inGorge(out, t)) { if (land.state === 0) e.covered = true; else e.pace = RUBBLE_PACE; }
  }
  if (side === 2 && e.team === 0 && land.holder === 1) reach = HILL_OURS;
  // Fists do not grow longer on a hill.
  if (e.def.range > 6) setReach(e, reach);
}

function tickMark(world: World, def: TerrainDef): void {
  const land = world.terrain[def.side];
  if (!canTurn(def, land)) { land.progress = 0; return; }
  const who = world.players.find(p => p.hero?.alive && !isAirborne(p.hero) && Math.hypot(p.hero.x - def.mark[0], p.hero.z - def.mark[1]) <= MARK_RADIUS);
  // Being hit does not undo it, walking off does, bit by bit.
  land.progress = Math.max(0, Math.min(1, land.progress + (who ? 1 : -1) * (TICK_SECONDS / MARK_SECONDS)));
  if (land.progress < 1 || !who) return;
  land.progress = 0;
  turn(world, def, who.hero!);
  world.emit(['e', def.side]);
  world.emit(['a', `${who.name}: ${def.done}!`]);
}

function turn(world: World, def: TerrainDef, by: Entity): void {
  const land = world.terrain[def.side];
  if (def.kind === 'hill') { land.holder = 1; world.hillLost = 0; return; }
  land.state = 1;
  if (def.kind === 'forest') { world.burning = world.time + BURN_SECONDS; return; }
  if (def.kind === 'stream') { strikeLand(world, 1, onBridge, FALL_SHARE, by); return; }
  world.later(ROLL_SECONDS, () => strikeLand(world, 3, inPass, ROCK_SHARE, by));
}

/** Everyone of the horde on that piece of land is hurt by a share of what it can bear. */
function strikeLand(world: World, side: Side, within: (out: number, t: number) => boolean, share: number, by: Entity | null, knock = true): number {
  let hit = 0;
  for (const e of [...world.entities]) {
    if (!e.alive || e.team !== 1 || e.lair || isAirborne(e) || sideFacing(e.x, e.z) !== side) continue;
    if (!within(outwardOf(side, e.x, e.z), tangentOf(side, e.x, e.z))) continue;
    const boss = isBossKind(e.def);
    hit++;
    if (knock) { if (boss) stagger(world, e); else applyStatus(e, 'stun', 2); }
    // Dealt past armour, so the share is what it says for every kind.
    const wound = e.maxHp * (boss ? BOSS_LAND_SHARE * (knock ? 1 : share / FIRE_SHARE) : share);
    dealDamage(world, e, wound / Math.max(0.1, 1 - e.physRes), 'phys', by?.alive ? by : null, { ignoreBlock: true });
  }
  return hit;
}

function burn(world: World): void {
  if (world.time >= world.burning) { world.burning = 0; return; }
  strikeLand(world, 0, inForest, FIRE_SHARE * (LOOK_EVERY / SCORCH_SECONDS), null, false);
}

/** Fire from any other source: a dragon that sets the wood alight does the castle a favour. */
export function setAlight(world: World): void {
  if (world.terrain[0].state !== 0) return;
  world.terrain[0].state = 1;
  world.burning = world.time + BURN_SECONDS;
  world.emit(['e', 0]);
}

function holdHill(world: World, ours: number, theirs: number): void {
  const land = world.terrain[2];
  if (land.holder !== 1) { land.holder = theirs > 0 ? 2 : 0; return; }
  world.hillLost = theirs > 0 && ours === 0 ? world.hillLost + LOOK_EVERY : 0;
  if (world.hillLost < HILL_LOST_SECONDS) return;
  world.hillLost = 0;
  land.holder = 2;
  world.emit(['a', `Quái đã chiếm lại đồi mặt ${SIDE_NAMES[2]}!`]);
}

/** Where a monster out in the field heads first to make use of the land; null once it is past it. */
export function landRoute(world: World, e: Entity, side: Side, out: number, t: number): [number, number] | null {
  if (isAirborne(e) || world.frenzy || isBossKind(e.def)) return null;
  const land = world.terrain[side];
  switch (side) {
    case 0:
      return land.state === 0 && out > FOREST.far + 1 && Math.abs(t) > FOREST.half - 5 ? sidePoint(side, Math.sign(t) * (FOREST.half - 6), FOREST.far) : null;
    case 1:
      // A whole and open bridge draws everyone who is still on the far bank.
      return land.state === 0 && out > STREAM.out ? funnel(e, side, out, t, STREAM.out + STREAM.half, STREAM.bridge - 1) : null;
    case 2:
      return land.holder !== 1 && e.def.range > 6 && !onHill(out, t, HILL.top - 1) && out > HILL.out - 2 ? sidePoint(side, HILL.t + (e.id % 7) - 3, HILL.out) : null;
    default:
      return out > GORGE.near ? funnel(e, side, out, t, GORGE.far, GORGE.pass - 1.5) : null;
  }
}

/** Into a narrow way: to its mouth first, then straight through. */
function funnel(e: Entity, side: Side, out: number, t: number, mouth: number, half: number): [number, number] {
  const lane = ((e.id % 9) / 4 - 1) * half;
  return out > mouth + 2 && Math.abs(t) > half ? sidePoint(side, lane, mouth + 1) : sidePoint(side, Math.max(-half, Math.min(half, t)), mouth - 20);
}
