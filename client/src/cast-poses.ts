// Who is in the middle of throwing a skill. The body crouches, springs up with the weapon
// raised and comes down with it, so a cast can be told from a common blow across the field.
import { DOWN, RAISED, REST } from './attack-poses.ts';

const SECONDS = 0.75;
const started = new Map<number, number>();

export interface CastPose { /** Metres off the ground at scale 1. */ lift: number; /** Height and width factors. */ tall: number; wide: number; /** Phase for the strike swing. */ swing: number; /** 0 to 1, how brightly the body flares. */ flare: number }
const pose: CastPose = { lift: 0, tall: 1, wide: 1, swing: 0, flare: 0 };

/** Who holds a skill drawn, and how far, 0 to 1. */
const drawn = new Map<number, number>();
export function setDrawing(id: number, strength: number | null): void {
  if (strength === null) drawn.delete(id); else drawn.set(id, strength);
}

export function startCast(id: number): void {
  started.set(id, performance.now());
}

/** The pose of a caster right now, or null when it is not casting. The object is reused between calls. */
export function castPose(id: number): CastPose | null {
  const hold = drawn.get(id);
  if (hold !== undefined) {
    // Low and braced with the weapon held forward, brighter the longer it is held.
    pose.lift = 0;
    pose.tall = 1 - hold * 0.12;
    pose.wide = 1 + hold * 0.08;
    pose.swing = (Math.PI * 0.5) / 0.8;
    pose.flare = hold < 1 ? hold * 0.6 : 0.75 + Math.sin(performance.now() / 60) * 0.25;
    return pose;
  }
  const at = started.get(id);
  if (at === undefined) return null;
  const t = (performance.now() - at) / 1000 / SECONDS;
  if (t >= 1) { started.delete(id); return null; }
  // First quarter: gather. Then the leap, and a squash on landing.
  const gather = t < 0.25 ? Math.sin((t / 0.25) * Math.PI) : 0, leap = t < 0.25 ? 0 : Math.sin(((t - 0.25) / 0.6) * Math.PI);
  const air = Math.max(0, leap), land = Math.max(0, -leap);
  pose.lift = air * 0.75;
  pose.tall = 1 - gather * 0.16 + air * 0.14 - land * 0.2;
  pose.wide = 1 + gather * 0.1 - air * 0.05 + land * 0.12;
  // The weapon goes up during the gather, stays high through the leap and comes down with the body.
  pose.swing = (t < 0.25 ? REST + (RAISED - REST) * (t / 0.25) : RAISED + (DOWN - RAISED) * Math.min(1, Math.max(0, (t - 0.45) / 0.3))) / 0.8;
  pose.flare = Math.sin(Math.min(1, t * 1.6) * Math.PI);
  return pose;
}
