// The hero under the player's own hands: steering, dashing, levels and upgrades.
import { isInsideCastle, sideFacing, structureAt, tangentOf } from '../../shared/castle-layout.ts';
import { outOfCliffs } from '../../shared/terrain-sides.ts';
import { GATE_HALF_WIDTH, KEEP_RADIUS, WORLD_HALF } from '../../shared/game-constants.ts';
import {
  DASH_COOLDOWN, DASH_SECONDS, DASH_SPEED, HANDS_ON_SECONDS, HERO_KILL_XP, HERO_LEVELS_PER_NIGHT, HERO_MAX_LEVEL, HERO_MAX_RANK, HERO_NEAR, HERO_NEAR_XP, MASTERY_EVERY,
  heroSigilChoices, HERO_START_POINTS, OWN_SKILLS_SECONDS, noRanks, type HeroRanks, type HeroTrait,
} from '../../shared/hero-growth.ts';
import { GATHER_SPEED, HERO_ENERGY } from '../../shared/hero-kits.ts';
import { elementDef, elementRoom, type HeroElement } from '../../shared/hero-elements.ts';
import type { RelicId } from '../../shared/hero-relics.ts';
import type { CommonSigil } from '../../shared/sigil-catalog.ts';
import { squadRules } from '../../shared/squad-build.ts';
import { refreshHeroSkills, refreshPlayer } from './buildings.ts';
import { onHeroDash } from './hero-relics.ts';
import { applyStatus, round1 } from './damage.ts';
import { effectiveSpeed } from './movement.ts';
import { ST, type Entity, type PlayerState } from './sim-types.ts';
import type { World } from './world.ts';

export interface HeroGrowth {
  level: number;
  /** Progress to the next level, 0..1. */
  xp: number;
  /** Unspent skill points. */
  points: number;
  /** Unspent points for traits and sigils. */
  mastery: number;
  /** Rank and chosen evolution of each skill slot. */
  skills: number[];
  evolutions: number[];
  energy: number;
  ranks: HeroRanks;
  /** Sigils engraved on each hero skill, in slot order. */
  sigils: CommonSigil[][];
  /** Held direction, or null while no key is down. */
  steerX: number;
  steerZ: number;
  handsOnUntil: number;
  /** Until then the hero never casts by itself. */
  ownSkillsUntil: number;
  dashUntil: number;
  dashReadyAt: number;
  dashX: number;
  dashZ: number;
  dashSpeed: number;
  /** A skill that carries the hero along: what it does to bodies in the way, and where it stops. */
  rush: { width: number; seen: Set<Entity>; strike: (o: Entity) => void; land: () => void } | null;
  /** Skill being drawn, or -1, and since when. */
  gatherSlot: number;
  gatherAt: number;
  /** Enemy the player pointed at. */
  focus: Entity | null;
  /** The current move order stops to fight. */
  hunting: boolean;
  /** Counters of the four passives. */
  passive: number;
  passiveUntil: number;
  charged: boolean;
  prey: Entity | null;
  elements: HeroElement[];
  relics: RelicId[];
  relicOffer: RelicId[];
  /** Basic attacks so far, counted for the storm bell. */
  strikes: number;
  /** Night on which the phoenix feather was last used. */
  phoenixNight: number;
}

export const newHeroGrowth = (): HeroGrowth => ({
  level: 1, xp: 0, points: HERO_START_POINTS, mastery: 0, skills: [0, 0, 0, 0], evolutions: [-1, -1, -1], energy: HERO_ENERGY, ranks: noRanks(), sigils: [[], [], [], []],
  steerX: 0, steerZ: 0, handsOnUntil: 0, ownSkillsUntil: 0, dashUntil: 0, dashReadyAt: 0, dashX: 0, dashZ: 0, dashSpeed: DASH_SPEED, rush: null, gatherSlot: -1, gatherAt: 0,
  focus: null, hunting: false, passive: 0, passiveUntil: 0, charged: false, prey: null,
  elements: [], relics: [], relicOffer: [], strikes: 0, phoenixNight: 0,
});

/** Sets the held direction; zero lets go. */
export function steerHero(world: World, p: PlayerState, x: number, z: number): void {
  const g = p.growth, len = Math.hypot(x, z);
  g.steerX = len > 0.01 ? x / Math.max(1, len) : 0;
  g.steerZ = len > 0.01 ? z / Math.max(1, len) : 0;
  g.handsOnUntil = world.time + HANDS_ON_SECONDS;
  g.ownSkillsUntil = world.time + OWN_SKILLS_SECONDS;
  if (p.hero) p.hero.hasOrder = false;
}

const DASH_STEP = 0.55;

export function dashHero(world: World, p: PlayerState, x: number, z: number): string | null {
  const g = p.growth, hero = p.hero, len = Math.hypot(x, z);
  if (!hero) return 'Anh hùng đang hồi sinh.';
  if (world.time < g.dashReadyAt || g.rush || len < 0.01 || hero.statusTime[ST.root] > 0 || hero.statusTime[ST.stun] > 0) return null;
  g.dashX = x / len;
  g.dashZ = z / len;
  g.dashSpeed = DASH_SPEED;
  g.gatherSlot = -1;
  g.dashUntil = world.time + DASH_SECONDS;
  g.dashReadyAt = world.time + DASH_COOLDOWN - (g.relics.includes('comet') ? 1 : 0);
  g.handsOnUntil = world.time + HANDS_ON_SECONDS;
  g.ownSkillsUntil = world.time + OWN_SKILLS_SECONDS;
  hero.hasOrder = false;
  applyStatus(hero, 'invuln', DASH_SECONDS, 1, hero);
  world.emit(['s', 'boneDust', round1(hero.x), round1(hero.z), 1.5]);
  onHeroDash(world, p, DASH_SECONDS);
  return null;
}

/** Whether a walker may stand here coming from there: the wall line opens only at gates and breaches. */
function passable(world: World, fromX: number, fromZ: number, x: number, z: number): boolean {
  if (Math.hypot(x, z) < KEEP_RADIUS && Math.hypot(x, z) < Math.hypot(fromX, fromZ)) return false;
  const [clearX, clearZ] = outOfCliffs(x, z);
  if (clearX !== x || clearZ !== z) return false;
  const inside = isInsideCastle(x, z);
  if (inside === isInsideCastle(fromX, fromZ)) return true;
  const side = inside ? sideFacing(fromX, fromZ) : sideFacing(x, z);
  const t = tangentOf(side, x, z);
  return Math.abs(t) < GATE_HALF_WIDTH - 0.4 || world.isBreached(structureAt(side, t).id);
}

/** Moves and slides along whatever is in the way. */
function slide(world: World, e: Entity, dx: number, dz: number): void {
  const x = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, e.x + dx)), z = Math.max(-WORLD_HALF, Math.min(WORLD_HALF, e.z + dz));
  if (passable(world, e.x, e.z, x, z)) { e.x = x; e.z = z; }
  else if (passable(world, e.x, e.z, x, e.z)) e.x = x;
  else if (passable(world, e.x, e.z, e.x, z)) e.z = z;
}

function sweep(world: World, e: Entity, rush: NonNullable<HeroGrowth['rush']>): void {
  world.hash.forEachNear(e.x, e.z, rush.width + 2, o => {
    if (o.team === e.team || rush.seen.has(o) || Math.hypot(o.x - e.x, o.z - e.z) > rush.width + o.radius) return;
    rush.seen.add(o);
    rush.strike(o);
  });
}

export type HeroDrive = 'dash' | 'steer' | 'hold' | 'free';

/** One tick of the player's own control. 'free' means the hero may mind itself. */
export function driveHero(world: World, e: Entity, dt: number): HeroDrive {
  const p = world.players[e.owner], g = p?.growth;
  if (!g) return 'free';
  if (world.time < g.dashUntil) {
    // Small steps, so that a dash cannot jump over the wall line between two ticks.
    const way = Math.min(dt, g.dashUntil - world.time + dt * 0.5) * g.dashSpeed, steps = Math.ceil(way / DASH_STEP);
    for (let i = 0; i < steps; i++) {
      slide(world, e, (g.dashX * way) / steps, (g.dashZ * way) / steps);
      if (g.rush && g.rush.width > 0) sweep(world, e, g.rush);
    }
    e.facing = Math.atan2(g.dashX, g.dashZ);
    return 'dash';
  }
  if (g.rush) {
    const { land } = g.rush;
    g.rush = null;
    land();
  }
  if (!p.connected) return 'free';
  if (g.steerX !== 0 || g.steerZ !== 0) {
    const v = effectiveSpeed(e) * (g.gatherSlot >= 0 ? GATHER_SPEED : 1) * dt;
    slide(world, e, g.steerX * v, g.steerZ * v);
    if (e.attackFlash <= 0) e.facing = Math.atan2(g.steerX, g.steerZ);
    g.handsOnUntil = world.time + HANDS_ON_SECONDS;
    g.ownSkillsUntil = world.time + OWN_SKILLS_SECONDS;
    return 'steer';
  }
  return world.time < g.handsOnUntil ? 'hold' : 'free';
}

/** `share` is the dead monster's part of the whole night, 0..1. */
export function heroLearns(world: World, share: number, x: number, z: number, killer: Entity | null): void {
  for (const p of world.players) {
    const g = p.growth;
    if (g.level >= HERO_MAX_LEVEL) continue;
    const near = p.hero && Math.hypot(p.hero.x - x, p.hero.z - z) <= HERO_NEAR;
    g.xp += share * HERO_LEVELS_PER_NIGHT * (killer && killer === p.hero ? HERO_KILL_XP : near ? HERO_NEAR_XP : 1);
    let grew = false;
    while (g.xp >= 1 && g.level < HERO_MAX_LEVEL) {
      g.xp -= 1;
      g.level++;
      g.points++;
      if (g.level % MASTERY_EVERY === 0) g.mastery++;
      grew = true;
    }
    if (g.level >= HERO_MAX_LEVEL) g.xp = 0;
    if (!grew) continue;
    refreshPlayer(world, p);
    if (p.hero) {
      p.hero.hp = Math.min(p.hero.maxHp, p.hero.hp + p.hero.maxHp * 0.25);
      world.emit(['s', 'resurrect', round1(p.hero.x), round1(p.hero.z), 3]);
    }
  }
}

/** Test aid: brings a hero to the level a player would have by then. */
export function liftHero(world: World, p: PlayerState, level: number): void {
  const g = p.growth;
  while (g.level < Math.min(level, HERO_MAX_LEVEL)) {
    g.level++;
    g.points++;
    if (g.level % MASTERY_EVERY === 0) g.mastery++;
  }
  refreshPlayer(world, p);
}

export function raiseTrait(world: World, p: PlayerState, trait: HeroTrait): string | null {
  const g = p.growth;
  if (g.mastery <= 0) return 'Tướng chưa có điểm tinh thông.';
  if (g.ranks[trait] >= HERO_MAX_RANK) return 'Đã đạt bậc cao nhất.';
  g.mastery--;
  g.ranks[trait]++;
  refreshPlayer(world, p);
  return null;
}

export function takeElement(world: World, p: PlayerState, id: HeroElement): string | null {
  const g = p.growth;
  if (g.elements.includes(id)) return 'Tướng đã mang nguyên tố này.';
  if (g.elements.length >= elementRoom(world.night)) return 'Chưa tới lúc chọn thêm nguyên tố.';
  g.elements.push(id);
  refreshPlayer(world, p);
  refreshHeroSkills(world, p);
  world.emit(['a', `${p.name}: tướng mang nguyên tố ${elementDef(id).name}!`]);
  return null;
}

export function engraveHero(world: World, p: PlayerState, slot: number, sigil: CommonSigil): string | null {
  const g = p.growth, owned = g.sigils[slot];
  if (g.mastery <= 0) return 'Tướng chưa có điểm tinh thông.';
  if (!p.hero) return 'Anh hùng đang hồi sinh.';
  if (!owned || !p.hero.skills[slot] || p.hero.skills[slot].closed) return 'Tướng chưa có chiêu này.';
  if (!heroSigilChoices(owned, squadRules(p.faction, p.tech).sigils).includes(sigil)) return 'Không khắc được ấn này.';
  g.mastery--;
  owned.push(sigil);
  refreshHeroSkills(world, p);
  return null;
}
