// What is known of the coming night. By day only rumours: which army, whether a boss, tonight's twist
// and how many strike forces. The rest is bought from scouts, or seen when it is already on its way.
import { GOLD_PER_NIGHT } from './wave-table.ts';

/** `horde`: the sides under attack, the kinds and the elites. `strike`: one strike force more. `plot`: what one set of strange tracks means. */
export type ScoutWhat = 'horde' | 'strike' | 'plot';
export const SCOUT_WHAT: ReadonlyArray<ScoutWhat> = ['horde', 'strike', 'plot'];

/** The first night is plain and there to learn on, so nobody has to pay for it. */
export const OPEN_NIGHTS = 1;
const SHARE: Record<ScoutWhat, number> = { horde: 0.07, strike: 0.05, plot: 0.05 };

/** One player pays and the whole team knows; measured against what a player earned the night before. */
export function scoutCost(what: ScoutWhat, night: number, players: number): number {
  const earned = GOLD_PER_NIGHT[Math.max(0, Math.min(GOLD_PER_NIGHT.length, night - 1) - 1)] ?? 0;
  return Math.round((earned * SHARE[what] * (0.5 + 0.5 * Math.max(1, players))) / 5) * 5;
}
