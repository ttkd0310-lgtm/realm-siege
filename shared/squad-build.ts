// A squad as a character being built: base job, school, skill slots, sigils, advanced and
// legendary jobs, and the rewards that build it. Pure rules, used by the simulation and by the panels that explain them.
import { ACTORS, findActor } from './actor-catalog.ts';
import type { ActorDef, FactionId, SkillDef } from './actor-types.ts';
import { findFusion, fusionById, FUSIONS, type Fusion } from './job-fusions.ts';
import { SCHOOLS, type School } from './job-schools.ts';
import type { RelicId } from './hero-relics.ts';
import { MAX_SIGILS, readySkill, SIGILS, type CommonSigil, type ReadySkill, type SigilId } from './sigil-catalog.ts';
import { TECH_NODES, techSum } from './tech-catalog.ts';
import type { TechMod } from './tech-types.ts';

export const LEGEND_NIGHT = 8;
/** Cards a squad with a school takes before the table offers it an advanced job. */
export const RISE_CARDS = 3;
/** Stands for the hero wherever a reward names a squad. */
export const HERO_SQUAD = -1;
/** Extra health and damage by job tier: base, school, advanced, legendary. */
export const JOB_TIER_BONUS = [0, 0, 0.25, 0.6];

const schoolById = new Map(SCHOOLS.map(s => [s.id, s]));
export const schoolOf = (unitId: string | undefined): School | undefined => (unitId ? schoolById.get(unitId) : undefined);
export const isBaseJob = (unit: ActorDef): boolean => /_(militia|hunter|apprentice)$/.test(unit.id);

/** The squads a player can raise from nothing. */
export const baseJobsOf = (faction: FactionId): ActorDef[] => ACTORS.filter(a => a.faction === faction && isBaseJob(a));
/** Schools open to a squad: same faction, same way of fighting. */
export const schoolsFor = (unit: ActorDef): ActorDef[] => ACTORS.filter(a => a.faction === unit.faction && a.cls === unit.cls && schoolById.has(a.id));

/** One skill slot. `evo` picks an evolved form: 0 or 1 for the school's branches, or a fusion id. */
export interface SkillSlot { source: string; evo?: 0 | 1 | string }

export interface SquadBuild {
  /** 0 base, 1 school, 2 advanced, 3 legendary. */
  tier: 0 | 1 | 2 | 3;
  slots: SkillSlot[];
  /** They bend every skill of the squad. */
  sigils: SigilId[];
  fusion?: string;
}

export const newBuild = (unitId: string): SquadBuild => ({ tier: 0, slots: [{ source: unitId }], sigils: [] });

/** What the player's tech tree allows for all their squads. */
export interface SquadRules { sigilRoom: number; extraSlots: number; riseCards: number; sigils: ReadonlySet<CommonSigil> }
export function squadRules(faction: FactionId, tech: Iterable<string>): SquadRules {
  const owned = new Set(tech);
  const waiting = new Set(TECH_NODES.filter(n => n.faction === faction && !owned.has(n.id)).flatMap(n => n.sigils));
  return { sigilRoom: MAX_SIGILS + techSum(owned, 'moreSigils'), extraSlots: techSum(owned, 'extraSlot'), riseCards: Math.max(1, RISE_CARDS - techSum(owned, 'quickRise')), sigils: new Set(SIGILS.map(s => s.id).filter(id => !waiting.has(id))) };
}

/** Slots learned by card at a house level; legendary slots come on top. */
export const slotLimit = (level: number, rules: SquadRules): number => Math.max(1, level + rules.extraSlots);
export const learnedSlots = (b: SquadBuild): SkillSlot[] => b.slots.filter((s, i) => i === 0 || s.evo === undefined);
/** Cards the squad has taken so far. */
export const cardsTaken = (b: SquadBuild): number => b.sigils.length + learnedSlots(b).length - 1;

export function slotSkill(slot: SkillSlot): SkillDef | undefined {
  if (slot.evo === undefined) return findActor(slot.source)?.skill;
  if (typeof slot.evo === 'string') return fusionById(slot.evo)?.skill;
  return schoolOf(slot.source)?.advanced[slot.evo].skill;
}

export function readySlots(b: SquadBuild): ReadySkill[] {
  const out: ReadySkill[] = [];
  for (const slot of b.slots) {
    const def = slotSkill(slot);
    if (def) out.push(readySkill(def, b.sigils, slot.evo !== undefined));
  }
  return out;
}

export function jobName(unit: ActorDef, b: SquadBuild): string {
  const fusion = b.fusion ? fusionById(b.fusion) : undefined;
  if (fusion) return fusion.job;
  const evo = b.slots[0]?.evo;
  if (typeof evo === 'number') return `${b.tier === 3 ? 'Đại ' : ''}${schoolOf(unit.id)?.advanced[evo].job ?? unit.name}`;
  return unit.name;
}

/** Everything the squad's own build adds to its fighters, as tech-style modifiers. */
export function buildMods(unit: ActorDef, b: SquadBuild): TechMod[] {
  const mods: TechMod[] = [];
  const fusion = b.fusion ? fusionById(b.fusion) : undefined;
  const schools = fusion ? fusion.schools : [unit.id];
  for (const id of schools) mods.push(...(schoolOf(id)?.mechanic.mods ?? []));
  if (b.sigils.includes('own')) mods.push(...(schoolOf(unit.id)?.own.mods ?? []));
  const tier = JOB_TIER_BONUS[b.tier];
  if (tier > 0) mods.push({ stat: 'dmg', value: tier }, { stat: 'hp', value: tier });
  return mods;
}

/** An advanced job by one of its two branches, or a legendary one: both branches in one squad, or two squads in one. */
export type RiseUse = 'branch0' | 'branch1' | 'pure' | 'fuse';
/** Everything a player can choose on the reward table; one command takes any of them. */
export type Reward =
  | { t: 'sigil'; squad: number; sigil: SigilId }
  | { t: 'skill'; squad: number; source: string }
  | { t: 'rise'; squad: number; use: RiseUse; /** The squad that is given up for a fusion, or -1. */ partner: number }
  | { t: 'relic'; id: RelicId }
  | { t: 'gold'; amount: number };

export interface SquadRef { id: number; unit: ActorDef; level: number; build: SquadBuild; rules: SquadRules }

/** Every card that could help a squad right now. */
export function cardsFor(s: SquadRef): Reward[] {
  const cards: Reward[] = [], has = s.build.sigils;
  if (has.length < s.rules.sigilRoom) {
    for (const { id } of SIGILS) if (s.rules.sigils.has(id) && !has.includes(id)) cards.push({ t: 'sigil', squad: s.id, sigil: id });
    if (schoolOf(s.unit.id) && !has.includes('own')) cards.push({ t: 'sigil', squad: s.id, sigil: 'own' });
  }
  if (learnedSlots(s.build).length < slotLimit(s.level, s.rules)) {
    const known = new Set(s.build.slots.map(x => x.source));
    for (const a of ACTORS) {
      // Skills made for the front line are useless from the top of a wall.
      if (a.cls === 'melee' && s.unit.cls !== 'melee') continue;
      if (a.faction === s.unit.faction && schoolById.has(a.id) && a.skill && !known.has(a.id)) cards.push({ t: 'skill', squad: s.id, source: a.id });
    }
  }
  return cards;
}

/** Sigils the hero could still take; they bend all of its skills. */
export const heroCards = (has: ReadonlyArray<SigilId>, rules: SquadRules): Reward[] => (has.length >= MAX_SIGILS ? []
  : SIGILS.filter(x => rules.sigils.has(x.id) && !has.includes(x.id)).map((x): Reward => ({ t: 'sigil', squad: HERO_SQUAD, sigil: x.id })));

const readyForAdvanced = (s: SquadRef): boolean => s.build.tier === 1 && !!schoolOf(s.unit.id) && cardsTaken(s.build) >= s.rules.riseCards;

/** The higher jobs a squad has earned, as cards for the table. */
export function risesFor(s: SquadRef, squads: ReadonlyArray<SquadRef>, night: number): Reward[] {
  const rise = (use: RiseUse, partner = -1): Reward => ({ t: 'rise', squad: s.id, use, partner });
  if (readyForAdvanced(s)) return [rise('branch0'), rise('branch1')];
  if (s.build.tier !== 2 || night < LEGEND_NIGHT) return [];
  return [rise('pure'), ...fusionChoices(s, squads).map(c => rise('fuse', c.partner))];
}

/** What a squad still lacks for its advanced job; null once it has one or cannot get one. */
export function riseNeeds(s: SquadRef): { school: boolean; cards: number; of: number } | null {
  return s.build.tier > 1 ? null : { school: s.build.tier === 1, cards: Math.min(s.rules.riseCards, cardsTaken(s.build)), of: s.rules.riseCards };
}

export interface FusionChoice { partner: number; fusion: Fusion }
/** Squads of the same player this one could merge with once legendary jobs are open. */
export function fusionChoices(s: SquadRef, squads: ReadonlyArray<SquadRef>): FusionChoice[] {
  if (s.build.tier < 1 || s.build.tier > 2) return [];
  const out: FusionChoice[] = [];
  for (const o of squads) {
    if (o.id === s.id || o.build.tier < 1 || o.build.tier > 2) continue;
    const fusion = findFusion(s.unit.id, o.unit.id);
    if (fusion) out.push({ partner: o.id, fusion });
  }
  return out;
}

export { FUSIONS };
