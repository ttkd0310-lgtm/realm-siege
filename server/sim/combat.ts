// Basic attacks and the targeting rules shared by both sides.
import type { TechStat } from '../../shared/tech-catalog.ts';
import { isBossKind } from '../../shared/actor-catalog.ts';
import { applyStatus, dealDamage, heal, isAirborne, round1 } from './damage.ts';
import { ST, type Entity } from './sim-types.ts';
import { passiveStrike } from './hero-kit.ts';
import { onHeroStrike } from './hero-relics.ts';
import { perkOf } from './stat-modifiers.ts';
import { perkSign } from './live-signs.ts';
import type { World } from './world.ts';

export const RANGED_THRESHOLD = 6;

export function isRanged(e: Entity): boolean {
  return e.range > RANGED_THRESHOLD;
}

/** Squad members up on a standing wall are out of reach for all but those who climb, leap or fly. */
export function isPerched(e: Entity): boolean {
  return e.onWall && e.home !== null;
}
export function reachesWall(e: Entity): boolean {
  return isAirborne(e) || e.def.behavior === 'leaper' || e.def.behavior === 'climber' || e.def.reachesWall === true;
}

/** Melee fighters on the ground cannot reach wall-top units or anything in the air. */
export function canTarget(attacker: Entity, target: Entity): boolean {
  if (!target.alive || target.team === attacker.team) return false;
  if (isPerched(target) && !reachesWall(attacker)) return false;
  if (target.hidden || attacker.hidden) return false;
  if (isRanged(attacker) || attacker.flying || attacker.def.behavior === 'leaper' || attacker.def.behavior === 'climber') return true;
  // Flyers that fight in melee swoop down, so ground melee can answer them.
  // Bosses are huge and hover low enough to be struck from the ground.
  return !target.onWall && (!isAirborne(target) || target.range <= RANGED_THRESHOLD || isBossKind(target.def));
}

export function distance(a: Entity, b: Entity): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function attackReady(e: Entity): boolean {
  return e.attackTimer <= 0 && e.statusTime[ST.stun] <= 0;
}

function resetAttack(e: Entity): void {
  const haste = e.statusTime[ST.haste] > 0 ? e.statusPower[ST.haste] : 0;
  e.attackTimer = e.interval / (1 + haste);
  e.attackFlash = 0.35;
}

export function attackEntity(world: World, e: Entity, target: Entity): void {
  resetAttack(e);
  e.facing = Math.atan2(target.x - e.x, target.z - e.z);
  if (isRanged(e)) world.emit(['p', e.id, target.id, e.def.dtype === 'magic' ? 1 : 0]);
  const tx = target.x, tz = target.z;
  if (e.def.cls === 'hero') { passiveStrike(world, e, target); onHeroStrike(world, e, target); }
  if (e.def.splash > 0) {
    world.hash.forEachNear(tx, tz, e.def.splash, o => {
      if (o.team !== e.team && (o === target || canTarget(e, o))) strike(world, e, o, o === target ? e.dmg : e.dmg * 0.6);
    });
    return;
  }
  strike(world, e, target, e.dmg);
  if (e.team !== 0) return;
  const perk = (stat: TechStat) => perkOf(world.players, e, stat);
  const pierce = isRanged(e) ? perk('pierce') : 0;
  if (pierce > 0) {
    const next = world.hash.nearest(tx, tz, PIERCE_REACH, o => o !== target && canTarget(e, o));
    if (next) {
      world.emit(['t', round1(tx), round1(tz), round1(next.x), round1(next.z), e.def.dtype === 'magic' ? 1 : 0]);
      strike(world, e, next, e.dmg * pierce, 'pierce');
    }
  }
  const cleave = isRanged(e) ? 0 : perk('cleave');
  if (cleave > 0) {
    world.hash.forEachNear(tx, tz, CLEAVE_RADIUS, o => {
      if (o !== target && canTarget(e, o)) strike(world, e, o, e.dmg * cleave, 'cleave');
    });
  }
}

const PIERCE_REACH = 6;
const CLEAVE_RADIUS = 2.5;
const BIG_TARGET_HP = 600;
const LOW_HEALTH = 0.35;

/** One basic hit, with the attacker's learned perks applied; `by` is the perk without which it would not be. */
function strike(world: World, e: Entity, target: Entity, amount: number, by?: TechStat): void {
  if (e.team !== 0) {
    const dealt = dealDamage(world, target, amount, e.def.dtype, e);
    if (e.traits.includes('leeching')) heal(e, dealt * 3);
    return;
  }
  const perk = (stat: TechStat) => perkOf(world.players, e, stat);
  const giant = target.maxHp >= BIG_TARGET_HP ? perk('giantSlayer') : 0, last = target.hp < target.maxHp * LOW_HEALTH ? perk('executioner') : 0;
  amount *= (1 + giant) * (1 + last);
  const crit = perk('crit'), doubled = crit > 0 && world.rng() < crit, had = target.hp;
  if (doubled) amount *= 2;
  const dealt = dealDamage(world, target, amount, e.def.dtype, e);
  if (dealt <= 0) return;
  const tell = (stat: TechStat, without: number): void => perkSign(world, e, stat, Math.min(had, dealt) - Math.min(had, dealt * without));
  if (by) tell(by, 0);
  if (giant > 0) tell('giantSlayer', 1 / (1 + giant));
  if (last > 0) tell('executioner', 1 / (1 + last));
  if (doubled) tell('crit', 0.5);
  const lifesteal = perk('lifesteal');
  if (lifesteal > 0) perkSign(world, e, 'lifesteal', heal(e, dealt * lifesteal), 'healed');
  if (!target.alive) return;
  const burn = perk('burn');
  if (burn > 0) { applyStatus(target, 'dot', 3, e.dmg * burn, e); perkSign(world, e, 'burn', 1, 'times'); }
  const chill = perk('chill');
  if (chill > 0) { applyStatus(target, 'slow', 2, chill, e); perkSign(world, e, 'chill', 1, 'times'); }
  const mark = perk('mark');
  if (mark > 0) { applyStatus(target, 'vuln', 3, mark, e); perkSign(world, e, 'mark', 1, 'times'); }
  const stun = perk('stunChance');
  if (stun > 0 && world.rng() < stun) { applyStatus(target, 'stun', 1, 1, e); perkSign(world, e, 'stunChance', 1, 'times'); }
}

/** Starts the swing against a wall, building or the keep; the caller applies the damage. */
export function attackObject(world: World, e: Entity, x: number, z: number): number {
  resetAttack(e);
  e.facing = Math.atan2(x - e.x, z - e.z);
  if (isRanged(e)) world.emit(['t', round1(e.x), round1(e.z), round1(x), round1(z), e.def.dtype === 'magic' ? 1 : 0]);
  const weak = e.statusTime[ST.weak] > 0 ? 1 - e.statusPower[ST.weak] : 1;
  return e.dmg * e.siege * weak;
}
