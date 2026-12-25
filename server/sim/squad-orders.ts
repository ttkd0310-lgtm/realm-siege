// Orders the player gives one squad: go and stand there, come to this side, or mind yourself again.
import { CASTLE_HALF, SIDE_NAMES, type Side } from '../../shared/game-constants.ts';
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
/** Monsters farther out than this do not press a side yet. */
const PRESSING = 80;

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
  for (const b of world.buildings) if (b.tonightOnly) release(b);
}

/** Brings the squad that can best be spared to a side under attack, one for each press. */
export function callSquad(world: World, p: PlayerState, side: Side): string | null {
  const press = [0, 0, 0, 0];
  for (const e of world.entities) {
    if (e.alive && e.team === 1 && !e.lair && Math.max(Math.abs(e.x), Math.abs(e.z)) < PRESSING) press[sideFacing(e.x, e.z)]++;
  }
  const [gx, gz] = sidePoint(side, 0);
  const cost = (b: Building): number => press[b.side] * 10 + Math.hypot(b.members[0].x - gx, b.members[0].z - gz);
  const spare = world.buildings.filter(b => b.alive && b.owner === p.id && b.unit && b.members.length > 0 && b.side !== side
    // Those on the wall who mind themselves are already on their way to where they are needed.
    && (!onWall(b) || b.pinned));
  if (spare.length === 0) return `Không còn đội nào để gọi: các đội đã ở mặt ${SIDE_NAMES[side]} hoặc đang tự chạy tới.`;
  const b = spare.reduce((best, o) => (cost(o) < cost(best) ? o : best));
  if (!onWall(b)) b.stance = 'hold';
  hold(world, b, side, null);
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
