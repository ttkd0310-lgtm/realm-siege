// Turns bought tech nodes, support buildings and squad builds into per-class
// multipliers and derives the fighting stats of a unit from its catalog entry.
import type { ActorClass, ActorDef } from '../../shared/actor-types.ts';
import { TIER_COOLDOWN_MULT, TIER_DMG_MULT, TIER_HP_MULT } from '../../shared/game-constants.ts';
import { techNode, type TechMod, type TechStat } from '../../shared/tech-catalog.ts';

export type PlayerMods = Record<TechStat, Partial<Record<ActorClass | 'all', number>>>;

const STATS: TechStat[] = [
  'dmg', 'hp', 'cooldown', 'range', 'attackSpeed', 'squadSize', 'refill', 'wallHp', 'towerDmg', 'gold', 'healPower',
  'lifesteal', 'burn', 'chill', 'pierce', 'cleave', 'giantSlayer', 'executioner', 'crit', 'stunChance', 'mark',
  'thorns', 'dodge', 'lastStand', 'wallCover', 'bloodlust', 'secondWind', 'skillRadius', 'skillEcho', 'sunder',
  'giantCap', 'squadCap', 'interest', 'heroAura',
  'moreSigils', 'quickRise', 'extraSlot', 'tempo', 'reaction', 'evoTwice', 'freeSchool', 'nightMove', 'salvage', 'influence', 'influenceStack', 'towerBurst', 'ballista',
  'catapultFire', 'wallBlast', 'wallReflect', 'moat', 'moatDmg', 'bulwark', 'eggEarly', 'beastWide', 'beastEcho', 'beastRebirth', 'soleBeast', 'rally',
  'rage', 'sortieDmg', 'longshot',
];

export function emptyMods(): PlayerMods {
  return Object.fromEntries(STATS.map(s => [s, {}])) as PlayerMods;
}

/** A copy of `base` with extra modifiers added on top. */
export function withMods(base: PlayerMods, extra: Iterable<TechMod>): PlayerMods {
  const mods = Object.fromEntries(STATS.map(s => [s, { ...base[s] }])) as PlayerMods;
  for (const mod of extra) {
    const cls = mod.cls ?? 'all';
    mods[mod.stat][cls] = (mods[mod.stat][cls] ?? 0) + mod.value;
  }
  return mods;
}

/** Rebuilds a player's modifiers from tech plus the levels of their aura buildings. */
export function computeMods(tech: Iterable<string>, spireLevel: number, arenaLevel: number): PlayerMods {
  const extra: TechMod[] = [];
  for (const id of tech) extra.push(...(techNode(id)?.mods ?? []));
  if (spireLevel > 0) extra.push({ stat: 'cooldown', value: -0.1 * spireLevel });
  if (arenaLevel > 0) extra.push({ stat: 'dmg', cls: 'melee', value: 0.1 * arenaLevel });
  return withMods(emptyMods(), extra);
}

export function modOf(mods: PlayerMods, stat: TechStat, cls: ActorClass): number {
  return (mods[stat].all ?? 0) + (mods[stat][cls] ?? 0);
}

/** Chances and damage cuts stop here however many sources add up, so nothing becomes immortal. */
const PERK_CAPS: Partial<Record<TechStat, number>> = {
  dodge: 0.5, lastStand: 0.7, wallCover: 0.6, crit: 0.75, stunChance: 0.35, skillEcho: 0.5, sunder: 1,
};

/** A player unit's value for a perk, from its own squad when it has one; monsters have none. */
export function perkOf(
  players: ReadonlyArray<{ mods: PlayerMods }>, e: { team: 0 | 1; owner: number; def: ActorDef; mods: PlayerMods | null }, stat: TechStat,
): number {
  if (e.team !== 0) return 0;
  const mods = e.mods ?? players[e.owner]?.mods;
  return mods ? Math.min(PERK_CAPS[stat] ?? Infinity, modOf(mods, stat, e.def.cls)) : 0;
}

export interface UnitStats {
  maxHp: number;
  dmg: number;
  range: number;
  interval: number;
  cooldownMult: number;
}

/** Additive fractions on top of tech, earned by one squad's house formations. */
export interface StatBonus { range: number; cooldown: number; hp: number }

export function unitStats(def: ActorDef, level: number, mods: PlayerMods | null, bonus: StatBonus | null = null): UnitStats {
  const tier = Math.max(0, Math.min(2, level - 1));
  const m = (stat: TechStat) => (mods ? modOf(mods, stat, def.cls) : 0);
  return {
    maxHp: Math.round(def.hp * TIER_HP_MULT[tier] * (1 + m('hp') + (bonus?.hp ?? 0))),
    dmg: def.dmg * TIER_DMG_MULT[tier] * (1 + m('dmg')),
    range: def.range > 6 ? def.range * (1 + m('range') + (bonus?.range ?? 0)) : def.range,
    interval: def.interval / (1 + m('attackSpeed')),
    cooldownMult: Math.max(0.4, TIER_COOLDOWN_MULT[tier] * (1 + m('cooldown') + (bonus?.cooldown ?? 0))),
  };
}

export function squadSize(def: ActorDef, mods: PlayerMods): number {
  return def.cls === 'giant' ? 1 : def.squad + Math.round(modOf(mods, 'squadSize', def.cls));
}
