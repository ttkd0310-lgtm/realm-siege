// The troops on the wall: by day they stand spread all the way round, by night each runs
// along the top to where the monsters are. A squad whose player chose a side stays there.
// When a piece of wall falls, those on it drop into the courtyard until it stands again.
import { standsOnWall } from '../../shared/actor-catalog.ts';
import { isInsideCastle, outwardOf, sideFacing, sidePoint, structureAt, tangentOf } from '../../shared/castle-layout.ts';
import { CASTLE_HALF, type Side } from '../../shared/game-constants.ts';
import { frontOf } from '../../shared/house-place.ts';
import { effectiveSpeed } from './movement.ts';
import type { Building, Entity } from './sim-types.ts';
import type { World } from './world.ts';

const SPACING = 1.7;
const YARD_DEPTH = -4;
const USABLE = CASTLE_HALF - 2.5;
/** Metres left free either side of the middle. The camera looks north, so there the keep would hide them. */
const HIDDEN_BY_KEEP: Record<Side, number> = { 0: 7, 1: 0, 2: 0, 3: 0 };
/** The wall walk is a ring of four sides, measured clockwise from the north-west corner. */
const RING_HALF = CASTLE_HALF - 0.6;
const LEG = RING_HALF * 2, RING = LEG * 4;
const WALK_BOOST = 1.3, WALK_MIN = 5.5, RUN_MIN = 9;
const REVIEW_SECONDS = 1;
/** Monsters this close to the wall count for more than those still on their way. */
const NEAR = 30, NEAR_WEIGHT = 3;
/** The line only shifts once the crowd has moved this far, so nobody shuffles about. */
const SHIFT = 5;
const SIDES = [0, 1, 2, 3] as const;
/** Metres somebody would rather walk to fight on the side of their own house. */
const HOME_PULL = 30;
const atHome = (e: Entity, side: Side): boolean => !!e.home && frontOf(e.home.x, e.home.z).sides.includes(side);

/** What the watch knows: how hard each side is pressed, and where along it. */
export interface WallWatch { press: number[]; at: number[]; nextLook: number }
export const newWallWatch = (): WallWatch => ({ press: [0, 0, 0, 0], at: [0, 0, 0, 0], nextLook: 0 });

const clampTo = (v: number, limit: number): number => Math.max(-limit, Math.min(limit, v));

function ringOf(x: number, z: number): number {
  const side = sideFacing(x, z), t = clampTo(tangentOf(side, x, z), RING_HALF);
  return side * LEG + (side < 2 ? t : -t) + RING_HALF;
}

function ringPoint(s: number): { side: Side; t: number } {
  const w = ((s % RING) + RING) % RING, side = Math.min(3, Math.floor(w / LEG)) as Side, along = w - side * LEG - RING_HALF;
  return { side, t: side < 2 ? along : -along };
}

const standing = (world: World, side: Side, t: number): boolean => !world.isBreached(structureAt(side, t).id);
const onRing = (e: Entity): boolean => e.onWall && Math.abs(Math.max(Math.abs(e.x), Math.abs(e.z)) - RING_HALF) < 0.5;
const free = (world: World, side: Side, t: number): boolean =>
  Math.abs(t) <= USABLE && Math.abs(t) >= HIDDEN_BY_KEEP[side] && standing(world, side, t);

/** Room for n people on one side, closest to `middle` first; they squeeze up when it gets crowded. */
function placesOn(world: World, side: Side, n: number, middle: number, taken: readonly number[] = []): number[] {
  let found: number[] = [];
  for (let gap = SPACING; gap > 0.2 && found.length < n; gap /= 1.5) {
    found = [];
    const reach = Math.ceil((USABLE * 2) / gap);
    for (let k = 0; k <= reach && found.length < n; k++) {
      for (const t of k === 0 ? [middle] : [middle + k * gap, middle - k * gap]) if (found.length < n && free(world, side, t) && !taken.some(o => Math.abs(o - t) < gap * 0.9)) found.push(t);
    }
  }
  return found.sort((a, b) => a - b);
}

/** Gives the people of one side their places in the order they already stand, so nobody has to pass another. */
function lineUp(world: World, side: Side, people: Entity[], middle: number, taken: number[] = []): void {
  const places = placesOn(world, side, people.length, middle, taken);
  if (places.length === 0) return;
  taken.push(...places);
  const along = (e: Entity): number => (sideFacing(e.x, e.z) === side ? tangentOf(side, e.x, e.z)
    // Those coming from another side arrive round the nearer corner.
    : clampTo(tangentOf(side, e.x, e.z) * 10, CASTLE_HALF) + e.id * 1e-4);
  people.sort((a, b) => along(a) - along(b)).forEach((e, i) => {
    [e.postX, e.postZ] = sidePoint(side, places[Math.min(i, places.length - 1)], -0.6);
  });
}

/** Counts the horde by side. Returns false while there is nobody to look at. */
function look(world: World, watch: WallWatch): boolean {
  const press = [0, 0, 0, 0], sum = [0, 0, 0, 0];
  for (const e of world.entities) {
    if (!e.alive || e.team !== 1 || e.lair || e.def.behavior === 'prop') continue;
    const side = sideFacing(e.x, e.z);
    const near = outwardOf(side, e.x, e.z) < NEAR ? NEAR_WEIGHT : 1;
    const w = near * (1 + Math.min(6, e.maxHp / 600));
    press[side] += w;
    sum[side] += w * clampTo(tangentOf(side, e.x, e.z), USABLE);
  }
  if (!press.some(p => p > 0)) return false;
  for (const s of SIDES) {
    // The square root leaves a lightly pressed side its share instead of sending everybody to the worst one.
    watch.press[s] = Math.sqrt(press[s]);
    const at = press[s] > 0 ? sum[s] / press[s] : watch.at[s];
    if (Math.abs(at - watch.at[s]) > SHIFT) watch.at[s] = at;
  }
  return true;
}

/** Splits the free people over the pressed sides and moves only those who are too many where they are. */
function share(world: World, watch: WallWatch, people: readonly Entity[], held: readonly number[]): Entity[][] {
  const press = SIDES.map(s => (placesOn(world, s, 1, watch.at[s]).length > 0 ? watch.press[s] : 0));
  const total = press.reduce((a, b) => a + b, 0), out: Entity[][] = [[], [], [], []];
  for (const e of people) out[sideFacing(e.postX, e.postZ)].push(e);
  if (total === 0) return out;
  const all = people.length + SIDES.reduce<number>((a, s) => a + (press[s] > 0 ? held[s] : 0), 0);
  const want = SIDES.map(s => (press[s] > 0 ? Math.max(1, (all * press[s]) / total - held[s]) : 0));
  for (let moves = people.length; moves > 0; moves--) {
    const over = SIDES.map(s => out[s].length - want[s]);
    let from = -1 as Side | -1, to = -1 as Side | -1;
    for (const s of SIDES) {
      if (out[s].length > 0 && (from === -1 || over[s] > over[from])) from = s;
      if (press[s] > 0 && (to === -1 || over[s] < over[to])) to = s;
    }
    if (from === -1 || to === -1 || from === to) break;
    // A pressed side only lets people go once it is clearly the better off, or nobody would ever stand still.
    if (press[from] > 0 && over[from] - over[to] < (out[to].length === 0 ? 1.01 : 2.5)) break;
    const [cx, cz] = sidePoint(to, 0);
    // The nearest goes, but rather one who is at home over there than one who is at home here.
    const cost = (e: Entity): number => Math.hypot(e.x - cx, e.z - cz) + HOME_PULL * (Number(atHome(e, from)) - Number(atHome(e, to)));
    let best = 0;
    out[from].forEach((e, i) => { if (cost(e) < cost(out[from][best])) best = i; });
    out[to].push(...out[from].splice(best, 1));
  }
  for (const a of SIDES) for (const b of SIDES) {
    if (a >= b || press[a] <= 0 || press[b] <= 0) continue;
    // Two who each stand where the other is at home change places.
    for (;;) {
      const i = out[a].findIndex(e => atHome(e, b) && !atHome(e, a)), j = out[b].findIndex(e => atHome(e, a) && !atHome(e, b));
      if (i < 0 || j < 0) break;
      [out[a][i], out[b][j]] = [out[b][j], out[a][i]];
    }
  }
  return out;
}

/** Works out where everybody on the wall belongs. They walk there by themselves. */
function assign(world: World): void {
  const watch = world.wallWatch, held: Entity[][] = [[], [], [], []], loose: Entity[] = [], squads: Building[] = [];
  const taken: number[][] = [[], [], [], []], sent: number[] = [0, 0, 0, 0];
  for (const b of world.buildings) {
    if (!b.alive || !b.unit || !standsOnWall(b.unit)) continue;
    squads.push(b);
    const up = b.members.filter(m => m.onWall);
    if (b.pinned && b.rally) {
      // Sent to one stretch of wall: these take their places first, the others stand around them.
      lineUp(world, b.side, up, tangentOf(b.side, b.rally[0], b.rally[1]), taken[b.side]);
      sent[b.side] += up.length;
    } else (b.pinned ? held[b.side] : loose).push(...up);
  }
  if (world.phase === 'night') {
    // Until the first monsters show up, the sides named for tonight are the ones to stand on.
    if (!look(world, watch) && !watch.press.some(p => p > 0)) for (const s of world.attackSides) watch.press[s] = 1;
    const sides = share(world, watch, loose, held.map((h, s) => h.length + sent[s]));
    for (const s of SIDES) lineUp(world, s, [...held[s], ...sides[s]], watch.at[s], taken[s]);
  } else {
    watch.press.fill(0);
    watch.at.fill(0);
    for (const s of SIDES) lineUp(world, s, held[s], 0, taken[s]);
    spreadOut(world, loose);
  }
  for (const b of squads) {
    if (b.pinned || b.members.length === 0) continue;
    const count: number[] = [0, 0, 0, 0];
    for (const m of b.members) count[sideFacing(m.postX, m.postZ)]++;
    b.side = count.indexOf(Math.max(...count)) as Side;
  }
}

/** Even distances all the way round, squads mixed so every side gets some of each. */
function spreadOut(world: World, people: Entity[]): void {
  people.forEach((e, i) => {
    let s = ((i + 0.5) / people.length) * RING;
    for (let tries = 0; tries < RING && !free(world, ringPoint(s).side, ringPoint(s).t); tries++) s += 1;
    const { side, t } = ringPoint(s);
    [e.postX, e.postZ] = sidePoint(side, t, -0.6);
  });
}

/** Drops people off fallen pieces, brings them back up, and puts newcomers in their place. */
export function updateWall(world: World): void {
  const fresh: Entity[] = [];
  for (const b of world.buildings) {
    if (!b.alive || !b.unit || !standsOnWall(b.unit)) continue;
    for (const m of b.members) {
      if (m.onWall) {
        if (!onRing(m)) { m.postX = m.x; m.postZ = m.z; fresh.push(m); continue; }
        const side = sideFacing(m.x, m.z), t = tangentOf(side, m.x, m.z);
        if (!standing(world, side, t)) climbDown(world, m, side, t);
      } else {
        if (m.downUntil > world.time) continue;
        const side = sideFacing(m.postX, m.postZ), t = tangentOf(side, m.postX, m.postZ);
        if (!standing(world, side, t)) continue;
        m.onWall = true;
        m.range *= world.wallSight;
        m.target = null;
        [m.x, m.z] = [m.postX, m.postZ] = sidePoint(side, t, -0.6);
      }
    }
  }
  assign(world);
  for (const m of fresh) {
    const side = sideFacing(m.postX, m.postZ), t = tangentOf(side, m.postX, m.postZ);
    [m.x, m.z] = sidePoint(side, t, -0.6);
    if (!standing(world, side, t)) climbDown(world, m, side, t);
  }
}

function climbDown(world: World, m: Entity, side: Side, t: number): void {
  [m.x, m.z] = [m.postX, m.postZ] = sidePoint(side, t, YARD_DEPTH);
  m.onWall = false;
  m.range /= world.wallSight;
  m.target = null;
  world.emit(['s', 'boneDust', Math.round(m.x * 10) / 10, Math.round(m.z * 10) / 10, 2]);
}

/** Pulls somebody off the wall to a point below it. The post stays theirs, and they climb back after a while. */
export function dragDown(world: World, m: Entity, x: number, z: number, seconds: number): void {
  m.x = x;
  m.z = z;
  m.onWall = false;
  m.range /= world.wallSight;
  m.target = null;
  m.downUntil = world.time + seconds;
  world.emit(['s', 'boneDust', Math.round(x * 10) / 10, Math.round(z * 10) / 10, 2]);
  world.later(seconds + 0.05, () => { if (m.alive && !m.onWall) updateWall(world); });
}

/** Once a second at night the watch looks where the horde is. */
export function tickWall(world: World): void {
  if (world.phase !== 'night' || world.time < world.wallWatch.nextLook) return;
  world.wallWatch.nextLook = world.time + REVIEW_SECONDS;
  assign(world);
}

function wayClear(world: World, from: number, way: number): boolean {
  for (let d = 0; d < Math.abs(way); d += 2) {
    const { side, t } = ringPoint(from + Math.sign(way) * d);
    if (!standing(world, side, t)) return false;
  }
  return true;
}

/** One step along the wall top, the short way round unless a gap in the wall blocks it. */
export function walkWall(world: World, e: Entity, dt: number): void {
  const speed = effectiveSpeed(e);
  if (speed <= 0 || !onRing(e) || isInsideCastle(e.postX, e.postZ, 1.5)) return;
  const here = ringOf(e.x, e.z);
  let way = ((ringOf(e.postX, e.postZ) - here) % RING + RING * 1.5) % RING - RING / 2;
  if (Math.abs(way) < 0.1) { e.marchUntil = 0; return; }
  if (!wayClear(world, here, way)) {
    const other = way - Math.sign(way) * RING;
    if (wayClear(world, here, other)) way = other;
  }
  const next = ringPoint(here + Math.sign(way) * Math.min(Math.abs(way), Math.max(e.marchUntil > 0 ? RUN_MIN : WALK_MIN, speed * WALK_BOOST) * dt));
  if (!standing(world, next.side, next.t)) return;
  const [x, z] = sidePoint(next.side, next.t, -0.6);
  e.facing = Math.atan2(x - e.x, z - e.z);
  e.x = x;
  e.z = z;
}
