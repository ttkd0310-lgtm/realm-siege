// How each body carries itself: steps that match the ground it covers, a jolt when it is hurt,
// and the fall when it dies. The rules know none of this; they only move, wound and remove.
import type { ActorDef } from '../../shared/actor-types.ts';
import type { EntityTrack } from './game-state.ts';

export interface Carriage {
  /** Phase of the walk, in radians; it runs with the distance covered, so feet do not slide. */ step: number;
  /** Metres walked since the body appeared. */ walked: number;
  /** 0 standing to 1 walking. */ gait: number;
  /** 0 to 1, how hard a blow has just thrown it back. */ flinch: number;
}
interface Body extends Carriage { def: ActorDef; x: number; z: number; hp: number; hurtAt: number; force: number; seen: number; look: Look }

/** How a body was last drawn, kept so that it can fall from there. */
export interface Look { x: number; y: number; z: number; facing: number; scale: number; level: number; /** Height of the ground below. */ floor: number; foe: boolean; rank: number }

/** `topple` falls over, `crumble` drops in a heap, `fade` drifts up and thins out, `none` leaves with a bang of its own. */
type Ending = 'topple' | 'crumble' | 'fade' | 'none';
export interface Fallen { id: number; def: ActorDef; look: Look; age: number; ending: Ending; /** 1 onto its face, -1 onto its back. */ way: number; step: number }
/** Where a dead body is this instant. */
export interface FallPose { y: number; /** Nose up below 0, in radians. */ pitch: number; tall: number; wide: number; dim: number }

const STEP_RATE = 2.5, HURT_GAP = 0.28, JOLT = 0.05, SETTLE = 0.24;
const MOST_FALLEN = 140;
/** A jump longer than this between two frames is a move by the rules, not a step. */
const LONGEST_STEP = 1.5;

/** Engines and carvings do not bend; bodies carried by a mount or on four legs bend less. */
const STIFF = new Set(['fury_totem', 'ivory_stormengine', 'm_ladderprop', 'm_ram', 'm_stonethrower', 'm_phylactery']);
const SUPPLE: Record<string, number> = {
  holy_knight: 0.45, fury_wolfrider: 0.45, m_headless: 0.45, fury_wolf: 0.4, fury_alphawolf: 0.4, wild_greatbear: 0.35, m_spider: 0.3, m_spitter: 0.4, m_burrower: 0.3,
  m_leaper: 0.5, wild_flytrap: 0.6, ivory_golem: 0.45, ivory_stonegod: 0.5, ivory_elemental: 0.5, ivory_icegolem: 0.55, m_gargoyle: 0.5,
};
export const suppleness = (id: string): number => STIFF.has(id) ? 0 : SUPPLE[id] ?? 1;

const FADES = new Set(['m_wraith', 'm_banshee', 'm_lair_wraith', 'holy_guardian_spirit', 'fury_ancestor', 'ivory_shadowdragon', 'holy_seraph', 'm_lichking']);
const CRUMBLES = new Set(['m_skeleton', 'm_archer', 'm_ladderprop', 'm_phylactery', 'm_ram', 'm_stonethrower', 'fury_totem', 'ivory_stormengine', 'ivory_golem', 'ivory_elemental', 'ivory_stonegod', 'ivory_lavafiend', 'ivory_icegolem', 'ivory_thrall', 'wild_flytrap']);
const BURSTS = new Set(['m_bomber', 'm_bloater']);
const endingOf = (id: string): Ending => BURSTS.has(id) ? 'none' : FADES.has(id) ? 'fade' : CRUMBLES.has(id) ? 'crumble' : 'topple';

const bodies = new Map<number, Body>();
const fallen: Fallen[] = [];
const out: FallPose = { y: 0, pitch: 0, tall: 1, wide: 1, dim: 1 };
let clock = 0, frame = 0;

export function tickBodies(dt: number): void {
  clock += dt;
  frame++;
  for (const f of fallen) f.age += dt;
}

/** Call once per frame for every body, with its place already moved for this frame. */
export function carriage(t: EntityTrack, def: ActorDef, scale: number, moving: boolean, dt: number): Carriage {
  const { id, hp } = t.cur;
  let b = bodies.get(id);
  // Ids are used again, so another kind under the same id is a new body.
  if (!b || b.def !== def) bodies.set(id, b = { def, x: t.x, z: t.z, hp, hurtAt: -9, force: 0, step: id, walked: 0, gait: 0, flinch: 0, seen: frame, look: { x: t.x, y: 0, z: t.z, facing: 0, scale, level: 0, floor: 0, foe: false, rank: 0 } });
  const far = Math.hypot(t.x - b.x, t.z - b.z);
  if (moving && far < LONGEST_STEP) { b.walked += far; b.step += far * STEP_RATE * 1.5 / scale; }
  b.x = t.x; b.z = t.z;
  b.gait += ((moving ? 1 : 0) - b.gait) * Math.min(1, dt * 11);
  if (hp < b.hp - 2 && clock - b.hurtAt > HURT_GAP) { b.hurtAt = clock; b.force = Math.min(1, 0.45 + (b.hp - hp) / 90); }
  b.hp = hp;
  const since = clock - b.hurtAt;
  b.flinch = since < JOLT ? b.force * since / JOLT : since < JOLT + SETTLE ? b.force * (1 - (since - JOLT) / SETTLE) ** 2 : 0;
  b.seen = frame;
  return b;
}

export function remember(id: number, x: number, y: number, z: number, facing: number, scale: number, level: number, floor: number, foe: boolean, rank: number): void {
  const look = bodies.get(id)?.look;
  if (look) Object.assign(look, { x, y, z, facing, scale, level, floor, foe, rank });
}

/** Bodies that were there last frame and are not now. With `dying` they fall where they stood. */
export function collectFallen(dying: boolean, started: (f: Fallen) => void): void {
  for (const [id, b] of bodies) {
    if (b.seen === frame) continue;
    bodies.delete(id);
    const ending = endingOf(b.def.id);
    if (!dying || ending === 'none' || fallen.length >= MOST_FALLEN) continue;
    const f: Fallen = { id, def: b.def, look: b.look, age: 0, ending, way: (id * 7) % 10 < 3 ? 1 : -1, step: b.step };
    fallen.push(f);
    started(f);
  }
}

const part = (age: number, from: number, seconds: number): number => Math.max(0, Math.min(1, (age - from) / seconds));

/** Everyone still falling or lying. `draw` gets one pose object that is used again. */
export function eachFallen(draw: (f: Fallen, pose: FallPose) => void): void {
  for (let i = fallen.length - 1; i >= 0; i--) {
    const f = fallen[i], big = f.def.scale >= 2, s = f.look.scale, { floor } = f.look, high = Math.max(0, f.look.y - floor);
    // From a height it drops first; heavy bodies take longer to go down and stay longer.
    const drop = Math.sqrt(high / 14), fall = big ? 0.75 : 0.42, stay = big ? 1.3 : 0.7, sink = big ? 0.8 : 0.45;
    const air = floor + high * (1 - part(f.age, 0, Math.max(0.01, drop)) ** 2);
    if (f.ending === 'fade') {
      const k = part(f.age, 0, big ? 1 : 0.6);
      out.y = f.look.y + k * k * 1.1 * s; out.pitch = -0.25 * k; out.tall = 1 + k * 0.5; out.wide = (1 - k) ** 1.4; out.dim = 1 + k;
      if (k >= 1) { fallen.splice(i, 1); continue; }
    } else {
      const start = f.ending === 'topple' ? drop * 0.5 : drop, k = part(f.age, start, fall), gone = part(f.age, start + fall + stay, sink);
      if (gone >= 1) { fallen.splice(i, 1); continue; }
      // It tips slowly, then lands and rocks once.
      const down = k < 0.78 ? (k / 0.78) ** 2.2 : 1 - Math.sin((k - 0.78) / 0.22 * Math.PI) * 0.07;
      if (f.ending === 'topple') { out.pitch = f.way * down * (Math.PI / 2 - 0.06); out.tall = out.wide = 1; out.y = air + down * 0.2 * s - gone * 0.55 * s; }
      else { out.pitch = f.way * down * 0.18; out.tall = 1 - down * 0.82; out.wide = 1 + down * 0.24; out.y = air - gone * 0.4 * s; }
      out.dim = 1 - 0.42 * k;
    }
    draw(f, out);
  }
}
