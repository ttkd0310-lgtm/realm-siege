// A newcomer for the tests: sees to everything the advice panel points at, picks the first choice wherever
// there is one, and never touches the hero.
import { schoolsFor } from '../shared/squad-build.ts';
import { botSteps } from '../shared/advice.ts';
import { findActor } from '../shared/actor-catalog.ts';
import type { ChestUse, Command } from '../shared/protocol.ts';
import type { Match } from '../server/sim/match.ts';

/** Springs the traps by night, once most of a gang is at work. Call it now and then. */
export function pullTraps(m: Match, id: number): void {
  if (m.world.phase !== 'night') return;
  for (const p of m.world.plots) {
    const left = p.crew.filter(e => e.alive).length;
    if (p.trap && p.stage === 'work' && p.there > 0 && (p.there >= left || p.progress > 0.6)) m.command(id, { t: 'plot', side: p.side, how: 'pull', id: -1 });
  }
}

/** Follows every piece of advice of one moment; returns the advice that the game refused. */
export function followAdvice(m: Match, id: number): string[] {
  const refused: string[] = [], stuck = new Set<string>();
  for (let guard = 0; guard < 200; guard++) {
    const view = m.view(id);
    const step = botSteps(view, id).find(a => !stuck.has(a.id));
    if (!step) break;
    if (step.id === 'save' || step.id === 'wrath') { stuck.add(step.id); continue; } // Only says to wait, or wants a hand at the keys.
    const choices: Command[] = step.bot ? [step.bot]
      : step.id === 'trait' ? (['power', 'vigor', 'haste', 'focus'] as const).map(trait => ({ t: 'trait', trait }))
      : step.place.panel === 'houses' ? step.place.ids.flatMap(id => schoolsFor(findActor(view.buildings.find(b => b.id === id)!.unit!)!).map((u): Command => ({ t: 'school', id, unit: u.id })))
      : view.buildings.flatMap(b => (['branch0', 'branch1'] as ChestUse[]).map((use): Command => ({ t: 'chest', id: b.id, use, partner: -1 })));
    if (!choices.some(c => m.command(id, c) === null)) { stuck.add(step.id); refused.push(step.id); }
  }
  return refused;
}
