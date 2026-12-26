// Orders the player gives one squad: go and stand there, come to this side, or mind yourself again.
import { CASTLE_HALF, type Side } from '../../shared/game-constants.ts';
import { isInsideCastle, outwardOf, sideFacing, sidePoint, tangentOf } from '../../shared/castle-layout.ts';
import { standsOnWall } from '../../shared/actor-catalog.ts';
import type { SquadDoing } from '../../shared/protocol.ts';
import type { Building, PlayerState } from './sim-types.ts';
import { followAttack, updatePosts } from './squad-posts.ts';
import { modOf } from './stat-modifiers.ts';
import type { World } from './world.ts';

/** A squad inside keeps this far from the wall; one outside stands between these distances. */
const INSIDE_GAP = 5, OUT_MIN = 5, OUT_MAX = 24;
/** An ordered squad walks instead of fighting for at most this long. */
const MARCH_SECONDS = 20;
const ARRIVED = 3.5;

const NOT_YOURS = 'Không phải đội quân của bạn.';
const onWall = (b: Building): boolean => !!b.unit && standsOnWall(b.unit);
const squadOf = (world: World, p: PlayerState, id: number): Building | undefined =>
  world.buildings.find(b => b.alive && b.id === id && b.owner === p.id && !!b.unit);
const barred = (p: PlayerState): boolean => modOf(p.mods, 'bulwark', 'melee') > 0;

/** Sets everybody on the way: they strike what is in reach but do not stop for it. */
export function march(world: World, b: Building): void {
  for (const m of b.members) { m.marchUntil = world.time + MARCH_SECONDS; m.target = null; }
}

function hold(world: World, b: Building, side: Side, rally: [number, number] | null): void {
  b.side = side;
  b.rally = rally;
  b.pinned = true;
  b.tonightOnly = world.phase === 'night';
  updatePosts(world);
  march(world, b);
}

/** Sends a squad to the point the player pressed. */
export function postSquad(world: World, p: PlayerState, id: number, x: number, z: number): string | null {
  const b = squadOf(world, p, id);
  if (!b) return NOT_YOURS;
  const side = sideFacing(x, z);
  if (onWall(b)) {
    const limit = CASTLE_HALF - 2.5;
    hold(world, b, side, sidePoint(side, Math.max(-limit, Math.min(limit, tangentOf(side, x, z))), -0.6));
    return null;
  }
  const inside = isInsideCastle(x, z);
  if (!inside && barred(p)) return 'Đang theo Tử thủ, quân không xông ra được.';
  const max = CASTLE_HALF - INSIDE_GAP;
  const spot: [number, number] = inside
    ? [Math.max(-max, Math.min(max, x)), Math.max(-max, Math.min(max, z))]
    : sidePoint(side, Math.max(-CASTLE_HALF, Math.min(CASTLE_HALF, tangentOf(side, x, z))), Math.max(OUT_MIN, Math.min(OUT_MAX, outwardOf(side, x, z))));
  b.stance = inside ? 'hold' : 'sortie';
  hold(world, b, side, spot);
  return null;
}

/** Side buttons of the house panel; -1 hands the squad back to its own judgement. */
export function assignSquad(world: World, p: PlayerState, id: number, side: Side | -1): string | null {
  const b = squadOf(world, p, id);
  if (!b) return NOT_YOURS;
  if (side >= 0) { hold(world, b, side as Side, null); return null; }
  release(b);
  followAttack(world, b);
  updatePosts(world);
  march(world, b);
  return null;
}

function release(b: Building): void {
  // A squad sent out to a spot of its own comes home; one that was told to sally keeps its stance.
  if (b.rally && b.stance === 'sortie') b.stance = 'hold';
  b.rally = null;
  b.pinned = false;
  b.tonightOnly = false;
}

/** Dawn: what was ordered in the heat of the night is over, what was planned by day stays. */
export function endNightOrders(world: World): void {
  for (const p of world.players) p.horn = null;
  for (const b of world.buildings) if (b.tonightOnly) release(b);
}

/** Room between two squads called to the same point. */
const APART = 5;
const calledOf = (world: World, p: PlayerState): Building[] => world.buildings.filter(b => b.alive && b.owner === p.id && b.unit && !onWall(b));

/** The horn: every squad that is not a wall squad rushes to one point, side by side. */
export function blowHorn(world: World, p: PlayerState, x: number, z: number): string | null {
  const called = calledOf(world, p);
  if (called.length === 0) return 'Chưa có đội cận chiến hay thánh thú nào để gọi.';
  // A doctrine may forbid leaving the castle: then nobody moves, and what was planned by day stands.
  if (!isInsideCastle(x, z) && barred(p)) return 'Đang theo Tử thủ, quân không xông ra được.';
  const side = sideFacing(x, z), across = side === 0 || side === 2;
  called.forEach((b, i) => {
    const off = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * APART;
    if (!postSquad(world, p, b.id, x + (across ? off : 0), z + (across ? 0 : off))) b.tonightOnly = true;
  });
  p.horn = [x, z];
  return null;
}

/** The second call: all of them come home and mind themselves again. */
export function recall(world: World, p: PlayerState): string | null {
  p.horn = null;
  const called = calledOf(world, p);
  for (const b of called) { release(b); b.stance = 'hold'; followAttack(world, b); }
  updatePosts(world);
  for (const b of called) march(world, b);
  return null;
}

/** One word for what a squad is about, for the card of the squad. */
export function doingOf(world: World, b: Building): SquadDoing {
  if (b.members.length === 0) return 'dead';
  let away = 0, fighting = 0;
  for (const m of b.members) {
    if (m.target?.alive && Math.hypot(m.target.x - m.x, m.target.z - m.z) <= m.range + m.target.radius + m.radius + 1) fighting++;
    if (Math.hypot(m.postX - m.x, m.postZ - m.z) > ARRIVED) away++;
  }
  if (fighting > 0 && fighting >= b.members.length / 3) return 'fight';
  if (away > b.members.length / 2) return 'move';
  return b.stance === 'sortie' && !onWall(b) ? 'out' : 'guard';
}
