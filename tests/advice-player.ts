// A newcomer for the tests: does what the advice panel says, picks the first choice wherever
// there is one, and never touches the hero.
import { schoolsFor } from '../shared/squad-build.ts';
import { nextSteps } from '../shared/advice.ts';
import { HERO_ELEMENTS } from '../shared/hero-elements.ts';
import { findActor } from '../shared/actor-catalog.ts';
import type { ChestUse, Command } from '../shared/protocol.ts';
import { TECH_NODES } from '../shared/tech-catalog.ts';
import type { Match } from '../server/sim/match.ts';

/** Follows every piece of advice of one moment; returns the advice that the game refused. */
export function followAdvice(m: Match, id: number): string[] {
  const refused: string[] = [], stuck = new Set<string>();
  for (let guard = 0; guard < 200; guard++) {
    const view = m.view(id), me = view.players[id];
    const step = nextSteps(view, id).find(a => !stuck.has(a.id));
    if (!step) break;
    if (!step.run && !step.open) { stuck.add(step.id); continue; } // Only says to wait and save.
    const choices: Command[] = step.run ? [step.run]
      : step.open === 'cards' ? [{ t: 'card', index: 0 }]
      : step.open === 'tech' ? TECH_NODES.filter(n => n.faction === me.faction && !me.tech.includes(n.id)).map(n => ({ t: 'tech', node: n.id }))
      : step.id === 'relic' ? [{ t: 'relic', index: 0 }]
      : step.id === 'element' ? HERO_ELEMENTS.filter(e => !me.heroElements.includes(e.id)).map(e => ({ t: 'element', element: e.id }))
      : step.id === 'evolve' ? [0, 1, 2].map(slot => ({ t: 'evolve', slot, index: 0 }))
      : step.id === 'trait' ? (['power', 'vigor', 'haste', 'focus'] as const).map(trait => ({ t: 'trait', trait }))
      : step.open === 'hero' ? [{ t: 'path', index: 0 }]
      : step.open === 'squad' ? schoolsFor(findActor(view.buildings.find(b => b.id === step.squad)!.unit!)!).map(u => ({ t: 'school', id: step.squad!, unit: u.id }))
      : view.buildings.flatMap(b => (['branch0', 'branch1'] as ChestUse[]).map((use): Command => ({ t: 'chest', id: b.id, use, partner: -1 })));
    if (!choices.some(c => m.command(id, c) === null)) { stuck.add(step.id); refused.push(step.id); }
  }
  return refused;
}
