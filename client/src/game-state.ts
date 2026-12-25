// Everything the client knows about the match, shared by the renderers and the UI.
import { ACTORS } from '../../shared/actor-catalog.ts';
import type { ActorDef } from '../../shared/actor-types.ts';
import type { BuildingKind } from '../../shared/building-catalog.ts';
import type { Rotation } from '../../shared/placement-rules.ts';
import type { BuildingView, MatchView, PlayerView } from '../../shared/protocol.ts';
import type { SnapshotEntity } from '../../shared/snapshot-codec.ts';

/** One entity with the previous and latest server positions, for interpolation. */
export interface EntityTrack {
  cur: SnapshotEntity;
  prevX: number;
  prevZ: number;
  prevFacing: number;
  /** Rendered position, updated every frame. */
  x: number;
  z: number;
  y: number;
  seenTick: number;
}

export type PlaceMode =
  | { type: 'none' }
  | { type: 'build'; kind: BuildingKind; unit?: ActorDef }
  | { type: 'move'; id: number }
  | { type: 'tower' }
  | { type: 'cast'; id: number; slot: number; radius: number; range: number };

/** A drake that has eaten its fill changes kind where it stands; it is still the same body. */
function grewUp(t: EntityTrack, e: SnapshotEntity): boolean {
  const was = ACTORS[t.cur.def]?.id, is = ACTORS[e.def]?.id;
  return !!was?.startsWith('m_drake') && !!is?.startsWith('m_drake') && is > was && Math.hypot(t.cur.x - e.x, t.cur.z - e.z) < 4;
}

export class GameState {
  myId = -1;
  view: MatchView | null = null;
  tracks = new Map<number, EntityTrack>();
  snapshotTick = 0;
  /** performance.now() when the latest snapshot arrived. */
  snapshotAt = 0;
  selectedBuilding = -1;
  /** Whose turn it is to follow the right button: a squad by its house id, or -1 for the hero. */
  commanding = -1;
  place: PlaceMode = { type: 'none' };
  /** Quarter turns applied to the house being placed; kept between placements. */
  rot: Rotation = 0;
  /** The camera stays with the hero and WASD steers it; off, WASD moves the camera. */
  followHero = true;
  /** Ground point under the cursor, or null when the cursor is off the map. */
  cursor: { x: number; z: number } | null = null;
  /** Hero skill being drawn while its key is held. */
  drawing: { slot: number; since: number } | null = null;
  private listeners: Array<() => void> = [];

  get me(): PlayerView | undefined {
    return this.view?.players[this.myId];
  }

  get selected(): BuildingView | undefined {
    return this.view?.buildings.find(b => b.id === this.selectedBuilding);
  }

  /** The squad under command, or undefined while the hero is. */
  get commanded(): BuildingView | undefined {
    return this.commanding < 0 ? undefined : this.view?.buildings.find(b => b.id === this.commanding && b.owner === this.myId && !!b.unit);
  }

  /** The player's own squads and beasts, in the order of their cards. */
  get squads(): BuildingView[] {
    return this.view?.buildings.filter(b => b.owner === this.myId && !!b.unit) ?? [];
  }

  /** Hands the right button to a squad, or back to the hero with -1. */
  command(id: number): void {
    this.commanding = id;
    this.notify();
  }

  /** UI panels subscribe here; called on every view update and local selection change. */
  onChange(fn: () => void): void {
    this.listeners.push(fn);
  }

  notify(): void {
    for (const fn of this.listeners) fn();
  }

  setPlace(mode: PlaceMode): void {
    this.place = mode;
    this.notify();
  }

  select(id: number): void {
    this.selectedBuilding = id;
    this.notify();
  }

  applySnapshot(tick: number, entities: SnapshotEntity[]): void {
    this.snapshotTick = tick;
    this.snapshotAt = performance.now();
    for (const e of entities) {
      const t = this.tracks.get(e.id);
      // An id reused by a different kind is a new entity: do not slide it across the map.
      if (t && (t.cur.def === e.def || grewUp(t, e))) {
        t.prevX = t.x;
        t.prevZ = t.z;
        t.prevFacing = t.cur.facing;
        t.cur = e;
        t.seenTick = tick;
      } else {
        this.tracks.set(e.id, { cur: e, prevX: e.x, prevZ: e.z, prevFacing: e.facing, x: e.x, z: e.z, y: 0, seenTick: tick });
      }
    }
    for (const [id, t] of this.tracks) if (t.seenTick !== tick) this.tracks.delete(id);
  }

  clearEntities(): void {
    this.tracks.clear();
  }
}
