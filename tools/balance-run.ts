// Balance run: bots play whole matches and print the keep's health after every night.
// Usage: node tools/balance-run.ts [players=1,2,4] [seed]
import { FACTION_IDS } from '../shared/actor-types.ts';
import { Match } from '../server/sim/match.ts';
import { playMatch } from '../tests/match-bot.ts';

const counts = (process.argv[2] ?? '1,2,4').split(',').map(Number);
const seed = Number(process.argv[3] ?? 7);
for (const players of counts) {
  const lineups = players === 1 ? FACTION_IDS.map(f => [f]) : [FACTION_IDS.slice(0, players)];
  for (const lineup of lineups) {
    const match = new Match(seed);
    lineup.forEach((f, i) => match.addPlayer(`P${i}`, f));
    match.start();
    const t0 = performance.now();
    const { phase, reports } = playMatch(match);
    const nights = reports.map(r => `${r.night}:${r.keep}${r.breaches ? `b${r.breaches}` : ''}/${r.seconds}s/p${r.peak}`).join(' ');
    console.log(`${players}p ${lineup.join('+')} -> ${phase} in ${Math.round((performance.now() - t0) / 1000)}s real\n   ${nights}`);
  }
}
