// What a player keeps between matches, in this browser: the hardest difficulty won
// and the notebook of jobs already discovered.
import type { MatchView } from '../../shared/protocol.ts';

const WON_KEY = 'realm-siege-won';
const JOBS_KEY = 'realm-siege-jobs';

function readJobs(): Set<string> {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(JOBS_KEY) ?? '[]');
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}
const jobs = readJobs();

/** Highest difficulty won so far, or -1. */
export function wonDifficulty(): number {
  const v = Number(localStorage.getItem(WON_KEY) ?? '-1');
  return Number.isInteger(v) ? v : -1;
}

/** Advanced jobs are kept as "school:branch", legendary ones by the id of their fusion. */
export const knownJobs = (): ReadonlySet<string> => jobs;

export function recordProgress(view: MatchView, myId: number): void {
  if (view.phase === 'won' && view.difficulty > wonDifficulty()) localStorage.setItem(WON_KEY, String(view.difficulty));
  const before = jobs.size;
  for (const b of view.buildings) {
    if (b.owner !== myId || !b.build) continue;
    for (const slot of b.build.slots) {
      if (typeof slot.evo === 'number') jobs.add(`${slot.source}:${slot.evo}`);
      else if (slot.evo !== undefined) jobs.add(slot.evo);
    }
  }
  if (jobs.size !== before) localStorage.setItem(JOBS_KEY, JSON.stringify([...jobs]));
}
