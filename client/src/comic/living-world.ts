// Outdoor details are cosmetic. Navigation, waves and quest positions stay on the server.
import {
  AdditiveBlending, BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh,
  Matrix4, MeshBasicMaterial, Points, PointsMaterial, Quaternion, Sphere, Vector3,
} from 'three';
import { CASTLE_HALF } from '../../../shared/game-constants.ts';
import { LAIR_SPOTS, STONE_DISTANCE } from '../../../shared/wilds.ts';
import type { GameState } from '../game-state.ts';
import type { Quality } from '../scene-setup.ts';
import { BODY, INK, SHADE } from './comic-shading.ts';
import { fuse } from './figure.ts';
import { hash, PONDS, REGIONS } from './landscape.ts';
import { groundY } from './terrain.ts';
import { groveTree } from './region-models.ts';
import { makeScenery } from './war-scenery.ts';

interface Tree { x: number; z: number; size: number; height: number; clear: boolean }

/** Keep the corners of the castle and both possible cave mouths free of tall trees. */
export function groveLayout(): Tree[][] {
  const groups: Tree[][] = REGIONS.map(() => []);
  function plant(t: number, x: number, z: number, size: number) {
    const r = 3.8 * size;
    if (Math.min(Math.abs(x), Math.abs(z)) < 12 || Math.max(Math.abs(x), Math.abs(z)) < CASTLE_HALF + 6 + r) return;
    if (LAIR_SPOTS.some(([u, v]) => Math.hypot(x - u, z - v) < 12 + r)) return;
    if (Math.abs(Math.hypot(x, z) - STONE_DISTANCE) < 4 + r) return;
    if (PONDS.some(([u, v, radius]) => Math.hypot(x - u, (z - v) / 0.72) < radius + 1)) return;
    if (groundY(x, z) < -0.01) return;
    if (groups[t].some(o => Math.hypot(o.x - x, o.z - z) < 1.8 * (o.size + size))) return;
    groups[t].push({ x, z, size, height: 1, clear: false });
  }
  REGIONS.forEach(([x, z], t) => {
    for (let j = 0; j < 13; j++) {
      const u = x + (j - 6) * 3.48 + hash(j, t + 9) * 3, v = z - 11 - hash(j, t + 29) * 10;
      if (hash(j, t + 21) > 0.34) plant(t, u, v, 0.57 + hash(j, t + 55) * 0.69);
      if (j % 4 === t) plant(t, u + 1, v - 6, 1.22);
    }
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) {
      if (hash(j + s, t + 25) > 0.39 || j === 0) plant(t, x + s * (14 + hash(j, s + 11 + t) * 6), z - 9 + j * 4.5, 0.65 + hash(j, t + 7) * 0.51);
    }
  });
  for (const [x, z, r] of PONDS) for (let i = 0; i < 12; i += 3) {
    plant(0, x + Math.cos(i * 2.4) * (r + 4), z + Math.sin(i * 2.4) * (r + 4) * 0.8, 0.79);
  }
  return groups;
}

function treeBatch(trees: Tree[], t: number, root: Group) {
  const geometry = fuse(groveTree(t).parts, 'static');
  const trunk = new InstancedMesh(geometry, BODY, trees.length);
  trunk.instanceMatrix.setUsage(DynamicDrawUsage);
  root.add(trunk);
  for (const mat of [INK, SHADE]) {
    const pass = new InstancedMesh(geometry, mat, 0);
    pass.instanceMatrix = trunk.instanceMatrix;
    pass.count = trees.length;
    root.add(pass);
  }
  return { trees, trunk };
}

const FIRES = [[50, -48], [65, -41]] as const;
const LAMPS = [
  [50.7, 1.64, -47.25, 0xff8434], [65.2, 1.67, -39.77, 0xff8434], [61.15, 4.33, 44.55, 0xffbb56],
  [-58.2, 2.4, -53.6, 0x5bffdb], [-54.3, 2.4, -51, 0x4afda7], [-47.3, 2.4, -42, 0x4afda7], [-44, 4.5, 49.5, 0xff8842],
] as const;

/** Coloured sprites share a single pass. No additional lights in the fighters' shaders. */
function lampGlow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!, ramp = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  ramp.addColorStop(0, '#fff');
  ramp.addColorStop(0.35, '#ffffff66');
  ramp.addColorStop(1, '#ffffff00');
  g.fillStyle = ramp;
  g.fillRect(0, 0, 64, 64);
  const geo = new BufferGeometry().setFromPoints(LAMPS.map(([x, y, z]) => new Vector3(x, y, z)));
  const points = new Points(geo, new PointsMaterial({
    map: new CanvasTexture(canvas), vertexColors: true, size: 15, blending: AdditiveBlending, transparent: true, depthWrite: false,
  }));
  geo.setAttribute('color', new Float32BufferAttribute(
    LAMPS.flatMap(([, , , c]) => new Color(c).toArray()), 3));
  return points;
}

export class LivingWorld {
  readonly scenery = makeScenery(27.6);
  readonly root = this.scenery.root;
  private groves = groveLayout().map((trees, i) => treeBatch(trees, i, this.root));
  private lights = lampGlow();
  private smoke = new InstancedMesh(new IcosahedronGeometry(1, 0), new MeshBasicMaterial({
    color: 0x69545a, transparent: true, opacity: 0.43, depthWrite: false,
  }), 10);
  private m = new Matrix4();
  private q = new Quaternion();
  private p = new Vector3();
  private scale = new Vector3();
  private time = 0;
  private checkAt = 0;
  private quality: Quality = 'medium';
  private distant = false;
  // A small occupancy grid avoids testing every soldier against every tree.
  private occupied = new Uint8Array(64 * 64);

  constructor() {
    this.root.add(this.smoke, this.lights);
    this.smoke.instanceMatrix.setUsage(DynamicDrawUsage);
    this.update(0, 0);
    this.smoke.boundingSphere = new Sphere(new Vector3(58, 6, -44), 16);
  }

  setQuality(q: Quality): void { this.quality = q; }

  setDistance(distance: number): void {
    this.distant = distance > (this.distant ? 125 : 145);
    this.scenery.skirts.visible = !this.distant && this.quality !== 'low';
    this.scenery.gardenShadow.visible = !this.distant;
  }

  private clearSight(state?: GameState): void {
    const grid = this.occupied;
    grid.fill(0);
    if (state) for (const unit of state.tracks.values()) {
      if (Math.abs(unit.x) > 120 || Math.abs(unit.z) > 120) continue;
      grid[(32 + Math.floor(unit.z / 4)) * 64 + 32 + Math.floor(unit.x / 4)] = 1;
    }
    for (const { trees } of this.groves) for (const tree of trees) {
      const cell = (32 + Math.floor(tree.z / 4)) * 64 + 32 + Math.floor(tree.x / 4);
      tree.clear = false;
      // The camera normally looks north. Allow more room behind a canopy.
      for (let dz = -3; dz <= 1 && !tree.clear; dz++) {
        const b = cell + dz * 64;
        if (grid[b - 1] || grid[b] || grid[b + 1]) tree.clear = true;
      }
    }
  }

  update(dt: number, night: number, state?: GameState): void {
    const t = this.time += dt, busy = (state?.tracks.size ?? 0) > 400;
    const wind = this.quality === 'low' ? 0 : busy ? 0.22 : 1;
    this.scenery.wind(t, wind);
    this.lights.visible = this.quality !== 'low' && night > 0.01;
    this.lights.material.opacity = night * (0.76 + Math.sin(t * 3.2) * 0.081);
    this.smoke.visible = this.quality !== 'low' && !busy && !this.distant;
    if (this.smoke.visible) {
      for (let i = 0; i < this.smoke.count; i++) {
        const [x, z] = FIRES[i % 2], k = (t * 0.18 + i * 0.1) % 1, r = (0.41 + k * 1.08) * Math.sin(k * Math.PI);
        this.smoke.setMatrixAt(i, this.m.makeScale(r, r * 1.25, r).setPosition(x + 2.1 * k, 0.98 + k * 10, z));
      }
      this.smoke.instanceMatrix.needsUpdate = true;
    }
    if (t >= this.checkAt) {
      this.clearSight(state);
      this.checkAt = t + 0.1;
    }
    const ease = Math.min(1, dt * 9);
    for (const { trees, trunk } of this.groves) {
      for (let i = 0; i < trees.length; i++) {
        const tree = trees[i], { x, z, size } = tree;
        // Keep the crown in proportion as it recedes, leaving a low shrub beside the hero.
        tree.height += ((tree.clear ? 0.13 : 1) - tree.height) * ease;
        this.p.set(x, groundY(x, z) - 0.12, z);
        const width = size * Math.sqrt(tree.height * (0.23 + 0.77 * tree.height));
        this.scale.set(width, size * tree.height, width);
        const sway = Math.sin(t * 1.32 + x * 0.22 + z * 0.13) * 0.021 * wind;
        this.q.set(0, 0, Math.sin(sway), Math.cos(sway));
        trunk.setMatrixAt(i, this.m.compose(this.p, this.q, this.scale));
      }
      trunk.instanceMatrix.needsUpdate = true;
    }
  }
}
