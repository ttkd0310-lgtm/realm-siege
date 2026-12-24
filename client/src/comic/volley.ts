// A rain of real arrows: they come down slanting over the whole area, stick in the ground and sink away.
// Every arrow of every volley shares two draw calls, the body and its ink.
import { DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Vector3, type Scene } from 'three';
import { comicMesh } from '../model-bake.ts';
import { BODY, INK } from './comic-shading.ts';
import { Figure, STILL } from './figure.ts';
import { bone, plate } from './sculpt.ts';

const MOST = 280, FLIGHT = 0.17, HEIGHT = 21, STAY = 1.05, SINK = 0.35;
/** All arrows of a volley land within this many seconds. */
const SPREAD = 0.6;
const AHEAD = new Vector3(0, 0, 1);

interface Arrow { age: number; x: number; y: number; z: number; lean: number; turn: number; size: number }

export class Volleys {
  private arrows: Arrow[] = [];
  private meshes: InstancedMesh[];
  private m = new Matrix4();
  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();
  private down = new Vector3();

  constructor(scene: Scene) {
    // The point is at the origin and the shaft goes up; few faces each, for there are many.
    const shape = comicMesh('volley-arrow', () => new Figure()
      .add(bone([0, 0.5, 0], [0, 4.2, 0], 0.11, 0.09, 4), 0x9a6a3a)
      .add(plate([[0, -0.2], [0.42, 1], [-0.42, 1]], 0.16), 0xe6ecf5, STILL, 0.4)
      .add(plate([[0, 3.1], [0.5, 3.7], [0.5, 4.7], [0, 4.2], [-0.5, 4.7], [-0.5, 3.7]], 0.1), 0xd8ff9a, STILL, 0.4)
      .add(plate([[0, 3.1], [0.5, 3.7], [0.5, 4.7], [0, 4.2], [-0.5, 4.7], [-0.5, 3.7]], 0.1).rotateY(Math.PI / 2), 0xb6e86a, STILL, 0.4).parts).geometry;
    this.meshes = [BODY, INK].map(material => {
      const mesh = new InstancedMesh(shape, material, MOST);
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });
    this.meshes[1].instanceMatrix = this.meshes[0].instanceMatrix.setUsage(DynamicDrawUsage);
  }

  /** `share` thins the volley out on weak machines. */
  loose(x: number, y: number, z: number, radius: number, share = 1): void {
    const count = Math.round(Math.max(9, Math.min(46, radius * 4.2)) * share), turn = Math.random() * 6.28, lean = Math.random() < 0.5 ? 0.42 : -0.42;
    for (let i = 0; i < count && this.arrows.length < MOST; i++) {
      // The golden angle covers the area evenly; the delay is shuffled so they do not land in a spiral.
      const a = turn + i * 2.4, d = radius * 0.95 * Math.sqrt((i + 0.5) / count);
      this.arrows.push({ age: -((i * 7) % count) / count * SPREAD, x: x + Math.sin(a) * d, y, z: z + Math.cos(a) * d, lean: lean + (Math.random() - 0.5) * 0.16, turn: (Math.random() - 0.5) * 0.3, size: 0.85 + Math.random() * 0.3 });
    }
  }

  update(dt: number): void {
    const life = FLIGHT + STAY + SINK;
    let n = 0;
    this.arrows = this.arrows.filter(a => (a.age += dt) < life);
    for (const a of this.arrows) {
      if (a.age < 0) continue;
      const left = Math.max(0, 1 - a.age / FLIGHT), gone = Math.max(0, (a.age - FLIGHT - STAY) / SINK);
      this.q.setFromAxisAngle(AHEAD, a.lean);
      this.down.set(-Math.sin(a.lean), Math.cos(a.lean), a.turn);
      this.p.set(a.x, a.y, a.z).addScaledVector(this.down, left * HEIGHT - gone * 3);
      // Drawn long while it flies, so the eye catches the direction.
      this.meshes[0].setMatrixAt(n++, this.m.compose(this.p, this.q, this.s.set(a.size, a.size * (1 + left * 1.3), a.size)));
    }
    for (const mesh of this.meshes) { mesh.count = n; mesh.visible = n > 0; }
    if (n > 0) this.meshes[0].instanceMatrix.needsUpdate = true;
  }

  clear(): void { this.arrows.length = 0; }
}
