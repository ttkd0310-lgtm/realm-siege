// Placing, upgrading and selling buildings, plus what buildings do on their own:
// refill their squad, shoot (towers, catapults) and project auras.
import type { ActorDef } from '../../shared/actor-types.ts';
import { findActor, heroOf } from '../../shared/actor-catalog.ts';
import {
  CATAPULT_STATS, CHAPEL_STATS, FORGE_SUNDER, INFIRMARY_REFILL, INFLUENCE_RADIUS, MAX_BUILDING_LEVEL, SELL_REFUND, SQUAD_BUILDING_HP, supportDef, TOWER_STATS,
  WALL_UPGRADE_COST, type BuildingKind,
} from '../../shared/building-catalog.ts';
import { isInsideCastle, sidePoint, TOWER_SLOTS } from '../../shared/castle-layout.ts';
import {
  beastCap, SQUAD_REFILL_SECONDS, type Side,
} from '../../shared/game-constants.ts';
import { frontOf, homeRefill } from '../../shared/house-place.ts';
import { placementProblem, snapRect, type Rotation } from '../../shared/placement-rules.ts';
import { buildMods, isBaseJob, newBuild, readySlots } from '../../shared/squad-build.ts';
import { unlockNodeOf, type TechMod, type TechNode, type TechStat } from '../../shared/tech-catalog.ts';
import { applyStatus, dealDamage, heal, round1 } from './damage.ts';
import { refreshFormations } from './formation-effects.ts';
import type { Building, PlayerState } from './sim-types.ts';
import { raiseCost, raiseProblem } from '../../shared/upgrade-facts.ts';
import { computeMods, emptyMods, modOf, squadSize, withMods } from './stat-modifiers.ts';
import { followAttack, updatePosts } from './squad-posts.ts';
import { AGES, ageOf, BEAST_NIGHT, BEAST_STAGES, beastStage } from '../../shared/ages.ts';
import { heroMods, heroMoveSpeed, heroStature } from '../../shared/hero-growth.ts';
import { elementMods, infuse } from '../../shared/hero-elements.ts';
import { relicMods } from '../../shared/hero-relics.ts';
import { HERO_KITS, HERO_SLOTS, heroSkill } from '../../shared/hero-kits.ts';
import { HERO_PATHS } from '../../shared/hero-paths.ts';
import { readySkill } from '../../shared/sigil-catalog.ts';
import { plainSkills, type World } from './world.ts';

export type Result = string | null;

function levelOf(world: World, owner: number, kind: BuildingKind): number {
  let best = 0;
  for (const b of world.buildings) if (b.alive && b.owner === owner && b.kind === kind) best = Math.max(best, b.level);
  return best;
}

/** Recomputes a player's modifiers and house formations and applies them to every living unit they own. */
export function refreshPlayer(world: World, p: PlayerState): void {
  p.mods = computeMods(p.tech, levelOf(world, p.id, 'ivory_spire'), levelOf(world, p.id, 'fury_arena'));
  const path = HERO_PATHS[p.faction][p.heroPath];
  p.mods = withMods(p.mods, [...(path?.mods ?? []), ...heroMods(p.growth.level, p.growth.ranks), ...elementMods(p.growth.elements), ...relicMods(p.growth.relics)]);
  refreshFormations(world, p);
  for (const b of world.buildings) {
    if (!b.alive || b.owner !== p.id || !b.unit) continue;
    b.mods = withMods(p.mods, [...(b.build ? buildMods(b.unit, b.build) : []), ...growth(b), ...influences(world, b)]);
    b.skills = b.build ? readySlots(b.build) : beastSkills(p, b.unit);
    for (const m of b.members) m.skills = b.skills;
  }
  for (const e of world.entities) {
    if (e.alive && e.team === 0 && e.owner === p.id && e !== world.ally) world.restat(e, e === p.hero ? heroStature(p.growth.level) : e.home?.level ?? e.level, e.home?.mods ?? p.mods);
  }
  world.refreshStructures(false);
  refreshHeroSkills(world, p);
}

/** Beasts have no cards; tech can give their one skill a sigil. */
function beastSkills(p: PlayerState, unit: ActorDef): Building['skills'] {
  const sigils = (['wide', 'echo'] as const).filter((_, i) => modOf(p.mods, i === 0 ? 'beastWide' : 'beastEcho', 'giant') > 0);
  return unit.skill && sigils.length > 0 ? [readySkill(unit.skill, sigils)] : plainSkills(unit);
}

const beastLimit = (world: World, p: PlayerState): number =>
  (modOf(p.mods, 'soleBeast', 'giant') > 0 ? 1 : beastCap(world.players.length) + Math.round(modOf(p.mods, 'giantCap', 'giant')));
const squadLimit = (world: World, p: PlayerState): number => AGES[ageOf(world.night)].squads + Math.round(modOf(p.mods, 'squadCap', 'melee'));
const countHouses = (world: World, p: PlayerState, beasts: boolean): number =>
  world.buildings.filter(b => b.alive && b.owner === p.id && b.unit && (b.unit.cls === 'giant') === beasts).length;

/** Learns a node; a doctrine that lowers a cap is refused while the player is above the new cap. */
export function learnTech(world: World, p: PlayerState, node: TechNode): Result {
  p.tech.add(node.id);
  refreshPlayer(world, p);
  const squads = countHouses(world, p, false) - squadLimit(world, p), beasts = countHouses(world, p, true) - beastLimit(world, p);
  const drops = (stat: TechStat) => node.mods.some(x => x.stat === stat && (stat === 'soleBeast' || x.value < 0));
  const problem = drops('squadCap') && squads > 0 ? `Cần bán bớt ${squads} đội trước khi theo đại đạo này.`
    : drops('soleBeast') && beasts > 0 ? `Cần bán bớt ${beasts} thánh thú trước khi theo đại đạo này.` : null;
  if (problem) {
    p.tech.delete(node.id);
    refreshPlayer(world, p);
    return problem;
  }
  p.techPoints -= node.cost;
  if (modOf(p.mods, 'bulwark', 'melee') > 0) {
    for (const b of world.buildings) if (b.owner === p.id) {
      if (b.stance === 'sortie') b.rally = null;
      b.stance = 'hold';
    }
    updatePosts(world);
  }
  return null;
}

/** A beast is weak when it hatches and mythic after four nights. */
function growth(b: Building): TechMod[] {
  const bonus = b.unit?.cls === 'giant' ? BEAST_STAGES[beastStage(b.nights)].bonus : 0;
  return bonus === 0 ? [] : [{ stat: 'hp', value: bonus }, { stat: 'dmg', value: bonus }];
}

/** What the owner's support buildings within reach give a squad; the best of each kind counts once. */
function influences(world: World, house: Building): TechMod[] {
  const p = world.players[house.owner];
  const reach = INFLUENCE_RADIUS + modOf(p.mods, 'influence', 'melee');
  const stack = modOf(p.mods, 'influenceStack', 'melee') > 0;
  const best = new Map<BuildingKind, number>();
  const count = new Map<BuildingKind, number>();
  for (const b of world.buildings) {
    if (!b.alive || b.owner !== house.owner || b.unit || b.slot >= 0) continue;
    if (Math.hypot(b.x - house.x, b.z - house.z) > reach) continue;
    const had = best.get(b.kind) ?? 0;
    best.set(b.kind, stack ? had + b.level : Math.max(had, b.level));
    count.set(b.kind, (count.get(b.kind) ?? 0) + 1);
  }
  const mods: TechMod[] = [];
  if (best.has('forge')) mods.push({ stat: 'sunder', value: FORGE_SUNDER * best.get('forge')! });
  if (best.has('drill_yard')) mods.push({ stat: 'squadSize', value: stack ? count.get('drill_yard')! : 1 });
  if (best.has('infirmary')) mods.push({ stat: 'refill', value: INFIRMARY_REFILL * best.get('infirmary')! });
  return mods;
}

function baseCost(kind: BuildingKind, unit: ActorDef | null): number {
  return kind === 'squad' ? (unit?.cost ?? 0) : (supportDef(kind)?.cost ?? 0);
}

function nearestSide(x: number, z: number): Side {
  return (Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : (z > 0 ? 2 : 0)) as Side;
}

function courtyardBuildings(world: World, exceptId = -1): Building[] {
  return world.buildings.filter(b => b.alive && b.slot < 0 && b.id !== exceptId);
}

export interface Spot { x: number; z: number; rot: Rotation }

export function placeBuilding(world: World, p: PlayerState, kind: BuildingKind, unitId: string | undefined, spot: Spot): Result {
  let unit: ActorDef | null = null;
  const lock = unlockNodeOf(p.faction, kind === 'squad' ? unitId ?? '' : kind);
  if (lock && !p.tech.has(lock.id)) return `Cần học "${lock.name}" trong cây công nghệ.`;
  if (kind === 'squad') {
    unit = findActor(unitId ?? '') ?? null;
    if (!unit || unit.faction !== p.faction || unit.cost <= 0) return 'Phe của bạn không có quân này.';
    if (unit.cls !== 'giant' && !isBaseJob(unit)) return 'Quân này lên nghề từ đội gốc: xây đội gốc rồi nâng nhà lên cấp 2.';
    if (unit.cls === 'giant') {
      const from = BEAST_NIGHT - modOf(p.mods, 'eggEarly', 'giant');
      if (world.night < from) return `Trứng thánh thú chỉ có từ đêm ${from}.`;
      const cap = beastLimit(world, p);
      if (countHouses(world, p, true) >= cap) return `Bạn chỉ nuôi được ${cap} thánh thú.`;
    } else {
      const cap = squadLimit(world, p);
      if (countHouses(world, p, false) >= cap) return `Thời đại này nuôi được ${cap} đội quân. Sống qua thêm đêm để mở thêm chỗ.`;
    }
  } else {
    const def = supportDef(kind);
    if (!def || kind === 'tower') return 'Không xây được công trình này ở đây.';
    if (def.faction && def.faction !== p.faction) return 'Công trình này thuộc phe khác.';
    if (def.faction && world.buildings.some(b => b.alive && b.owner === p.id && b.kind === kind)) return 'Bạn đã có công trình đặc trưng.';
  }
  const rect = snapRect(kind, unit, spot.x, spot.z, spot.rot);
  const problem = placementProblem(rect, courtyardBuildings(world), AGES[ageOf(world.night)].yard);
  if (problem) return problem;
  const cost = baseCost(kind, unit);
  if (p.gold < cost) return 'Không đủ vàng.';
  p.gold -= cost;
  const hp = kind === 'squad' ? SQUAD_BUILDING_HP : supportDef(kind)!.hp;
  const b: Building = {
    id: world.allocBuildingId(), owner: p.id, kind, unit, slot: -1, ...rect, rot: spot.rot, level: 1, hp, maxHp: hp, alive: true,
    side: nearestSide(rect.x, rect.z), pinned: false, rally: null, tonightOnly: false, stance: 'hold', members: [], refillTimer: 0, attackTimer: 1, spent: cost, reviveNow: true,
    formations: [], settledOn: world.night, build: unit && unit.cls !== 'giant' ? newBuild(unit.id) : null,
    mods: p.mods, skills: [], slotReadyAt: [], nights: 0, ralliedOn: 0, razedOn: 0,
  };
  world.buildings.push(b);
  followAttack(world, b);
  refreshPlayer(world, p);
  return null;
}

/** Settled houses each player may move in one day, so that where a house goes is a choice that lasts. */
export const HOUSE_MOVES = 1;
/** Technology lifts both limits: any number of houses, by day and by night. */
export const canShift = (p: PlayerState): boolean => modOf(p.mods, 'nightMove', 'melee') > 0;

/** Picks a courtyard building up and sets it down elsewhere. One built or moved today can be shifted again at will. */
export function moveBuilding(world: World, p: PlayerState, id: number, spot: Spot): Result {
  const b = world.buildings.find(x => x.alive && x.id === id);
  if (!b || b.owner !== p.id) return 'Không phải công trình của bạn.';
  if (b.slot >= 0) return 'Tháp trên tường không dời được.';
  const loose = canShift(p) || b.settledOn === world.night;
  if (world.phase === 'night' && !canShift(p)) return 'Chỉ dời nhà được vào ban ngày.';
  if (!loose && p.houseMoves <= 0) return `Mỗi ngày chỉ dời được ${HOUSE_MOVES} nhà cũ.`;
  const rect = snapRect(b.kind, b.unit, spot.x, spot.z, spot.rot);
  const problem = placementProblem(rect, courtyardBuildings(world, id), AGES[ageOf(world.night)].yard);
  if (problem) return problem;
  Object.assign(b, rect, { rot: spot.rot });
  if (!loose) p.houseMoves--;
  b.settledOn = world.night;
  followAttack(world, b);
  refreshPlayer(world, p);
  updatePosts(world);
  return null;
}

export function placeTower(world: World, p: PlayerState, slot: number): Result {
  const spot = TOWER_SLOTS[slot];
  if (!spot) return 'Không có ụ tháp này.';
  if (world.buildings.some(b => b.alive && b.slot === slot)) return 'Ụ này đã có tháp.';
  const def = supportDef('tower')!;
  if (p.gold < def.cost) return 'Không đủ vàng.';
  p.gold -= def.cost;
  world.buildings.push({
    id: world.allocBuildingId(), owner: p.id, kind: 'tower', unit: null, slot, x: spot.x, z: spot.z, w: 0, d: 0, rot: 0, level: 1,
    hp: def.hp, maxHp: def.hp, alive: true, side: spot.side, pinned: false, rally: null, tonightOnly: false, stance: 'hold', members: [], refillTimer: 0, attackTimer: 1,
    spent: def.cost, reviveNow: false, formations: [], settledOn: world.night, build: null, mods: emptyMods(), skills: [], slotReadyAt: [], nights: 0, ralliedOn: 0, razedOn: 0,
  });
  return null;
}

export function upgradeBuilding(world: World, p: PlayerState, id: number): Result {
  const b = world.buildings.find(x => x.alive && x.id === id);
  if (!b || b.owner !== p.id) return 'Không phải công trình của bạn.';
  const facts = { kind: b.kind, unit: b.unit?.id, level: b.level };
  const problem = raiseProblem(facts, p.gold, levelOf(world, p.id, 'forge'));
  if (problem) return problem;
  const cost = raiseCost(facts);
  p.gold -= cost;
  b.spent += cost;
  b.level++;
  const ratio = b.hp / b.maxHp;
  b.maxHp = Math.round((b.maxHp / (b.level - 1)) * b.level);
  b.hp = Math.round(b.maxHp * ratio);
  refreshPlayer(world, p);
  if (b.unit) world.emit(['gain', p.id, b.id]);
  return null;
}

export function sellBuilding(world: World, p: PlayerState, id: number): Result {
  const b = world.buildings.find(x => x.alive && x.id === id);
  if (!b || b.owner !== p.id) return 'Không phải công trình của bạn.';
  if (world.phase === 'night') return 'Chỉ bán được vào ban ngày.';
  p.gold += Math.round(b.spent * (modOf(p.mods, 'salvage', 'melee') > 0 ? 1 : SELL_REFUND));
  b.alive = false;
  for (const m of b.members) { m.alive = false; m.home = null; }
  b.members.length = 0;
  refreshPlayer(world, p);
  updatePosts(world);
  return null;
}

export function upgradeWall(world: World, p: PlayerState, side: Side): Result {
  const level = world.wallLevel[side];
  if (level >= 3) return 'Tường mặt này đã đạt cấp cao nhất.';
  const cost = WALL_UPGRADE_COST[level];
  if (p.gold < cost) return 'Không đủ vàng.';
  p.gold -= cost;
  world.wallLevel[side] = level + 1;
  world.refreshStructures(false);
  return null;
}

/** Removes destroyed buildings from the list once per tick. */
export function pruneBuildings(world: World): void {
  let changed = world.housesChanged;
  world.housesChanged = false;
  for (let i = world.buildings.length - 1; i >= 0; i--) {
    if (!world.buildings[i].alive) { world.buildings.splice(i, 1); changed = true; }
  }
  if (changed) {
    for (const p of world.players) refreshPlayer(world, p);
    updatePosts(world);
  }
}

function spawnMember(world: World, b: Building): void {
  const p = world.players[b.owner];
  if (!b.unit || !p || !world.canSpawn()) return;
  const e = world.spawn(b.unit, b.owner, b.x, b.z, b.level, b.mods);
  e.home = b;
  e.skills = b.skills;
  e.skillTimers = b.skills.map(() => 2 + world.rng() * 4);
  // Formations belong to the house, so they apply once the unit knows its home.
  world.restat(e, b.level, b.mods);
  b.members.push(e);
}

/** A squad that guards the side its house faces is made up again sooner: they have only a few steps to walk. */
function atHome(b: Building): number {
  const front = frontOf(b.x, b.z);
  return front.sides.includes(b.side) ? homeRefill(front.power) : 1;
}

/** Beasts take far longer to come back, unless tech lets them hatch again. */
const refillPace = (b: Building): number => (b.unit?.cls !== 'giant' ? 1 : modOf(b.mods, 'beastRebirth', 'giant') > 0 ? 0.6 : 5);

export function tickBuildings(world: World, dt: number): void {
  let postsDirty = false;
  for (const b of world.buildings) {
    if (!b.alive) continue;
    const p = world.players[b.owner];
    if (!p) continue;
    if (b.unit) {
      const size = squadSize(b.unit, b.mods);
      if (b.reviveNow) {
        while (b.members.length < size && world.canSpawn()) { spawnMember(world, b); postsDirty = true; }
        b.reviveNow = false;
      } else if (b.members.length < size) {
        if (world.time >= world.poisonedUntil) b.refillTimer -= dt;
        if (b.refillTimer <= 0) {
          spawnMember(world, b);
          postsDirty = true;
          const slow = refillPace(b);
          b.refillTimer = SQUAD_REFILL_SECONDS * slow * atHome(b) * Math.max(0.3, 1 + modOf(b.mods, 'refill', b.unit.cls));
        }
      } else {
        b.refillTimer = SQUAD_REFILL_SECONDS * refillPace(b);
      }
      continue;
    }
    b.attackTimer -= dt;
    if (b.attackTimer > 0) continue;
    switch (b.kind) {
      case 'tower': fireTower(world, b, p); break;
      case 'catapult': fireCatapult(world, b, p); break;
      case 'holy_chapel':
        b.attackTimer = 1;
        world.hash.forEachNear(b.x, b.z, CHAPEL_STATS.radius, o => {
          if (o.team === 0) heal(o, CHAPEL_STATS.healPerSecond * b.level * (1 + modOf(p.mods, 'healPower', 'mage')));
        });
        break;
      case 'wild_grove':
        b.attackTimer = 1;
        for (const e of world.entities) {
          if (e.alive && e.team === 1 && !e.flying && isInsideCastle(e.x, e.z)) {
            applyStatus(e, 'slow', 1.5, 0.4);
            dealDamage(world, e, 14 * b.level, 'magic', null, { ignoreBlock: true });
          }
        }
        break;
      default: b.attackTimer = 5;
    }
  }
  if (postsDirty) updatePosts(world);
}

const BIG_TARGET_HP = 600;

function fireTower(world: World, b: Building, p: PlayerState): void {
  const ballista = modOf(p.mods, 'ballista', 'melee'), burst = modOf(p.mods, 'towerBurst', 'melee');
  const target = (ballista > 0 ? world.hash.nearest(b.x, b.z, TOWER_STATS.range, o => o.team === 1 && o.maxHp >= BIG_TARGET_HP) : null)
    ?? world.hash.nearest(b.x, b.z, TOWER_STATS.range, o => o.team === 1);
  b.attackTimer = target ? TOWER_STATS.interval : 0.3;
  if (!target) return;
  world.emit(['t', b.x, b.z, round1(target.x), round1(target.z), 0]);
  const dmg = TOWER_STATS.dmg * (0.6 + 0.4 * b.level * b.level) * (1 + modOf(p.mods, 'towerDmg', 'ranged'));
  const { x, z } = target;
  dealDamage(world, target, dmg * (target.maxHp >= BIG_TARGET_HP ? 1 + ballista : 1), 'phys', null, { by: 'towers' });
  if (burst > 0) world.hash.forEachNear(x, z, 3, o => { if (o.team === 1 && o !== target) dealDamage(world, o, dmg * burst, 'phys', null, { by: 'towers' }); });
}

function fireCatapult(world: World, b: Building, p: PlayerState): void {
  let target = null as { x: number; z: number } | null;
  let best = 0;
  // Aim where the crowd is thickest among a few sampled monsters in range.
  world.hash.forEachNear(b.x, b.z, CATAPULT_STATS.range, (o, d2) => {
    if (o.team !== 1 || o.flying || d2 < CATAPULT_STATS.minRange ** 2 || world.rng() > 0.15) return;
    const crowd = world.hash.countNear(o.x, o.z, CATAPULT_STATS.splash, q => q.team === 1);
    if (crowd > best) { best = crowd; target = { x: o.x, z: o.z }; }
  });
  b.attackTimer = target ? CATAPULT_STATS.interval / (0.7 + 0.3 * b.level) : 0.5;
  if (!target) return;
  const { x, z } = target;
  world.emit(['t', b.x, b.z, round1(x), round1(z), 2]);
  world.hash.forEachNear(x, z, CATAPULT_STATS.splash, o => {
    if (o.team !== 1 || o.flying) return;
    dealDamage(world, o, CATAPULT_STATS.dmg * b.level, 'phys', null, { by: 'catapults' });
    const fire = modOf(p.mods, 'catapultFire', 'melee');
    if (fire > 0) applyStatus(o, 'dot', 4, CATAPULT_STATS.dmg * b.level * fire);
  });
}

/** Spawns or respawns a player's hero by the keep. */
export function spawnHero(world: World, p: PlayerState): void {
  // The first player starts in front of the keep, where the camera can see them.
  const [x, z] = sidePoint(((p.id + 2) % 4) as Side, 0, -20);
  const hero = world.spawn(heroOf(p.faction), p.id, x, z, heroStature(p.growth.level), p.mods);
  p.hero = hero;
  refreshHeroSkills(world, p);
  hero.skillTimers = hero.skills.map(() => 0);
  Object.assign(p.growth, { rush: null, gatherSlot: -1, focus: null, dashUntil: 0 });
}

/** Hero skills in their four slots; one that is not learned yet only keeps its place. */
export function refreshHeroSkills(world: World, p: PlayerState): void {
  if (!p.hero) return;
  const g = p.growth, kit = { ranks: g.skills, evolutions: g.evolutions, path: p.heroPath };
  p.hero.skills = Array.from({ length: HERO_SLOTS }, (_, i) => {
    const def = heroSkill(p.faction, i, kit);
    const ready = readySkill(infuse(def ?? HERO_KITS[p.faction].skills[0].base, g.elements), g.sigils);
    return { ...ready, echo: ready.echo || g.relics.includes('mirror'), closed: !def || g.skills[i] === 0 };
  });
  while (p.hero.skillTimers.length < HERO_SLOTS) p.hero.skillTimers.push(0);
  p.hero.speed = p.hero.def.speed * heroMoveSpeed(p.growth.ranks);
}
