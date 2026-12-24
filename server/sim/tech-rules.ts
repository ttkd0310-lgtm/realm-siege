// Tech rules that act on the shared castle or on where skills land, rather than on one unit's numbers.
import { CASTLE_HALF } from '../../shared/game-constants.ts';
import type { TechStat } from '../../shared/tech-catalog.ts';
import { applyStatus, dealDamage, round1 } from './damage.ts';
import type { Entity } from './sim-types.ts';
import { modOf } from './stat-modifiers.ts';
import type { World } from './world.ts';

const MOAT_WIDTH = 6;
const REACTION_WINDOW = 2.5;
const REACTION_REST = 1.5;
const REACTION_RADIUS = 5;

/** The castle is shared, so the best value any player has learned counts for everyone. */
export function castleRule(world: World, stat: TechStat): number {
  let best = 0;
  for (const p of world.players) best = Math.max(best, modOf(p.mods, stat, 'melee'));
  return best;
}

/** Once a second: monsters at the foot of the wall are slowed and hurt. */
export function tickMoat(world: World): void {
  const slow = castleRule(world, 'moat'), dps = castleRule(world, 'moatDmg');
  if (slow <= 0 && dps <= 0) return;
  for (const e of world.entities) {
    if (!e.alive || e.team !== 1 || e.flying) continue;
    const out = Math.max(Math.abs(e.x), Math.abs(e.z)) - CASTLE_HALF;
    if (out < 0 || out > MOAT_WIDTH) continue;
    if (slow > 0) applyStatus(e, 'slow', 1.3, slow);
    if (dps > 0) dealDamage(world, e, dps * world.monsterHp, 'magic', null, { ignoreBlock: true });
  }
}

/** Two squads of one player with different jobs hitting the same spot set off a blast. */
export function tryReaction(world: World, e: Entity, x: number, z: number, hit: number): void {
  const house = e.home;
  if (!house?.unit) return;
  const last = world.reactions.get(e.owner);
  if (last && last.house !== house.id && last.unit !== house.unit.id && world.time - last.time < REACTION_WINDOW
    && world.time >= last.restUntil && Math.hypot(last.x - x, last.z - z) < REACTION_RADIUS) {
    world.emit(['s', 'lightningStrike', round1(x), round1(z), REACTION_RADIUS]);
    world.hash.forEachNear(x, z, REACTION_RADIUS, o => { if (o.team !== e.team) dealDamage(world, o, hit, 'magic', e); });
    last.restUntil = world.time + REACTION_REST;
    return;
  }
  world.reactions.set(e.owner, { x, z, house: house.id, unit: house.unit.id, time: world.time, restUntil: last?.restUntil ?? 0 });
}
