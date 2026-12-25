// Plots in play (what they are: shared/plots.ts). By day a hero may tear one up, a squad may lie in wait
// or a trap may be laid. By night a gang comes to finish the work; if it does, the harm is done.
import { findActor, isBossKind, standsOnWall } from '../../shared/actor-catalog.ts';
import { gateIdOf, GATE_SLOT, outwardOf, sideFacing, sidePoint, STRUCTURES_PER_SIDE, tangentOf } from '../../shared/castle-layout.ts';
import { CASTLE_HALF, SIDE_NAMES, SPAWN_RADIUS, TICK_SECONDS, type Side } from '../../shared/game-constants.ts';
import type { Stance } from '../../shared/protocol.ts';
import {
  FIRST_PLOT_NIGHT, FOIL_SECONDS, gangSize, PLOT_RADIUS, plotBounty, plotDef, PLOTS, plotSpot, trapCost, workSeconds, type PlotId, type PlotStage, type PlotView,
} from '../../shared/plots.ts';
import { extraTrouble, isBossNight, waveFor } from '../../shared/wave-table.ts';
import { addClimb } from './monster-tricks.ts';
import { applyStatus, damageBuilding, damageStructure, isAirborne, kill, round1 } from './damage.ts';
import { during, NO_DEED } from './deeds.ts';
import { stepToward } from './movement.ts';
import { logGold } from './night-report.ts';
import type { Building, Entity, PlayerState } from './sim-types.ts';
import { march } from './squad-orders.ts';
import { updatePosts } from './squad-posts.ts';
import { modOf } from './stat-modifiers.ts';
import { turnLand } from './terrain.ts';
import type { World } from './world.ts';

interface Orders { side: Side; rally: [number, number] | null; stance: Stance; pinned: boolean; tonightOnly: boolean }
export interface Plot {
  id: PlotId;
  side: Side;
  stage: PlotStage;
  progress: number;
  /** The players know which one it is. */
  seen: boolean;
  /** Who paid for the trap and how much, until it is sprung or found. */
  trap: { by: number; cost: number } | null;
  /** The squad that lies in wait, the spot it was given, and what it was about before. */
  ambush: { house: number; lie: [number, number]; before: Orders; sprung: boolean } | null;
  hero: number;
  /** World time at which the gang sets out. */
  at: number;
  crew: Entity[];
  size: number;
  /** How many are at work at this moment. */
  there: number;
  warned: boolean;
  work: Entity | null;
  /** When what they built next does its harm. */
  nextAt: number;
}

const FIRST_GANG = 8, NEXT_GANG = 0.35;
const CREW_TOUGH = 1.6, AT_WORK = 1.6, TRAP_REACH = 10;
const STUNNED = 3.5, OPEN_SECONDS = 10, OPEN = 0.6, SPRING_REACH = 7;
const WARNING = 3, ALMOST = 0.7;
const TOWER_PACE = 3;
const SPORE_WEAK = 0.4, SPORE_LOSS = 0.03, SPORE_FLOOR = 0.1, SPORE_ROT = 0.03, SPORE_DEPTH = 5;
const FLOOD_WALLS = 0.75, FLOOD_LOSS = 0.6, FLOOD_WIDE = 16, FLOOD_DEPTH = 18, FLOOD_STUN = 4, FLOOD_CRABS = 1;
/** The first gangs are apprentices: until this night they sweep away one house instead of two and break half as much wall. */
const MASTERS = 5;
/** How much of its full strength the lasting harm has reached by this night. */
const bite = (night: number): number => Math.min(1, 0.3 + 0.175 * (night - FIRST_PLOT_NIGHT));
/** What the tower unloads behind the wall, how many at a time and how often. */
const TOWER_CARGO = 'm_ogre', TOWER_LOAD = 3, TOWER_EVERY = 8, TOWER_TOUGH = 1.8;
const POISON_EVERY = 2, POISON_LOSS = 0.06, POISON_FLOOR = 0.15, POISON_WEAK = 0.25;
const SHELL_EVERY = 5, SHELL_FLIGHT = 2, SHELL_SHARE = 0.4;
const DRUM_HASTE = 0.8;
const HATCH_EVERY = 8, HATCH = 5, HATCH_TOUGH = 3, BROOD_SECONDS = 60, BROOD_ALONE = 6;

const fresh = (id: PlotId, seen: boolean): Plot => ({
  id, side: plotDef(id).side, stage: 'trace', progress: 0, seen, trap: null, ambush: null, hero: 0, at: Infinity, crew: [], size: 0, there: 0, warned: false, work: null, nextAt: 0,
});

/** Morning. The same night fought again brings the same plots, and nobody has to find them out twice. */
export function layPlots(world: World, again: boolean): void {
  for (const p of world.plots) dropAmbush(world, p);
  // What they built is no part of the horde, so it may still stand when the last monster has fallen.
  for (const e of world.entities) if (e.plot && e.def.behavior === 'prop') e.alive = false;
  world.drumming = false;
  world.plots = again ? world.plots.map(p => fresh(p.id, true)) : draw(world).map(id => fresh(id, false));
}

function howMany(world: World): number {
  return usual(world) + extraTrouble(world.night, world.players.length);
}

function usual(world: World): number {
  const { night } = world;
  if (night < FIRST_PLOT_NIGHT) return 0;
  if (night === FIRST_PLOT_NIGHT || isBossNight(night)) return 1;
  if (night >= 7) return 2;
  const roll = world.rng();
  return roll < 0.15 ? 0 : roll < 0.75 ? 1 : 2;
}

/** Never one of last night, never two before the same wall, and rather one that has not been seen yet. */
function draw(world: World): PlotId[] {
  const last = new Set(world.plots.map(p => p.id)), out: PlotId[] = [];
  let pool = PLOTS.filter(d => world.plannedSides.includes(d.side) && !last.has(d.id)).map(d => ({ d, rank: (world.plotsSeen.get(d.id) ?? 0) + world.rng() }));
  for (let n = howMany(world); n > 0 && pool.length > 0; n--) {
    const { d } = pool.reduce((a, b) => (b.rank < a.rank ? b : a));
    out.push(d.id);
    world.plotsSeen.set(d.id, (world.plotsSeen.get(d.id) ?? 0) + 1);
    pool = pool.filter(x => x.d.side !== d.side);
  }
  return out;
}

export const shownPlot = (p: Plot): PlotView => ({
  id: p.seen ? p.id : null, side: p.side, stage: p.stage, progress: Math.round(p.progress * 50) / 50, trap: !!p.trap, ambush: p.ambush?.house ?? -1,
  hero: Math.round(p.hero * 20) / 20, there: p.there, left: p.crew.filter(e => e.alive).length,
});
const plotAt = (world: World, side: Side): Plot | undefined => world.plots.find(p => p.side === side);
/** Gangs that are still to come, in heads. */
export const crewToCome = (world: World): number => world.plots.reduce((n, p) => n + (p.stage === 'trace' ? gangSize(world.night, world.players.length) : 0), 0);
export const gangAtWork = (world: World): boolean => world.plots.some(p => p.stage === 'work');

// ---- What the players can do by day ----
export function layTrap(world: World, p: PlayerState, side: Side): string | null {
  const plot = plotAt(world, side), bad = notOpen(world, plot);
  if (bad || !plot) return bad;
  if (plot.trap) return 'Đã đặt bẫy ở đó rồi.';
  const cost = p.visit.freePrep ? 0 : trapCost(world.night, world.players.length);
  if (p.gold < cost) return `Không đủ vàng, cần ${cost}.`;
  p.gold -= cost;
  p.visit.freePrep = false;
  plot.trap = { by: p.id, cost };
  world.emit(['a', `${p.name} đặt bẫy: ${plotDef(plot.id).trap.name}. Đêm nay nhớ giật!`]);
  return null;
}

function notOpen(world: World, plot: Plot | undefined): string | null {
  if (world.phase !== 'day') return 'Chỉ chuẩn bị được vào ban ngày.';
  if (!plot || plot.stage !== 'trace') return 'Mặt đó không có âm mưu nào.';
  return plot.seen ? null : 'Chưa biết chúng định làm gì. Cho trinh sát dò trước đã.';
}

/** Sends a squad of fighters to lie in wait, or calls it back with -1. */
export function setAmbush(world: World, p: PlayerState, side: Side, id: number): string | null {
  const plot = plotAt(world, side), bad = notOpen(world, plot);
  if (bad || !plot) return bad;
  const lying = plot.ambush && world.buildings.find(b => b.id === plot.ambush!.house);
  if (lying && lying.owner !== p.id) return 'Đội của đồng đội đang nấp ở đó.';
  if (id < 0) { dropAmbush(world, plot); return null; }
  const b = world.buildings.find(o => o.alive && o.id === id && o.owner === p.id && !!o.unit);
  if (!b) return 'Không phải đội quân của bạn.';
  if (b.unit!.cls === 'giant') return 'Thánh thú to thế này thì nấp vào đâu?';
  if (standsOnWall(b.unit!) || b.unit!.flying) return 'Chỉ đội cận chiến mới mai phục được.';
  if (modOf(p.mods, 'bulwark', 'melee') > 0) return 'Đang theo Tử thủ, quân không ra ngoài được.';
  for (const o of world.plots) if (o === plot || o.ambush?.house === id) dropAmbush(world, o);
  const lie: [number, number] = [...plotDef(plot.id).ambush];
  plot.ambush = { house: id, lie, sprung: false, before: { side: b.side, rally: b.rally, stance: b.stance, pinned: b.pinned, tonightOnly: b.tonightOnly } };
  Object.assign(b, { side, rally: lie, stance: 'sortie', pinned: true, tonightOnly: true });
  updatePosts(world);
  march(world, b);
  return null;
}

/** The squad gets up and goes back to what it was told before; one with new orders keeps those. */
function dropAmbush(world: World, plot: Plot): void {
  const a = plot.ambush;
  if (!a) return;
  plot.ambush = null;
  const b = world.buildings.find(o => o.id === a.house && o.alive);
  if (!b) return;
  for (const m of b.members) m.hidden = false;
  if (b.rally !== a.lie) return;
  Object.assign(b, a.before);
  updatePosts(world);
  march(world, b);
}

export function pullTrap(world: World, p: PlayerState, side: Side): string | null {
  const plot = plotAt(world, side);
  if (world.phase !== 'night') return 'Đợi đêm xuống, quái tới rồi hãy giật.';
  if (!plot?.trap) return 'Ở đó không còn bẫy.';
  const def = plotDef(plot.id), deed = { ...NO_DEED, owner: plot.trap.by, trap: plot.id };
  plot.trap = null;
  world.emit(['a', `${p.name} giật bẫy: ${def.trap.name}!`]);
  during(world, deed, () => turnLand(world, side, () => {
    // Whoever stands in the middle of it has no luck at all.
    for (const e of plot.crew) if (e.alive && near(e, def.mark, TRAP_REACH)) kill(world, e, null);
  }));
  return null;
}

const near = (e: { x: number; z: number }, [x, z]: readonly [number, number], reach: number): boolean => Math.hypot(e.x - x, e.z - z) <= reach;

// ---- The night ----
/** Dusk: the gangs get ready. */
export function startPlots(world: World): void {
  const { spawnSeconds } = waveFor(world.night, world.hordes[0], world.hordes[1]);
  world.plots.forEach((p, i) => {
    p.hero = 0;
    if (p.stage !== 'trace') return;
    p.at = world.time + FIRST_GANG + i * spawnSeconds * NEXT_GANG;
  });
}

/** `alone`: the horde has nobody left to send. */
export function tickPlots(world: World, alone: boolean): void {
  if (world.phase === 'day') { for (const p of world.plots) if (p.stage === 'trace') tearUp(world, p); return; }
  for (const p of world.plots) {
    if (p.ambush) watchAmbush(world, p);
    if (p.stage === 'trace' && world.time >= p.at) setOut(world, p);
    if (p.stage === 'work') toil(world, p);
    else if (p.stage === 'done') harm(world, p, alone);
  }
}

function tearUp(world: World, plot: Plot): void {
  const spot = plotSpot({ id: plot.seen ? plot.id : null, side: plot.side });
  const who = world.players.find(p => p.connected && p.hero?.alive && !p.hero.hasOrder && !p.visit.site && p.visit.plot === null && near(p.hero, spot, PLOT_RADIUS));
  plot.hero = who ? plot.hero + TICK_SECONDS / FOIL_SECONDS : 0;
  if (!who || plot.hero < 1) return;
  plot.hero = 0;
  plot.stage = 'foiled';
  plot.seen = true;
  who.visit.plot = plot.side;
  // A trap nobody needs any more is money back.
  if (plot.trap && world.players[plot.trap.by]) world.players[plot.trap.by].gold += plot.trap.cost;
  plot.trap = null;
  dropAmbush(world, plot);
  world.emit(['s', 'groundSlam', round1(spot[0]), round1(spot[1]), 4]);
  world.emit(['a', `${who.name} đạp nát đồ nghề của chúng. Hết âm mưu ${plotDef(plot.id).name}!`]);
}

function setOut(world: World, plot: Plot): void {
  const def = plotDef(plot.id), kind = findActor(def.crew)!;
  plot.stage = 'work';
  plot.seen = true;
  plot.size = gangSize(world.night, world.players.length);
  const centre = tangentOf(plot.side, def.mark[0], def.mark[1]);
  for (let i = 0; i < plot.size && world.canSpawn(); i++) {
    const [x, z] = sidePoint(plot.side, centre + (world.rng() - 0.5) * 12, SPAWN_RADIUS - CASTLE_HALF + world.rng() * 8);
    const e = world.spawn(kind, -1, x, z, 1, null, world.monsterHp * CREW_TOUGH);
    e.dmg *= world.monsterDmg;
    e.plot = plot.id;
    plot.crew.push(e);
  }
  world.emit(['arrival', plot.side]);
  world.emit(['a', `Mặt ${SIDE_NAMES[plot.side]}: toán ${kind.name.toLowerCase()} kéo tới! Âm mưu: ${def.name}.`]);
}

/** Each has a place of its own around the work. */
function placeOf(plot: Plot, e: Entity): [number, number] {
  const [x, z] = plotDef(plot.id).mark, a = (plot.crew.indexOf(e) / Math.max(1, plot.size)) * Math.PI * 2;
  return [x + Math.cos(a) * 2.6, z + Math.sin(a) * 2.6];
}

/** Runs one of the gang while there is work to do. False when it has a fight on its hands, or none of this to do. */
export function actCrew(world: World, e: Entity, dt: number): boolean {
  const plot = e.plot && !world.frenzy ? world.plots.find(p => p.id === e.plot) : undefined;
  if (!plot || plot.stage !== 'work' || e.target) return false;
  const [x, z] = placeOf(plot, e);
  if (!stepToward(e, x, z, dt, AT_WORK * 0.5)) return true;
  const [mx, mz] = plotDef(plot.id).mark;
  e.facing = Math.atan2(mx - e.x, mz - e.z);
  if (e.attackTimer <= 0) { e.attackTimer = 1; e.attackFlash = 0.35; }
  return true;
}

function toil(world: World, plot: Plot): void {
  const def = plotDef(plot.id);
  plot.there = plot.crew.filter(e => e.alive && !e.target && e.statusTime[0] <= 0 && near(e, placeOf(plot, e), AT_WORK)).length;
  if (plot.there === 0) return;
  plot.progress = Math.min(1, plot.progress + (TICK_SECONDS / workSeconds(world.night)) * (plot.there / plot.size));
  if (!plot.warned && plot.progress >= ALMOST) {
    plot.warned = true;
    world.emit(['a', `${def.name} sắp xong rồi!${plot.trap ? ' Giật bẫy ngay!' : ''}`]);
  }
  if (plot.progress >= 1) finish(world, plot);
}

/** They jump up once half the gang is bent over its work. */
function watchAmbush(world: World, plot: Plot): void {
  const a = plot.ambush!, b = world.buildings.find(o => o.id === a.house && o.alive);
  if (!b || b.rally !== a.lie || plot.stage === 'foiled' || plot.stage === 'done' || plot.stage === 'broken') { dropAmbush(world, plot); return; }
  if (a.sprung) { if (b.members.length === 0) dropAmbush(world, plot); return; }
  // Also whoever joined the squad late crawls into the bushes.
  for (const m of b.members) if (!m.hidden) { m.x = m.postX; m.z = m.postZ; m.marchUntil = 0; m.hidden = true; }
  if (b.members.length === 0) return;
  const mark = plotDef(plot.id).mark, alive = plot.crew.filter(e => e.alive), here = alive.filter(e => near(e, mark, SPRING_REACH));
  if (plot.stage !== 'work' || here.length === 0 || here.length < alive.length / 2) return;
  a.sprung = true;
  for (const m of b.members) { m.hidden = false; m.thinkTimer = 0; }
  for (const e of here) { applyStatus(e, 'stun', STUNNED); applyStatus(e, 'vuln', OPEN_SECONDS, OPEN); }
  world.emit(['s', 'warCry', round1(mark[0]), round1(mark[1]), 7]);
  world.emit(['a', `Đội ${b.unit!.name} nhảy ra từ bụi cây! Cả toán quái giật mình đứng hình.`]);
}

/** One of the gang, or what it built, has fallen. */
export function onPlotDeath(world: World, e: Entity): void {
  const plot = world.plots.find(p => p.id === e.plot);
  if (!plot) return;
  const def = plotDef(plot.id);
  if (e === plot.work) {
    plot.stage = 'broken';
    if (plot.id === 'drum') world.drumming = false;
    world.emit(['a', `Đã phá xong ${def.name}!`]);
    return;
  }
  if (plot.stage !== 'work' || plot.crew.length < plot.size && world.canSpawn() || plot.crew.some(o => o.alive)) return;
  plot.stage = 'foiled';
  plot.there = 0;
  const pay = plotBounty(world.night);
  for (const p of world.players) { p.gold += pay; logGold(world, p.id, pay); }
  world.emit(['a', `Âm mưu ${def.name} đã hỏng! Cả thành được thưởng ${pay} vàng.`]);
}

// ---- What comes of it ----
export function finish(world: World, plot: Plot): void {
  const def = plotDef(plot.id), [x, z] = def.mark;
  plot.stage = 'done';
  plot.there = 0;
  // From now on they are monsters like any other.
  for (const e of plot.crew) e.plot = null;
  if (plot.trap) { plot.trap = null; world.emit(['a', 'Chúng tìm thấy dây bẫy và cuộn mang về. Lần sau giật sớm hơn nhé!']); }
  world.emit(['a', `${def.name}: ${def.harm}`]);
  const kind = def.work ? findActor(def.work) : null, seconds = plot.id === 'tower' ? Math.hypot(x - def.goal[0], z - def.goal[1]) / TOWER_PACE : WARNING;
  world.emit(['k', plot.id, plot.side, round1(x), round1(z), round1(def.goal[0]), round1(def.goal[1]), round1(seconds)]);
  if (kind) {
    const e = plot.work = world.spawn(kind, -1, x, z, 1, null, world.monsterHp);
    // It is no fighter: the night can end while it stands.
    world.monstersAlive--;
    e.plot = plot.id;
    e.facing = Math.atan2(-x, -z);
    plot.nextAt = world.time + 1;
    return;
  }
  world.emit(['g', round1(def.goal[0]), round1(def.goal[1]), 8, WARNING]);
  world.later(WARNING, () => { if (world.phase === 'night') (plot.id === 'flood' ? flood : rockfall)(world, plot.side); });
}

/** Troops lose a share of their health, but never the last of it. */
function drain(e: Entity, share: number, floor: number): void {
  e.hp = Math.max(Math.min(e.hp, e.maxHp * floor), e.hp - e.maxHp * share);
}

function bowlOver(world: World, side: Side, wide: number, loss: number): void {
  for (const e of world.entities) {
    if (!e.alive || e.team !== 0 || isAirborne(e) || sideFacing(e.x, e.z) !== side) continue;
    if (outwardOf(side, e.x, e.z) > 10 || outwardOf(side, e.x, e.z) < -FLOOD_DEPTH || Math.abs(tangentOf(side, e.x, e.z)) > wide) continue;
    applyStatus(e, 'stun', FLOOD_STUN);
    drain(e, loss, 0.1);
  }
}

function flood(world: World, side: Side): void {
  const base = side * STRUCTURES_PER_SIDE;
  damageStructure(world, gateIdOf(side), 1e9, null, 'plot:flood');
  for (let i = 0; i < GATE_SLOT; i++) damageStructure(world, base + i, world.structures[base + i].maxHp * FLOOD_WALLS, null, 'plot:flood');
  bowlOver(world, side, FLOOD_WIDE, FLOOD_LOSS);
  sweep(world, side);
  // The water leaves its crabs in the yard.
  bring(world, 'm_spikecrab', gangSize(world.night, world.players.length) * FLOOD_CRABS, sidePoint(side, 0, -9), 1.5);
}

const housesOn = (world: World, side: Side): Building[] => world.buildings.filter(b => b.alive && b.slot < 0 && b.razedOn !== world.night && sideFacing(b.x, b.z) === side);

/** More of the horde, which pays nothing: a limited lifetime marks it as a summons. */
function bring(world: World, id: string, count: number, [x, z]: readonly [number, number], tough: number): void {
  const kind = findActor(id)!, size = Math.max(1, count * bite(world.night));
  for (let i = 0; i < size && world.canSpawn(); i++) {
    const e = world.spawn(kind, -1, x + (world.rng() - 0.5) * 4, z + (world.rng() - 0.5) * 4, 1, null, world.monsterHp * tough);
    e.lifetime = BROOD_SECONDS;
    e.dmg *= world.monsterDmg * Math.sqrt(tough);
  }
}

function rockfall(world: World, side: Side): void {
  const base = side * STRUCTURES_PER_SIDE;
  for (let i = world.night < MASTERS ? 2 : 1, end = GATE_SLOT - i; i < end; i++) damageStructure(world, base + i, 1e9, null, 'plot:rockfall');
  bowlOver(world, side, FLOOD_WIDE, FLOOD_LOSS / 2);
  sweep(world, side);
}

function sweep(world: World, side: Side): void {
  const open = world.buildings.filter(b => b.alive && b.slot < 0 && b.razedOn !== world.night);
  for (const b of open.sort((a, c) => outwardOf(side, c.x, c.z) - outwardOf(side, a.x, a.z)).slice(0, world.night < MASTERS ? 1 : 2)) damageBuilding(world, b, b.maxHp);
}

function harm(world: World, plot: Plot, alone: boolean): void {
  const work = plot.work, def = plotDef(plot.id);
  if (!work?.alive) return;
  if (plot.id === 'tower') { roll(world, plot, work, def.goal, alone); return; }
  if (world.time < plot.nextAt) return;
  switch (plot.id) {
    case 'spores':
      plot.nextAt = world.time + 1;
      for (const e of world.entities) {
        if (!e.alive || e.team !== 0 || sideFacing(e.x, e.z) !== plot.side || Math.abs(outwardOf(plot.side, e.x, e.z)) > SPORE_DEPTH) continue;
        applyStatus(e, 'weak', 2, SPORE_WEAK);
        drain(e, SPORE_LOSS, SPORE_FLOOR);
      }
      for (const b of housesOn(world, plot.side)) damageBuilding(world, b, b.maxHp * SPORE_ROT * bite(world.night));
      break;
    case 'poison':
      plot.nextAt = world.time + POISON_EVERY;
      world.poisonedUntil = world.time + POISON_EVERY + 0.5;
      for (const e of world.entities) {
        if (!e.alive || e.team !== 0 || e.def.cls === 'hero') continue;
        drain(e, POISON_LOSS * bite(world.night), POISON_FLOOR);
        applyStatus(e, 'weak', POISON_EVERY + 1, POISON_WEAK);
      }
      break;
    case 'drum':
      plot.nextAt = world.time + 1;
      world.drumming = true;
      for (const e of world.entities) if (e.alive && e.team === 1 && !isBossKind(e.def)) applyStatus(e, 'haste', 2, DRUM_HASTE);
      break;
    case 'battery': plot.nextAt = world.time + SHELL_EVERY; shell(world, plot, work); break;
    case 'webs':
      plot.nextAt = world.time + HATCH_EVERY;
      // A nest alone must not keep the night from ending.
      if (!alone || world.monstersAlive > BROOD_ALONE) bring(world, 'm_spider', HATCH * (0.5 + 0.5 * world.players.length), [work.x, work.z], HATCH_TOUGH);
      break;
    default:
  }
}

const cargoOf = (world: World): string => (world.night < MASTERS ? plotDef('tower').crew : TOWER_CARGO);
/** The tower on its way to the wall; once there, it is a stair for everybody. */
function roll(world: World, plot: Plot, work: Entity, goal: readonly [number, number], alone: boolean): void {
  if (work.trickUsed) {
    if (world.time < plot.nextAt || alone && world.monstersAlive <= BROOD_ALONE) return;
    plot.nextAt = world.time + TOWER_EVERY;
    bring(world, cargoOf(world), TOWER_LOAD * (0.5 + 0.5 * world.players.length), sidePoint(plot.side, tangentOf(plot.side, goal[0], goal[1]), -3), TOWER_TOUGH);
    return;
  }
  const d = Math.hypot(goal[0] - work.x, goal[1] - work.z), step = TOWER_PACE * TICK_SECONDS;
  if (d > step) { work.x += ((goal[0] - work.x) / d) * step; work.z += ((goal[1] - work.z) / d) * step; return; }
  work.trickUsed = true;
  plot.nextAt = world.time + TOWER_EVERY;
  bring(world, cargoOf(world), gangSize(world.night, world.players.length), sidePoint(plot.side, tangentOf(plot.side, goal[0], goal[1]), -3), TOWER_TOUGH);
  addClimb(world, work, 1e4);
  world.emit(['a', `Tháp đã áp vào tường ${SIDE_NAMES[sideFacing(work.x, work.z)]}, quái đang trèo qua!`]);
}

function shell(world: World, plot: Plot, gun: Entity): void {
  const houses = world.buildings.filter((b: Building) => b.alive && b.slot < 0 && b.razedOn !== world.night);
  const b = houses[Math.floor(world.rng() * houses.length)];
  if (!b) return;
  gun.attackFlash = 0.35;
  gun.facing = Math.atan2(b.x - gun.x, b.z - gun.z);
  world.emit(['k', 'battery', plot.side, round1(gun.x), round1(gun.z), round1(b.x), round1(b.z), SHELL_FLIGHT]);
  world.emit(['g', round1(b.x), round1(b.z), 3.5, SHELL_FLIGHT]);
  world.later(SHELL_FLIGHT, () => {
    world.emit(['s', 'fireExplosion', round1(b.x), round1(b.z), 4]);
    damageBuilding(world, b, b.maxHp * SHELL_SHARE);
  });
}
