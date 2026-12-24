// The hero's own kit in battle: energy, the four passives, and spending points on skills.
import type { SkillDef } from '../../shared/actor-types.ts';
import { canEvolve, ENERGY_PER_SECOND, ENERGY_PER_STRIKE, HERO_ENERGY, HERO_KITS, heroSkill, learnProblem, levelFor, ULTIMATE, type KitState } from '../../shared/hero-kits.ts';
import { HERO_PATHS } from '../../shared/hero-paths.ts';
import { refreshHeroSkills, refreshPlayer } from './buildings.ts';
import { dealDamage, heal, round1 } from './damage.ts';
import type { Entity, PlayerState } from './sim-types.ts';
import type { World } from './world.ts';

const SEAL_EVERY = 3, SEAL_RADIUS = 3.5, SEAL_HIT = 1.6, SEAL_HEAL = 0.03;
const CHARGED_RADIUS = 3, CHARGED_HIT = 1.5;
const FRENZY_MAX = 8, FRENZY_STEP = 0.07, FRENZY_SECONDS = 4;
const PREY_EVERY = 3, PREY_HIT = 2;

export const kitOf = (p: PlayerState): KitState => ({ ranks: p.growth.skills, evolutions: p.growth.evolutions, path: p.heroPath });

export function heroOwner(world: World, e: Entity): PlayerState | null {
  const p = e.team === 0 ? world.players[e.owner] : undefined;
  return p && p.hero === e ? p : null;
}

export function gainEnergy(p: PlayerState, amount: number): void {
  p.growth.energy = Math.min(HERO_ENERGY, p.growth.energy + amount);
}

export function restHero(p: PlayerState, dt: number): void {
  if (p.hero) gainEnergy(p, ENERGY_PER_SECOND * (1 + 0.08 * p.growth.ranks.focus) * dt);
}

/** Anyone but a hero casts for free. */
export function canAfford(world: World, e: Entity, def: SkillDef): boolean {
  const p = def.energy ? heroOwner(world, e) : null;
  return !p || p.growth.energy >= def.energy!;
}

export function payForCast(world: World, e: Entity, def: SkillDef): void {
  const p = heroOwner(world, e);
  if (!p) return;
  p.growth.energy = Math.max(0, p.growth.energy - (def.energy ?? 0));
  if (p.faction === 'ivory') p.growth.charged = true;
}

/** Runs with every basic attack of a hero, just before it lands. */
export function passiveStrike(world: World, e: Entity, target: Entity): void {
  const p = heroOwner(world, e);
  if (!p) return;
  const g = p.growth;
  gainEnergy(p, ENERGY_PER_STRIKE);
  const burst = (fx: string, radius: number, amount: number): void => {
    world.emit(['s', fx, round1(target.x), round1(target.z), radius]);
    world.hash.forEachNear(target.x, target.z, radius, o => { if (o.team !== e.team) dealDamage(world, o, amount, 'magic', e); });
  };
  switch (p.faction) {
    case 'holy':
      if (++g.passive % SEAL_EVERY !== 0) break;
      burst('holySmite', SEAL_RADIUS, e.dmg * SEAL_HIT);
      heal(e, e.maxHp * SEAL_HEAL);
      break;
    case 'ivory':
      if (!g.charged) break;
      g.charged = false;
      burst('fireImpact', CHARGED_RADIUS, e.dmg * CHARGED_HIT);
      break;
    case 'fury':
      g.passive = world.time < g.passiveUntil ? Math.min(FRENZY_MAX, g.passive + 1) : 1;
      g.passiveUntil = world.time + FRENZY_SECONDS;
      e.attackTimer /= 1 + FRENZY_STEP * g.passive;
      break;
    case 'wild':
      g.passive = g.prey === target ? g.passive + 1 : 1;
      g.prey = target;
      if (g.passive % PREY_EVERY !== 0) break;
      world.emit(['s', 'heavyShot', round1(target.x), round1(target.z), 2]);
      dealDamage(world, target, e.dmg * PREY_HIT, 'phys', e);
      break;
  }
}

export function learnSkill(world: World, p: PlayerState, slot: number): string | null {
  const g = p.growth;
  const problem = learnProblem(slot, kitOf(p), g.level, g.points);
  if (problem) return problem;
  g.points--;
  g.skills[slot]++;
  refreshHeroSkills(world, p);
  return null;
}

/** Choosing a path teaches its ultimate, so it costs the point of that first rank. */
export function takePath(world: World, p: PlayerState, index: number): string | null {
  const g = p.growth;
  if (p.heroPath >= 0) return 'Tướng đã chọn con đường của mình.';
  if (g.level < levelFor(ULTIMATE, 1)) return `Con đường của tướng mở ở cấp ${levelFor(ULTIMATE, 1)}.`;
  if (g.points <= 0) return 'Tướng chưa có điểm kỹ năng.';
  g.points--;
  g.skills[ULTIMATE] = 1;
  p.heroPath = index;
  refreshPlayer(world, p);
  world.emit(['a', `${p.name}: tướng đi theo đường ${HERO_PATHS[p.faction][index].name}!`]);
  return null;
}

export function evolveSkill(world: World, p: PlayerState, slot: number, index: number): string | null {
  const choice = HERO_KITS[p.faction].skills[slot]?.evolutions[index];
  if (!choice || !canEvolve(slot, kitOf(p))) return 'Chiêu này chưa tiến hóa được.';
  p.growth.evolutions[slot] = index;
  refreshHeroSkills(world, p);
  world.emit(['a', `${p.name}: ${heroSkill(p.faction, slot, kitOf(p))!.name} tiến hóa thành ${choice.name}!`]);
  return null;
}
