// What everybody did during a night, blow by blow, so that dawn can tell each choice from the next.
// Whatever deals harm runs inside a "deed" that says which choice is behind it: `during` sets it, and
// delayed blows, shots, zones, burns and summons carry it along.
import type { PlotId } from '../../shared/plots.ts';
import type { PickDeed, SignUnit } from '../../shared/protocol.ts';
import type { RelicId } from '../../shared/hero-relics.ts';
import { FOCUS_POWER, type SigilId } from '../../shared/sigil-catalog.ts';
import type { StrikeId } from '../../shared/strikes.ts';
import { HERO_SQUAD } from '../../shared/squad-build.ts';
import type { Building, Entity } from './sim-types.ts';
import { sign } from './live-signs.ts';
import { PREP_UNIT, RELIC_UNIT, sigilUnit } from './night-report.ts';
import type { World } from './world.ts';

export interface Deed {
  owner: number;
  /** House of the caster, or HERO_SQUAD. */
  squad: number;
  /** Sigils that shaped the skill. */
  sigils: ReadonlyArray<SigilId>;
  /** The card that brought the skill: the actor it came from, 'rise', or null for one nobody chose. */
  card: string | null;
  /** The sigil this very blow would not exist without. */
  extra: SigilId | null;
  relic: RelicId | null;
  trap: PlotId | null;
}
export const NO_DEED: Deed = { owner: -1, squad: HERO_SQUAD, sigils: [], card: null, extra: null, relic: null, trap: null };

/** Runs something as part of a deed. */
export function during<T>(world: World, deed: Deed | null, run: () => T): T {
  const before = world.deed;
  world.deed = deed;
  try { return run(); } finally { world.deed = before; }
}
export const within = <T>(world: World, more: Partial<Deed>, run: () => T): T => during(world, world.deed && { ...world.deed, ...more }, run);

/**
 * The same skill without a sigil: how hard one blow would have been, as a share of what it was, and how many
 * casts there would have been for each one now. See the numbers in sigil-catalog.ts.
 */
const WITHOUT: Partial<Record<SigilId, { blow: number; casts: number }>> = {
  double: { blow: 1 / 0.6, casts: 1 }, wide: { blow: 1 / 0.85, casts: 1 }, focus: { blow: 1 / FOCUS_POWER, casts: 1 },
  quick: { blow: 1 / 0.9, casts: 0.75 }, trail: { blow: 1 / 0.7, casts: 1 }, echo: { blow: 1, casts: 1.15 },
};

const key = (owner: number, what: PickDeed['what'], squad: number, ref: string): string => `${owner}:${what}:${squad}:${ref}`;
export function credit(world: World, owner: number, what: PickDeed['what'], squad: number, ref: string, amount: number): void {
  const log = world.nightLog;
  if (!log) return;
  const k = key(owner, what, squad, ref);
  log.picks.set(k, (log.picks.get(k) ?? 0) + amount);
  const [card, unit] = ref.split('/') as [string, SignUnit | undefined];
  // A learned skill is told by what it does, not by how often it goes off: that is there to be seen.
  if (card === 'skill' || unit === 'times') return;
  sign(world, owner, squad, what, card, amount, unit ?? (what === 'prep' ? PREP_UNIT[ref as StrikeId] ?? 'stopped' : what !== 'reward' ? 'kills' : RELIC_UNIT[ref as RelicId] ?? sigilUnit(ref as SigilId)));
}
export const credited = (picks: ReadonlyMap<string, number>, owner: number, what: PickDeed['what'], squad: number, ref: string): number | undefined => picks.get(key(owner, what, squad, ref));

/** The house a fighter came from; a summons belongs to whoever called it. */
export const houseOf = (e: Entity): Building | null => e.home ?? e.calledBy;

/** Books harm done to the horde by one of ours: the force of the blow, and the life it met. */
export function noteHarm(world: World, source: Entity | null, force: number, life: number): void {
  const log = world.nightLog, amount = Math.min(force, life);
  if (!log || source?.team !== 0 || source.owner < 0) return;
  const house = houseOf(source);
  log.harm[source.owner] = (log.harm[source.owner] ?? 0) + amount;
  if (house) log.squadHarm.set(house.id, (log.squadHarm.get(house.id) ?? 0) + amount);
  else log.heroHarm[source.owner] = (log.heroHarm[source.owner] ?? 0) + amount;
  const deed = world.deed ?? source.deed;
  if (!deed || deed.owner !== source.owner) return;
  if (deed.relic) credit(world, deed.owner, 'reward', HERO_SQUAD, deed.relic, amount);
  noteSkill(world, deed, amount, 'damage');
  for (const id of deed.sigils) {
    const without = WITHOUT[id];
    if (deed.extra === id) credit(world, deed.owner, 'reward', deed.squad, id, amount);
    // A blow that kills either way is worth the same either way.
    else if (without) credit(world, deed.owner, 'reward', deed.squad, id, amount - Math.min(life, force * without.blow) * without.casts);
  }
}

/** Books what a skill did, for the squad and for the card that brought it. */
export function noteSkill(world: World, deed: Deed, amount: number, unit: 'damage' | 'healed' | 'times'): void {
  credit(world, deed.owner, 'reward', deed.squad, `skill/${unit}`, amount);
  if (deed.card) credit(world, deed.owner, 'reward', deed.squad, `${deed.card}/${unit}`, amount);
}

/** A sigil changed something that the harm of the blow alone does not show. */
export function noteSigil(world: World, id: SigilId, amount: number): void {
  const deed = world.deed;
  if (deed?.sigils.includes(id)) credit(world, deed.owner, 'reward', deed.squad, id, amount);
}
/** A blow on someone whom only the wider reach has found is all the sigil's own. */
export const ifFar = <T>(world: World, far: boolean, run: () => T): T => (far && world.deed?.extra === null ? within(world, { extra: 'wide' }, run) : run());

export function noteHeal(world: World, amount: number): void {
  if (world.deed && world.deed.owner >= 0 && amount > 0) noteSkill(world, world.deed, amount, 'healed');
}

/** One of the horde has fallen. */
export function noteFall(world: World, e: Entity, source: Entity | null): void {
  const log = world.nightLog;
  if (!log) return;
  const trap = world.deed?.trap;
  if (trap) {
    credit(world, world.deed!.owner, 'trap', HERO_SQUAD, trap, 1);
    if (e.plot === trap) bump(log.trapped, trap);
    return;
  }
  const house = source && houseOf(source), plot = house && world.plots.find(p => p.ambush?.sprung && p.ambush.house === house.id);
  if (!plot) return;
  credit(world, house.owner, 'ambush', house.id, plot.id, 1);
  if (e.plot === plot.id) bump(log.ambushed, plot.id);
}
function bump<K>(m: Map<K, number>, k: K): void { m.set(k, (m.get(k) ?? 0) + 1); }

/** A measure against a strike force did its work; with `once`, a monster counts a single time. */
export function notePrep(world: World, id: StrikeId, amount = 1, once: Entity | null = null): void {
  const log = world.nightLog, owner = world.preps.get(id);
  if (!log || owner === undefined) return;
  if (once) {
    const met = log.stopped.get(id) ?? new Set<Entity>();
    if (met.has(once)) return;
    log.stopped.set(id, met.add(once));
  }
  credit(world, owner, 'prep', HERO_SQUAD, id, amount);
}

/** Harm to a piece of wall, and who did it. */
export function noteWall(world: World, id: number, by: string, amount: number): void {
  const log = world.nightLog;
  if (!log) return;
  const wounds = log.wallHarm.get(id) ?? new Map<string, number>();
  log.wallHarm.set(id, wounds.set(by, (wounds.get(by) ?? 0) + amount));
}
