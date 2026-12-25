// Keeps the plan of the night from the players until they pay for it or it is upon them.
import { SIDE_NAMES } from '../../shared/game-constants.ts';
import type { ForecastView } from '../../shared/protocol.ts';
import { OPEN_NIGHTS, scoutCost, type ScoutWhat } from '../../shared/scouting.ts';
import { plotDef } from '../../shared/plots.ts';
import { strikeDef, type StrikeId } from '../../shared/strikes.ts';
import type { PlayerState } from './sim-types.ts';
import { followAttacks } from './squad-posts.ts';
import type { World } from './world.ts';

/** What the team knows of tonight. */
export interface Intel { horde: boolean; strikes: Set<StrikeId> }
export const newIntel = (): Intel => ({ horde: false, strikes: new Set() });

/** Morning. A night fought again holds no secrets. */
export function hideNight(world: World, again: boolean): void {
  const open = again || world.night <= OPEN_NIGHTS;
  world.intel = { horde: open, strikes: new Set(open ? world.strikes.map(s => s.id) : []) };
}

export function scout(world: World, p: PlayerState, what: ScoutWhat): string | null {
  if (world.phase !== 'day') return 'Trinh sát chỉ chịu ra khỏi thành lúc còn sáng.';
  const { intel } = world;
  if (what === 'horde' ? intel.horde : what === 'strike' ? world.strikes.every(s => intel.strikes.has(s.id)) : !world.plots.some(o => o.stage === 'trace' && !o.seen)) return 'Đã dò ra hết rồi.';
  const cost = scoutCost(what, world.night, world.players.length);
  if (p.gold < cost) return `Không đủ vàng, cần ${cost}.`;
  p.gold -= cost;
  reveal(world, what, 'Trinh sát');
  return null;
}

/** A returning hero tells the whole team what they saw, skipping already known reports. */
export function explore(world: World): void {
  if (!world.intel.horde) reveal(world, 'horde', 'Tướng');
  reveal(world, 'strike', 'Tướng');
}

function reveal(world: World, what: ScoutWhat, who: 'Trinh sát' | 'Tướng'): void {
  const { intel } = world;
  if (what === 'plot') {
    const plot = world.plots.find(o => o.stage === 'trace' && !o.seen)!, def = plotDef(plot.id);
    plot.seen = true;
    world.emit(['a', `Trinh sát bò về, tóc còn dính lá: chúng định làm ${def.name} ở mặt ${SIDE_NAMES[plot.side]}!`]);
    return;
  }
  if (what === 'strike') {
    const hidden = world.strikes.find(s => !intel.strikes.has(s.id));
    if (!hidden) return;
    intel.strikes.add(hidden.id);
    world.emit(['a', `${who === 'Tướng' ? 'Tướng báo tin' : 'Trinh sát thở không ra hơi'}: ${strikeDef(hidden.id).name} sẽ tới mặt ${SIDE_NAMES[hidden.side]}!`]);
    return;
  }
  intel.horde = true;
  world.attackSides = world.plannedSides;
  followAttacks(world);
  world.emit(['a', `${who === 'Tướng' ? 'Tướng báo tin' : 'Trinh sát về tới nơi, mất một chiếc giày'}: quái sẽ đánh mặt ${world.attackSides.map(s => SIDE_NAMES[s]).join(', ')}.`]);
}

/** The forecast as the players may see it. */
export function shownForecast(world: World, f: ForecastView): ForecastView {
  const seen = world.intel.horde || world.phase === 'night', strikes = f.strikes.filter(s => world.intel.strikes.has(s.id));
  return { ...f, scouted: seen, kinds: seen ? f.kinds : [], elites: seen ? f.elites : 0, strikes, hidden: f.strikes.length - strikes.length };
}
