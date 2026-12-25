// Gold comes only from kills. Every player is paid the same base amount so
// nobody fights over last hits; the killer's faction can add a bonus on top.
import type { DamageType } from '../../shared/actor-types.ts';
import { isInsideCastle, outwardOf, sideFacing, STRUCTURES_PER_SIDE } from '../../shared/castle-layout.ts';
import type { Entity } from './sim-types.ts';
import { modOf } from './stat-modifiers.ts';
import { extraReward, gainXp } from './squad-growth.ts';
import { isBossKind } from '../../shared/actor-catalog.ts';
import { heroLearns } from './hero-control.ts';
import { logGold, logKill } from './night-report.ts';
import { isElite } from './monster-tricks.ts';
import { ELITE_VALUE } from './wave-director.ts';
import type { World } from './world.ts';
import { feedWrath } from './wrath.ts';

export function awardKill(world: World, monster: Entity, killer: Entity | null, dtype: DamageType): void {
  // Raised skeletons pay nothing, otherwise necromancers would be a gold mine.
  if (monster.lifetime >= 0 || monster.def.gold <= 0) return;
  // Each night is worth a fixed sum to every player, shared out over the horde by value.
  const elite = isElite(monster), boss = isBossKind(monster.def);
  const value = monster.def.gold * (elite && !boss ? ELITE_VALUE : 1);
  const base = value * world.goldPerValue;
  feedWrath(world, value);
  gainXp(world, value * world.xpPerValue);
  heroLearns(world, value / world.nightValue, monster.x, monster.z, killer);
  if (boss || monster.prey) extraReward(world, boss ? monster.def.name : 'con mồi lớn');
  const killerOwner = killer && killer.team === 0 ? killer.owner : -1;
  for (const p of world.players) {
    let amount = base * (1 + modOf(p.mods, 'gold', 'melee'));
    if (p.id === killerOwner && killer) {
      amount += base * factionBonus(p.faction, monster, killer, dtype);
      p.kills++;
      logKill(world, p.id, killer);
    }
    p.gold += amount;
    logGold(world, p.id, amount);
  }
}

function factionBonus(faction: string, monster: Entity, killer: Entity, dtype: DamageType): number {
  const outside = !isInsideCastle(monster.x, monster.z);
  switch (faction) {
    case 'ivory': return dtype === 'magic' ? 0.3 : 0;
    case 'fury': return outside && killer.range <= 6 ? 0.4 : 0;
    case 'wild': return outside && outwardOf(sideFacing(monster.x, monster.z), monster.x, monster.z) > 15 ? 0.3 : 0;
    default: return 0;
  }
}

/** Morning payout: a stipend for everyone, plus Thánh Quang's bonus per unbroken side. */
export function awardNightSurvived(world: World): void {
  let intactSides = 0;
  for (let side = 0; side < 4; side++) {
    let intact = true;
    for (let i = 0; i < STRUCTURES_PER_SIDE; i++) {
      if (world.isBreached(side * STRUCTURES_PER_SIDE + i)) intact = false;
    }
    if (intact) intactSides++;
  }
  for (const p of world.players) {
    const pay = 60 + 25 * world.night + (p.faction === 'holy' ? 25 * intactSides : 0);
    p.gold += pay;
    logGold(world, p.id, pay);
  }
}
