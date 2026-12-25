// The land before each wall (shared/terrain-sides.ts). It serves nobody until a trap is sprung on it; then
// the wood is black stumps, the bridge lies in the stream, the hill flies our colours and the cliffs are rubble.
// What the gangs of the horde do to it is drawn in land-plots.ts.
import {
  BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, type MeshBasicMaterial, Quaternion, Sphere, Vector3, type Material,
} from 'three';
import { sidePoint } from '../../../shared/castle-layout.ts';
import { PLOTS } from '../../../shared/plots.ts';
import { BURN_SECONDS, CLIFFS, FOREST, GORGE, HILL, STREAM, TERRAIN, type TerrainView } from '../../../shared/terrain-sides.ts';
import { LAIR_SPOTS } from '../../../shared/wilds.ts';
import { bossStage } from '../boss-moves.ts';
import type { GameState } from '../game-state.ts';
import { BODY, INK, SHADE } from './comic-shading.ts';
import { Figure, fuse, STILL } from './figure.ts';
import { flat } from './ground-discs.ts';
import { hash } from './landscape.ts';
import { block, bone, egg, loft, plate } from './sculpt.ts';
import { FORD, FORD_SPAN, fordDeck, setFordBridge, surfaceY, WATER } from './terrain.ts';

const OURS = 0x3f8cff, GOLD = 0xffcf4a;
const ROCK = [0x93857b, 0x817878, 0xa69884], TURF = [0x739f49, 0x609045];
/** Seconds a side takes to change its face once it is turned. */
const TURN_SECONDS = 1.6;

function solid(f: Figure, passes: Material[] = [BODY, INK, SHADE]): Group {
  const geo = fuse(f.parts, 'static'), group = new Group();
  for (const mat of passes) group.add(new Mesh(geo, mat));
  return group;
}

// ---- North: the wood ----
interface Tree { x: number; z: number; size: number; turn: number }
export function woodLayout(): Tree[] {
  // The mushrooms grow in a glade that lies open to the wall, or nobody would ever see them.
  const [gx, gz] = PLOTS.find(p => p.id === 'spores')!.mark;
  const trees: Tree[] = [];
  for (const side of [-1, 1]) for (let row = 0; row < 4; row++) for (let i = 0; i < 4; i++) {
    const id = row * 10 + i + (side > 0 ? 50 : 0);
    const t = side * (FOREST.inner + 1.6 + i * 4.6 + (row % 2) * 1.8 + hash(id, 3) * 1.4), out = FOREST.near + 1.5 + row * 4.3 + hash(id, 5) * 1.6;
    if (Math.abs(t) > FOREST.half) continue;
    const [x, z] = sidePoint(0, t, out);
    if (LAIR_SPOTS.some(([u, v]) => Math.hypot(x - u, z - v) < 11)) continue;
    if (Math.abs(x - gx) < 6 && z > gz - 4.5) continue;
    trees.push({ x, z, size: 0.86 + hash(id, 7) * 0.34, turn: hash(id, 9) * 6.28 });
  }
  return trees;
}

function darkTree(): Figure {
  const f = new Figure().add(bone([0, -0.3, 0], [0.2, 5, 0], 0.62, 0.36, 6), 0x3f2c2c);
  for (const [x, y, z, r, tone] of [[0, 7, 0, 3, 0x1f5a42], [1.8, 5.6, 0.7, 2.1, 0x17473a], [-1.7, 5.9, -0.6, 2.2, 0x286b47], [0.2, 8.9, 0.3, 1.9, 0x37835a]] as const) {
    f.add(egg(r, r * 0.74, r * 0.95, 7, 4).translate(x, y, z), tone);
  }
  for (const s of [-1, 1]) f.add(egg(0.9, 0.6, 0.8, 6, 3).translate(s * 1.5, 0.3, 0.5 * s), 0x2a6144);
  return f;
}

function charredTree(): Figure {
  const f = new Figure().add(bone([0, -0.3, 0], [0.25, 4.6, 0.1], 0.62, 0.2, 6), 0x231a1e);
  for (const [x, y, z, from] of [[1.5, 5.3, 0.4, 3], [-1.3, 4.4, -0.5, 2.3], [0.3, 5.9, -0.9, 3.9]] as const) f.add(bone([0.15, from, 0], [x, y, z], 0.2, 0.04, 5), 0x2e2226);
  f.add(bone([0.1, 0.5, 0.52], [0.16, 2.1, 0.36], 0.07, 0.03, 4), 0xff7a2b, STILL, 1.6);
  return f.add(egg(1.3, 0.16, 1.2, 7, 2), 0x3a3034);
}

/** One tongue of fire on a burning tree; a single draw call for the whole wood. */
function flame(): Figure {
  const f = new Figure();
  // Yellow and broad at the foot, red and thin at the top, so each colour pokes out of the one below.
  const tongue = (x: number, z: number, h: number, r: number, tone: number, lean: number): void => {
    f.add(loft([[0.1, r * 0.6], [h * 0.2, r], [h * 0.55, r * 0.6, r * 0.6, lean * 0.4], [h * 0.8, r * 0.24, r * 0.24, lean * 0.6], [h, 0.02, 0.02, lean * 1.3]], 6).translate(x, 0.2, z), tone, STILL, 1.15);
  };
  tongue(0, 0, 1.9, 1.35, 0xffe066, 0);
  tongue(0.1, 0, 3.6, 1.05, 0xffa21f, 0.3);
  tongue(0, 0, 6, 0.8, 0xf2491c, -0.5);
  for (const [x, z, h, lean] of [[1.05, 0.2, 3.1, 0.5], [-1, 0.3, 3.5, -0.5], [0.1, -1, 3.9, 0.4]] as const) { tongue(x, z, h, 0.5, 0xf2491c, lean); tongue(x, z, h * 0.62, 0.62, 0xffb52e, lean); }
  return f;
}

// ---- East: the bridge over the stream ----
function timber(broken: boolean): Figure {
  const f = new Figure(), wood = [0xba753c, 0xcd8749, 0xe2a85f, 0xb97842], half = STREAM.bridge;
  for (let i = -5; i <= 5; i++) {
    if (broken && Math.abs(i) < 4) continue;
    const y = fordDeck(i), tilt = Math.atan(-2 * i / (FORD_SPAN * FORD_SPAN)) + (broken ? -Math.sign(i) * 0.34 : 0);
    f.add(block(1.01, 0.32, half * 2 + hash(i, 3) * 0.3, 0.09).rotateZ(tilt).translate(FORD + i, y - 0.16 - (broken ? 0.25 : 0), 0), wood[(i + 5) % 4]);
  }
  for (const s of [-1, 1]) for (let i = -5; i <= 5; i += 2.5) {
    const z = s * (half - 0.2), y = fordDeck(i), stump = broken && Math.abs(i) < 5;
    f.add(bone([FORD + i, -2.4, z], [FORD + i + (stump ? 0.3 : 0), stump ? WATER + 0.5 + hash(i, s) * 0.5 : y + 1.2, z], 0.26, stump ? 0.14 : 0.2, 7), 0x704027);
    if (i === 5 || broken) continue;
    f.add(bone([FORD + i, y + 0.95, z], [FORD + i + 2.5, fordDeck(i + 2.5) + 0.95, z], 0.09, 0.09, 5), 0xe2ad60);
    f.add(bone([FORD + i, y - 0.45, z], [FORD + i + 2.5, fordDeck(i + 2.5) - 0.45, z], 0.28, 0.28, 6), 0x704027);
  }
  // Planks caught against the piers and washed along the bed.
  if (broken) for (let i = 0; i < 9; i++) f.add(block(0.9, 0.2, 2.6 + hash(i, 2) * 2, 0.09).rotateY(hash(i, 4) * 3).rotateX((hash(i, 6) - 0.5) * 0.7).translate(FORD + (hash(i, 8) - 0.5) * 4.6, WATER + 0.12, (hash(i, 1) - 0.5) * 17), wood[i % 4]);
  return f;
}

// ---- South: the hilltop ----
function hilltop(): Figure {
  const [x, z] = sidePoint(2, HILL.t, HILL.out), f = new Figure();
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.3, r = HILL.top - 0.6, u = x + Math.cos(a) * r, v = z + Math.sin(a) * r, h = surfaceY(u, v);
    f.add(egg(0.7 + hash(i, 1) * 0.5, 0.5 + hash(i, 2) * 0.4, 0.7, 6, 3).rotateY(i).translate(u, h, v), ROCK[i % 3]);
  }
  return f;
}

// ---- West: the gorge ----
function cliffs(fallen: boolean): Figure {
  const f = new Figure();
  CLIFFS.forEach((r, c) => {
    const w = r.x1 - r.x0, d = r.z1 - r.z0, tall = fallen ? 2.1 : GORGE.height - 0.8;
    f.add(block(w - 1.6, tall, d - 1.6, 0.3).translate((r.x0 + r.x1) / 2, tall / 2, (r.z0 + r.z1) / 2), ROCK[1]);
    if (!fallen) f.add(block(w - 3, 0.5, d - 3, 0.2).translate((r.x0 + r.x1) / 2, tall + 0.15, (r.z0 + r.z1) / 2), TURF[0]);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) {
      if (i > 0 && i < 3 && j > 0 && j < 4) continue;
      const id = i * 7 + j + c * 40, x = r.x0 + 2 + (w - 4) * i / 3, z = r.z0 + 2 + (d - 4) * j / 4;
      const h = fallen ? 1.1 + hash(id, 1) * 2.4 : GORGE.height - 0.9 + hash(id, 1) * 1.7, k = 2 + hash(id, 2) * 0.35;
      f.add(loft([[-0.6, 1.08, 1.05], [h * 0.55, 1, 0.94, 0.05], [h, 0.8, 0.76]], 6, 0.63).scale(k, 1, k).rotateY(hash(id, 3) * 3).translate(x, 0, z), ROCK[id % 3]);
      if (!fallen) f.add(loft([[h - 0.3, 0.84, 0.8], [h + 0.12, 0.88, 0.84], [h + 0.42, 0.6, 0.56]], 6, 0.63).scale(k, 1, k).rotateY(hash(id, 3) * 3).translate(x, 0, z), TURF[id % 2]);
    }
    if (fallen) for (let i = 0; i < 16; i++) {
      const s = 0.4 + hash(i, c + 5) * 0.75;
      f.add(egg(s, s * 0.75, s * 0.9, 6, 3).rotateY(i).translate(r.x0 - 1 + hash(i, c + 6) * (w + 2), s * 0.4, c ? r.z0 - hash(i, 7) * 2.2 : r.z1 + hash(i, 7) * 2.2), ROCK[i % 3]);
    }
  });
  return f;
}
const boulder = (): Figure => new Figure().add(egg(1.45, 1.25, 1.35, 8, 5), 0xb3a596).add(egg(0.8, 0.7, 0.75, 6, 3).translate(0.75, 0.5, 0.4), 0x9a8c80);
const BOULDERS = 8;
/** From the lip of a cliff down to where a boulder comes to rest, over 0 to 1. */
function rolling(i: number, k: number, out: Vector3): number {
  const s = i % 2 ? 1 : -1, x = CLIFFS[0].x0 + 2.2 + (i >> 1) * 3.2, late = Math.max(0, Math.min(1, k * 1.5 - (i % 4) * 0.12));
  const from = s * (GORGE.pass + 1.5), to = s * (0.8 + hash(i, 4) * 4.4), drop = Math.min(1, late / 0.6), hop = late > 0.6 ? Math.sin((late - 0.6) / 0.4 * Math.PI) * 1.1 : 0;
  out.set(x + (hash(i, 5) - 0.5) * 2 * late, GORGE.height + 1.2 + (0.95 - GORGE.height - 1.2) * drop * drop + hop, from + (to - from) * late);
  return -s * late * 7;
}

/** Our pennant; the cloth is one unit wide so that a joint can turn and dip it. */
function flag(): Mesh {
  const f = new Figure().add(plate([[0, 0.9], [2.6, 0.62], [2.05, 0], [2.6, -0.62], [0, -0.9]], 0.08), OURS);
  f.add(plate([[0, 0.98], [0.32, 0.95], [0.32, -0.95], [0, -0.98]], 0.12), GOLD).add(plate([[0.8, 0.45], [1.5, 0.45], [1.5, 0], [1.15, -0.45], [0.8, 0]], 0.16), GOLD);
  return new Mesh(fuse(f.parts, 'static'), BODY);
}

export class LandSides {
  readonly root = new Group();
  private trees = woodLayout();
  private living: InstancedMesh[] = [];
  private burnt: InstancedMesh[] = [];
  private flames: InstancedMesh[] = [];
  /** Seconds the wood still burns. */
  private burning = 0;
  private floor: Mesh<BufferGeometry, MeshBasicMaterial>;
  private bridge = solid(timber(false));
  private wreck = solid(timber(true), [BODY, INK]);
  private walls = solid(cliffs(false));
  private rubble = solid(cliffs(true));
  private boulders: InstancedMesh[] = [];
  private pole: Group;
  private cloth = flag();
  private rise = 0;
  /** 0 as the night found it, 1 fully turned, for every side. */
  private turned = [0, 0, 0, 0];
  private time = 0;
  private smoke = 0;
  private m = new Matrix4();
  private q = new Quaternion();
  private p = new Vector3();
  private s = new Vector3();
  private up = new Vector3(0, 1, 0);
  private side = new Vector3(1, 0, 0);

  constructor() {
    const [wx, wz] = sidePoint(0, 0, (FOREST.near + FOREST.far) / 2), wood = new Sphere(new Vector3(wx, 4, wz), FOREST.half + 12);
    const gorge = new Sphere(new Vector3((CLIFFS[0].x0 + CLIFFS[0].x1) / 2, 4, 0), 17);
    for (const [list, model, passes] of [[this.living, darkTree(), [BODY, INK]], [this.burnt, charredTree(), [BODY, INK]]] as const) {
      this.many(list, model, passes, this.trees.length, wood);
    }
    this.many(this.flames, flame(), [BODY], this.trees.length, wood);
    this.flames[0].visible = false;
    this.many(this.boulders, boulder(), [BODY, INK], BOULDERS, gorge);
    // Shade under the crowns, or ash once they are gone.
    const w = FOREST.half + 1.5, d = (FOREST.far - FOREST.near) / 2 + 1.5, [cx, cz] = sidePoint(0, 0, (FOREST.near + FOREST.far) / 2);
    this.floor = new Mesh(carpet(w, d), flat(0x12301f, 0.42));
    this.floor.position.set(cx, 0.05, cz);
    this.floor.renderOrder = 1;
    this.floor.geometry.boundingSphere = new Sphere(new Vector3(), w + 4);
    this.root.add(this.floor, this.bridge, this.wreck, this.walls, this.rubble);
    const [hx, hz] = sidePoint(2, HILL.t, HILL.out), hy = surfaceY(hx, hz);
    this.pole = solid(new Figure().add(bone([0, -0.3, 0], [0, 6.4, 0], 0.16, 0.11, 6), 0x5f4330).add(egg(0.26, 0.26, 0.26, 6, 4).translate(0, 6.5, 0), GOLD), [BODY, INK]);
    this.pole.position.set(hx, hy, hz);
    this.pole.add(this.cloth);
    this.root.add(this.pole, solid(hilltop(), [BODY, INK]));
    TERRAIN.forEach((_, side) => this.pose(side));
  }

  private many(list: InstancedMesh[], model: Figure, passes: ReadonlyArray<Material>, count: number, bounds: Sphere): void {
    const geo = fuse(model.parts, 'static');
    for (const mat of passes) {
      const mesh = new InstancedMesh(geo, mat, count);
      if (list.length) mesh.instanceMatrix = list[0].instanceMatrix;
      mesh.boundingSphere = bounds;
      list.push(mesh);
      this.root.add(mesh);
    }
  }

  /** Puts everything on one side where its share of turning says. */
  private pose(side: number): void {
    const k = this.turned[side], kind = TERRAIN[side].kind;
    if (kind === 'forest') {
      this.trees.forEach((t, i) => {
        // The fire runs outward from the road.
        const gone = Math.max(0, Math.min(1, k * 2 - Math.abs(t.x) / FOREST.half)), size = t.size;
        this.q.setFromAxisAngle(this.up, t.turn);
        this.p.set(t.x, 0, t.z);
        this.living[0].setMatrixAt(i, this.m.compose(this.p, this.q, this.s.set(size * (1 - gone), size * (1 - gone), size * (1 - gone))));
        this.burnt[0].setMatrixAt(i, this.m.compose(this.p, this.q, this.s.setScalar(gone > 0.35 ? size : 0)));
      });
      this.living[0].instanceMatrix.needsUpdate = this.burnt[0].instanceMatrix.needsUpdate = true;
      for (const mesh of this.living) mesh.visible = k < 1;
      for (const mesh of this.burnt) mesh.visible = k > 0;
      this.floor.material.color.set(0x12301f).lerp(new Color(0x1d1416), k);
      this.floor.material.opacity = 0.42 + 0.2 * k;
    } else if (kind === 'stream') {
      const fall = Math.min(1, k * 2);
      this.bridge.visible = fall < 1;
      this.bridge.position.y = -2.6 * fall * fall;
      this.bridge.rotation.x = 0.1 * fall;
      this.wreck.visible = fall >= 1;
    } else if (kind === 'gorge') {
      this.walls.visible = k < 0.45;
      this.rubble.visible = !this.walls.visible;
      for (let i = 0; i < BOULDERS; i++) {
        const spin = rolling(i, k, this.p);
        this.boulders[0].setMatrixAt(i, this.m.compose(this.p, this.q.setFromAxisAngle(this.side, spin), this.s.setScalar(0.85 + hash(i, 9) * 0.4)));
      }
      this.boulders[0].instanceMatrix.needsUpdate = true;
    }
  }

  /** What is heard and seen the moment a side is turned. */
  private strike(side: number): void {
    const { vfx, shake } = bossStage, kind = TERRAIN[side].kind;
    if (kind === 'forest') this.burning = BURN_SECONDS;
    if (!vfx) return;
    if (kind === 'forest') {
      for (let i = 0; i < 6; i++) {
        const [x, z] = sidePoint(0, (i % 2 ? 1 : -1) * (5 + i * 3.2), FOREST.near + 4 + (i % 3) * 4.5);
        setTimeout(() => vfx.play('fireExplosion', x, z, 6), i * 190);
      }
      shake(0.4);
    } else if (kind === 'stream') {
      vfx.play('boulder', FORD, 0, 5.5);
      vfx.burst(FORD, 0.6, 0, 2.6, 0xcd8749, 46);
      shake(0.7);
    } else if (kind === 'hill') {
      const [x, z] = sidePoint(2, HILL.t, HILL.out);
      vfx.play('fireExplosion', x, z, 8);
      vfx.burst(x, surfaceY(x, z) + 1, z, 3.4, 0x8a5a34, 60);
      shake(1);
    } else if (kind === 'gorge') {
      const x = (CLIFFS[0].x0 + CLIFFS[0].x1) / 2;
      [-3, 3, 0].forEach((dx, i) => setTimeout(() => { vfx.play('groundSlam', x + dx, (i - 1) * 3, 7); vfx.burst(x + dx, 3, (i - 1) * 6, 3, 0x93857b, 34); shake(0.6); }, 260 + i * 260));
    }
  }

  update(dt: number, state?: GameState): void {
    this.time += dt;
    const view = state?.view, lands = (view as { terrain?: TerrainView[] } | null | undefined)?.terrain;
    TERRAIN.forEach((t, side) => {
      const land = lands?.[side];
      const want = land?.state === 1 ? 1 : 0, was = this.turned[side];
      if (was !== want) {
        if (want && was === 0) this.strike(side);
        // A new day puts everything back at once.
        this.turned[side] = want ? Math.min(1, was + dt / TURN_SECONDS) : 0;
        this.pose(side);
      }
      if (t.kind === 'stream') setFordBridge(this.turned[side] < 0.35, land?.state === 2);
    });
    this.wave(dt);
    this.burn(dt);
    if (this.turned[0] === 1 && (this.smoke -= dt) < 0) {
      // The burnt wood smoulders on, a wisp at a time.
      this.smoke = 0.55;
      const t = this.trees[Math.floor(Math.random() * this.trees.length)];
      bossStage.vfx?.marks?.face('puff', t.x, 4.6 + Math.random() * 1.5, t.z, 1.1 + Math.random() * 0.6, 0x5b5158, 1.5);
    }
  }

  private burn(dt: number): void {
    const mesh = this.flames[0];
    this.burning = this.turned[0] > 0 ? this.burning - dt : 0;
    mesh.visible = this.burning > 0;
    if (!mesh.visible) return;
    // It dies down over the last seconds.
    const heat = Math.min(1, this.burning / 6);
    this.trees.forEach((t, i) => {
      const caught = Math.max(0, Math.min(1, this.turned[0] * 2 - Math.abs(t.x) / FOREST.half)), flick = 1 + Math.sin(this.time * 11 + i * 2.1) * 0.14 + Math.sin(this.time * 17 + i) * 0.08;
      const size = t.size * caught * (0.35 + 0.65 * heat);
      this.q.setFromAxisAngle(this.up, t.turn + Math.sin(this.time * 4 + i) * 0.3);
      mesh.setMatrixAt(i, this.m.compose(this.p.set(t.x, 0, t.z), this.q, this.s.set(size, size * flick, size)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** Raises our colours over the hill once the charge under it has gone off. */
  private wave(dt: number): void {
    const rise = this.rise = Math.max(0, Math.min(1, this.rise + dt * (this.turned[2] === 1 ? 1 : -1.6)));
    this.pole.visible = this.turned[2] === 1;
    if (!this.pole.visible) return;
    this.cloth.position.y = 1.4 + 3.9 * rise;
    this.cloth.scale.set(1.5 * Math.min(1, rise * 2), 1.5, 1);
    this.cloth.rotation.set(0, -0.35 + Math.sin(this.time * 2.1) * 0.22, Math.sin(this.time * 3.3) * 0.05);
  }
}

/** A level sheet with ragged edges, fine enough to follow the ground. */
function carpet(w: number, d: number): BufferGeometry {
  const points: number[] = [], index: number[] = [], nx = 24, nz = 10;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx * 2 - 1, v = j / nz * 2 - 1;
    const rim = (1 - 0.34 * (u * v) ** 2) * (Math.max(Math.abs(u), Math.abs(v)) === 1 ? 1 - hash(i, j) * 0.16 : 1);
    points.push(u * w * rim, 0, v * d * rim);
    if (i === nx || j === nz) continue;
    const a = j * (nx + 1) + i;
    index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)).setIndex(index);
}
