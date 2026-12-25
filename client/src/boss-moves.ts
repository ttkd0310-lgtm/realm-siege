// Plays the poses of boss-poses.ts: follows each boss as it walks, strikes, arrives and falls.
// Works on the whole body, on top of the joints each model moves by itself.
import type { ActorDef } from '../../shared/actor-types.ts';
import { isBossKind } from '../../shared/actor-catalog.ts';
import type { StrikePose } from './attack-poses.ts';
import { ARRIVALS, ARRIVE_SECONDS, BLOWS, BROKEN, ease, EXIT_SECONDS, EXITS, GAITS, MOVES, OPEN, PLAIN_EXIT, REST, type BossBody, type Move, type Pose } from './boss-poses.ts';
import { clearThrows, dropThrows, throwAt, type Thrown } from './boss-throws.ts';
import { surfaceY } from './comic/terrain.ts';
import type { VfxManager } from './vfx-manager.ts';

export type { BossBody } from './boss-poses.ts';

/** Seconds from the end of the warning to the lowest point of a blow, and from its end back to rest. */
const HIT = 0.13, BACK = 0.55;
/** A boss first seen farther out than this has just arrived; nearer in, we joined late. */
const FRESH = 70;
const KEYS = Object.keys(REST) as Array<keyof Pose>;

interface Live {
  def: ActorDef; seen: number; x: number; y: number; z: number; facing: number; rank: number;
  stride: number; step: number; walking: number;
  /** Seconds since it came onto the field, up to ARRIVE_SECONDS. */
  arrived: number; landed: boolean;
  move: Move | null; name: string; age: number; wind: number; act: number; struck: boolean; far: number;
  /** Where the body was when this blow began, so that one flows into the next. */
  from: Required<Pose>; last: Required<Pose>;
  /** Further beats of the same blow, in seconds from now, and the rest it takes afterwards. */
  beats: number[]; rest: number;
}
/** What flies in which blow, how many of them, and how big. */
const THROWS: Record<string, readonly [kind: Thrown, count: number, size: number]> = { hurl: ['rock', 1, 1.7], uproot: ['tree', 1, 1.5], toss: ['imp', 3, 1.2], rain: ['spore', 1, 1.3] };
export interface Exit { id: number; def: ActorDef; x: number; y: number; z: number; facing: number; rank: number; age: number }

export const exits: Exit[] = [];
const live = new Map<number, Live>();
const body: BossBody = { ...REST, stride: 0 };
const mix: Required<Pose> = { ...REST };
let clock = 0;
/** Where steps, landings and falls are shown. Set by whoever plays the server's events. */
export const bossStage: { vfx: VfxManager | null; shake: (amount: number) => void } = { vfx: null, shake: () => {} };

function show(fx: string, x: number, z: number, radius: number, color: number, chips: number, shake: number): void {
  bossStage.vfx?.play(fx, x, z, radius);
  if (chips) bossStage.vfx?.burst(x, surfaceY(x, z), z, 3, color, chips);
  bossStage.shake(shake);
}

export function tickBosses(dt: number): void {
  clock += dt;
  for (const [id, l] of live) if (clock - l.seen > 1.5) live.delete(id);
  for (let i = exits.length - 1; i >= 0; i--) {
    const e = exits[i], before = e.age;
    e.age += dt;
    for (const b of (EXITS[e.def.id] ?? PLAIN_EXIT).beats) if (before < b.at && e.age >= b.at) show(b.fx, e.x, e.z, b.radius, b.color, b.chips, b.radius > 7 ? 0.9 : 0.35);
    if (e.age >= EXIT_SECONDS) exits.splice(i, 1);
  }
}

export function clearBosses(): void { live.clear(); exits.length = 0; clearThrows(); }

/** A boss begins one of its blows. A name nobody drew still gets a pose, so nothing new stands still. */
export function startMove(id: number, name: string, x: number, z: number, x2: number, z2: number, wind: number, act: number): void {
  const l = live.get(id);
  if (!l) return;
  if (name === 'broken') { dropThrows(id); l.beats.length = 0; l.rest = 0; }
  const thrown = THROWS[name], own = MOVES[l.def.id] ?? {}, move = own[name] ?? (name === 'broken' ? BROKEN : name === 'open' ? OPEN : Object.values(own)[0] ?? BROKEN);
  if (thrown) {
    const [kind, count, size] = thrown, flight = move.early || 0.8, hand = { x: l.x, y: l.y + l.def.scale * 2.4, z: l.z };
    for (let i = 0; i < count; i++) throwAt(id, kind, hand, x + (i - (count - 1) / 2) * 1.4, z, Math.max(0, wind - flight) + i * 0.07, flight - i * 0.07, size);
  }
  // Three quakes are announced at once: one body, three stamps.
  if (l.move && l.name === name && l.age < l.wind) { l.beats.push(wind - (move.early ?? 0)); return; }
  // It stays in the pose it landed in for a moment before it sags.
  if (name === 'open' && l.move && l.age < l.wind + HIT + l.act + 0.3) { l.rest = act; return; }
  begin(l, move, name, wind - (move.early ?? 0), act, Math.hypot(x2 - x, z2 - z));
}
function begin(l: Live, move: Move, name: string, wind: number, act: number, far: number): void {
  Object.assign(l.from, l.move ? l.last : REST);
  Object.assign(l, { move, name, wind: Math.max(0, wind), act, age: 0, struck: false, far });
}

/** The server says something huge fell here. True when it was a boss, which then makes its own exit. */
export function bossFell(x: number, z: number): boolean {
  let found = -1, near = 8;
  for (const [id, l] of live) {
    const d = Math.hypot(l.x - x, l.z - z);
    if (d < near) { near = d; found = id; }
  }
  const l = live.get(found);
  if (!l) return false;
  exits.push({ id: found, def: l.def, x: l.x, y: l.y, z: l.z, facing: l.facing, rank: l.rank, age: 0 });
  live.delete(found);
  return true;
}
export const isLeaving = (id: number): boolean => exits.some(e => e.id === id);

const reset = (): BossBody => Object.assign(body, REST, { stride: 0 });

export function exitBody(e: Exit): BossBody {
  const b = reset();
  (EXITS[e.def.id] ?? PLAIN_EXIT).pose(e.age, b);
  return b;
}

/** The pose of a move over time: gather, land in a blink, hold, come back. */
function follow(l: Live, b: BossBody): void {
  if (l.beats.length && l.age > l.wind + HIT + 0.2) {
    const left = l.beats.shift()! - l.age;
    l.beats = l.beats.map(at => at - l.age);
    begin(l, l.move!, l.name, left, l.act, l.far);
  } else if (l.rest > 0 && l.age > l.wind + HIT + l.act + 0.35) {
    begin(l, MOVES[l.def.id]?.open ?? OPEN, 'open', 0, Math.max(0.1, l.rest - 0.35), 0);
    l.rest = 0;
  }
  const m = l.move!, t = l.age - l.wind;
  if (t > HIT + l.act + BACK) { l.move = null; return; }
  const wound = ease(l.wind > 0 ? l.age / Math.min(l.wind, 1.1) : 1), hit = ease(t / HIT), back = ease((t - HIT - l.act) / BACK);
  for (const key of KEYS) {
    const rest = REST[key], up = m.up[key] ?? rest, down = m.down[key] ?? rest, top = l.wind > 0 ? up : l.from[key];
    mix[key] = t <= 0 ? l.from[key] + (up - l.from[key]) * wound : t <= HIT + l.act ? top + (down - top) * hit : down + (rest - down) * back;
  }
  Object.assign(l.last, mix);
  b.lift += mix.lift; b.pitch += mix.pitch; b.roll += mix.roll; b.yaw += mix.yaw;
  b.tall *= mix.tall; b.wide *= mix.wide;
  if (mix.weight > 0) { b.beat = mix.beat; b.weight = mix.weight; }
  if (t <= 0) m.hold?.(l.age, b);
  if (l.name === 'leap') {
    // Crouches through the warning, then one long arc to the mark while the server carries it there.
    const k = t <= 0 ? 0 : Math.min(1, t / Math.max(0.1, l.act)), up = k > 0 && k < 1;
    if (t <= 0) { b.tall *= 1 - 0.26 * wound; b.wide *= 1 + 0.08 * wound; }
    if (up) { b.tall = b.wide = 1; b.lift += Math.sin(k * Math.PI) * (3 + l.far * 0.14); b.pitch = (k - 0.4) * 0.9; }
    if (t <= 0 || up) { b.beat = -1; b.weight = Math.max(b.weight, wound); }
  }
  if (t > 0 && t < HIT + l.act) m.during?.(l.act > 0 ? Math.min(1, t / l.act) : 1, t, b);
}

/** The pose of a boss this frame, or null for anything else. The object is reused between calls. */
export function bossBody(id: number, def: ActorDef, x: number, y: number, z: number, facing: number, rank: number, moving: boolean, flying: boolean, blow: StrikePose | null, dt: number): BossBody | null {
  if (!isBossKind(def)) return null;
  let l = live.get(id);
  if (!l || l.def !== def) {
    const fresh = Math.max(Math.abs(x), Math.abs(z)) > FRESH;
    live.set(id, l = { def, seen: clock, x, y, z, facing, rank, stride: 0, step: 0, walking: 0, arrived: fresh ? 0 : ARRIVE_SECONDS, landed: !fresh, move: null, name: '', age: 0, wind: 0, act: 0, struck: false, far: 0, from: { ...REST }, last: { ...REST }, beats: [], rest: 0 });
  }
  const gait = GAITS[def.id], b = reset();
  // A jump across the field, such as a blink, is not a step.
  const went = Math.hypot(x - l.x, z - l.z);
  if (went < 3) l.stride += went / (gait?.step ?? 5) * Math.PI * 2;
  l.seen = clock; l.x = x; l.y = y; l.z = z; l.facing = facing; l.rank = rank;
  l.walking += ((moving || flying ? 1 : 0) - l.walking) * Math.min(1, dt * 6);
  b.stride = l.stride;
  if (gait) {
    gait.walk(l.stride, clock, flying, b);
    // The sway of the walk dies down as the boss comes to a stop.
    for (const key of KEYS) b[key] = REST[key] + (b[key] - REST[key]) * l.walking;
    const step = Math.floor(l.stride / Math.PI);
    if (step !== l.step) {
      l.step = step;
      if (gait.heavy && !flying && l.landed) { bossStage.vfx?.marks?.ground('puff', x, surfaceY(x, z), z, 2.6, 0xb59a72, 0.5); bossStage.shake(0.1); }
    }
  }
  if (blow) {
    const own = BLOWS[def.id];
    if (own) for (const key of KEYS) b[key] += (own[key] ?? 0) * blow.beat * blow.weight;
    b.beat = blow.beat; b.weight = blow.weight;
  }
  if (l.arrived < ARRIVE_SECONDS) {
    const a = ARRIVALS[def.id];
    l.arrived += dt;
    a?.pose(l.arrived, b);
    if (!l.landed && l.arrived >= (a?.at ?? 0)) { l.landed = true; if (a) show(a.fx, x, z, a.radius, a.color, 30, 1); }
  }
  if (l.move) {
    l.age += dt;
    if (!l.struck && l.age >= l.wind) { l.struck = true; if (l.move.fx) show(l.move.fx, x, z, 5, 0x8d8378, 14, 0.6); }
    follow(l, b);
  }
  return b;
}
