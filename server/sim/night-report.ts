// Keeps count of what happened during a night, so that dawn can show every player what they achieved.
import { STRUCTURE_SPOTS } from '../../shared/castle-layout.ts';
import type { RelicId } from '../../shared/hero-relics.ts';
import type { PlotId } from '../../shared/plots.ts';
import type { BreachDeed, NightReport, PickDeed, PlotDeed, SquadDeed } from '../../shared/protocol.ts';
import type { SigilId } from '../../shared/sigil-catalog.ts';
import { HERO_SQUAD } from '../../shared/squad-build.ts';
import type { StrikeId } from '../../shared/strikes.ts';
import { credited, houseOf } from './deeds.ts';
import type { Building, Entity, PlayerState } from './sim-types.ts';
import type { World } from './world.ts';

/** A flawless night is worth this many extra card rerolls the next day. */
const FLAWLESS_REROLLS = 1;
const SQUADS_TOLD = 3;
/** Older choices are told only while they matter most, for good or bad. */
const OLD_PICKS_TOLD = 4;

export interface NightLog {
  night: number;
  startedAt: number;
  keepHp: number;
  /** Pieces of wall and gate that broke, by id. */
  broken: Set<number>;
  /** Harm to each piece, by who did it. */
  wallHarm: Map<number, Map<string, number>>;
  /** Per player id. */
  gold: number[];
  kills: number[];
  heroKills: number[];
  heroFalls: number[];
  harm: number[];
  heroHarm: number[];
  /** Per squad building: kills, harm dealt and members lost. */
  squads: Map<number, number>;
  squadHarm: Map<number, number>;
  fallen: Map<number, number>;
  /** What each choice did; the keys are made in deeds.ts. */
  picks: Map<string, number>;
  /** Monsters each measure has already been counted for. */
  stopped: Map<StrikeId, Set<Entity>>;
  /** Squads whose house was lost: they have earned their line all the same. */
  lostHouses: Building[];
  /** Traps and ambushes ready at dusk, and how many of the gang fell to them. */
  laid: Array<{ what: 'trap' | 'ambush'; plot: PlotId; owner: number; squad: number }>;
  trapped: Map<PlotId, number>;
  ambushed: Map<PlotId, number>;
}

export function openLog(world: World): NightLog {
  world.keepWounds.clear();
  const zeros = (): number[] => world.players.map(() => 0);
  const laid: NightLog['laid'] = [];
  for (const p of world.plots) {
    if (p.trap) laid.push({ what: 'trap', plot: p.id, owner: p.trap.by, squad: HERO_SQUAD });
    const house = p.ambush && world.buildings.find(b => b.id === p.ambush!.house);
    if (house) laid.push({ what: 'ambush', plot: p.id, owner: house.owner, squad: house.id });
  }
  return {
    night: world.night, startedAt: world.time, keepHp: world.keepHp, broken: new Set(), wallHarm: new Map(),
    gold: zeros(), kills: zeros(), heroKills: zeros(), heroFalls: zeros(), harm: zeros(), heroHarm: zeros(),
    squads: new Map(), squadHarm: new Map(), fallen: new Map(), picks: new Map(), stopped: new Map(), lostHouses: [], laid, trapped: new Map(), ambushed: new Map(),
  };
}

export function logGold(world: World, playerId: number, amount: number): void {
  if (world.nightLog) world.nightLog.gold[playerId] = (world.nightLog.gold[playerId] ?? 0) + amount;
}

export function logKill(world: World, playerId: number, killer: Entity): void {
  const log = world.nightLog, house = houseOf(killer);
  if (!log) return;
  log.kills[playerId] = (log.kills[playerId] ?? 0) + 1;
  if (house?.unit) log.squads.set(house.id, (log.squads.get(house.id) ?? 0) + 1);
  else if (killer.def.cls === 'hero') log.heroKills[playerId] = (log.heroKills[playerId] ?? 0) + 1;
}

/** Who brought the keep down, worst first, as shares of all its wounds of the night. */
export function keepBreakers(world: World): Array<[unit: string, percent: number]> {
  const all = [...world.keepWounds.values()].reduce((a, b) => a + b, 0);
  return [...world.keepWounds].sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([id, n]): [string, number] => [id, Math.round((n / all) * 100)]).filter(x => x[1] > 0);
}

/** One line per player for the server log: enough to see why a real match went the way it did. */
export function describePlayers(world: World): object[] {
  return world.players.map(p => {
    const own = world.buildings.filter(b => b.alive && b.owner === p.id);
    return {
      faction: p.faction, gold: Math.round(p.gold), kills: p.kills, stars: p.stars, heroLevel: p.growth.level, heroPoints: p.growth.points,
      rewards: p.cardsDue + p.relicsDue, techPoints: p.techPoints, tech: p.tech.size,
      houses: own.map(b => `${b.unit?.id ?? b.kind}:${b.level}`).join(' '),
    };
  });
}

/** Per side: how many pieces broke and who did most of it. */
function breachesOf(log: NightLog): BreachDeed[] {
  const sides = new Map<number, { count: number; by: Map<string, number> }>();
  for (const id of log.broken) {
    const { side } = STRUCTURE_SPOTS[id], at = sides.get(side) ?? { count: 0, by: new Map<string, number>() };
    sides.set(side, at);
    at.count++;
    for (const [who, n] of log.wallHarm.get(id) ?? []) at.by.set(who, (at.by.get(who) ?? 0) + n);
  }
  return [...sides].map(([side, { count, by }]): BreachDeed => {
    const all = [...by.values()].reduce((a, b) => a + b, 0), [who, n] = [...by].sort((a, b) => b[1] - a[1])[0] ?? ['', 0];
    return { side: side as BreachDeed['side'], count, by: who, percent: all > 0 ? Math.round((n / all) * 100) : 0 };
  }).sort((a, b) => b.count - a.count);
}

const plotsOf = (world: World, log: NightLog): PlotDeed[] => world.plots.map((p): PlotDeed => {
  if (p.stage !== 'foiled') return { id: p.id, side: p.side, end: p.stage === 'done' || p.stage === 'broken' ? p.stage : 'loose', by: null };
  const trap = log.trapped.get(p.id) ?? 0, ambush = log.ambushed.get(p.id) ?? 0, half = p.size / 2;
  return { id: p.id, side: p.side, end: 'foiled', by: p.size === 0 ? 'hero' : trap >= half ? 'trap' : ambush >= half ? 'ambush' : 'fight' };
});

type Unit = PickDeed['unit'];
export const PREP_UNIT: Partial<Record<StrikeId, Unit>> = { leapers: 'damage', moles: 'damage', zealots: 'damage', shellers: 'damage', thieves: 'gold' };
/** Artifacts whose work can be counted. */
export const RELIC_UNIT: Partial<Record<RelicId, Unit>> = { mirror: 'damage', comet: 'damage', phoenix: 'damage', bell: 'damage', hourglass: 'seconds', horn: 'times', thornmail: 'times' };
export const sigilUnit = (id: SigilId): Unit => (id === 'drain' ? 'seconds' : id === 'heavy' ? 'times' : 'damage');

function picksOf(world: World, log: NightLog, p: PlayerState, own: readonly Building[]): PickDeed[] {
  const out: PickDeed[] = [];
  const add = (what: PickDeed['what'], ref: string, squad: number, unit: Unit, amount: number, fresh: boolean): void => {
    out.push({ what, ref, squad, unit, amount: Math.round(amount) || 0, fresh });
  };
  const got = (squad: number, ref: string): number => credited(log.picks, p.id, 'reward', squad, ref) ?? 0;
  const fresh = (squad: number, ref: string): boolean => p.taken.get(`${squad}:${ref}`) === log.night;
  const sigils = (squad: number, ids: readonly SigilId[]): void => {
    // A squad that only heals or shields shows nothing that could be counted for or against most of its sigils.
    const countable = got(squad, 'skill/damage') > 0 || got(squad, 'skill/times') === 0;
    for (const id of ids) if (id !== 'own' && (countable || sigilUnit(id) !== 'damage')) add('reward', id, squad, sigilUnit(id), got(squad, id), fresh(squad, id));
  };
  const skill = (squad: number, ref: string): void => {
    const unit = (['damage', 'healed', 'times'] as const).find(u => got(squad, `${ref}/${u}`) > 0) ?? 'times';
    add('reward', ref, squad, unit, got(squad, `${ref}/${unit}`), fresh(squad, ref));
  };
  for (const b of own) {
    if (!b.build) continue;
    sigils(b.id, b.build.sigils);
    b.build.slots.forEach((s, i) => { if (i > 0 && s.evo === undefined) skill(b.id, s.source); });
    if (b.build.tier >= 2) skill(b.id, 'rise');
  }
  sigils(HERO_SQUAD, p.growth.sigils);
  for (const id of p.growth.relics) {
    const unit = RELIC_UNIT[id];
    if (unit) add('reward', id, HERO_SQUAD, unit, got(HERO_SQUAD, id), fresh(HERO_SQUAD, id));
  }
  for (const l of log.laid) if (l.owner === p.id) add(l.what, l.plot, l.squad, 'kills', credited(log.picks, p.id, l.what, l.squad, l.plot) ?? 0, true);
  for (const [id, by] of world.preps) if (by === p.id) add('prep', id, HERO_SQUAD, PREP_UNIT[id] ?? 'stopped', credited(log.picks, p.id, 'prep', HERO_SQUAD, id) ?? 0, true);
  const wrath = credited(log.picks, p.id, 'wrath', HERO_SQUAD, p.faction);
  if (wrath !== undefined) add('wrath', p.faction, HERO_SQUAD, 'kills', wrath, true);
  const weight = (d: PickDeed): number => Math.abs(d.amount) / (d.unit === 'damage' || d.unit === 'healed' ? 1000 : 1);
  const old = out.filter(d => !d.fresh && d.amount !== 0).sort((a, b) => Number(b.amount < 0) - Number(a.amount < 0) || weight(b) - weight(a)).slice(0, OLD_PICKS_TOLD);
  return [...out.filter(d => d.fresh), ...old];
}

function squadsOf(log: NightLog, own: readonly Building[], share: (n: number) => number): SquadDeed[] {
  const harm = (b: Building): number => log.squadHarm.get(b.id) ?? 0;
  return own.filter(b => harm(b) > 0).sort((a, b) => harm(b) - harm(a)).slice(0, SQUADS_TOLD)
    .map(b => ({ id: b.id, unit: b.unit!.id, tier: b.build?.tier ?? 0, kills: log.squads.get(b.id) ?? 0, share: share(harm(b)), fallen: log.fallen.get(b.id) ?? 0 }));
}

/** Closes the night that is over. `keepHp` is the keep as the night left it, before repairs. */
export function closeLog(world: World, keepHp: number, lost = false): void {
  const log = world.nightLog;
  world.nightLog = null;
  if (!log) return;
  world.report = {
    night: log.night, seconds: Math.round(world.time - log.startedAt), lost, breaches: breachesOf(log), plots: plotsOf(world, log),
    players: world.players.map((p): NightReport['players'][number] => {
      const stars: [boolean, boolean, boolean] = [keepHp >= log.keepHp, log.broken.size === 0, !log.heroFalls[p.id]];
      const won = stars.filter(Boolean).length;
      if (!lost) {
        p.stars += won;
        if (won === stars.length) p.rerolls += FLAWLESS_REROLLS;
      }
      const own = [...new Set([...world.buildings, ...log.lostHouses])].filter(b => b.owner === p.id && b.unit);
      const share = (n: number): number => (log.harm[p.id] > 0 ? Math.round((n / log.harm[p.id]) * 100) : 0);
      let best: { unit: string; kills: number } | null = null;
      for (const b of own) {
        const kills = log.squads.get(b.id) ?? 0;
        if (kills > (best?.kills ?? 0)) best = { unit: b.unit!.id, kills };
      }
      return {
        stars, kills: log.kills[p.id] ?? 0, heroKills: log.heroKills[p.id] ?? 0, gold: Math.round(log.gold[p.id] ?? 0), best,
        heroShare: share(log.heroHarm[p.id] ?? 0), squads: squadsOf(log, own, share), picks: picksOf(world, log, p, own),
      };
    }),
  };
}
