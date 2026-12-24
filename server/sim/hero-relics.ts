// What a hero's artifacts do in battle, and how they are offered and taken.
import { RELIC_CHOICES, relicDef, RELICS, type RelicId } from '../../shared/hero-relics.ts';
import { refreshHeroSkills, refreshPlayer } from './buildings.ts';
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

function blast(world: World, e: Entity, fx: string, radius: number, amount: number): void {
  world.emit(['s', fx, round1(e.x), round1(e.z), radius]);
  world.hash.forEachNear(e.x, e.z, radius, o => { if (o.team !== e.team) dealDamage(world, o, amount, 'magic', e); });
}

export function onHeroDash(world: World, p: PlayerState, seconds: number): void {
  const hero = p.hero!;
  if (has(p, 'comet')) {
    const burst = (): void => { if (hero.alive) blast(world, hero, 'fireExplosion', COMET_RADIUS, hero.dmg * COMET_HIT); };
    burst();
    world.later(seconds, burst);
  }
  if (has(p, 'thornmail')) {
    world.hash.forEachNear(hero.x, hero.z, TAUNT_RADIUS, o => { if (o.team !== hero.team) applyStatus(o, 'taunt', TAUNT_SECONDS, 1, hero); });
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
    dealDamage(world, from, e.dmg * BELL_HIT, 'magic', e);
    at = world.hash.nearest(from.x, from.z, 9, o => o.team !== e.team && !hit.has(o));
    if (at) world.emit(['t', round1(from.x), round1(from.z), round1(at.x), round1(at.z), 3]);
  }
}

export function onHeroKill(world: World, source: Entity | null): void {
  if (!has(ownerOf(world, source), 'hourglass')) return;
  source!.skillTimers = source!.skillTimers.map(t => Math.max(0, t - HOURGLASS_SECONDS));
}

export function onHeroCast(world: World, e: Entity): void {
  if (!has(ownerOf(world, e), 'horn')) return;
  world.hash.forEachNear(e.x, e.z, HORN_RADIUS, o => { if (o.team === e.team) applyStatus(o, 'guard', 3, 0.3, e); });
}

/** Once a night the phoenix feather turns a hero's death into a blaze. */
export function relicSavesHero(world: World, e: Entity): boolean {
  const p = ownerOf(world, e);
  if (!has(p, 'phoenix') || p.growth.phoenixNight === world.night) return false;
  p.growth.phoenixNight = world.night;
  e.hp = Math.round(e.maxHp / 2);
  applyStatus(e, 'invuln', 1.5, 1, e);
  world.emit(['s', 'resurrect', round1(e.x), round1(e.z), PHOENIX_RADIUS]);
  blast(world, e, 'fireExplosion', PHOENIX_RADIUS, e.dmg * PHOENIX_HIT);
  return true;
}

/** Everyone chooses for themselves among artifacts they do not own yet. */
export function offerRelics(world: World): void {
  for (const p of world.players) {
    // An offer left open is settled first, so that no win is lost.
    if (p.growth.relicOffer.length > 0) takeRelic(world, p, 0);
    const pool = RELICS.map(r => r.id).filter(id => !p.growth.relics.includes(id));
    while (p.growth.relicOffer.length < RELIC_CHOICES && pool.length > 0) {
      p.growth.relicOffer.push(pool.splice(Math.floor(world.rng() * pool.length), 1)[0]);
    }
  }
}

export function takeRelic(world: World, p: PlayerState, index: number): string | null {
  const id = p.growth.relicOffer[index];
  if (!id) return 'Chưa có cổ vật nào để chọn.';
  p.growth.relics.push(id);
  p.growth.relicOffer = [];
  refreshPlayer(world, p);
  refreshHeroSkills(world, p);
  world.emit(['a', `${p.name} nhận cổ vật: ${relicDef(id).name}!`]);
  return null;
}
