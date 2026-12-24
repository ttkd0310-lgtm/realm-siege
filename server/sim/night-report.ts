// Keeps count of what happened during a night, so that dawn can show every player what they achieved.
import type { NightReport } from '../../shared/protocol.ts';
import type { Entity } from './sim-types.ts';
import type { World } from './world.ts';

/** A flawless night is worth this many extra card rerolls the next day. */
const FLAWLESS_REROLLS = 1;

export interface NightLog {
  night: number;
  startedAt: number;
  keepHp: number;
  breaches: number;
  /** Per player id. */
  gold: number[];
  kills: number[];
  heroKills: number[];
  heroFalls: number[];
  /** Kills per squad building. */
  squads: Map<number, number>;
}

export function openLog(world: World): NightLog {
  const zeros = (): number[] => world.players.map(() => 0);
  return {
    night: world.night, startedAt: world.time, keepHp: world.keepHp, breaches: 0,
    gold: zeros(), kills: zeros(), heroKills: zeros(), heroFalls: zeros(), squads: new Map(),
  };
}

export function logGold(world: World, playerId: number, amount: number): void {
  if (world.nightLog) world.nightLog.gold[playerId] = (world.nightLog.gold[playerId] ?? 0) + amount;
}

export function logKill(world: World, playerId: number, killer: Entity): void {
  const log = world.nightLog;
  if (!log) return;
  log.kills[playerId] = (log.kills[playerId] ?? 0) + 1;
  if (killer.def.cls === 'hero') log.heroKills[playerId] = (log.heroKills[playerId] ?? 0) + 1;
  else if (killer.home?.unit) log.squads.set(killer.home.id, (log.squads.get(killer.home.id) ?? 0) + 1);
}

/** Closes the night that was just survived. `keepHp` is the keep as the night left it, before repairs. */
export function closeLog(world: World, keepHp: number): void {
  const log = world.nightLog;
  world.nightLog = null;
  if (!log) return;
  world.report = {
    night: log.night, seconds: Math.round(world.time - log.startedAt),
    players: world.players.map(p => {
      const stars: [boolean, boolean, boolean] = [keepHp >= log.keepHp, log.breaches === 0, !log.heroFalls[p.id]];
      const won = stars.filter(Boolean).length;
      p.stars += won;
      if (won === stars.length) p.rerolls += FLAWLESS_REROLLS;
      let best: { unit: string; kills: number } | null = null;
      for (const b of world.buildings) {
        const kills = b.owner === p.id && b.unit ? log.squads.get(b.id) ?? 0 : 0;
        if (kills > (best?.kills ?? 0)) best = { unit: b.unit!.id, kills };
      }
      return { stars, kills: log.kills[p.id] ?? 0, heroKills: log.heroKills[p.id] ?? 0, gold: Math.round(log.gold[p.id] ?? 0), best };
    }),
  };
}
