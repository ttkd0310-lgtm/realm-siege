// Shots that really fly: they hit whatever stands in their way, so they can miss.
import { round1 } from './damage.ts';
import { during, type Deed } from './deeds.ts';
import type { FriendlyFire } from './friendly-fire.ts';
import type { Entity } from './sim-types.ts';
import type { World } from './world.ts';

/** Widest body a bolt has to look for beside its path. */
const BODY = 3;

export interface Bolt {
  id: number;
  x: number;
  z: number;
  dx: number;
  dz: number;
  speed: number;
  left: number;
  length: number;
  width: number;
  pierce: boolean;
  /** Still has its way back ahead of it. */
  back: boolean;
  source: Entity;
  risk?: FriendlyFire;
  seen: Set<Entity>;
  deed: Deed | null;
  strike: (o: Entity) => void;
  /** Goes off once, at the first body or, for a shot that does not pierce, where it ends. */
  land: ((x: number, z: number) => void) | null;
}

let nextId = 1;

export function addBolt(world: World, fx: string, bolt: Omit<Bolt, 'id' | 'seen' | 'left' | 'deed'>): void {
  const b: Bolt = { ...bolt, id: nextId = (nextId % 60000) + 1, seen: new Set(), left: bolt.length, deed: world.deed };
  world.bolts.push(b);
  announce(world, fx, b);
}

function announce(world: World, fx: string, b: Bolt): void {
  world.emit(['b', b.id, fx, round1(b.x), round1(b.z), Math.round(b.dx * 1000) / 1000, Math.round(b.dz * 1000) / 1000, round1(b.left), b.speed, round1(b.width), b.back ? 1 : 0]);
}

export function tickBolts(world: World, dt: number): void {
  if (world.bolts.length === 0) return;
  for (const b of world.bolts) {
    const step = Math.min(b.left, b.speed * dt);
    const fromX = b.x, fromZ = b.z;
    const met: Array<{ o: Entity; at: number }> = [];
    world.hash.forEachNear(fromX + b.dx * step / 2, fromZ + b.dz * step / 2, step / 2 + b.width + BODY, o => {
      if ((o.team === b.source.team && !b.risk) || b.seen.has(o)) return;
      const rx = o.x - fromX, rz = o.z - fromZ;
      const at = Math.max(0, Math.min(step, rx * b.dx + rz * b.dz));
      if (Math.hypot(rx - b.dx * at, rz - b.dz * at) > b.width + o.radius) return;
      if (o.team === b.source.team) b.risk?.touch(o);
      else met.push({ o, at });
    });
    met.sort((p, q) => p.at - q.at);
    for (const { o, at } of met) {
      if (b.risk) b.risk.hit = true;
      b.seen.add(o);
      const land = b.land;
      b.land = null;
      during(world, b.deed, () => { b.strike(o); land?.(fromX + b.dx * at, fromZ + b.dz * at); });
      if (!b.pierce) { b.left = 0; world.emit(['x', b.id]); break; }
    }
    if (b.left <= 0) { b.risk?.finish(world); continue; }
    b.risk?.path(world, fromX, fromZ, b.dx * step, b.dz * step, b.width);
    b.x += b.dx * step;
    b.z += b.dz * step;
    b.left -= step;
    if (b.left > 0.01) continue;
    b.left = 0;
    // A returning shot can still hit on the way back. A previous hit clears land.
    if (!b.risk && !b.back && b.land && b.seen.size === 0 && b.source.team === 0 && b.source.alive) {
      world.emit(['quip', 'miss', b.source.id]);
    }
    if (!b.pierce) during(world, b.deed, () => b.land?.(b.x, b.z));
    else if (b.back) {
      // Flies home to where it was thrown and strikes everything a second time.
      b.back = false;
      b.dx = -b.dx;
      b.dz = -b.dz;
      b.left = b.length;
      b.seen.clear();
    }
    if (b.left <= 0) b.risk?.finish(world);
  }
  world.bolts = world.bolts.filter(b => b.left > 0);
}
