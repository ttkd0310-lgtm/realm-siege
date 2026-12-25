// How a body gets between the ground and the wall: defenders fall when the piece of wall under
// them goes, climb back when it stands again, and spiders cling to the outside while they bite.
// Monsters that get over the wall climb, crawl or leap it, and winged ones come low in the yard.
// Cosmetic only; the rules move everyone in an instant.
import { surfaceY } from './comic/terrain.ts';
import { ACTORS, isBossKind } from '../../shared/actor-catalog.ts';
import type { ActorDef } from '../../shared/actor-types.ts';
import { packRank, rankScale } from '../../shared/ages.ts';
import { outwardOf, sideFacing, sidePoint, structureAt, tangentOf } from '../../shared/castle-layout.ts';
import { CASTLE_HALF, WALL_HEIGHT, type Side } from '../../shared/game-constants.ts';
import { FLAG_AIRBORNE, FLAG_ATTACKING, FLAG_ON_WALL, OWNER_NONE } from '../../shared/snapshot-codec.ts';
import type { EntityTrack } from './game-state.ts';

export interface Footing { y: number; facing: number; /** Nose up, in radians. */ pitch: number }
interface Step { def: number; up: boolean; x: number; z: number; fromX: number; fromZ: number; age: number; seconds: number; cling: number; bitten: number; seen: number }

const FALL = 0.62, CLIMB = 0.45, GRIP = 1.4;
/** Where a spider hangs: metres from the wall's middle line and above the ground. */
const HANG_OUT = 1.45, HANG_HIGH = WALL_HEIGHT * 0.55;
/** The yaw that looks at the wall from outside, for each side. */
const INWARD = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
const steps = new Map<number, Step>();
const out: Footing = { y: 0, facing: 0, pitch: 0 };
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Those who have just hit the courtyard; whoever draws the dust empties it. */
export const landings: Array<{ x: number; z: number }> = [];
/** Walkers given wings for the night, to be drawn with a pair; whoever draws them empties it. */
export const borne: Array<{ x: number; y: number; z: number; facing: number; scale: number; beat: number }> = [];
let clock = 0, swept = 0;

type Way = 'climb' | 'crawl' | 'leap';
interface Crossing {
  def: number; way: Way; side: Side; /** Where along the wall it began, and where it goes up. */ from: number; along: number;
  fromOut: number; fromY: number; rise: number; age: number; seen: number; landed: boolean; /** Where the rules have it, smoothed. */ x: number; z: number;
}
const crossings = new Map<number, Crossing>();
/** Ladders standing now, so that those who use one go up its rungs. */
const ladders = new Map<number, { side: Side; along: number; seen: number }>();
/** Metres from the wall's middle line going up, on top, and where the feet touch the yard. */
const UP_OUT = 1.45, TOP_OUT = 0.9, DOWN_OUT = -3;
/** The round towers take up this much of each end of a wall. */
const CORNER = 4.6;
const TOP = WALL_HEIGHT + 0.25, OVER = 0.28, LEAP = 0.75, CATCH_UP = 0.6;
/** How low the winged come over the courtyard: near enough to the ground to belong to the fight. */
const HOVER = 1.05;
/** A winged boss keeps higher, but low enough that it does not hang between the eye and the keep. */
const BOSS_HOVER = 3.4;
/** How far over the courtyard a place is: 0 at the wall and outside, 1 well inside. */
export const overYard = (x: number, z: number): number => smooth(part(CASTLE_HALF - Math.max(Math.abs(x), Math.abs(z)), 1.5, 7));
/** The height everyone flies at outside: clear of the wall and of those who stand on it. */
export const FLIGHT = WALL_HEIGHT + 2;
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const part = (age: number, from: number, seconds: number): number => Math.max(0, Math.min(1, (age - from) / seconds));

/** The rules move a monster over the wall in one step; this starts the way it is seen to take. */
function startCrossing(t: EntityTrack, def: ActorDef, standing: (id: number) => boolean): Crossing | null {
  const e = t.cur;
  if (Math.max(Math.abs(e.x), Math.abs(e.z)) >= CASTLE_HALF || Math.max(Math.abs(t.prevX), Math.abs(t.prevZ)) <= CASTLE_HALF) return null;
  const side = sideFacing(t.prevX, t.prevZ), from = tangentOf(side, t.prevX, t.prevZ), fromOut = outwardOf(side, t.prevX, t.prevZ), toOut = outwardOf(side, e.x, e.z);
  // A walk through a breach is slow, and a tunnel comes out far from the wall.
  if (fromOut > 5.5 || toOut < -6 || fromOut - toOut < 2.5 || !standing(structureAt(side, from).id)) return null;
  const way: Way = def.behavior === 'leaper' ? 'leap' : def.behavior === 'climber' ? 'crawl' : 'climb';
  let along = Math.max(CORNER - CASTLE_HALF, Math.min(CASTLE_HALF - CORNER, tangentOf(side, e.x, e.z)));
  if (way === 'climb') for (const l of ladders.values()) if (clock - l.seen < 0.5 && l.side === side && Math.abs(l.along - from) < 2.5) along = l.along;
  const fromY = Math.min(TOP, Math.max(0, t.y));
  const c: Crossing = { def: e.def, way, side, from, along, fromOut, fromY, rise: 0.3 + 0.7 * (1 - fromY / TOP), age: 0, seen: clock, landed: false, x: e.x, z: e.z };
  crossings.set(e.id, c);
  return c;
}

/** Up the outside, over the top and down into the yard, then after the place the rules have it. */
function cross(t: EntityTrack, c: Crossing, y: number, facing: number, dt: number): void {
  c.age += dt;
  c.seen = clock;
  c.x += (t.cur.x - c.x) * Math.min(1, dt * 12);
  c.z += (t.cur.z - c.z) * Math.min(1, dt * 12);
  let away: number, high: number, pitch: number, down: number;
  if (c.way === 'leap') {
    down = LEAP;
    const k = part(c.age, 0, LEAP);
    away = mix(c.fromOut, DOWN_OUT, k);
    high = c.fromY * (1 - k) + Math.sin(k * Math.PI) * (WALL_HEIGHT + 2.2);
    pitch = -Math.cos(k * Math.PI) * 0.6 * Math.sin(Math.min(1, k * 6, (1 - k) * 6) * Math.PI / 2);
  } else {
    const crawls = c.way === 'crawl', drop = crawls ? 0.55 : 0.36, topAt = c.rise + OVER;
    down = topAt + drop;
    const grip = smooth(part(c.age, 0, 0.18)), up = part(c.age, 0, c.rise), over = smooth(part(c.age, c.rise, OVER)), fall = part(c.age, topAt, drop);
    away = mix(mix(mix(c.fromOut, UP_OUT, grip), -(crawls ? UP_OUT : TOP_OUT), over), DOWN_OUT, crawls ? smooth(part(fall, 0.7, 0.3)) : fall);
    high = (mix(c.fromY, TOP, up) + Math.sin(over * Math.PI) * 0.35) * (crawls ? 1 - fall : 1 - fall * fall);
    // A spider goes nose first both ways; those on two legs lean into the wall, then jump down.
    pitch = crawls ? mix(-Math.PI / 2 * (c.fromY > 1 ? 1 : grip), Math.PI / 2, over) * (1 - smooth(part(fall, 0.75, 0.25)))
      : 0.22 * grip * (1 - over) - Math.sin(fall * Math.PI) * 0.2;
  }
  const late = smooth(part(c.age, down, CATCH_UP)), [px, pz] = sidePoint(c.side, mix(c.from, c.along, part(c.age, 0, 0.2)), away);
  if (!c.landed && c.age >= down) { c.landed = true; if (c.way !== 'crawl') landings.push({ x: px, z: pz }); }
  t.x = mix(px, c.x, late); t.z = mix(pz, c.z, late);
  let turn = (facing - INWARD[c.side]) % (Math.PI * 2);
  if (turn > Math.PI) turn -= Math.PI * 2; else if (turn < -Math.PI) turn += Math.PI * 2;
  out.facing = INWARD[c.side] + turn * smooth(part(c.age, down, 0.25));
  out.y = c.landed ? y : high;
  out.pitch = c.landed ? 0 : pitch;
  if (c.age >= down + CATCH_UP) crossings.delete(t.cur.id);
}

/** Moves the clock; once per frame, before anyone is placed. */
export function tickFooting(dt: number): void {
  clock += dt;
  if (clock - swept < 4) return;
  swept = clock;
  for (const [id, s] of steps) if (clock - s.seen > 1) steps.delete(id);
  for (const [id, c] of crossings) if (clock - c.seen > 1) crossings.delete(id);
  for (const [id, l] of ladders) if (clock - l.seen > 1) ladders.delete(id);
}

/**
 * Where the body really stands this frame. Moves `t.x` and `t.z` too while it falls or clings.
 * `climbs` marks a wall climber; `standing` tells whether a structure still stands.
 */
export function footing(t: EntityTrack, climbs: boolean, y: number, facing: number, dt: number, standing: (id: number) => boolean): Footing {
  out.y = y; out.facing = facing; out.pitch = 0;
  const e = t.cur, up = (e.flags & FLAG_ON_WALL) !== 0;
  if (e.owner === OWNER_NONE) {
    const def = ACTORS[e.def];
    if (e.flags & FLAG_AIRBORNE) {
      if (!def) return out;
      // High over the wall, low over the yard.
      const k = overYard(t.x, t.z);
      if (isBossKind(def)) { out.y = mix(y, BOSS_HOVER + y - FLIGHT, k); return out; }
      out.y = mix(y, HOVER + Math.sin(clock * 3 + e.id) * 0.1, k);
      if (!def.flying) borne.push({ x: t.x, y: out.y + surfaceY(t.x, t.z), z: t.z, facing, scale: def.scale * rankScale(def.cls, packRank(e.level, e.rank)), beat: clock * 11 + e.id });
      return out;
    }
    if (def?.id === 'm_ladderprop') {
      const side = sideFacing(e.x, e.z);
      ladders.set(e.id, { side, along: tangentOf(side, e.x, e.z), seen: clock });
      return out;
    }
    let c = crossings.get(e.id) ?? null;
    if (c && (c.def !== e.def || clock - c.seen > 0.6)) { crossings.delete(e.id); c = null; }
    if (def && (c ??= startCrossing(t, def, standing))) { steps.delete(e.id); cross(t, c, y, facing, dt); return out; }
  }
  let s = steps.get(e.id);
  // Most of the horde never needs any of this.
  if (!s && !up && !climbs) return out;
  if (!s || s.def !== e.def || clock - s.seen > 0.6) steps.set(e.id, s = { def: e.def, up, x: t.x, z: t.z, fromX: t.x, fromZ: t.z, age: 9, seconds: FALL, cling: 0, bitten: -9, seen: clock });
  s.seen = clock;
  if (s.up !== up) {
    s.up = up; s.fromX = s.x; s.fromZ = s.z;
    s.seconds = up ? CLIMB : FALL;
    // Not all at once. A long way off means it was moved, not dropped.
    s.age = Math.hypot(e.x - s.x, e.z - s.z) < 9 ? -(e.id % 5) * 0.05 : 9;
  }
  if (s.age < s.seconds) {
    s.age += dt;
    const k = Math.min(1, Math.max(0, s.age / s.seconds)), glide = up ? smooth(k) : k;
    t.x = s.fromX + (t.x - s.fromX) * glide;
    t.z = s.fromZ + (t.z - s.fromZ) * glide;
    out.y = up ? WALL_HEIGHT * smooth(k) + Math.sin(k * Math.PI) * 0.9 : WALL_HEIGHT * (1 - k * k) + Math.sin(k * Math.PI) * 0.7;
    // Thrown on the back, and upright again on landing.
    out.pitch = up ? 0 : -Math.sin(k * Math.PI) * 0.9;
    if (k >= 1 && !up) landings.push({ x: t.x, z: t.z });
  } else { s.x = t.x; s.z = t.z; }

  if (climbs) {
    const side = sideFacing(t.x, t.z), along = tangentOf(side, t.x, t.z), far = outwardOf(side, t.x, t.z);
    if (e.flags & FLAG_ATTACKING) s.bitten = clock;
    const holds = clock - s.bitten < GRIP && far > 0 && far < 5.5 && Math.abs(along) < CASTLE_HALF - 2 && standing(structureAt(side, along).id);
    s.cling = Math.max(0, Math.min(1, s.cling + (holds ? dt : -dt) / 0.3));
    if (s.cling > 0) {
      const k = smooth(s.cling), [x, z] = sidePoint(side, along, HANG_OUT);
      t.x += (x - t.x) * k; t.z += (z - t.z) * k;
      out.y += (HANG_HIGH - out.y) * k;
      let turn = (INWARD[side] - facing) % (Math.PI * 2);
      if (turn > Math.PI) turn -= Math.PI * 2; else if (turn < -Math.PI) turn += Math.PI * 2;
      out.facing = facing + turn * k;
      out.pitch = -Math.PI / 2 * k;
    }
  }
  return out;
}
