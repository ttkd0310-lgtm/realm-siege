// How every boss fights from the moment it arrives: a few blows of its own, each shown on the ground
// before it lands, and one moment in which it can be broken. What changes at 70% and 35% health is in
// boss-phases.ts; the same blows in words for the players are in shared/boss-guide.ts.
import { findActor } from '../../shared/actor-catalog.ts';
import type { DamageType, StatusId } from '../../shared/actor-types.ts';
import { inMark, type BossMove, type Mark } from '../../shared/boss-guide.ts';
import { isInsideCastle, outwardOf, sideFacing, sidePoint, STRUCTURE_SPOTS, tangentOf } from '../../shared/castle-layout.ts';
import { CASTLE_HALF, SIDE_NAMES, type Side } from '../../shared/game-constants.ts';
import { inForest } from '../../shared/terrain-sides.ts';
import { applyStatus, damageBuilding, damageStructure, dealDamage, heal, isAirborne, kill, round1 } from './damage.ts';
import { spawnAround } from './monster-tricks.ts';
import type { Entity } from './sim-types.ts';
import { squadSize } from './stat-modifiers.ts';
import { nearestHouse } from './strike-forces.ts';
import { setAlight } from './terrain.ts';
import type { World } from './world.ts';

/** Whose blows count towards breaking its stance. */
type By = 'any' | 'melee' | 'hero';
export interface BossState {
  nextAt: number;
  /** The last blow, so that none comes twice running. */
  last: string;
  busyUntil: number;
  openUntil: number;
  /** Goes up whenever a blow is broken off, so that what was planned for later knows. */
  turn: number;
  brace: number;
  by: By;
  braceUntil: number;
  /** How long it lies open once broken. */
  falls: number;
  /** Carries the boss along during a blow; true once it is there. */
  carry: ((dt: number) => boolean) | null;
}

/** A blow: tries to start, and returns how long until the next one may, or 0 when it makes no sense now. */
type Move = (world: World, e: Entity, st: BossState) => number;

const OPEN_BONUS = 0.5;
const FIRST_AFTER = 5;
const EGG_SECONDS = 8, EGGS_MOST = 8, BROOD = 3;
const ORBIT = 62, ORBIT_SPEED = 24, ORBIT_SECONDS = 6;

const newState = (world: World): BossState => ({ nextAt: world.time + FIRST_AFTER, last: '', busyUntil: 0, openUntil: 0, turn: 0, brace: 0, by: 'any', braceUntil: 0, falls: 5, carry: null });
const stateOf = (world: World, e: Entity): BossState => (e.boss ??= newState(world));

/** Runs a boss's own blows for one tick. True means that it does nothing else in the meantime. */
export function actBoss(world: World, e: Entity, dt: number): boolean {
  const kit = KITS[e.def.id];
  if (!kit) return false;
  const st = stateOf(world, e);
  if (e.def.id === 'm_hellwyrm' && sideFacing(e.x, e.z) === 0 && inForest(outwardOf(0, e.x, e.z), e.x)) setAlight(world);
  if (st.carry) { if (st.carry(dt)) st.carry = null; return true; }
  if (world.time < st.openUntil || world.time < st.busyUntil) return true;
  if (e.def.id === 'm_giantking' && st.brace <= 0 && world.time >= st.braceUntil) brace(world, e, 'melee', 0.05, 999, 5);
  if (world.frenzy || world.time < st.nextAt) return false;
  // In any order, but the last blow only comes again when no other fits. Drawn before sorting, so every Node sorts alike.
  const order = kit.map(blow => ({ blow, at: blow[0] === st.last ? 1 : world.rng() })).sort((a, b) => a.at - b.at);
  for (const { blow: [name, move] } of order) {
    const rest = move(world, e, st);
    if (rest <= 0) continue;
    st.last = name;
    st.nextAt = world.time + rest * (e.phase === 0 ? 1 : 0.8);
    return true;
  }
  st.nextAt = world.time + 1;
  return false;
}

const mark = (shape: Mark['shape'], x: number, z: number, x2: number, z2: number, size: number): Mark => ({ shape, x, z, x2, z2, size });
function show(world: World, e: Entity, move: BossMove, m: Mark, wind: number, act = 0): void {
  world.emit(['m', e.id, move, m.shape, round1(m.x), round1(m.z), round1(m.x2), round1(m.z2), Math.round(m.size * 100) / 100, round1(wind), round1(act)]);
}
const nowhere = (e: Entity): Mark => mark(4, e.x, e.z, e.x, e.z, 0);

/** Announces a blow and lands it after `wind` seconds unless the boss has been broken or slain by then. */
function blow(world: World, e: Entity, st: BossState, move: BossMove, m: Mark, wind: number, land: () => void, act = 0): void {
  show(world, e, move, m, wind, act);
  st.busyUntil = Math.max(st.busyUntil, world.time + wind + act);
  e.attackFlash = 0.5;
  if (m.x2 !== e.x || m.z2 !== e.z) e.facing = Math.atan2((m.shape === 0 ? m.x : m.x2) - e.x, (m.shape === 0 ? m.z : m.z2) - e.z);
  const turn = st.turn;
  world.later(wind, () => { if (e.alive && st.turn === turn) land(); });
}

interface Blow { amount: number; dtype?: DamageType; status?: StatusId; seconds?: number; power?: number; masonry?: number; fx: string; size: number }
/** Everything of ours under the mark. Those on the wall are only reached by what flies, but they are shaken all the same. */
function hit(world: World, e: Entity, m: Mark, b: Blow, seen?: Set<Entity>): number {
  let n = 0;
  for (const o of [...world.entities]) {
    if (!o.alive || o.team === e.team || seen?.has(o) || !inMark(m, o.x, o.z)) continue;
    seen?.add(o);
    n++;
    if (b.status) applyStatus(o, b.status, b.seconds ?? 1, b.power ?? 1, e);
    dealDamage(world, o, e.dmg * b.amount, b.dtype ?? 'phys', e);
  }
  if (b.masonry) {
    for (const s of STRUCTURE_SPOTS) if (inMark(m, s.x, s.z)) damageStructure(world, s.id, world.structures[s.id].maxHp * b.masonry, null, e.def.id);
  }
  const [x, z] = m.shape === 1 || m.shape === 2 ? [(m.x + m.x2) / 2, (m.z + m.z2) / 2] : [m.x, m.z];
  world.emit(['s', b.fx, round1(x), round1(z), b.size]);
  return n;
}

function brace(world: World, e: Entity, by: By, share: number, seconds: number, falls: number): void {
  const st = stateOf(world, e);
  st.brace = e.maxHp * share;
  st.by = by;
  st.braceUntil = world.time + seconds;
  st.falls = falls;
}

/** Called for every wound of a boss. */
export function onBossHurt(world: World, e: Entity, amount: number, source: Entity | null): void {
  const st = e.boss;
  if (!st || st.brace <= 0 || world.time > st.braceUntil) return;
  if (st.by === 'melee' && !(source && source.range <= 6)) return;
  if (st.by === 'hero' && source?.def.cls !== 'hero') return;
  st.brace -= amount;
  if (st.brace <= 0) stagger(world, e, st.falls);
}

/** Breaks whatever it is doing and leaves it helpless for a while. */
export function stagger(world: World, e: Entity, seconds = 5): void {
  if (!KITS[e.def.id]) { applyStatus(e, 'stun', seconds); return; }
  const st = stateOf(world, e);
  if (world.time < st.openUntil) return;
  st.turn++;
  st.carry = null;
  st.brace = 0;
  st.braceUntil = world.time + seconds + 10;
  world.emit(['m', e.id, 'broken', 4, round1(e.x), round1(e.z), round1(e.x), round1(e.z), 0, 0, seconds]);
  world.emit(['a', `${e.def.name} ${FALLS[e.def.id]} Đánh mau, nó đang hở!`]);
  if (e.flying) applyStatus(e, 'grounded', seconds);
  lieOpen(world, e, st, seconds);
}
const FALLS: Readonly<Record<string, string>> = {
  m_bonedragon: 'rơi cái bịch!', m_giantking: 'ngã sấp mặt!', m_lichking: 'bị cắt ngang câu thần chú!', m_broodqueen: 'lật ngửa bụng!',
  m_hellwyrm: 'sặc lửa!', m_pitlord: 'khuỵu gối!', m_abyssking: 'khựng lại!', m_sporeking: 'đứt rễ!',
};

function lieOpen(world: World, e: Entity, st: BossState, seconds: number): void {
  st.openUntil = world.time + seconds;
  st.busyUntil = 0;
  st.nextAt = Math.max(st.nextAt, world.time + seconds + 3);
  applyStatus(e, 'vuln', seconds, OPEN_BONUS);
}
/** Its own doing: a blade stuck in the ground, horns in the wall. */
function tire(world: World, e: Entity, st: BossState, seconds: number): void {
  show(world, e, 'open', nowhere(e), 0, seconds);
  lieOpen(world, e, st, seconds);
}

// ---- Whom and where ----
const heroNear = (world: World, e: Entity, reach: number): Entity | null => {
  let best: Entity | null = null, bestD = reach;
  for (const p of world.players) {
    if (!p.hero?.alive) continue;
    const d = Math.hypot(p.hero.x - e.x, p.hero.z - e.z);
    if (d < bestD) { best = p.hero; bestD = d; }
  }
  return best;
};
/** The one of ours with the most others round it. */
function thickest(world: World, e: Entity, reach: number, round: number, accept: (o: Entity) => boolean = () => true): Entity | null {
  let best: Entity | null = null, most = 0;
  world.hash.forEachNear(e.x, e.z, reach, o => {
    if (o.team === e.team || !o.alive || !accept(o)) return;
    const n = world.hash.countNear(o.x, o.z, round, q => q.team === 0);
    if (n > most) { best = o; most = n; }
  });
  return best;
}
const footNear = (world: World, e: Entity, reach: number): Entity | null => world.hash.nearest(e.x, e.z, reach, o => o.team !== e.team && !o.onWall);
/** A strip or fan of that length from the boss through a point. */
function towards(e: Entity, x: number, z: number, length: number): [number, number] {
  const d = Math.hypot(x - e.x, z - e.z) || 1;
  return [e.x + ((x - e.x) / d) * length, e.z + ((z - e.z) / d) * length];
}
function flyTo(e: Entity, x: number, z: number, speed: number, dt: number): boolean {
  const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz), step = speed * dt;
  if (d > 0.1) e.facing = Math.atan2(dx, dz);
  if (d <= step) { e.x = x; e.z = z; return true; }
  e.x += (dx / d) * step;
  e.z += (dz / d) * step;
  return false;
}
/** Somewhere in the yard that is clear of the wall and the keep. */
function yardSpot(world: World): [number, number] {
  const a = world.rng() * Math.PI * 2, d = 10 + world.rng() * 9;
  return [round1(Math.cos(a) * d), round1(Math.sin(a) * d)];
}
const attacked = (world: World, not?: Side): Side => {
  const pool = world.attackSides.filter(s => s !== not);
  return pool[Math.floor(world.rng() * pool.length)] ?? world.attackSides[0] ?? 0;
};

// ---- Cốt Long: out of reach on the wing, then down along a whole wall ----
const diveBomb: Move = (world, e, st) => {
  if (!isAirborne(e)) return 0;
  const side = attacked(world), way = world.rng() < 0.5 ? 1 : -1;
  const [x1, z1] = sidePoint(side, -34 * way, 2), [x2, z2] = sidePoint(side, 34 * way, 2);
  const until = world.time + ORBIT_SECONDS;
  show(world, e, 'circle', nowhere(e), 0, ORBIT_SECONDS);
  let stage = 0, diveAt = 0;
  const seen = new Set<Entity>(), path = mark(1, x1, z1, x2, z2, 9);
  st.carry = dt => {
    if (stage === 0) {
      const a = Math.atan2(e.x, e.z) + 0.35;
      flyTo(e, Math.sin(a) * ORBIT, Math.cos(a) * ORBIT, ORBIT_SPEED, dt);
      if (world.time < until) return false;
      stage = 1;
      diveAt = world.time + 2.4;
      show(world, e, 'dive', path, 2.4, 2);
      world.emit(['a', `Cốt Long sắp quét mặt ${SIDE_NAMES[side]}! Dồn bắn cho nó rơi!`]);
      brace(world, e, 'any', 0.03, 4.4, 6);
      return false;
    }
    if (stage === 1) {
      flyTo(e, x1, z1, 40, dt);
      if (world.time < diveAt) return false;
      e.x = x1; e.z = z1;
      stage = 2;
      return false;
    }
    const there = flyTo(e, x2, z2, 34, dt);
    // Only what it is passing at this moment.
    hitPassing(world, e, seen, 5, { amount: 0.8, dtype: 'magic', status: 'stun', seconds: 1.2 });
    if (!there) return false;
    st.brace = 0;
    for (const s of STRUCTURE_SPOTS) if (s.side === side) damageStructure(world, s.id, world.structures[s.id].maxHp * 0.12, null, e.def.id);
    return true;
  };
  return ORBIT_SECONDS + 14;
};
function hitPassing(world: World, e: Entity, seen: Set<Entity>, reach: number, b: Omit<Blow, 'fx' | 'size'>): void {
  world.hash.forEachNear(e.x, e.z, reach, o => {
    if (o.team === e.team || !o.alive || seen.has(o)) return;
    seen.add(o);
    if (b.status) applyStatus(o, b.status, b.seconds ?? 1, b.power ?? 1, e);
    dealDamage(world, o, e.dmg * b.amount, b.dtype ?? 'phys', e);
  });
}
const deathBreath: Move = (world, e, st) => fan(world, e, st, 'breath', 15, 0.5, 1.3, { amount: 1.2, dtype: 'magic', status: 'weak', seconds: 5, power: 0.3, fx: 'frostBreath', size: 6 }, 8, isAirborne(e));

/** Once it can no longer fly. */
const tail: Move = (world, e, st) => (isAirborne(e) ? 0 : swat(world, e, st));

function fan(world: World, e: Entity, st: BossState, move: BossMove, length: number, half: number, wind: number, b: Blow, rest: number, wall = false): number {
  const t = wall ? world.hash.nearest(e.x, e.z, length, o => o.team !== e.team) : footNear(world, e, length - 1);
  if (!t) return 0;
  const [x2, z2] = towards(e, t.x, t.z, length), m = mark(2, e.x, e.z, x2, z2, half);
  blow(world, e, st, move, m, wind, () => hit(world, e, m, b));
  return rest;
}

// ---- Vua Khổng Lồ ----
const swat: Move = (world, e, st) => fan(world, e, st, 'swat', 10, 1.1, 1.3, { amount: 1.1, status: 'stun', seconds: 1, fx: 'groundSlam', size: 6 }, 6);
const hurl: Move = (world, e, st) => {
  const side = sideFacing(e.x, e.z), woods = side === 0 && world.terrain[0].state === 0;
  const t = thickest(world, e, 46, 5, o => o.onWall) ?? heroNear(world, e, 40);
  if (!t) return 0;
  const m = mark(0, t.x, t.z, t.x, t.z, woods ? 7 : 5);
  blow(world, e, st, woods ? 'uproot' : 'hurl', m, 2, () => hit(world, e, m, { amount: 0.9, status: 'stun', seconds: 2.5, masonry: 0.15, fx: 'boulder', size: m.size }));
  return 8;
};
const TOSSED = 3;
const toss: Move = (world, e, st) => {
  if (isInsideCastle(e.x, e.z) || outwardOf(sideFacing(e.x, e.z), e.x, e.z) > 40) return 0;
  const small: Entity[] = [];
  world.hash.forEachNear(e.x, e.z, 13, o => { if (o !== e && o.team === e.team && small.length < TOSSED && o.def.behavior === 'normal' && o.def.hp < 1000 && !o.flying && !isInsideCastle(o.x, o.z)) small.push(o); });
  if (small.length === 0) return 0;
  const [x, z] = yardSpot(world), m = mark(0, x, z, x, z, 3.5);
  blow(world, e, st, 'toss', m, 1.8, () => {
    small.forEach((o, i) => {
      if (!o.alive) return;
      o.x = x + (i - 1) * 1.4;
      o.z = z;
      o.target = null;
      o.targetStructure = -1;
      o.trickUsed = true;
      applyStatus(o, 'stun', 0.8);
    });
    hit(world, e, m, { amount: 0.3, fx: 'boneDust', size: 3 });
    world.emit(['a', 'Vua Khổng Lồ ném lính qua tường. Có thằng còn vẫy tay!']);
  });
  return 9;
};

// ---- Vua Lich ----
const blink: Move = (world, e, st) => {
  if (isInsideCastle(e.x, e.z)) return 0;
  const from = sideFacing(e.x, e.z), side = attacked(world, from);
  // Its first steps bring it to the castle; after that it is never long in one place.
  // Before the gorge it has to stand in the pass itself.
  const [x, z] = sidePoint(side, (world.rng() - 0.5) * (side === 3 ? 8 : 36), 19 + world.rng() * 5);
  applyStatus(e, 'invuln', 1.2, 1, null);
  blow(world, e, st, 'blink', mark(4, e.x, e.z, x, z, 0), 1, () => {
    e.x = x;
    e.z = z;
    e.target = null;
    e.targetStructure = -1;
    world.emit(['s', 'frostNova', round1(x), round1(z), 4]);
    if (side !== from) world.emit(['a', `Vua Lich hiện ra ở mặt ${SIDE_NAMES[side]}!`]);
  });
  return 5;
};
const RAISE_MOST = 8;
const raise: Move = (world, e, st) => {
  if (outwardOf(sideFacing(e.x, e.z), e.x, e.z) > 40) return 0;
  let fallen = 0;
  for (const b of world.buildings) { const p = world.players[b.owner]; if (b.alive && b.unit && p) fallen += Math.max(0, squadSize(b.unit, b.mods) - b.members.length); }
  const n = Math.min(RAISE_MOST, 3 + fallen);
  brace(world, e, 'hero', 0.008, 4, 5);
  world.emit(['a', 'Vua Lich đang gọi hồn. Cho tướng ra đánh nó để cắt ngang!']);
  blow(world, e, st, 'raise', mark(0, e.x, e.z, e.x, e.z, 7), 4, () => {
    st.brace = 0;
    spawnAround(world, e, 'm_boneknight', n, 6);
    world.emit(['s', 'curse', round1(e.x), round1(e.z), 7]);
    world.emit(['a', fallen > 0 ? `${n} quân đã chết đứng dậy, theo Vua Lich quay về đòi lương!` : `Vua Lich gọi dậy ${n} kỵ sĩ xương!`]);
  });
  return 9;
};
const lance: Move = (world, e, st) => {
  const t = heroNear(world, e, 32) ?? thickest(world, e, 32, 4);
  if (!t) return 0;
  const [x2, z2] = towards(e, t.x, t.z, 34), m = mark(1, e.x, e.z, x2, z2, 4);
  blow(world, e, st, 'lance', m, 1.5, () => hit(world, e, m, { amount: 1, dtype: 'magic', status: 'stun', seconds: 1.8, fx: 'frostBreath', size: 6 }));
  return 6;
};
const nova: Move = (world, e, st) => {
  if (!footNear(world, e, 8)) return 0;
  const m = mark(0, e.x, e.z, e.x, e.z, 9);
  blow(world, e, st, 'nova', m, 1.4, () => hit(world, e, m, { amount: 1, dtype: 'magic', status: 'slow', seconds: 4, power: 0.5, fx: 'frostNova', size: 9 }));
  return 5;
};
const freeze: Move = (world, e, st) => {
  if (sideFacing(e.x, e.z) !== 1 || world.terrain[1].state !== 1) return 0;
  blow(world, e, st, 'freeze', nowhere(e), 1.5, () => {
    world.terrain[1].state = 2;
    world.emit(['e', 1]);
    world.emit(['a', 'Vua Lich đóng băng suối, bầy quái đi như trên đất!']);
  });
  return 5;
};

// ---- Nữ Hoàng Sâu ----
const tunnel: Move = (world, e, st) => {
  if (e.flying || (isInsideCastle(e.x, e.z) ? world.time < e.trickAt : outwardOf(sideFacing(e.x, e.z), e.x, e.z) > 34)) return 0;
  const [x, z] = yardSpot(world), under = 3;
  applyStatus(e, 'invuln', 1 + under, 1, null);
  show(world, e, 'burrow', nowhere(e), 1, under);
  st.busyUntil = world.time + 1 + under;
  e.trickAt = world.time + 26;
  const turn = st.turn, m = mark(0, x, z, x, z, 5.5);
  world.emit(['a', 'Nữ Hoàng Sâu đào hầm. Tránh vòng đỏ trong sân!']);
  world.later(1, () => { if (e.alive && st.turn === turn) show(world, e, 'erupt', m, under); });
  world.later(1 + under, () => {
    if (!e.alive || st.turn !== turn) return;
    e.x = x;
    e.z = z;
    e.target = null;
    e.targetStructure = -1;
    hit(world, e, m, { amount: 1, status: 'stun', seconds: 1, fx: 'groundSlam', size: 6 });
    tire(world, e, st, 4);
    st.nextAt = world.time + 4;
  });
  return 6;
};
const lay: Move = (world, e, st) => {
  if (!isInsideCastle(e.x, e.z)) return 0;
  return layEggs(world, e, st, 4) ? 9 : 0;
};
export function layEggs(world: World, e: Entity, st: BossState | null, count: number): boolean {
  const room = EGGS_MOST - world.entities.reduce((n, o) => n + Number(o.alive && o.def.id === 'm_egg'), 0), n = Math.min(count, room), def = findActor('m_egg');
  if (n <= 0 || !def) return false;
  const drop = (): void => {
    const inside = isInsideCastle(e.x, e.z);
    for (let i = 0; i < n && world.canSpawn(); i++) {
      const a = (i / n) * Math.PI * 2 + world.rng();
      let x = e.x + Math.sin(a) * 4.5, z = e.z + Math.cos(a) * 4.5;
      if (isInsideCastle(x, z) !== inside) { x = e.x; z = e.z; }
      const egg = world.spawn(def, -1, x, z, 1, null, world.monsterHp);
      world.later(EGG_SECONDS, () => {
        if (!egg.alive || egg.def !== def) return;
        spawnAround(world, egg, 'm_ghoul', BROOD, 1);
        kill(world, egg, null);
      });
    }
    world.emit(['s', 'poisonCloud', round1(e.x), round1(e.z), 5]);
    world.emit(['a', `Nữ Hoàng Sâu đẻ ${n} trứng, ${EGG_SECONDS} giây nữa nở. Đập trứng mau!`]);
  };
  if (st) blow(world, e, st, 'lay', nowhere(e), 1, drop); else drop();
  return true;
}

// ---- Bạo Long Hỏa Ngục ----
const RUN_UP = 13;
const ramWall: Move = (world, e, st) => {
  const side = sideFacing(e.x, e.z), out = outwardOf(side, e.x, e.z), t = tangentOf(side, e.x, e.z);
  if (isAirborne(e) || isInsideCastle(e.x, e.z) || out > 40 || Math.abs(t) > 27 || (side === 3 && out > 14 && Math.abs(t) > 4)) return 0;
  if (out < RUN_UP - 3) {
    // Too close to gather speed: it backs off first.
    const [bx, bz] = sidePoint(side, t, RUN_UP);
    st.carry = dt => {
      if (!flyTo(e, bx, bz, 9, dt)) return false;
      ramWall(world, e, st);
      return true;
    };
    return 14;
  }
  const [x2, z2] = sidePoint(side, t, 1 + e.radius), m = mark(1, e.x, e.z, x2, z2, 6), seen = new Set<Entity>();
  const speed = 24, act = Math.hypot(x2 - e.x, z2 - e.z) / speed;
  blow(world, e, st, 'charge', m, 2, () => {
    st.carry = dt => {
      const there = flyTo(e, x2, z2, speed, dt);
      hitPassing(world, e, seen, 4, { amount: 1.2, status: 'stun', seconds: 1 });
      if (!there) return false;
      const spot = STRUCTURE_SPOTS.filter(s => s.side === side).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
      const stood = !world.isBreached(spot.id);
      damageStructure(world, spot.id, world.structures[spot.id].maxHp * 0.35, null, e.def.id);
      world.emit(['s', 'groundSlam', round1(x2), round1(z2), 6]);
      if (stood) tire(world, e, st, 4);
      return true;
    };
  }, act);
  return 13;
};
const fireBreath: Move = (world, e, st) => fan(world, e, st, 'breath', 14, 0.55, 1.4, { amount: 1, dtype: 'magic', status: 'dot', seconds: 4, power: 30, fx: 'fireExplosion', size: 6 }, 7);
const torch: Move = (world, e, st) => {
  if (e.phase === 2 || outwardOf(sideFacing(e.x, e.z), e.x, e.z) > 36) return 0;
  const house = nearestHouse(world, e);
  if (!house) return 0;
  const m = mark(0, house.x, house.z, house.x, house.z, 4);
  brace(world, e, 'any', 0.025, 3, 4);
  blow(world, e, st, 'torch', m, 3, () => {
    st.brace = 0;
    world.emit(['s', 'fireExplosion', round1(house.x), round1(house.z), 5]);
    damageBuilding(world, house, house.maxHp * 0.5);
  });
  return 10;
};

// ---- Chúa Tể Vực Thẳm ----
const leap: Move = (world, e, st) => {
  const inside = isInsideCastle(e.x, e.z);
  const t = thickest(world, e, 38, 6, o => o.onWall || isInsideCastle(o.x, o.z) === inside);
  if (!t || Math.hypot(t.x - e.x, t.z - e.z) < 7) return 0;
  let { x, z } = t;
  // It cannot clear the wall: against those up there it comes down at its foot.
  if (!inside && Math.max(Math.abs(x), Math.abs(z)) < CASTLE_HALF + 3) { const s = sideFacing(x, z); [x, z] = sidePoint(s, tangentOf(s, x, z), 3); }
  if (!inside && sideFacing(x, z) !== sideFacing(e.x, e.z)) return 0;
  const m = mark(0, x, z, x, z, 7.5), act = 0.7;
  blow(world, e, st, 'leap', m, 1.8, () => {
    const speed = Math.hypot(x - e.x, z - e.z) / act;
    st.carry = dt => {
      if (!flyTo(e, x, z, speed, dt)) return false;
      hit(world, e, m, { amount: 1.1, status: 'stun', seconds: 1.5, masonry: 0.2, fx: 'groundSlam', size: 8 });
      tire(world, e, st, 3.5);
      return true;
    };
  }, act);
  return 14;
};
const quake: Move = (world, e, st) => {
  if (!footNear(world, e, 14)) return 0;
  const { x, z } = e;
  for (let i = 0; i < 3; i++) {
    const m = mark(3, x, z, x + i * 5, z, (i + 1) * 5), wind = 1.3 + i * 0.8;
    blow(world, e, st, 'quake', m, wind, () => hit(world, e, m, { amount: 0.8, status: 'stun', seconds: 0.8, fx: 'groundSlam', size: (i + 1) * 5 }));
  }
  return 9;
};
const rift: Move = (world, e, st) => {
  const t = heroNear(world, e, 28) ?? thickest(world, e, 28, 5);
  if (!t) return 0;
  const [x2, z2] = towards(e, t.x, t.z, 24), m = mark(1, e.x, e.z, x2, z2, 5);
  blow(world, e, st, 'rift', m, 1.7, () => { hit(world, e, m, { amount: 0.8, dtype: 'magic', status: 'dot', seconds: 3, power: 20, fx: 'fireExplosion', size: 6 }); spawnAround(world, e, 'm_imp', 4, 5); });
  return 9;
};

// ---- Đế Vương Vực Thẳm ----
const reapNow = (world: World, e: Entity, st: BossState): number => {
  const m = mark(3, e.x, e.z, e.x + 5, e.z, 14);
  brace(world, e, 'any', 0.025, 1.7, 4);
  blow(world, e, st, 'reap', m, 1.7, () => { st.brace = 0; hit(world, e, m, { amount: 1.2, dtype: 'magic', status: 'silence', seconds: 4, fx: 'curse', size: 13 }); });
  return 7;
};
const reap: Move = (world, e, st) => (footNear(world, e, 13) ? reapNow(world, e, st) : 0);
const pull: Move = (world, e, st) => {
  if (!footNear(world, e, 14)) return 0;
  const m = mark(0, e.x, e.z, e.x, e.z, 15), inside = isInsideCastle(e.x, e.z);
  blow(world, e, st, 'pull', m, 1.3, () => {
    world.hash.forEachNear(e.x, e.z, 15, o => {
      if (o.team === e.team || o.onWall || o.def.cls === 'giant' || isInsideCastle(o.x, o.z) !== inside || !inMark(m, o.x, o.z)) return;
      const d = Math.hypot(o.x - e.x, o.z - e.z);
      if (d <= 7) return;
      // To the edge of the safe middle, so one step decides about the scythe that follows.
      o.x = e.x + ((o.x - e.x) / d) * 6.5;
      o.z = e.z + ((o.z - e.z) / d) * 6.5;
    });
    world.emit(['s', 'curse', round1(e.x), round1(e.z), 12]);
    st.busyUntil = 0;
    reapNow(world, e, st);
  });
  return 11;
};
const shade: Move = (world, e, st) => {
  const inside = isInsideCastle(e.x, e.z), hero = heroNear(world, e, 34);
  if (!hero || isInsideCastle(hero.x, hero.z) !== inside) return 0;
  blow(world, e, st, 'shade', mark(4, e.x, e.z, hero.x, hero.z, 0), 0.8, () => {
    if (!hero.alive || isInsideCastle(hero.x, hero.z) !== inside) return;
    const x = hero.x - Math.sin(hero.facing) * 3, z = hero.z - Math.cos(hero.facing) * 3;
    if (isInsideCastle(x, z) === inside) { e.x = x; e.z = z; }
    const m = mark(0, e.x, e.z, e.x, e.z, 5.5);
    st.busyUntil = 0;
    blow(world, e, st, 'reap', m, 1, () => { if (hit(world, e, m, { amount: 1.2, dtype: 'magic', fx: 'curse', size: 6 }) === 0) tire(world, e, st, 3); });
  });
  return 9;
};

// ---- Chúa Rừng Bào Tử ----
const rain: Move = (world, e, st) => {
  const prey: Entity[] = [];
  world.hash.forEachNear(e.x, e.z, 32, o => { if (o.team !== e.team && o.alive) prey.push(o); });
  if (prey.length === 0) return 0;
  for (let i = 0; i < 5; i++) {
    const o = prey[Math.floor(world.rng() * prey.length)];
    const m = mark(0, o.x + (world.rng() - 0.5) * 4, o.z + (world.rng() - 0.5) * 4, 0, 0, 3.5);
    blow(world, e, st, 'rain', m, 1.5 + i * 0.35, () => hit(world, e, m, { amount: 0.6, dtype: 'magic', status: 'weak', seconds: 5, power: 0.35, fx: 'poisonCloud', size: 3.5 }));
  }
  return 9;
};
const snare: Move = (world, e, st) => {
  const hero = heroNear(world, e, 30);
  if (!hero) return 0;
  const m = mark(0, hero.x, hero.z, hero.x, hero.z, 2.6);
  blow(world, e, st, 'snare', m, 1, () => hit(world, e, m, { amount: 0.3, status: 'root', seconds: 3, fx: 'roots', size: 3 }));
  return 7;
};
const BLOOM_SECONDS = 5;
const bloom: Move = (world, e, st) => {
  if (e.hp > e.maxHp * 0.85) return 0;
  brace(world, e, 'any', 0.03, BLOOM_SECONDS, 4);
  const turn = st.turn;
  show(world, e, 'bloom', nowhere(e), 0, BLOOM_SECONDS);
  st.busyUntil = world.time + BLOOM_SECONDS;
  world.emit(['a', 'Chúa Rừng đang nở hoa hồi máu. Dồn đòn để ngắt nó!']);
  for (let i = 1; i <= BLOOM_SECONDS; i++) world.later(i, () => { if (e.alive && st.turn === turn) heal(e, e.maxHp * 0.012); });
  return 16;
};

const KITS: Readonly<Record<string, ReadonlyArray<readonly [string, Move]>>> = {
  m_bonedragon: [['dive', diveBomb], ['breath', deathBreath], ['tail', tail]],
  m_giantking: [['swat', swat], ['hurl', hurl], ['toss', toss]],
  m_lichking: [['blink', blink], ['raise', raise], ['lance', lance], ['nova', nova], ['freeze', freeze]],
  m_broodqueen: [['burrow', tunnel], ['lay', lay]],
  m_hellwyrm: [['charge', ramWall], ['breath', fireBreath], ['torch', torch]],
  m_pitlord: [['leap', leap], ['quake', quake], ['rift', rift]],
  m_abyssking: [['reap', reap], ['pull', pull], ['shade', shade]],
  m_sporeking: [['rain', rain], ['snare', snare], ['bloom', bloom]],
};
export const movesOf = (id: string): string[] => (KITS[id] ?? []).map(m => m[0]);
