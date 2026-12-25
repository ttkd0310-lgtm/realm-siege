// Free placement in the courtyard: how much ground each building takes and where
// it may stand. Shared, so the preview in the browser and the server always agree.
import type { ActorDef } from './actor-types.ts';
import type { BuildingKind } from './building-catalog.ts';
import { CASTLE_HALF, GATE_HALF_WIDTH } from './game-constants.ts';

/** Quarter turns, clockwise seen from above. */
export type Rotation = 0 | 1 | 2 | 3;

/** Buildings stay this far (metres) from the castle centre line on each axis, clear of the wall. */
export const YARD_HALF = CASTLE_HALF - 2;
/** Clear ground right behind each gate, so squads can always get out. */
export const GATE_CLEAR_HALF_WIDTH = GATE_HALF_WIDTH + 1;
export const GATE_CLEAR_DEPTH = 6;
/** Nothing may stand closer to the middle of the keep than this. */
export const KEEP_CLEAR_RADIUS = 5.5;

export interface Rect { x: number; z: number; w: number; d: number }

/** Ground taken by a building before turning it: width along x, depth along z. */
export function footprintOf(kind: BuildingKind, unit: ActorDef | null | undefined): [number, number] {
  switch (kind) {
    case 'squad': return unit?.cls === 'giant' ? [8, 8] : [4, 6];
    case 'holy_chapel': case 'ivory_spire': case 'fury_arena': case 'wild_grove':
    case 'holy_tomb': case 'ivory_orrery': case 'fury_idol': case 'wild_circle': return [6, 6];
    case 'drill_yard': return [6, 6];
    case 'library': case 'infirmary': return [4, 5];
    default: return [5, 5];
  }
}

/** Snaps a point so the building's edges land on whole metres. */
export function snapRect(kind: BuildingKind, unit: ActorDef | null | undefined, x: number, z: number, rot: Rotation): Rect {
  const [a, b] = footprintOf(kind, unit);
  const [w, d] = rot % 2 === 0 ? [a, b] : [b, a];
  return { x: Math.round(x - w / 2) + w / 2, z: Math.round(z - d / 2) + d / 2, w, d };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;
}

export function rectContains(r: Rect, x: number, z: number): boolean {
  return Math.abs(x - r.x) <= r.w / 2 && Math.abs(z - r.z) <= r.d / 2;
}

function gateRects(): Rect[] {
  const near = YARD_HALF - GATE_CLEAR_DEPTH / 2;
  const w = GATE_CLEAR_HALF_WIDTH * 2, d = GATE_CLEAR_DEPTH;
  return [{ x: 0, z: -near, w, d }, { x: near, z: 0, w: d, d: w }, { x: 0, z: near, w, d }, { x: -near, z: 0, w: d, d: w }];
}
export const GATE_CLEAR_RECTS: ReadonlyArray<Rect> = gateRects();

/** Why a building cannot stand here, or null when the spot is fine. */
export function placementProblem(r: Rect, others: Iterable<Rect>, yard = YARD_HALF): string | null {
  if (Math.abs(r.x) + r.w / 2 > yard || Math.abs(r.z) + r.d / 2 > yard) return yard < YARD_HALF ? 'Đất này còn đổ nát, thời đại sau mới dọn xong.' : 'Phải nằm gọn trong sân thành.';
  const dx = Math.max(0, Math.abs(r.x) - r.w / 2), dz = Math.max(0, Math.abs(r.z) - r.d / 2);
  if (Math.hypot(dx, dz) < KEEP_CLEAR_RADIUS) return 'Quá sát chính điện.';
  if (GATE_CLEAR_RECTS.some(g => rectsOverlap(g, r))) return 'Phải chừa lối ra sau cổng.';
  for (const o of others) if (rectsOverlap(o, r)) return 'Đè lên công trình khác.';
  return null;
}
