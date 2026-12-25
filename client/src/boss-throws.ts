// What bosses throw: a boulder, a whole tree, one of their own small troops, or a ball of spores.
// Each one lands on its red mark at the moment the server deals the blow.
import { DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Vector3, type Scene } from 'three';
import { BODY, INK } from './comic/comic-shading.ts';
import { Figure, fuse, STILL } from './comic/figure.ts';
import { bone, egg, thorn } from './comic/sculpt.ts';
import { surfaceY } from './comic/terrain.ts';
import { wallUnder } from './ground-warnings.ts';

export type Thrown = 'rock' | 'tree' | 'imp' | 'spore';
interface Flight { id: number; kind: Thrown; x: number; y: number; z: number; x2: number; z2: number; age: number; life: number; size: number; turn: number }

const MOST = 12;
const flights: Flight[] = [];

/** Lets go after `delay` seconds and lands `life` seconds later. */
export function throwAt(id: number, kind: Thrown, from: { x: number; y: number; z: number }, x2: number, z2: number, delay: number, life: number, size: number): void {
  flights.push({ id, kind, x: from.x, y: from.y, z: from.z, x2, z2, age: -delay, life, size, turn: Math.random() * 6.28 });
}
/** Whatever it had not let go of yet is never thrown. */
export function dropThrows(id: number): void {
  for (let i = flights.length - 1; i >= 0; i--) if (flights[i].id === id && flights[i].age < 0) flights.splice(i, 1);
}
export function clearThrows(): void { flights.length = 0; }

const MODELS: Record<Thrown, () => Figure> = {
  rock: () => new Figure().add(egg(1, 0.85, 0.95, 7, 4), 0xa39a8e).add(egg(0.6, 0.55, 0.5, 6, 3).translate(0.55, 0.35, 0.3), 0x857c74),
  tree: () => {
    const f = new Figure().add(bone([0, -2.2, 0], [0, 1.6, 0], 0.42, 0.28, 6), 0x5a3d2c);
    for (const [x, y, r, tone] of [[0, 2.6, 1.7, 0x1f5a42], [0.8, 1.8, 1.2, 0x17473a], [-0.8, 2, 1.25, 0x37835a]] as const) f.add(egg(r, r * 0.8, r, 7, 4).translate(x, y, 0), tone);
    for (let i = 0; i < 5; i++) { const a = i * 1.26; f.add(bone([0, -2, 0], [Math.sin(a) * 1.1, -2.9, Math.cos(a) * 1.1], 0.18, 0.04, 4), 0x7a5438); }
    return f;
  },
  // Arms and legs out, so that everyone sees it did not volunteer.
  imp: () => {
    const f = new Figure().add(egg(0.42, 0.55, 0.36, 7, 4), 0x7d8a4a).add(egg(0.34, 0.32, 0.32, 7, 4).translate(0, 0.78, 0.05), 0x93a35a);
    for (const s of [-1, 1]) {
      f.add(bone([s * 0.3, 0.3, 0], [s * 1, 0.85, 0.1], 0.13, 0.1, 5), 0x93a35a).add(bone([s * 0.2, -0.35, 0], [s * 0.6, -1.05, 0.1], 0.15, 0.11, 5), 0x5a4030);
      f.add(egg(0.07, 0.09, 0.05, 5, 3).translate(s * 0.13, 0.84, 0.34), 0xffe06a, STILL, 1.5).add(thorn(0.08, 0.3, 5).rotateZ(-s * 1.1).translate(s * 0.3, 0.85, 0), 0x93a35a);
    }
    return f.add(egg(0.13, 0.12, 0.06, 6, 3).translate(0, 0.65, 0.34), 0x2a1420);
  },
  spore: () => {
    const f = new Figure().add(egg(0.62, 0.62, 0.62, 7, 5), 0x9be33a, STILL, 0.7);
    for (let i = 0; i < 6; i++) { const a = i * 2.4, y = 0.5 - i * 0.2, r = Math.sqrt(Math.max(0, 0.36 - y * y)); f.add(egg(0.2, 0.2, 0.2, 5, 3).translate(Math.sin(a) * r, y, Math.cos(a) * r), 0xd8509a); }
    return f;
  },
};

export class BossThrows {
  private kinds: Array<{ kind: Thrown; meshes: InstancedMesh[] }>;
  private m = new Matrix4();
  private q = new Quaternion();
  private p = new Vector3();
  private s = new Vector3();
  private axis = new Vector3();

  constructor(scene: Scene) {
    this.kinds = (Object.keys(MODELS) as Thrown[]).map(kind => {
      const geo = fuse(MODELS[kind]().parts, 'static');
      const meshes = [BODY, INK].map(mat => {
        const mesh = new InstancedMesh(geo, mat, MOST);
        mesh.frustumCulled = mesh.visible = false;
        scene.add(mesh);
        return mesh;
      });
      meshes[1].instanceMatrix = meshes[0].instanceMatrix.setUsage(DynamicDrawUsage);
      return { kind, meshes };
    });
  }

  update(dt: number): void {
    for (let i = flights.length - 1; i >= 0; i--) if ((flights[i].age += dt) >= flights[i].life) flights.splice(i, 1);
    for (const { kind, meshes } of this.kinds) {
      let n = 0;
      for (const f of flights) {
        if (f.kind !== kind || f.age < 0 || n >= MOST) continue;
        const k = f.age / f.life, dx = f.x2 - f.x, dz = f.z2 - f.z, far = Math.hypot(dx, dz) || 1, end = surfaceY(f.x2, f.z2) + wallUnder(f.x2, f.z2) + 0.6;
        this.p.set(f.x + dx * k, f.y + (end - f.y) * k + 4 * k * (1 - k) * (3 + far * 0.16), f.z + dz * k);
        this.axis.set(dz / far, 0, -dx / far);
        this.q.setFromAxisAngle(this.axis, f.turn + f.age * 9);
        meshes[0].setMatrixAt(n++, this.m.compose(this.p, this.q, this.s.setScalar(f.size)));
      }
      for (const mesh of meshes) { mesh.count = n; mesh.visible = n > 0; }
      if (n) meshes[0].instanceMatrix.needsUpdate = true;
    }
  }
}
