// What house formations do during a match. The rules themselves live in shared/formations.ts.
import { formationsOf, LONE_BOW_RANGE, NEST_HP, TWIN_COOLDOWN, type FormationId } from '../../shared/formations.ts';
import type { Building, PlayerState } from './sim-types.ts';
import type { StatBonus } from './stat-modifiers.ts';
import type { World } from './world.ts';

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
    cooldown: hasFormation(b, 'twin_magic') ? TWIN_COOLDOWN : 0,
    hp: hasFormation(b, 'beast_nest') ? NEST_HP : 0,
  };
}
