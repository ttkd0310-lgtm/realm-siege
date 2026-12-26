// Damage, healing, statuses and death. Monsters are defined by three defences:
// block is subtracted from every hit first, then the matching resist applies.
import type { DamageType, StatusId } from '../../shared/actor-types.ts';
import { sideFacing, STRUCTURE_SPOTS } from '../../shared/castle-layout.ts';
import { WALL_SPIKE_DAMAGE } from '../../shared/building-catalog.ts';
import { HERO_RESPAWN_SECONDS } from '../../shared/game-constants.ts';
import type { TechStat } from '../../shared/tech-catalog.ts';
import { awardKill } from './gold-rewards.ts';
import { VILLAGE_DAMAGE } from '../../shared/expeditions.ts';
import { isBossKind } from '../../shared/actor-catalog.ts';
import { cheatsDeath, onMonsterDeath } from './monster-tricks.ts';
import { isPerched, reachesWall } from './combat.ts';
import { hasFormation } from './formation-effects.ts';
import { ROW_GUARD } from '../../shared/formations.ts';
import { burnsWith, BURN_SHARE, frontOf } from '../../shared/house-place.ts';
import { updatePosts } from './squad-posts.ts';
import { perkOf } from './stat-modifiers.ts';
import { onHeroKill, relicSavesHero } from './hero-relics.ts';
import { onLairDeath } from './wilds.ts';
import { castleRule } from './tech-rules.ts';
import { dropLoot } from './strike-forces.ts';
import { HILL_POWER, WET_BONUS } from '../../shared/terrain-sides.ts';
import { onBossHurt } from './boss-moves.ts';
import { onPlotDeath } from './plots.ts';
import { matchUp, meansOf, POOR_MATCH, type Means } from '../../shared/strikes.ts';
import { cardsTaken } from '../../shared/squad-build.ts';
import { during, noteFall, noteHarm, notePrep, noteWall } from './deeds.ts';
import { findActor } from '../../shared/actor-catalog.ts';
import { supportDef } from '../../shared/building-catalog.ts';
import { raiseCost } from '../../shared/upgrade-facts.ts';
import { ST, type Building, type Entity } from './sim-types.ts';
import { perkSign, signOf } from './live-signs.ts';
import type { SignKind } from '../../shared/protocol.ts';
import type { World } from './world.ts';

const LONG_SHOT = 18;
const KEEP_ALARM_SECONDS = 20;
/** A blow worth this many plain ones feels heavy. */
const HEAVY_BLOW = 1.9;
const WALL_BLAST_RADIUS = 9;

export function hasStatus(e: Entity, status: number): boolean {
  return e.statusTime[status] > 0;
}

export function applyStatus(e: Entity, status: StatusId, seconds: number, power = 1, source: Entity | null = null): void {
  if (!e.alive) return;
  const i = ST[status];
  // Bosses shrug off most of a stun or root so control cannot lock them down.
  const boss = isBossKind(e.def);
  if (boss && (status === 'stun' || status === 'root')) seconds *= 0.25;
  if (boss && status === 'taunt') return;
  if (e.statusTime[i] > 0 && e.statusPower[i] > power) {
    e.statusTime[i] = Math.max(e.statusTime[i], seconds * 0.5);
  } else {
    e.statusTime[i] = Math.max(e.statusTime[i], seconds);
    e.statusPower[i] = power;
  }
  if (status === 'taunt') e.tauntBy = source;
  if (status === 'dot') { e.dotSource = source; e.dotDeed = null; }
}

export function isAirborne(e: Entity): boolean {
  return e.flying && e.statusTime[ST.grounded] <= 0;
}

export interface DamageOptions {
  ignoreBlock?: boolean;
  /** Fired by the castle itself rather than by a unit. */
  by?: Means;
}

/** Returns the damage actually dealt. */
export function dealDamage(world: World, target: Entity, amount: number, dtype: DamageType, source: Entity | null, opts: DamageOptions = {}): number {
  if (!target.alive || amount <= 0) return 0;
  if (target.statusTime[ST.invuln] > 0) return 0;
  if (isPerched(target) && !(source && reachesWall(source))) return 0;
  const ours = source?.team === 0 && target.team === 1;
  let rules = NO_RULES, force = 1, match = 1;
  if (source && source.team === 0) {
    force = attackerRules(world, source, target);
    amount *= force;
    rules = found;
  }
  if (target.strike) {
    const means = opts.by ?? (source?.team === 0 && source.def.cls !== 'hero' ? meansOf(source.def) : null);
    if (means) { match = matchUp(target.strike, means); amount *= match; }
    else match = 0;
  }
  if (dtype === 'magic' && target.wetUntil > world.time) amount *= 1 + WET_BONUS;
  if (source && source.statusTime[ST.weak] > 0) amount *= 1 - source.statusPower[ST.weak];
  if (target.statusTime[ST.vuln] > 0) amount *= 1 + target.statusPower[ST.vuln];
  if (target.statusTime[ST.guard] > 0) amount *= 1 - target.statusPower[ST.guard];
  if (target.team === 0) {
    const perk = (stat: TechStat) => perkOf(world.players, target, stat);
    // Damage over time carries `ignoreBlock`; it can be neither dodged nor reflected.
    const direct = !opts.ignoreBlock;
    const dodge = direct ? perk('dodge') : 0;
    world.signBook.x = target.x;
    world.signBook.z = target.z;
    if (dodge > 0 && world.rng() < dodge) { perkSign(world, target, 'dodge', 1, 'times'); return 0; }
    if (hasFormation(target.home, 'barracks_row')) { signOf(world, target, 'place', 'barracks_row', amount * ROW_GUARD, 'blocked'); amount *= 1 - ROW_GUARD; }
    const cover = target.onWall ? perk('wallCover') : 0, stand = target.hp < target.maxHp * 0.35 ? perk('lastStand') : 0;
    if (cover > 0) { perkSign(world, target, 'wallCover', amount * cover, 'blocked'); amount *= 1 - cover; }
    if (stand > 0) { perkSign(world, target, 'lastStand', amount * stand, 'blocked'); amount *= 1 - stand; }
    const thorns = direct && source && source.alive && source.team === 1 && source.range <= 6 ? perk('thorns') : 0;
    if (thorns > 0) perkSign(world, target, 'thorns', Math.min(source!.hp, dealDamage(world, source!, amount * thorns, 'phys', target, { ignoreBlock: true })));
  }
  if (target.traits.length > 0 && !opts.ignoreBlock && source && source.range <= 6 && source.team !== target.team && target.traits.includes('reflecting')) {
    dealDamage(world, source, amount * 0.25, 'phys', null, { ignoreBlock: true });
  }
  if (!opts.ignoreBlock && target.block > 0) {
    const sunder = source ? perkOf(world.players, source, 'sunder') : 0;
    amount = Math.max(1, amount - target.block * (1 - sunder));
  }
  amount *= 1 - (dtype === 'phys' ? target.physRes : target.magRes);
  if (target.team === 1 && world.nightLog) {
    const felt = Math.min(target.hp, amount);
    world.signBook.x = target.x;
    world.signBook.z = target.z;
    if (ours) {
      // What a rule is worth: the harm done, less what the blow would have done without it.
      for (const r of rules) signOf(world, source, r.what, r.ref, felt - Math.min(target.hp, amount * (1 - r.add / force)));
      if (target.strike && match > 0) signOf(world, source, 'match', target.strike, match < 1 ? felt - Math.min(target.hp, amount / match) : felt - Math.min(target.hp, amount * POOR_MATCH));
    }
    noteHarm(world, source, amount, target.hp);
    // Its measure makes them take twice the harm: half of it is the measure's.
    if (target.strike === 'zealots' && target.statusTime[ST.vuln] > 100) notePrep(world, 'zealots', felt / 2);
  }
  target.hp -= amount;
  if (target.team === 1 && source?.team === 0 && !opts.ignoreBlock) { target.hurtBy = source; target.hurtAt = world.time; }
  const told = source?.def.cls === 'hero' && target.team === 1 && !opts.ignoreBlock;
  if (target.hp <= 0) kill(world, target, source, dtype);
  else if (target.boss) onBossHurt(world, target, amount, source);
  if (told) world.heroHits.push({ owner: source!.owner, id: target.id, x: target.x, z: target.z, amount, kind: !target.alive ? 2 : amount >= source!.dmg * HEAVY_BLOW ? 1 : 0 });
  return amount;
}

interface Rule { what: SignKind; ref: string; add: number }
const NO_RULES: Rule[] = [];
/** The rules that strengthened the blow just reckoned. */
let found: Rule[] = NO_RULES;

/** Damage rules of the attacker's house and tech: its own side, hurt fighters, squads outside the walls, long shots. */
function attackerRules(world: World, source: Entity, target: Entity): number {
  const perk = (stat: TechStat) => perkOf(world.players, source, stat);
  found = NO_RULES;
  let k = 1;
  const add = (what: SignKind, ref: string, more: number): void => {
    if (more <= 0) return;
    k += more;
    if (world.nightLog) { if (found === NO_RULES) found = []; found.push({ what, ref, add: more }); }
  };
  add('perk', 'rage', perk('rage') * (1 - source.hp / source.maxHp));
  if (source.home?.stance === 'sortie' && source.def.cls === 'melee') add('perk', 'sortieDmg', perk('sortieDmg'));
  if (source.home) {
    const front = frontOf(source.home.x, source.home.z);
    if (front.sides.includes(sideFacing(source.x, source.z))) add('place', 'front', front.power);
  }
  // The hill is ours: see terrain.ts, which also lengthens their reach.
  if (source.reachK > 1) add('place', 'hill', HILL_POWER);
  if (Math.hypot(target.x - source.x, target.z - source.z) > LONG_SHOT) add('perk', 'longshot', perk('longshot'));
  return k;
}

/** Returns what was really mended. */
export function heal(target: Entity, amount: number): number {
  if (!target.alive) return 0;
  const had = target.hp;
  target.hp = Math.min(target.maxHp, had + amount);
  return target.hp - had;
}

export function kill(world: World, e: Entity, source: Entity | null, dtype: DamageType = 'phys'): void {
  if (!e.alive || (e.traits.length > 0 && source && cheatsDeath(world, e))) return;
  if (e.def.cls === 'hero' && relicSavesHero(world, e)) return;
  e.alive = false;
  e.hp = 0;
  if (e.team === 1) { onHeroKill(world, source); if (!e.lair) noteFall(world, e, source); }
  if (e.lair) { onLairDeath(world, e); return; }
  if (e.team === 1) {
    // What a gang has built was never counted.
    if (!e.plot || e.def.behavior !== 'prop') world.monstersAlive--;
    if (e.plot) onPlotDeath(world, e);
    if (e.loot > 0) dropLoot(world, e);
    awardKill(world, e, source, dtype);
    onMonsterDeath(world, e);
    if (e.def.scale >= 1.7) world.emit(['d', round1(e.x), round1(e.z), e.def.scale]);
    const bloodlust = source && source.alive ? perkOf(world.players, source, 'bloodlust') : 0;
    if (bloodlust > 0) applyStatus(source!, 'haste', 4, bloodlust, source);
    return;
  }
  if (e.home) {
    const fallen = world.nightLog?.fallen;
    fallen?.set(e.home.id, (fallen.get(e.home.id) ?? 0) + 1);
    const i = e.home.members.indexOf(e);
    if (i >= 0) e.home.members.splice(i, 1);
    const secondWind = e.def.cls === 'giant' ? 0 : perkOf(world.players, e, 'secondWind');
    if (secondWind > 0 && world.rng() < secondWind) e.home.refillTimer = 0;
    if (e.home.members.length === 0 && e.home.ralliedOn !== world.night && e.def.cls !== 'giant' && perkOf(world.players, e, 'rally') > 0) {
      e.home.ralliedOn = world.night;
      e.home.reviveNow = true;
      world.emit(['s', 'resurrect', round1(e.x), round1(e.z), 5]);
    }
  }
  const player = world.players[e.owner];
  if (player && player.hero === e) {
    player.hero = null;
    player.heroRespawn = HERO_RESPAWN_SECONDS;
    if (world.nightLog) world.nightLog.heroFalls[player.id] = (world.nightLog.heroFalls[player.id] ?? 0) + 1;
  }
  if (e.def.cls === 'giant' || e.def.cls === 'hero') world.emit(['d', round1(e.x), round1(e.z), e.def.scale]);
}

/** `by`: who is to blame when no attacker is given, as in BreachDeed. */
export function damageStructure(world: World, id: number, amount: number, attacker: Entity | null, by = attacker?.def.id ?? ''): void {
  const s = world.structures[id];
  if (s.hp <= 0) return;
  noteWall(world, id, by, Math.min(s.hp, amount));
  s.hp -= amount;
  const spot = STRUCTURE_SPOTS[id];
  if (attacker && attacker.range <= 6 && world.wallLevel[spot.side] >= 3) {
    dealDamage(world, attacker, WALL_SPIKE_DAMAGE, 'phys', null, { ignoreBlock: true });
  }
  const reflect = attacker ? castleRule(world, 'wallReflect') : 0;
  if (reflect > 0) dealDamage(world, attacker!, amount * reflect, 'phys', null, { ignoreBlock: true });
  if (s.hp <= 0) {
    s.hp = 0;
    updatePosts(world);
    const blast = castleRule(world, 'wallBlast') * world.monsterHp;
    if (blast > 0) {
      world.hash.forEachNear(spot.x, spot.z, WALL_BLAST_RADIUS, o => {
        if (o.team !== 1) return;
        applyStatus(o, 'stun', 2);
        dealDamage(world, o, blast, 'phys', null);
      });
    }
    world.nightLog?.broken.add(id);
    world.emit(['w', id]);
    world.emit(['s', 'wallCrater', spot.x, spot.z, spot.isGate ? 5 : 6]);
  }
}

/** Harm to a house; those standing right beside it take their share, but pass nothing on. */
export function damageBuilding(world: World, b: Building, amount: number, spread = true): void {
  if (!b.alive || b.razedOn === world.night) return;
  if (spread && b.slot < 0) {
    for (const o of world.buildings) if (o !== b && o.slot < 0 && burnsWith(o, b)) damageBuilding(world, o, amount * BURN_SHARE, false);
  }
  // Apply after spreading so each house uses its own owner's protection exactly once.
  if (world.phase === 'night' && b.slot < 0 && world.players[b.owner]?.visit.site === 'village') amount *= VILLAGE_DAMAGE;
  b.hp -= amount;
  if (b.hp > 0) return;
  for (const m of [...b.members]) kill(world, m, null);
  const name = b.unit?.name ?? supportDef(b.kind)?.name ?? '';
  // A raised house falls back one level before it is lost, so one bad night costs dearly but not everything.
  if (b.level > 1) {
    b.maxHp = Math.round((b.maxHp / b.level) * (b.level - 1));
    b.level--;
    b.razedOn = world.night;
    b.spent = Math.max(0, b.spent - raiseCost({ kind: b.kind, unit: b.unit?.id, level: b.level }));
    b.hp = b.maxHp;
    world.housesChanged = true;
    world.emit(['a', `Nhà ${name} bị phá, tụt xuống cấp ${b.level}! Quái sẽ bỏ qua nhà này tới sáng.`]);
  } else {
    b.hp = 0;
    b.alive = false;
    if (b.unit) world.nightLog?.lostHouses.push(b);
    // Cards are few, so they are not lost with the house: the player chooses again.
    const p = world.players[b.owner], back = b.build ? cardsTaken(b.build) + (b.build.tier >= 2 ? 1 : 0) : 0;
    if (p) p.cardsDue += back;
    world.emit(['a', `Mất nhà ${name}!${back > 0 && p ? ` ${p.name} được chọn lại ${back} thẻ của đội đó.` : ''}`]);
  }
  world.emit(['s', 'wallCrater', b.x, b.z, 4]);
}

/** However many strike it, the keep loses at most this share of itself in a second, so there is always time to run back to it. */
export const KEEP_LOSS_PER_SECOND = 0.03;

export function damageKeep(world: World, blow: number, by: string): void {
  const most = world.keepMax * KEEP_LOSS_PER_SECOND;
  world.keepRoom = Math.min(most, world.keepRoom + (world.time - world.keepRoomAt) * most);
  world.keepRoomAt = world.time;
  const amount = Math.min(blow, world.keepRoom);
  world.keepRoom -= amount;
  world.keepWounds.set(by, (world.keepWounds.get(by) ?? 0) + amount);
  world.keepHp = Math.max(0, world.keepHp - amount);
  world.keepHitAt = world.time;
  if (world.time - world.keepAlarmAt < KEEP_ALARM_SECONDS) return;
  world.keepAlarmAt = world.time;
  world.emit(['a', 'Chính điện đang bị đánh!']);
}

/** Ticks status timers and damage over time for one entity. */
export function tickStatuses(world: World, e: Entity, dt: number): void {
  const t = e.statusTime;
  if (t[ST.dot] > 0) {
    during(world, e.dotDeed, () => dealDamage(world, e, e.statusPower[ST.dot] * dt, 'magic', e.dotSource, { ignoreBlock: true }));
    if (!e.alive) return;
  }
  if (e.team === 0 && e.def.cls === 'melee' && t[ST.guard] > 0 && t[ST.guard] <= dt) {
    world.emit(['quip', 'unguarded', e.id]);
  }
  for (let i = 0; i < t.length; i++) {
    if (t[i] > 0) t[i] = Math.max(0, t[i] - dt);
  }
  if (t[ST.taunt] <= 0 || !e.tauntBy?.alive) e.tauntBy = null;
}

export function round1(v: number): number {
  return Math.round(v * 10) / 10;
}
