// What house formations do during a match. The rules themselves live in shared/formations.ts.
import {
  CAVALRY_HASTE, CLASH_REARM_SECONDS, CRAFTS_COOLDOWN, formationsOf, lentStatuses, LONE_BOW_RANGE, NEST_HP, ROW_GUARD,
  TWIN_MAX_SECONDS, type FormationId,
} from '../../shared/formations.ts';
import { applyStatus } from './damage.ts';
import type { Building, Entity, PlayerState } from './sim-types.ts';
import type { StatBonus } from './stat-modifiers.ts';
import type { World } from './world.ts';

const CLASH_DISTANCE = 12;

export function refreshFormations(world: World, p: PlayerState): void {
  const own = world.buildings.filter(b => b.alive && b.owner === p.id && b.slot < 0);
  for (const b of own) b.formations = formationsOf(b, own);
}

export function hasFormation(b: Building | null, id: FormationId): boolean {
  return !!b && b.formations.some(f => f.id === id);
}

export function formationBonus(b: Building | null): StatBonus | null {
  if (!b || b.formations.length === 0) return null;
  return {
    range: hasFormation(b, 'lone_bow') ? LONE_BOW_RANGE : 0,
    cooldown: hasFormation(b, 'hundred_crafts') ? CRAFTS_COOLDOWN : 0,
    hp: hasFormation(b, 'beast_nest') ? NEST_HP : 0,
  };
}

/** Gives a sortieing squad its opening bonus when the first of its members meets the enemy. */
export function tryFirstClash(world: World, e: Entity): void {
  const b = e.home, t = e.target;
  if (!b || !b.clashArmed || !t || b.stance !== 'sortie' || b.formations.length === 0 || world.time < b.clashReadyAt) return;
  if (Math.hypot(t.x - e.x, t.z - e.z) > CLASH_DISTANCE) return;
  const row = hasFormation(b, 'barracks_row'), cavalry = hasFormation(b, 'cavalry_yard');
  if (!row && !cavalry) return;
  b.clashArmed = false;
  b.clashReadyAt = world.time + CLASH_REARM_SECONDS;
  for (const m of b.members) {
    if (row) applyStatus(m, 'guard', ROW_GUARD.seconds, ROW_GUARD.power, m);
    if (cavalry) applyStatus(m, 'haste', CAVALRY_HASTE.seconds, CAVALRY_HASTE.power, m);
  }
}

/** Every second cast of a mage with a twin also carries the twin school's statuses. */
export function applyTwinMagic(world: World, e: Entity, x: number, z: number, radius: number): void {
  const twinId = e.home?.formations.find(f => f.id === 'twin_magic')?.partners[0];
  if (twinId === undefined || e.casts % 2 !== 0) return;
  const twin = world.buildings.find(b => b.alive && b.id === twinId)?.unit;
  if (!twin) return;
  for (const op of lentStatuses(twin)) {
    world.hash.forEachNear(x, z, radius, o => {
      if (o.team !== e.team) applyStatus(o, op.status, Math.min(op.seconds, TWIN_MAX_SECONDS), op.power, e);
    });
  }
}
