// Buildings in the courtyard and towers on the wall, rebuilt from the match view.
import { Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import { findActor } from '../../shared/actor-catalog.ts';
import type { FactionId } from '../../shared/actor-types.ts';
import { TOWER_SLOTS } from '../../shared/castle-layout.ts';
import { WALL_HEIGHT } from '../../shared/game-constants.ts';
import type { BuildingView, MatchView } from '../../shared/protocol.ts';
import { beastDen, squadHouse, supportBuilding } from './comic/building-models.ts';
import type { Part } from './comic/figure.ts';
import { WRATH_STAGES, wrathHouse } from './comic/wrath-houses.ts';
import { WRATHS } from '../../shared/wrath.ts';
import { StaticBatch } from './static-batch.ts';
import type { Placed } from './static-batch.ts';

/** The model of a building, the same for every building that looks the same. */
function modelOf(b: BuildingView, faction: FactionId, wrath: number): { key: string; make: () => Part[] } {
  const unit = b.unit ? findActor(b.unit) : undefined, level = Math.max(1, Math.min(3, b.level));
  if (b.kind === WRATHS[faction].kind) {
    const stage = Math.floor(Math.min(1, wrath) * WRATH_STAGES);
    return { key: `${b.kind}:${level}:${stage}`, make: () => wrathHouse(faction, level, stage).parts };
  }
  if (!unit) return { key: `${b.kind}:${faction}:${level}`, make: () => supportBuilding(b.kind, faction, level).parts };
  const calling = unit.cls === 'ranged' || unit.cls === 'mage' ? unit.cls : 'melee';
  return {
    key: `house:${unit.id}:${faction}:${level}`,
    make: () => (unit.cls === 'giant' ? beastDen(faction, unit.color, level) : squadHouse(faction, unit.color, calling, level)).parts,
  };
}

export class BuildingViewLayer {
  readonly root = new Group();
  private houses = new StaticBatch();
  /** Kept apart and lifted as a whole, so tower shadows fall on the wall walk and not on the ground below. */
  private towers = new StaticBatch();
  private ring: Mesh;

  constructor() {
    this.ring = new Mesh(new RingGeometry(3.2, 3.7, 32), new MeshBasicMaterial({ color: 0xffd84a, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    this.towers.root.position.y = WALL_HEIGHT;
    this.root.add(this.ring, this.houses.root, this.towers.root);
  }

  positionOf(b: BuildingView): [number, number, number] {
    if (b.slot >= 0) {
      const s = TOWER_SLOTS[b.slot];
      return [s.x, WALL_HEIGHT, s.z];
    }
    return [b.x, 0, b.z];
  }

  update(view: MatchView, selectedId: number, time: number): void {
    const houses: Placed[] = [], towers: Placed[] = [];
    for (const b of view.buildings) {
      const [x, , z] = this.positionOf(b);
      const owner = view.players[b.owner];
      (b.slot >= 0 ? towers : houses).push({ ...modelOf(b, owner?.faction ?? 'holy', owner && owner.wrathMax > 0 ? owner.wrath / owner.wrathMax : 0), x, y: 0, z, turn: -b.rot * Math.PI / 2 });
    }
    this.houses.show(houses);
    this.towers.show(towers);
    const sel = view.buildings.find(b => b.id === selectedId);
    this.ring.visible = !!sel;
    if (sel) {
      const [x, y, z] = this.positionOf(sel);
      this.ring.position.set(x, y + 0.12, z);
      this.ring.scale.setScalar((sel.slot >= 0 ? 1 : Math.hypot(sel.w, sel.d) / 6.6) * (1 + Math.sin(time * 4) * 0.05));
    }
  }

  clear(): void {
    this.houses.show([]);
    this.towers.show([]);
    this.ring.visible = false;
  }
}
