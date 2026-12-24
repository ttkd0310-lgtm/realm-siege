// Braziers over the four gates and at the keep. They burn all day but only
// throw light at night, when the warm pools at the gates frame the fighting.
import { AdditiveBlending, BufferGeometry, CanvasTexture, Group, InstancedMesh, Matrix4, PointLight, Points, PointsMaterial, Quaternion, Vector3 } from 'three';
import { CASTLE_HALF, GATE_HALF_WIDTH, WALL_HEIGHT } from '../../shared/game-constants.ts';
import { BODY, INK, SHADE } from './comic/comic-shading.ts';
import { Figure, STILL } from './comic/figure.ts';
import { loft } from './comic/sculpt.ts';
import { comicMesh } from './model-bake.ts';
import { StaticBatch } from './static-batch.ts';
import type { Placed } from './static-batch.ts';

/** The turrets that flank every gate. */
const T = GATE_HALF_WIDTH - 0.72;

const SPOTS: ReadonlyArray<[x: number, z: number]> = [
  [-T, -CASTLE_HALF], [T, -CASTLE_HALF], [-T, CASTLE_HALF], [T, CASTLE_HALF],
  [-CASTLE_HALF, -T], [-CASTLE_HALF, T], [CASTLE_HALF, -T], [CASTLE_HALF, T],
];
const LIGHTS: ReadonlyArray<[x: number, z: number]> = [[0, -CASTLE_HALF - 6], [0, CASTLE_HALF + 6], [-CASTLE_HALF - 6, 0], [CASTLE_HALF + 6, 0]];

const UP = new Vector3(0, 1, 0);
const STANDS: ReadonlyArray<Placed> = SPOTS.map(([x, z]) => ({
  key: 'brazier', x, y: WALL_HEIGHT + 2.1, z, turn: 0,
  make: () => new Figure().add(loft([[0, 0.3], [0.1, 0.32], [0.2, 0.14], [0.6, 0.16], [0.8, 0.55], [1.05, 0.68], [1.1, 0.5]], 9), 0x3c3a48).parts,
}));

/** All eight halos share a texture and a draw call on High. */
function fireHalos() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!, ramp = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  ramp.addColorStop(0, 'rgba(255,205,88,.9)');
  ramp.addColorStop(0.36, 'rgba(255,111,10,.34)');
  ramp.addColorStop(1, 'rgba(255,92,5,0)');
  g.fillStyle = ramp;
  g.fillRect(0, 0, 64, 64);
  const geo = new BufferGeometry().setFromPoints(SPOTS.map(([x, z]) => new Vector3(x, WALL_HEIGHT + 3.8, z + 0.55)));
  return new Points(geo, new PointsMaterial({
    map: new CanvasTexture(canvas), size: 11, transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
}

export class NightTorches {
  readonly root = new Group();
  private stands = new StaticBatch();
  /** Body, ink and shadow of all flames; the three share one set of placements. */
  private flames: InstancedMesh[];
  private m = new Matrix4();
  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();
  private lights: PointLight[] = [];
  private halos = fireHalos();
  private rich = false;
  private time = 0;

  constructor() {
    const flame = comicMesh('flame', () => new Figure()
      .add(loft([[0, 0.3], [0.25, 0.52], [0.7, 0.4, 0.4, 0.08], [1.2, 0.18, 0.18, -0.06], [1.8, 0.02, 0.02, 0.05]], 8), 0xff7a1c, STILL, 1.2)
      .add(loft([[0.05, 0.2], [0.3, 0.34], [0.8, 0.16, 0.16, 0.04], [1.15, 0.02]], 7).translate(0, 0.1, 0.22), 0xffd84a, STILL, 1.5).parts).geometry;
    this.flames = [BODY, INK, SHADE].map(material => {
      const mesh = new InstancedMesh(flame, material, SPOTS.length);
      mesh.frustumCulled = false;
      return mesh;
    });
    for (const mesh of this.flames) mesh.instanceMatrix = this.flames[0].instanceMatrix;
    this.root.add(this.stands.root, ...this.flames, this.halos);
    this.halos.visible = false;
    for (const [x, z] of LIGHTS) {
      const light = new PointLight(0xffad44, 0, 24, 1.4);
      light.position.set(x, WALL_HEIGHT + 5, z);
      this.lights.push(light);
      this.root.add(light);
    }
  }

  setHalos(enabled: boolean): void { this.rich = enabled; }

  /** `night` runs from 0 (day) to 1 (full night). */
  update(dt: number, night: number): void {
    this.time += dt;
    this.stands.show(STANDS);
    SPOTS.forEach(([x, z], i) => {
      const flicker = 1 + Math.sin(this.time * 11 + i * 2.1) * 0.18 + Math.sin(this.time * 23 + i) * 0.08;
      this.q.setFromAxisAngle(UP, this.time * 3 + i);
      this.flames[0].setMatrixAt(i, this.m.compose(this.p.set(x, WALL_HEIGHT + 3.05, z), this.q, this.s.set(1, flicker, 1)));
    });
    this.flames[0].instanceMatrix.needsUpdate = true;
    this.halos.visible = this.rich && night > 0;
    this.halos.material.opacity = night * 0.71;
    this.lights.forEach((l, i) => { l.intensity = night * (112 + Math.sin(this.time * 9 + i * 1.7) * 16); });
  }
}
