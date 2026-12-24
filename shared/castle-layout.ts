// Geometry of the castle: wall segments, gates and tower slots.
// Pure functions so the server and the client place everything identically.
import {
  CASTLE_HALF, GATE_HALF_WIDTH, WALL_SEGMENTS_PER_HALF,
  type Side,
} from './game-constants.ts';

export const STRUCTURES_PER_SIDE = WALL_SEGMENTS_PER_HALF * 2 + 1;
export const STRUCTURE_COUNT = STRUCTURES_PER_SIDE * 4;
/** Index of the gate within one side's structures. */
export const GATE_SLOT = WALL_SEGMENTS_PER_HALF * 2;
export const SEGMENT_LENGTH = (CASTLE_HALF - GATE_HALF_WIDTH) / WALL_SEGMENTS_PER_HALF;
export const TOWER_SLOT_COUNT = 12;

export interface StructureSpot {
  id: number;
  side: Side;
  isGate: boolean;
  /** Centre of the structure along the wall (tangent coordinate). */
  t: number;
  halfLength: number;
  x: number;
  z: number;
}

/** World point on a side at tangent coordinate t, pushed outward by `out` metres. */
export function sidePoint(side: Side, t: number, out = 0): [number, number] {
  const d = CASTLE_HALF + out;
  switch (side) {
    case 0: return [t, -d];
    case 1: return [d, t];
    case 2: return [t, d];
    default: return [-d, t];
  }
}

/** Tangent coordinate of a world point relative to a side. */
export function tangentOf(side: Side, x: number, z: number): number {
  return side === 0 || side === 2 ? x : z;
}

/** Signed distance outside the wall line of a side (negative = inside). */
export function outwardOf(side: Side, x: number, z: number): number {
  switch (side) {
    case 0: return -z - CASTLE_HALF;
    case 1: return x - CASTLE_HALF;
    case 2: return z - CASTLE_HALF;
    default: return -x - CASTLE_HALF;
  }
}

/** The side a point faces, judged by its dominant axis. */
export function sideFacing(x: number, z: number): Side {
  if (Math.abs(x) > Math.abs(z)) return x > 0 ? 1 : 3;
  return z > 0 ? 2 : 0;
}

export function isInsideCastle(x: number, z: number, margin = 0): boolean {
  return Math.abs(x) < CASTLE_HALF - margin && Math.abs(z) < CASTLE_HALF - margin;
}

function buildStructures(): StructureSpot[] {
  const list: StructureSpot[] = [];
  for (let s = 0; s < 4; s++) {
    const side = s as Side;
    for (let i = 0; i < STRUCTURES_PER_SIDE; i++) {
      const isGate = i === GATE_SLOT;
      let t = 0;
      if (!isGate) {
        t = i < WALL_SEGMENTS_PER_HALF
          ? -CASTLE_HALF + SEGMENT_LENGTH * (i + 0.5)
          : GATE_HALF_WIDTH + SEGMENT_LENGTH * (i - WALL_SEGMENTS_PER_HALF + 0.5);
      }
      const [x, z] = sidePoint(side, t);
      list.push({
        id: s * STRUCTURES_PER_SIDE + i, side, isGate, t,
        halfLength: isGate ? GATE_HALF_WIDTH : SEGMENT_LENGTH / 2, x, z,
      });
    }
  }
  return list;
}

export const STRUCTURE_SPOTS: ReadonlyArray<StructureSpot> = buildStructures();

export function gateIdOf(side: Side): number {
  return side * STRUCTURES_PER_SIDE + GATE_SLOT;
}

/** Structure covering tangent coordinate t on a side. */
export function structureAt(side: Side, t: number): StructureSpot {
  const base = side * STRUCTURES_PER_SIDE;
  if (Math.abs(t) <= GATE_HALF_WIDTH) return STRUCTURE_SPOTS[base + GATE_SLOT];
  const clamped = Math.max(-CASTLE_HALF + 0.01, Math.min(CASTLE_HALF - 0.01, t));
  const i = clamped < 0
    ? Math.floor((clamped + CASTLE_HALF) / SEGMENT_LENGTH)
    : WALL_SEGMENTS_PER_HALF + Math.floor((clamped - GATE_HALF_WIDTH) / SEGMENT_LENGTH);
  return STRUCTURE_SPOTS[base + Math.max(0, Math.min(GATE_SLOT - 1, i))];
}

export interface TowerSlot { id: number; x: number; z: number; side: Side }

function buildTowerSlots(): TowerSlot[] {
  const c = CASTLE_HALF;
  const slots: TowerSlot[] = [
    { id: 0, x: -c, z: -c, side: 0 }, { id: 1, x: c, z: -c, side: 1 },
    { id: 2, x: c, z: c, side: 2 }, { id: 3, x: -c, z: c, side: 3 },
  ];
  for (let s = 0; s < 4; s++) {
    for (const t of [-16.5, 16.5]) {
      const [x, z] = sidePoint(s as Side, t);
      slots.push({ id: slots.length, x, z, side: s as Side });
    }
  }
  return slots;
}

export const TOWER_SLOTS: ReadonlyArray<TowerSlot> = buildTowerSlots();
