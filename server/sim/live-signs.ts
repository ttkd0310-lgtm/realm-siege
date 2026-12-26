// Tells a player in the middle of the fight that something they chose is at work, and how much it does.
// Everything is added up per choice; every few seconds one of them is told, each in its turn.
import type { SignKind, SignUnit } from '../../shared/protocol.ts';
import { HERO_SQUAD } from '../../shared/squad-build.ts';
import type { TechStat } from '../../shared/tech-catalog.ts';
import type { Entity } from './sim-types.ts';
import type { World } from './world.ts';

const EVERY = 2;
/** A choice that has done nothing for this long is no news any more. */
const STALE = 4;
/** Harm, healing or harm kept off that is worth telling, for monsters of the first night. */
const WORTH_TELLING = 40;
const LEAST: Partial<Record<SignUnit, number>> = { times: 5, seconds: 2 };

/** Seconds before the same thing is told again: a count of burns says less the second time, and a wrong foe is said once a night. */
const REST = 8, COUNT_REST = 30;
/** The ground of the houses and the kind of monster are the same news from every squad, so they wait longer, whichever squad it is about. */
const SHARED_REST = 20;
const shared = (s: Sign): string | null => (s.what === 'place' || s.what === 'match' ? `${s.owner}:${s.ref}:${s.amount < 0}` : null);
const restOf = (s: Sign): number => (s.amount < 0 ? Infinity : s.unit === 'times' ? COUNT_REST : REST);

interface Sign { owner: number; squad: number; what: SignKind; ref: string; unit: SignUnit; amount: number; x: number; z: number; at: number; told: number }
export interface SignBook { signs: Map<string, Sign>; next: number; /** When news that several squads share was last told, by player. */ heard: Map<string, number>; /** Where the blow that is being counted has landed. */ x: number; z: number }
export const newSignBook = (): SignBook => ({ signs: new Map(), next: 0, heard: new Map(), x: 0, z: 0 });

export function sign(world: World, owner: number, squad: number, what: SignKind, ref: string, amount: number, unit: SignUnit = 'damage'): void {
  if (!world.nightLog || owner < 0 || !amount) return;
  const book = world.signBook, key = `${owner}:${squad}:${what}:${ref}`, s = book.signs.get(key);
  if (s) { s.amount += amount; s.x = book.x; s.z = book.z; s.at = world.time; }
  else book.signs.set(key, { owner, squad, what, ref, unit, amount, x: book.x, z: book.z, at: world.time, told: -1 });
}

/** For a fighter of the player: the squad it belongs to, or the hero. */
export function signOf(world: World, e: Entity, what: SignKind, ref: string, amount: number, unit?: SignUnit): void {
  if (e.team === 0) sign(world, e.owner, (e.home ?? e.calledBy)?.id ?? HERO_SQUAD, what, ref, amount, unit);
}
export const perkSign = (world: World, e: Entity, stat: TechStat, amount: number, unit?: SignUnit): void => signOf(world, e, 'perk', stat, amount, unit);

export function tellSigns(world: World): void {
  const book = world.signBook;
  if (!world.nightLog || world.time < book.next) return;
  book.next = world.time + EVERY;
  for (const p of world.players) {
    if (!p.connected) continue;
    let best: Sign | null = null;
    for (const s of book.signs.values()) {
      if (s.owner !== p.id) continue;
      if (s.told >= 0 && world.time - s.told < restOf(s)) continue;
      const news = shared(s);
      if (news && world.time - (book.heard.get(news) ?? -SHARED_REST) < SHARED_REST) continue;
      if (world.time - s.at > STALE) { s.amount = 0; continue; }
      const least = LEAST[s.unit] ?? (s.unit === 'damage' || s.unit === 'healed' || s.unit === 'blocked' ? WORTH_TELLING * world.monsterHp : 1);
      // Only a squad sent against the wrong foe is told of harm it fails to do; the rest waits for the report at dawn.
      if ((s.what === 'match' ? Math.abs(s.amount) : s.amount) < least) continue;
      if (!best || s.told < best.told || (s.told === best.told && s.amount > best.amount)) best = s;
    }
    if (!best) continue;
    world.emit(['q', p.id, best.squad, best.what, best.ref, best.unit, Math.round(best.amount), Math.round(best.x * 10) / 10, Math.round(best.z * 10) / 10]);
    best.told = world.time;
    const news = shared(best);
    if (news) book.heard.set(news, world.time);
    best.amount = 0;
  }
}
