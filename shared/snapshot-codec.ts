// Binary entity snapshot: 12 bytes per entity so a thousand monsters fit in
// about 12 KiB per update.
import { packRank, rankLevel, rankOf } from './ages.ts';

export const SNAPSHOT_HEADER_BYTES = 8;
export const SNAPSHOT_ENTITY_BYTES = 12;

export const FLAG_ATTACKING = 1 << 3;
export const FLAG_ON_WALL = 1 << 4;
export const FLAG_AIRBORNE = 1 << 5;
export const FLAG_STUNNED = 1 << 6;
export const FLAG_BUFFED = 1 << 7;
export const OWNER_MASK = 0b111;
/** Owner value used for monsters. */
/** Top bit of the status byte: a thief with somebody's gold on its back. */
export const STATUS_LOOT = 128;
export const OWNER_NONE = 7;

export interface SnapshotEntity {
  id: number;
  def: number;
  owner: number;
  flags: number;
  x: number;
  z: number;
  /** 0..255 fraction of max HP. */
  hp: number;
  /** Radians. */
  facing: number;
  /** Debuff bits: 1 slow, 2 root, 4 dot, 8 vuln, 16 weak, 32 invuln, 64 taunted. */
  status: number;
  level: number;
  /** Job tier of a squad, growth stage of a beast, or number of elite traits. */
  rank: number;
}

export function encodeSnapshot(tick: number, entities: ReadonlyArray<SnapshotEntity>): Uint8Array {
  const buf = new ArrayBuffer(SNAPSHOT_HEADER_BYTES + entities.length * SNAPSHOT_ENTITY_BYTES);
  const view = new DataView(buf);
  view.setUint8(0, 1);
  view.setUint32(1, tick >>> 0, true);
  view.setUint16(5, entities.length, true);
  let o = SNAPSHOT_HEADER_BYTES;
  for (const e of entities) {
    view.setUint16(o, e.id, true);
    view.setUint8(o + 2, e.def);
    view.setUint8(o + 3, (e.owner & OWNER_MASK) | (e.flags & ~OWNER_MASK));
    view.setInt16(o + 4, Math.max(-32767, Math.min(32767, Math.round(e.x * 100))), true);
    view.setInt16(o + 6, Math.max(-32767, Math.min(32767, Math.round(e.z * 100))), true);
    view.setUint8(o + 8, Math.max(0, Math.min(255, e.hp)));
    const turn = ((e.facing / (Math.PI * 2)) % 1 + 1) % 1;
    view.setUint8(o + 9, Math.floor(turn * 256) & 255);
    view.setUint8(o + 10, e.status & 255);
    view.setUint8(o + 11, packRank(e.level, e.rank));
    o += SNAPSHOT_ENTITY_BYTES;
  }
  return new Uint8Array(buf);
}

export function decodeSnapshot(data: ArrayBuffer): { tick: number; entities: SnapshotEntity[] } | null {
  if (data.byteLength < SNAPSHOT_HEADER_BYTES) return null;
  const view = new DataView(data);
  if (view.getUint8(0) !== 1) return null;
  const count = view.getUint16(5, true);
  if (data.byteLength < SNAPSHOT_HEADER_BYTES + count * SNAPSHOT_ENTITY_BYTES) return null;
  const entities: SnapshotEntity[] = new Array(count);
  let o = SNAPSHOT_HEADER_BYTES;
  for (let i = 0; i < count; i++) {
    const packed = view.getUint8(o + 3);
    entities[i] = {
      id: view.getUint16(o, true),
      def: view.getUint8(o + 2),
      owner: packed & OWNER_MASK,
      flags: packed & ~OWNER_MASK,
      x: view.getInt16(o + 4, true) / 100,
      z: view.getInt16(o + 6, true) / 100,
      hp: view.getUint8(o + 8),
      facing: view.getUint8(o + 9) / 256 * Math.PI * 2,
      status: view.getUint8(o + 10),
      level: rankLevel(view.getUint8(o + 11)),
      rank: rankOf(view.getUint8(o + 11)),
    };
    o += SNAPSHOT_ENTITY_BYTES;
  }
  return { tick: view.getUint32(1, true), entities };
}
