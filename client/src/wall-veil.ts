// A wall that stands between the eye and a fighter opens a round hole over the fighter, with an
// edge of printed dots, so that nobody is lost behind it. Bodies close together share one hole.
import { Vector4 } from 'three';
import { CASTLE_HALF, WALL_HEIGHT } from '../../shared/game-constants.ts';

/** Seconds a hole stays after the last body it was for, so that it does not flicker. */
const LINGER = 0.35;
/** Height of the chest, which is what has to be seen, and of the battlements above the walk. */
const CHEST = 1.3, TEETH = 1;
/** Metres of wall that share a hole, and how wide a hole gets. */
const BIN = 3, BINS = (CASTLE_HALF * 2) / BIN, RADIUS = 3;
export const MAX_HOLES = 24;

/** Each hole: the place in the world to be seen, and how wide it is open now. */
export const veil = { holes: { value: Array.from({ length: MAX_HOLES }, () => new Vector4()) }, count: { value: 0 } };
interface Bin { x: number; y: number; z: number; sumX: number; sumY: number; sumZ: number; bodies: number; open: number; rest: number }
const bins: Bin[] = Array.from({ length: BINS * 4 }, () => ({ x: 0, y: 0, z: 0, sumX: 0, sumY: 0, sumZ: 0, bodies: 0, open: 0, rest: 0 }));

/** The stretch of wall that hides a body at this place from the eye, counted all the way round, or -1. */
export function hiddenBy(x: number, y: number, z: number, eye: { x: number; y: number; z: number }): number {
  const chest = y + CHEST;
  for (let side = 0; side < 4; side++) {
    const across = side % 2 === 1, at = side === 1 || side === 2 ? CASTLE_HALF : -CASTLE_HALF;
    const from = across ? x : z, to = across ? eye.x : eye.z;
    if ((from - at) * (to - at) >= 0) continue;
    const k = (at - from) / (to - from), along = across ? z + (eye.z - z) * k : x + (eye.x - x) * k;
    if (Math.abs(along) < CASTLE_HALF && chest + (eye.y - chest) * k < WALL_HEIGHT + TEETH) return side * BINS + Math.floor((along + CASTLE_HALF) / BIN);
  }
  return -1;
}

/** Keeps the wall open where it hides this body. */
export function unveil(x: number, y: number, z: number, eye: { x: number; y: number; z: number }): void {
  const b = bins[hiddenBy(x, y, z, eye)];
  if (!b) return;
  b.sumX += x; b.sumY += y + CHEST; b.sumZ += z;
  b.bodies++;
}

/** Moves and eases every hole; once per frame, before the bodies of this frame are told. */
export function tickVeil(dt: number): void {
  let n = 0;
  for (const b of bins) {
    if (b.bodies > 0) {
      const ease = b.open > 0 ? Math.min(1, dt * 8) : 1;
      b.x += (b.sumX / b.bodies - b.x) * ease; b.y += (b.sumY / b.bodies - b.y) * ease; b.z += (b.sumZ / b.bodies - b.z) * ease;
      b.rest = LINGER;
    } else b.rest -= dt;
    b.open = Math.max(0, Math.min(1, b.open + (b.rest > 0 ? dt : -dt) * 5));
    b.sumX = b.sumY = b.sumZ = b.bodies = 0;
    if (b.open > 0 && n < MAX_HOLES) veil.holes.value[n++].set(b.x, b.y, b.z, RADIUS * b.open);
  }
  veil.count.value = n;
}
