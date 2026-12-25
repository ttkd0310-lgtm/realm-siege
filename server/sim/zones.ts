// Lasting patches of magic on the ground: lava, blizzards, poison bogs, healing springs.
import type { SkillOp } from '../../shared/actor-types.ts';
import { applyStatus, dealDamage, heal, round1 } from './damage.ts';
import { during, ifFar, noteHeal } from './deeds.ts';
import type { Entity, Zone } from './sim-types.ts';
import { WIDE_RADIUS } from '../../shared/sigil-catalog.ts';
import type { World } from './world.ts';

/** Weak machines draw every zone, so the oldest one gives way when there are too many. */
export const MAX_ZONES = 24;
const PULSE_SECONDS = 0.5;
const DRIFT_SPEED = 4;
/** Holding statuses are refreshed only now and then, so a zone slows a horde without freezing it for good. */
const HOLD_EVERY = 3;

type ZoneOp = Extract<SkillOp, { op: 'zone' }>;

export function addZone(world: World, e: Entity, fx: string, x: number, z: number, radius: number, op: ZoneOp, scale: number, healScale: number): void {
  let vx = 0, vz = 0;
  if (op.drift) {
    // Sweeps along the wall face, starting half its path away from the chosen point.
    if (Math.abs(x) > Math.abs(z)) vz = DRIFT_SPEED; else vx = DRIFT_SPEED;
    x -= vx * op.seconds / 2;
    z -= vz * op.seconds / 2;
  }
  const zone: Zone = {
    x, z, vx, vz, radius, left: op.seconds, pulse: 0, pulses: 0, dps: op.dps * scale, heal: (op.heal ?? 0) * healScale,
    dtype: op.dtype ?? 'magic', status: op.status ?? null, power: op.power ?? 1, source: e, team: e.team, deed: world.deed,
  };
  world.zones.push(zone);
  if (world.zones.length > MAX_ZONES) world.zones.shift();
  world.emit(['z', fx, round1(x), round1(z), round1(radius), round1(op.seconds), vx, vz]);
}

export function tickZones(world: World, dt: number): void {
  for (const zn of world.zones) {
    zn.left -= dt;
    zn.x += zn.vx * dt;
    zn.z += zn.vz * dt;
    zn.pulse -= dt;
    if (zn.pulse > 0) continue;
    zn.pulse += PULSE_SECONDS;
    const holds = zn.status === 'root' || zn.status === 'stun';
    const apply = zn.status !== null && (!holds || zn.pulses % Math.round(HOLD_EVERY / PULSE_SECONDS) === 0);
    zn.pulses++;
    during(world, zn.deed, () => world.hash.forEachNear(zn.x, zn.z, zn.radius, o => {
      if (o.team === zn.team) {
        if (zn.heal > 0) noteHeal(world, heal(o, zn.heal * PULSE_SECONDS));
        return;
      }
      if (apply) applyStatus(o, zn.status!, holds ? 1.2 : 0.8, zn.power, zn.source);
      if (zn.status === 'dot') o.dotDeed = zn.deed;
      if (zn.dps <= 0) return;
      ifFar(world, Math.hypot(o.x - zn.x, o.z - zn.z) > zn.radius / WIDE_RADIUS, () => dealDamage(world, o, zn.dps * PULSE_SECONDS, zn.dtype, zn.source, { ignoreBlock: true }));
    }));
  }
  if (world.zones.some(zn => zn.left <= 0)) world.zones = world.zones.filter(zn => zn.left > 0);
}
