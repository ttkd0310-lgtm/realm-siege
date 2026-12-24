// Wings for the walkers that can fly tonight, so that nobody seems to stand on thin air.
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, type Scene } from 'three';
import { borne } from '../footing.ts';
import { CROWD_BODY, CROWD_INK } from './comic-shading.ts';
import { Figure } from './figure.ts';
import { batWing } from './horde-models.ts';

const MOST = 400, BODY_SIZE = 1.5;
const UP = new Vector3(0, 1, 0);

export class BorneWings {
  private body: InstancedMesh;
  private ink: InstancedMesh;
  private act = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage);
  private m = new Matrix4();
  private q = new Quaternion();
  private p = new Vector3();
  private s = new Vector3();

  constructor(scene: Scene) {
    const fig = new Figure();
    for (const s of [-1, 1] as const) batWing(fig, s, [s * 0.12, 1.3, -0.22], 1.15, 0x8a3f5c, 0x3a2236, 0.6);
    const geo = fig.bake(), white = new Color(1, 1, 1);
    geo.setAttribute('act', this.act);
    this.body = new InstancedMesh(geo, CROWD_BODY, MOST);
    // Coloured like the troops only so that both use the same compiled shader.
    for (let i = 0; i < MOST; i++) this.body.setColorAt(i, white);
    this.ink = new InstancedMesh(geo, CROWD_INK, 0);
    this.ink.instanceMatrix = this.body.instanceMatrix.setUsage(DynamicDrawUsage);
    for (const mesh of [this.body, this.ink]) { mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); }
  }

  /** Draws a pair on everyone the footing named this frame. */
  update(): void {
    const n = Math.min(MOST, borne.length);
    for (let i = 0; i < n; i++) {
      const b = borne[i], k = b.scale * BODY_SIZE;
      this.body.setMatrixAt(i, this.m.compose(this.p.set(b.x, b.y, b.z), this.q.setFromAxisAngle(UP, b.facing), this.s.set(k, k, k)));
      this.act.setXYZ(i, b.beat, 0, 0);
    }
    borne.length = 0;
    for (const mesh of [this.body, this.ink]) { mesh.count = n; mesh.visible = n > 0; }
    if (n) this.body.instanceMatrix.needsUpdate = this.act.needsUpdate = true;
  }
}
