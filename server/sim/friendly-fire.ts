import type { SkillDef } from '../../shared/actor-types.ts';
import { gateIdOf, outwardOf, sidePoint, STRUCTURE_SPOTS, tangentOf } from '../../shared/castle-layout.ts';
import type { Side } from '../../shared/game-constants.ts';
import { inWrathArea } from '../../shared/wrath.ts';
import { damageStructure } from './damage.ts';
import { ST, type Entity } from './sim-types.ts';
import type { World } from './world.ts';

/** One decision per manual cast, including a whole fan, the return trip and delayed hits. */
export class FriendlyFire {
  private pending = 1;
  private friends = new Set<Entity>();
  private wall = -1;
  private caster: Entity;
  private skill: SkillDef;
  hit = false;

  constructor(caster: Entity, skill: SkillDef) {
    this.caster = caster;
    this.skill = skill;
  }

  wait(): void { this.pending++; }

  touch(o: Entity): void {
    if (!this.hit && o !== this.caster && o.team === 0 && o.statusTime[ST.invuln] <= 0) this.friends.add(o);
  }

  /** Test the shot at its closest approach to each wall line. A parallel shot keeps its true width. */
  path(world: World, x: number, z: number, dx: number, dz: number, width: number): void {
    if (this.hit || this.wall >= 0) return;
    for (const side of [0, 1, 2, 3] as const) {
      const start = outwardOf(side, x, z), end = outwardOf(side, x + dx, z + dz);
      if (Math.min(start, end) > width || Math.max(start, end) < -width) continue;
      const t = start === end ? 0.5 : Math.max(0, Math.min(1, start / (start - end)));
      this.masonry(world, x + dx * t, z + dz * t, width);
    }
  }

  /** Find the closest section of masonry inside this hit, including the edges of long walls. */
  masonry(world: World, x: number, z: number, radius: number, inArc?: (x: number, z: number) => boolean): void {
    if (this.hit || this.wall >= 0) return;
    let best = radius;
    for (const s of STRUCTURE_SPOTS) {
      if (world.structures[s.id].hp <= 1 || Math.abs(outwardOf(s.side, x, z)) > best) continue;
      const t = Math.max(s.t - s.halfLength, Math.min(s.t + s.halfLength, tangentOf(s.side, x, z)));
      const [px, pz] = sidePoint(s.side, t), d = Math.hypot(px - x, pz - z);
      if (d > best || (inArc && !inArc(px, pz))) continue;
      best = d;
      this.wall = s.id;
    }
  }

  finish(world: World): void {
    if (--this.pending !== 0 || this.hit || world.phase !== 'night') return;
    const harmed = harm(world, this.caster.owner, this.skill.name, this.friends, this.wall, false);
    if (!harmed && this.caster.alive && this.skill.flight) {
      world.emit(['quip', 'miss', this.caster.id]);
    }
  }
}

export function wrathBacklash(world: World, owner: number, skill: string, side: Side): void {
  const friends = world.entities.filter(o => o.team === 0 && inWrathArea(outwardOf(side, o.x, o.z), tangentOf(side, o.x, o.z)));
  const gate = gateIdOf(side);
  const wall = world.structures[gate].hp > 1 ? gate :
    STRUCTURE_SPOTS.find(s => s.side === side && world.structures[s.id].hp > 1)?.id ?? -1;
  harm(world, owner, skill, friends, wall, true);
}

/** Collateral damage alone can neither kill an ally nor open a breach. */
function harm(world: World, owner: number, skill: string, friends: Iterable<Entity>, wall: number, wrath: boolean): boolean {
  let wounded = 0, speaker = -1, loss = 0;
  for (const o of friends) {
    if (!o.alive || o.hp <= 1 || o.statusTime[ST.invuln] > 0) continue;
    o.hp = Math.max(1, o.hp - Math.max(1, Math.round(o.maxHp * (wrath ? 0.15 : 0.08))));
    wounded++;
    if (o.def.cls !== 'summon' && (speaker < 0 || o.owner !== owner)) speaker = o.id;
  }
  const s = world.structures[wall];
  if (s && s.hp > 1) {
    loss = Math.min(s.hp - 1, Math.round(s.maxHp * (wrath ? 0.1 : 0.04)));
    damageStructure(world, wall, loss, null);
  }
  if (!wounded && !loss) return false;
  world.emit(['misfire', owner, skill, speaker, wounded, loss ? wall : -1, Math.ceil(loss)]);
  return true;
}
