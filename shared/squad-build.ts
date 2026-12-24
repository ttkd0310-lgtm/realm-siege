// A squad as a character being built: base job, school, skill slots, sigils, advanced and
// legendary jobs. Pure rules, used by the simulation and by the panels that explain them.
import { ACTORS, findActor } from './actor-catalog.ts';
import type { ActorDef, FactionId, SkillDef } from './actor-types.ts';
import { findFusion, fusionById, FUSIONS, type Fusion } from './job-fusions.ts';
import { SCHOOLS, type School } from './job-schools.ts';
import { MAX_SIGILS, readySkill, SIGILS, type CommonSigil, type ReadySkill, type SigilId } from './sigil-catalog.ts';
import { TECH_NODES, techSum } from './tech-catalog.ts';
import type { TechMod } from './tech-types.ts';

export const LEGEND_NIGHT = 8;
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
export interface SkillSlot { source: string; sigils: SigilId[]; evo?: 0 | 1 | string }

export interface SquadBuild {
  /** 0 base, 1 school, 2 advanced, 3 legendary. */
  tier: 0 | 1 | 2 | 3;
  slots: SkillSlot[];
  fusion?: string;
}

export const newBuild = (unitId: string): SquadBuild => ({ tier: 0, slots: [{ source: unitId, sigils: [] }] });

/** What the player's tech tree allows for all their squads. */
export interface SquadRules { mainSigils: number; extraSlots: number; sigils: ReadonlySet<CommonSigil> }
export function squadRules(faction: FactionId, tech: Iterable<string>): SquadRules {
  const owned = new Set(tech);
  const waiting = new Set(TECH_NODES.filter(n => n.faction === faction && !owned.has(n.id)).flatMap(n => n.sigils));
  return { mainSigils: MAX_SIGILS + techSum(owned, 'mainSigils'), extraSlots: techSum(owned, 'extraSlot'), sigils: new Set(SIGILS.map(s => s.id).filter(id => !waiting.has(id))) };
}

/** Slots learned by card at a house level; legendary slots come on top. */
export const slotLimit = (level: number, rules: SquadRules): number => Math.max(1, level + rules.extraSlots);
export const learnedSlots = (b: SquadBuild): SkillSlot[] => b.slots.filter((s, i) => i === 0 || s.evo === undefined);

export function slotSkill(slot: SkillSlot): SkillDef | undefined {
  if (slot.evo === undefined) return findActor(slot.source)?.skill;
  if (typeof slot.evo === 'string') return fusionById(slot.evo)?.skill;
  return schoolOf(slot.source)?.advanced[slot.evo].skill;
}

export function readySlots(b: SquadBuild): ReadySkill[] {
  const out: ReadySkill[] = [];
  for (const slot of b.slots) {
    const def = slotSkill(slot);
    if (def) out.push(readySkill(def, slot.sigils, slot.evo !== undefined));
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
  if (b.slots.some(s => s.sigils.includes('own'))) mods.push(...(schoolOf(unit.id)?.own.mods ?? []));
  const tier = JOB_TIER_BONUS[b.tier];
  if (tier > 0) mods.push({ stat: 'dmg', value: tier }, { stat: 'hp', value: tier });
  return mods;
}

export type Card =
  | { t: 'sigil'; squad: number; slot: number; sigil: SigilId }
  | { t: 'skill'; squad: number; source: string }
  | { t: 'gold'; amount: number };

export interface SquadRef { id: number; unit: ActorDef; level: number; build: SquadBuild; rules: SquadRules }

/** Every card that could help a squad right now. */
export function cardsFor(s: SquadRef): Card[] {
  const cards: Card[] = [];
  const school = schoolOf(s.unit.id), keys = school?.advanced.map(a => a.catalyst) ?? [];
  s.build.slots.forEach((slot, i) => {
    // The last mark of the main skill is kept for one that opens an advanced job, or the squad could never rise.
    // It is offered even while the tech tree still withholds that mark.
    const last = i === 0 && s.build.tier <= 1 && slot.sigils.length === s.rules.mainSigils - 1 && !keys.some(k => slot.sigils.includes(k));
    if (last && !school) return;
    if (slot.sigils.length >= (i === 0 ? s.rules.mainSigils : MAX_SIGILS) || (i > 0 && slot.evo !== undefined)) return;
    for (const sigil of SIGILS) if ((last ? keys.includes(sigil.id) : s.rules.sigils.has(sigil.id)) && !slot.sigils.includes(sigil.id)) cards.push({ t: 'sigil', squad: s.id, slot: i, sigil: sigil.id });
    if (i === 0 && !last && school && !slot.sigils.includes('own')) cards.push({ t: 'sigil', squad: s.id, slot: 0, sigil: 'own' });
  });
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

export function cardIsValid(c: Card, squads: ReadonlyArray<SquadRef>): boolean {
  if (c.t === 'gold') return true;
  const s = squads.find(x => x.id === c.squad);
  return !!s && cardsFor(s).some(o => JSON.stringify(o) === JSON.stringify(c));
}

/** Advanced branches a squad has the recipe for. */
export function readyBranches(s: SquadRef): Array<0 | 1> {
  const school = schoolOf(s.unit.id);
  const main = s.build.slots[0];
  if (!school || s.build.tier !== 1 || s.level < 3 || main.sigils.length < MAX_SIGILS) return [];
  return ([0, 1] as const).filter(i => main.sigils.includes(school.advanced[i].catalyst as CommonSigil));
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
