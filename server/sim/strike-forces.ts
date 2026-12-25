// Strike forces in play: who comes tonight, what the measures bought by day do to them, and the
// two kinds that care for nothing but houses: firebats that burn them and thieves that rob them.
import { isBossKind } from '../../shared/actor-catalog.ts';
import { isInsideCastle, outwardOf, sideFacing, sidePoint, tangentOf } from '../../shared/castle-layout.ts';
import type { Side } from '../../shared/game-constants.ts';
import { prepCost, STRIKES, strikeDef, strikesFor, type StrikeId } from '../../shared/strikes.ts';
import { applyStatus, dealDamage, round1 } from './damage.ts';
import { notePrep } from './deeds.ts';
import { stepToward } from './movement.ts';
import { ST, type Building, type Entity, type PlayerState } from './sim-types.ts';
import type { World } from './world.ts';

export interface Strike { id: StrikeId; side: Side }

const STAKES_OUT = 8, VAT_OUT = 14, OIL_SHARE = 0.6, DRUM_SHARE = 0.4, COUNTER_SHARE = 0.5;
const NET_SECONDS = 6, DRUM_SECONDS = 6, COUNTER_EVERY = 6;
/** A thief is gone for good this far outside the wall. */
const AWAY = 34;
/** A whole gang takes about half of what the night has earned so far. */
const lootFor = (night: number): number => 20 + 5 * night;

/** Never the same force twice running, and no two that the same squads would answer. */
export function drawStrikes(world: World, night: number, sides: readonly Side[], last: readonly Strike[]): Strike[] {
  const out: Strike[] = [];
  let pool = STRIKES.filter(s => s.from <= night && !last.some(l => l.id === s.id));
  for (let n = strikesFor(night, world.difficulty, world.players.length); n > 0 && pool.length > 0; n--) {
    const pick = pool[Math.floor(world.rng() * pool.length)];
    out.push({ id: pick.id, side: sides[Math.floor(world.rng() * sides.length)] ?? 0 });
    pool = pool.filter(s => s.answer !== pick.answer && s.id !== pick.id);
  }
  // Thieves wait until there is something to steal.
  return out.sort((a, b) => Number(a.id === 'thieves') - Number(b.id === 'thieves'));
}

export function buyPrep(world: World, p: PlayerState, id: StrikeId): string | null {
  if (world.phase !== 'day') return 'Chỉ chuẩn bị được vào ban ngày.';
  if (!world.strikes.some(s => s.id === id)) return 'Chưa dò ra mũi đánh này.';
  if (!world.intel.strikes.has(id)) return 'Chưa dò ra mũi đánh này.';
  if (world.preps.has(id)) return 'Đã chuẩn bị rồi.';
  const cost = p.visit.freePrep ? 0 : prepCost(world.night, world.players.length);
  if (p.gold < cost) return `Không đủ vàng, cần ${cost}.`;
  p.gold -= cost;
  p.visit.freePrep = false;
  world.preps.set(id, p.id);
  world.emit(['a', `${p.name} chuẩn bị ${strikeDef(id).prep.name}.`]);
  return null;
}

/** A fresh member of a strike force. */
export function marks(world: World, e: Entity, id: StrikeId): void {
  e.strike = id;
  if (id === 'zealots' && world.preps.has('zealots')) applyStatus(e, 'vuln', 999, 1);
}

/** Whether a bomber sets itself off on the stakes instead of reaching the wall. */
export function caughtOnStakes(world: World, e: Entity): boolean {
  const caught = world.preps.has('sappers') && e.id % 3 !== 0 && outwardOf(sideFacing(e.x, e.z), e.x, e.z) < STAKES_OUT;
  if (caught) notePrep(world, 'sappers', 1, e);
  return caught;
}

/** Called for whoever has just come over an intact wall. */
export function scald(world: World, e: Entity): void {
  if (!world.preps.has('leapers') || isBossKind(e.def)) return;
  world.emit(['s', 'fireExplosion', round1(e.x), round1(e.z), 2]);
  applyStatus(e, 'slow', 6, 0.5);
  notePrep(world, 'leapers', Math.min(e.hp, dealDamage(world, e, e.maxHp * OIL_SHARE, 'phys', null, { ignoreBlock: true })));
}

/** The drums tell where a worm will come up. */
export function drumsAwait(world: World, e: Entity): void {
  if (!world.preps.has('moles')) return;
  applyStatus(e, 'stun', DRUM_SECONDS);
  notePrep(world, 'moles', Math.min(e.hp, dealDamage(world, e, e.maxHp * DRUM_SHARE, 'phys', null, { ignoreBlock: true })));
}

/** Measures that work all night long; called once a second. */
export function tickPreps(world: World): void {
  if (world.preps.size === 0) return;
  if (world.preps.has('ironclads')) {
    for (const e of world.entities) {
      if (e.team !== 1 || !e.alive || e.lair || isBossKind(e.def) || outwardOf(sideFacing(e.x, e.z), e.x, e.z) > VAT_OUT) continue;
      if (e.block > 0 || e.statusTime[ST.guard] > 0) notePrep(world, 'ironclads', 1, e);
      e.block = 0;
      e.statusTime[ST.guard] = 0;
    }
  }
  if (world.preps.has('shellers') && world.time >= world.nextCounter) {
    const foe = world.entities.find(e => e.alive && e.strike === 'shellers' && e.targetBuilding);
    if (!foe) return;
    world.nextCounter = world.time + COUNTER_EVERY;
    world.emit(['t', 0, 0, round1(foe.x), round1(foe.z), 2]);
    world.emit(['s', 'fireExplosion', round1(foe.x), round1(foe.z), 4]);
    const had = foe.hp;
    notePrep(world, 'shellers', Math.min(had, dealDamage(world, foe, (foe.maxHp * COUNTER_SHARE) / (1 - foe.physRes), 'phys', null, { ignoreBlock: true })));
  }
}

/** The nearest house in the yard, however far; for those who came for nothing else. */
export function nearestHouse(world: World, e: Entity): Building | null {
  let pick: Building | null = null, best = Infinity;
  for (const b of world.buildings) {
    if (!b.alive || b.slot >= 0 || b.razedOn === world.night) continue;
    const d = (b.x - e.x) ** 2 + (b.z - e.z) ** 2;
    if (d < best) { best = d; pick = b; }
  }
  return pick;
}

/** A firebat falls into the nets the moment it is over the yard. */
export function flyIn(world: World, e: Entity): void {
  if (e.trickUsed || !isInsideCastle(e.x, e.z)) return;
  e.trickUsed = true;
  if (e.strike !== 'firebats' || !world.preps.has('firebats')) return;
  notePrep(world, 'firebats', 1, e);
  applyStatus(e, 'grounded', NET_SECONDS);
  applyStatus(e, 'stun', NET_SECONDS);
}

/** Runs a thief for one tick once it is in the yard or has its loot. Returns false while it is still on its way in. */
export function actThief(world: World, e: Entity, dt: number): boolean {
  const inside = isInsideCastle(e.x, e.z);
  if (e.phase === 0) {
    const house = e.targetBuilding;
    if (!inside) return false;
    if (!house?.alive) { e.phase = 1; return true; }
    if (Math.hypot(house.x - e.x, house.z - e.z) > 2 + Math.min(house.w, house.d) / 2) { stepToward(e, house.x, house.z, dt, 1); return true; }
    rob(world, e, house.owner);
    e.phase = 1;
    return true;
  }
  const side = sideFacing(e.x, e.z), t = tangentOf(side, e.x, e.z), out = outwardOf(side, e.x, e.z);
  if (inside && out > -2.6) {
    [e.x, e.z] = sidePoint(side, t, 1.5);
    return true;
  }
  const [x, z] = sidePoint(side, t, inside ? -1.5 : AWAY + 4);
  stepToward(e, x, z, dt, 0);
  if (!inside && out > AWAY) vanish(world, e);
  return true;
}

function rob(world: World, e: Entity, owner: number): void {
  // An empty purse sends the thief to the fullest one.
  const own = world.players[owner], p = own && own.gold >= 1 ? own : [...world.players].sort((a, b) => b.gold - a.gold)[0];
  if (!p || p.gold < 1) return;
  if (world.preps.has('thieves')) { notePrep(world, 'thieves', Math.min(p.gold, lootFor(world.night)), e); return; }
  e.loot = Math.min(p.gold, lootFor(world.night));
  e.lootOf = p.id;
  p.gold -= e.loot;
  if (world.time - world.robbedAt > 8) world.emit(['a', `Kẻ cướp đang mang vàng của ${p.name} ra khỏi thành!`]);
  world.robbedAt = world.time;
}

export function dropLoot(world: World, e: Entity): void {
  const p = world.players[e.lootOf];
  if (p && e.loot > 0) p.gold += e.loot;
  e.loot = 0;
}

/** Gone with the gold: no reward for anybody. */
function vanish(world: World, e: Entity): void {
  e.alive = false;
  world.monstersAlive--;
  world.stolen += e.loot;
}
