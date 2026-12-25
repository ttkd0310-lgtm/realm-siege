// The castle itself: walls, gates, corner bastions, keep and the building-ground markers.
import { CircleGeometry, Color, CylinderGeometry, Group, Mesh, MeshLambertMaterial, PlaneGeometry, PointLight, type BufferGeometry } from 'three';
import { AGES, ageOf } from '../../shared/ages.ts';
import { STRUCTURE_SPOTS, TOWER_SLOTS } from '../../shared/castle-layout.ts';
import { CASTLE_HALF, WALL_HEIGHT } from '../../shared/game-constants.ts';
import { GATE_CLEAR_RECTS, KEEP_CLEAR_RADIUS } from '../../shared/placement-rules.ts';
import type { MatchView } from '../../shared/protocol.ts';
import { cornerBastion, gatePiece, keepTower, rubblePile, wallPiece } from './comic/castle-models.ts';
import { SHADE, WALL_BODY, WALL_INK } from './comic/comic-shading.ts';
import { SiegeMarks } from './comic/siege-marks.ts';
import { Courtyard } from './comic/courtyard.ts';
import { bakeNextLighter } from './model-bake.ts';
import { StaticBatch } from './static-batch.ts';
import type { Placed } from './static-batch.ts';

const SOUND = new Color(0xffffff), SOOT = new Color(0x4a4048);
/** Turns a piece built facing +Z toward each side: north, east, south, west. */
const SIDE_TURN = [Math.PI, Math.PI / 2, 0, -Math.PI / 2];

const BASTIONS: ReadonlyArray<Placed> = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => ({
  key: 'bastion', make: () => cornerBastion().parts, x: x * CASTLE_HALF, y: 0, z: z * CASTLE_HALF, turn: 0,
}));
const KEEP: Placed = { key: 'keep', make: () => keepTower().parts, x: 0, y: 0, z: 0, turn: 0 };

/** One stretch of wall or one gate in its present state. */
function wallOf(spot: typeof STRUCTURE_SPOTS[number], level: number, worn: boolean, broken: boolean): Placed {
  const { x, z, isGate, halfLength: half } = spot, at = { x, y: 0, z, turn: SIDE_TURN[spot.side] };
  if (broken) return { key: `rubble:${half * 2}`, make: () => rubblePile(half * 2).parts, ...at };
  if (isGate) return { key: `gate:${half}:${level}:${worn}`, make: () => gatePiece(half, level, worn).parts, ...at };
  // Both runs of buttresses start at the gate, even on the two reversed sides.
  const postSide = level === 1 ? 0 : Math.sign(spot.t) * (spot.side < 2 ? 1 : -1);
  return { key: `wall:${half}:${level}:${worn}:${postSide}`, make: () => wallPiece(half * 2, level, worn, postSide).parts, ...at };
}

export class CastleView {
  readonly root = new Group();
  /** Walls and gates in the order of STRUCTURE_SPOTS, then the keep, then the bastions. */
  private stone = new StaticBatch([WALL_BODY, WALL_INK, SHADE]);
  private broken: boolean[] = STRUCTURE_SPOTS.map(() => false);
  private tone = new Color();
  private ground = new Courtyard();
  private marks = new SiegeMarks();
  private yard = new Group();
  private slots: Mesh[] = [];
  /** One metre square, stretched to the ground this age has cleared. */
  private openGround = new Mesh<BufferGeometry, MeshLambertMaterial>(new PlaneGeometry(1, 1));
  private keepGlow = new PointLight(0xffc46b, 0, 70, 1.6);

  constructor() {
    this.root.add(this.ground.mesh, this.marks.mesh);
    this.stone.show([...STRUCTURE_SPOTS.map(spot => wallOf(spot, 1, false, false)), KEEP, ...BASTIONS, ...this.ground.show(0)]);
    this.keepGlow.position.set(0, 9, 0);
    this.root.add(this.stone.root, this.keepGlow);
    this.buildMarkers();
  }

  private buildMarkers(): void {
    // Open ground in green, the few places that must stay clear in red.
    const free = new MeshLambertMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.16, depthWrite: false });
    const barred = new MeshLambertMaterial({ color: 0xff5a5a, transparent: true, opacity: 0.4, depthWrite: false });
    const flat = (geo: BufferGeometry, mat: MeshLambertMaterial, x: number, y: number, z: number): void => {
      const m = new Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      this.yard.add(m);
    };
    this.openGround.rotation.x = -Math.PI / 2;
    this.openGround.position.y = 0.08;
    this.openGround.material = free;
    this.yard.add(this.openGround);
    for (const g of GATE_CLEAR_RECTS) flat(new PlaneGeometry(g.w, g.d), barred, g.x, 0.1, g.z);
    flat(new CircleGeometry(KEEP_CLEAR_RADIUS, 32), barred, 0, 0.1, 0);
    this.yard.visible = false;
    this.root.add(this.yard);
    const slotMat = new MeshLambertMaterial({ color: 0xffd76b, transparent: true, opacity: 0.5, depthWrite: false });
    for (const s of TOWER_SLOTS) {
      const m = new Mesh(new CylinderGeometry(1.6, 1.6, 0.3, 12), slotMat);
      m.position.set(s.x, WALL_HEIGHT + 0.4, s.z);
      m.visible = false;
      this.slots.push(m);
      this.root.add(m);
    }
  }

  /** Highlights the building ground or free tower slots while the player is placing something. */
  showPlacement(mode: 'none' | 'yard' | 'slots', view: MatchView | null): void {
    const takenSlots = new Set(view?.buildings.map(b => b.slot));
    this.yard.visible = mode === 'yard';
    this.openGround.scale.setScalar(AGES[ageOf(view?.night ?? 1)].yard * 2);
    this.slots.forEach((m, s) => { m.visible = mode === 'slots' && !takenSlots.has(s); });
  }

  /** Returns ids of structures that broke since the last update. */
  update(view: MatchView, night: boolean): number[] {
    bakeNextLighter();
    this.marks.update(view);
    const fell: number[] = [], health = STRUCTURE_SPOTS.map((_, i) => {
      const max = view.structureMax[i] ?? 1;
      return Math.max(0, (view.structureHp[i] ?? max) / max);
    });
    this.stone.show([...STRUCTURE_SPOTS.map((spot, i) => {
      const broken = health[i] <= 0;
      if (broken && !this.broken[i]) fell.push(i);
      this.broken[i] = broken;
      return wallOf(spot, Math.max(1, Math.min(3, view.wallLevel[spot.side] ?? 1)), health[i] < 0.55, broken);
    }), KEEP, ...BASTIONS, ...this.ground.show(ageOf(view.night ?? 10))]);
    // Damaged stone darkens toward soot so weak spots can be seen at a glance; rubble keeps its colour.
    health.push(view.keepMax > 0 ? view.keepHp / view.keepMax : 1);
    health.forEach((h, i) => this.stone.tint(i, this.tone.copy(SOUND).lerp(SOOT, this.broken[i] ? 0 : (1 - h) * 0.6)));
    this.keepGlow.intensity = night ? 53 : 0;
    return fell;
  }
}
