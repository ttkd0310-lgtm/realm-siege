// The land before each wall: where it lies, and what comes of it once a trap has turned it on the horde.
// The rules and the drawing read the same numbers from here.
import { CASTLE_HALF, type Side } from './game-constants.ts';
import { outwardOf, sideFacing, tangentOf } from './castle-layout.ts';

/** Two woods beside the northern road; their crowns meet over it. */
export const FOREST = { near: 12, far: 28, inner: 7, half: 24 } as const;
export const STREAM = { out: 28, half: 3.5, length: 34, bridge: 4.5 } as const;
export const HILL = { t: 19, out: 27, radius: 12, top: 6, height: 5 } as const;
export const GORGE = { near: 16, far: 30, pass: 7, half: 26, height: 7 } as const;

export type TerrainKind = 'forest' | 'stream' | 'hill' | 'gorge';
export interface TerrainDef {
  side: Side;
  kind: TerrainKind;
  name: string;
  icon: string;
  /** What it does for the castle once a trap has been sprung there. */
  turned: string;
}

/** The land itself takes no side. What a gang of the horde makes of it, and what a trap does, is in plots.ts. */
export const TERRAIN: ReadonlyArray<TerrainDef> = [
  { side: 0, kind: 'forest', name: 'Rừng rậm', icon: 'terrain-forest', turned: 'Rừng đang cháy, con nào đi qua cũng bỏng nặng.' },
  { side: 1, kind: 'stream', name: 'Suối và cầu', icon: 'terrain-stream', turned: 'Cầu đã sập: quái lội suối, chậm một nửa và ướt, trúng phép đau hơn 30%.' },
  { side: 2, kind: 'hill', name: 'Đồi cao', icon: 'terrain-hill', turned: 'Đồi là của ta: quân mặt Nam bắn xa và đau hơn 25%.' },
  { side: 3, kind: 'gorge', name: 'Hẻm đá', icon: 'terrain-gorge', turned: 'Lối đi ngổn ngang đá: quái chậm một nửa trong hẻm.' },
];

export const WADE_PACE = 0.5, RUBBLE_PACE = 0.5, DRUM_PACE = 1.4;
export const WET_SECONDS = 4, WET_BONUS = 0.3;
export const HILL_OURS = 1.25, HILL_POWER = 0.25;
/** How long the woods burn. */
export const BURN_SECONDS = 30;

/** Shares of its health a monster loses when the land comes down on it (to the fire, in five seconds of it); a boss loses far less but is thrown off its feet. */
export const FIRE_SHARE = 0.5, FALL_SHARE = 0.4, BLAST_SHARE = 0.5, ROCK_SHARE = 0.7, BOSS_LAND_SHARE = 0.04;

export interface TerrainView {
  /** 0 untouched, 1 turned on the horde, 2 the ruined stream frozen over by the lich. */
  state: 0 | 1 | 2;
}
export const freshTerrain = (): TerrainView[] => TERRAIN.map(() => ({ state: 0 }));

export const inForest = (out: number, t: number): boolean => out >= FOREST.near && out <= FOREST.far && Math.abs(t) <= FOREST.half;
export const inWater = (out: number, t: number): boolean => Math.abs(out - STREAM.out) <= STREAM.half && Math.abs(t) <= STREAM.length;
export const onBridge = (out: number, t: number): boolean => Math.abs(out - STREAM.out) <= STREAM.half + 1 && Math.abs(t) <= STREAM.bridge;
export const onHill = (out: number, t: number, radius: number = HILL.radius): boolean => Math.hypot(t - HILL.t, out - HILL.out) <= radius;
export const inGorge = (out: number, t: number): boolean => out >= GORGE.near - 2 && out <= GORGE.far + 2 && Math.abs(t) <= GORGE.half;
export const inPass = (out: number, t: number): boolean => inGorge(out, t) && Math.abs(t) <= GORGE.pass;

/** The piece of land a point lies on, if any. */
export function landAt(x: number, z: number): TerrainKind | null {
  const side = sideFacing(x, z), out = outwardOf(side, x, z), t = tangentOf(side, x, z);
  if (side === 0) return inForest(out, t) ? 'forest' : null;
  if (side === 1) return inWater(out, t) || onBridge(out, t) ? 'stream' : null;
  if (side === 2) return onHill(out, t) ? 'hill' : null;
  return inGorge(out, t) ? 'gorge' : null;
}

// ---- The two cliffs of the gorge stop everyone on foot ----
interface Rect { x0: number; x1: number; z0: number; z1: number }
export const CLIFFS: ReadonlyArray<Rect> = [-1, 1].map(s => ({
  x0: -CASTLE_HALF - GORGE.far, x1: -CASTLE_HALF - GORGE.near,
  z0: s < 0 ? -GORGE.half : GORGE.pass, z1: s < 0 ? -GORGE.pass : GORGE.half,
}));

/** Whether the straight way crosses the inside of a cliff. */
function crosses(r: Rect, ax: number, az: number, bx: number, bz: number): boolean {
  let lo = 0, hi = 1;
  for (const [a, d, min, max] of [[ax, bx - ax, r.x0, r.x1], [az, bz - az, r.z0, r.z1]]) {
    if (Math.abs(d) < 1e-6) { if (a <= min || a >= max) return false; continue; }
    const p = (min - a) / d, q = (max - a) / d;
    lo = Math.max(lo, Math.min(p, q));
    hi = Math.min(hi, Math.max(p, q));
  }
  return hi - lo > 1e-6;
}

const CORNER = 1.2;
/** The next point on foot towards a goal: the goal itself, or the corner of a cliff that stands between. */
export function aroundCliffs(x: number, z: number, tx: number, tz: number, turns = 0): readonly [number, number] {
  if (Math.min(x, tx) > CLIFFS[0].x1) return [tx, tz];
  for (const r of CLIFFS) {
    if (!crosses(r, x, z, tx, tz)) continue;
    let best: [number, number] | null = null, bestD = Infinity;
    for (const cx of [r.x0 - CORNER, r.x1 + CORNER]) for (const cz of [r.z0 - CORNER, r.z1 + CORNER]) {
      const from = Math.hypot(cx - x, cz - z);
      if (from < 0.3 || crosses(r, x, z, cx, cz)) continue;
      const d = from + Math.hypot(tx - cx, tz - cz) + (crosses(r, cx, cz, tx, tz) ? 12 : 0);
      if (d < bestD) { bestD = d; best = [cx, cz]; }
    }
    // The way to that corner may lead through the other cliff.
    if (best) return turns < 2 ? aroundCliffs(x, z, best[0], best[1], turns + 1) : best;
  }
  return [tx, tz];
}

/** Moves a point that has ended up inside a cliff to its nearest edge. */
export function outOfCliffs(x: number, z: number): readonly [number, number] {
  if (x > CLIFFS[0].x1 || x < CLIFFS[0].x0) return [x, z];
  for (const r of CLIFFS) {
    if (z <= r.z0 || z >= r.z1) continue;
    const gaps = [x - r.x0, r.x1 - x, z - r.z0, r.z1 - z], i = gaps.indexOf(Math.min(...gaps));
    return i === 0 ? [r.x0, z] : i === 1 ? [r.x1, z] : i === 2 ? [x, r.z0] : [x, r.z1];
  }
  return [x, z];
}
