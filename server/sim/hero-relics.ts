// What a hero's artifacts do in battle. How they are offered and taken is in squad-growth.ts.
import type { RelicId } from '../../shared/hero-relics.ts';
import { HERO_SQUAD } from '../../shared/squad-build.ts';
import { credit, during, NO_DEED } from './deeds.ts';
import { applyStatus, dealDamage, round1 } from './damage.ts';
import type { Entity, PlayerState } from './sim-types.ts';
import type { World } from './world.ts';

const COMET_RADIUS = 4;
const COMET_HIT = 4;
const TAUNT_RADIUS = 8;
const TAUNT_SECONDS = 3;
const HOURGLASS_SECONDS = 0.4;
const PHOENIX_RADIUS = 7;
const PHOENIX_HIT = 8;
const BELL_EVERY = 5;
const BELL_JUMPS = 4;
const BELL_HIT = 1.6;
const HORN_RADIUS = 12;

/** The player whose living hero this is, if any. */
function ownerOf(world: World, e: Entity | null): PlayerState | null {
  const p = e && e.team === 0 ? world.players[e.owner] : undefined;
  return p && p.hero === e ? p : null;
}
const has = (p: PlayerState | null, id: RelicId): p is PlayerState => !!p && p.growth.relics.includes(id);
const note = (world: World, p: PlayerState, id: RelicId, amount: number): void => credit(world, p.id, 'reward', HERO_SQUAD, id, amount);

function blast(world: World, e: Entity, relic: RelicId, fx: string, radius: number, amount: number): void {
  world.emit(['s', fx, round1(e.x), round1(e.z), radius]);
  during(world, { ...NO_DEED, owner: e.owner, relic }, () => world.hash.forEachNear(e.x, e.z, radius, o => { if (o.team !== e.team) dealDamage(world, o, amount, 'magic', e); }));
}

export function onHeroDash(world: World, p: PlayerState, seconds: number): void {
  const hero = p.hero!;
  if (has(p, 'comet')) {
    const burst = (): void => { if (hero.alive) blast(world, hero, 'comet', 'fireExplosion', COMET_RADIUS, hero.dmg * COMET_HIT); };
    burst();
    world.later(seconds, burst);
  }
  if (has(p, 'thornmail')) {
    world.hash.forEachNear(hero.x, hero.z, TAUNT_RADIUS, o => { if (o.team !== hero.team) { applyStatus(o, 'taunt', TAUNT_SECONDS, 1, hero); note(world, p, 'thornmail', 1); } });
  }
}

export function onHeroStrike(world: World, e: Entity, target: Entity): void {
  const p = ownerOf(world, e);
  if (!has(p, 'bell') || ++p.growth.strikes % BELL_EVERY !== 0) return;
  const hit = new Set<Entity>();
  let at: Entity | null = target;
  for (let i = 0; i < BELL_JUMPS && at; i++) {
    const from: Entity = at;
    hit.add(from);
    during(world, { ...NO_DEED, owner: e.owner, relic: 'bell' }, () => dealDamage(world, from, e.dmg * BELL_HIT, 'magic', e));
    at = world.hash.nearest(from.x, from.z, 9, o => o.team !== e.team && !hit.has(o));
    if (at) world.emit(['t', round1(from.x), round1(from.z), round1(at.x), round1(at.z), 3]);
  }
}

export function onHeroKill(world: World, source: Entity | null): void {
  const p = ownerOf(world, source);
  if (!has(p, 'hourglass')) return;
  note(world, p, 'hourglass', source!.skillTimers.reduce((sum, t) => sum + Math.min(HOURGLASS_SECONDS, Math.max(0, t)), 0));
  source!.skillTimers = source!.skillTimers.map(t => Math.max(0, t - HOURGLASS_SECONDS));
}

export function onHeroCast(world: World, e: Entity): void {
  const p = ownerOf(world, e);
  if (!has(p, 'horn')) return;
  world.hash.forEachNear(e.x, e.z, HORN_RADIUS, o => { if (o.team === e.team) { applyStatus(o, 'guard', 3, 0.3, e); note(world, p, 'horn', 1); } });
}

/** Once a night the phoenix feather turns a hero's death into a blaze. */
export function relicSavesHero(world: World, e: Entity): boolean {
  const p = ownerOf(world, e);
  if (!has(p, 'phoenix') || p.growth.phoenixNight === world.night) return false;
  p.growth.phoenixNight = world.night;
  e.hp = Math.round(e.maxHp / 2);
  applyStatus(e, 'invuln', 1.5, 1, e);
  world.emit(['s', 'resurrect', round1(e.x), round1(e.z), PHOENIX_RADIUS]);
  blast(world, e, 'phoenix', 'fireExplosion', PHOENIX_RADIUS, e.dmg * PHOENIX_HIT);
  return true;
}
