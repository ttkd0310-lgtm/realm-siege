// Red rings that fill up before something heavy lands: boss blows and tunnelling worms.
import { followTerrain } from './comic/terrain.ts';
import { DoubleSide, Mesh, MeshBasicMaterial, RingGeometry, type Scene } from 'three';

const MAX_WARNINGS = 12;
interface Warning { ring: Mesh; fill: Mesh; radius: number; left: number; total: number }

export class GroundWarnings {
  private pool: Warning[] = [];

  constructor(scene: Scene) {
    const ringMat = new MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.9, depthWrite: false, side: DoubleSide });
    const fillMat = new MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.32, depthWrite: false, side: DoubleSide });
    followTerrain(ringMat);
    followTerrain(fillMat);
    const ringGeo = new RingGeometry(0.93, 1, 48), fillGeo = new RingGeometry(0, 1, 48, 10);
    for (let i = 0; i < MAX_WARNINGS; i++) {
      const ring = new Mesh(ringGeo, ringMat), fill = new Mesh(fillGeo, fillMat);
      for (const m of [ring, fill]) {
        m.rotation.x = -Math.PI / 2;
        m.frustumCulled = false;
        m.position.y = 0.2;
        m.visible = false;
        scene.add(m);
      }
      this.pool.push({ ring, fill, radius: 1, left: 0, total: 1 });
    }
  }

  show(x: number, z: number, radius: number, seconds: number): void {
    // With every ring in use, the one closest to its end gives way.
    const w = this.pool.reduce((a, b) => (b.left < a.left ? b : a));
    Object.assign(w, { radius, left: seconds, total: seconds });
    for (const m of [w.ring, w.fill]) { m.position.x = x; m.position.z = z; m.visible = true; }
    w.ring.scale.setScalar(radius);
  }

  update(dt: number): void {
    for (const w of this.pool) {
      if (w.left <= 0) continue;
      w.left -= dt;
      if (w.left <= 0) { w.ring.visible = w.fill.visible = false; continue; }
      w.fill.scale.setScalar(Math.max(0.01, w.radius * (1 - w.left / w.total)));
    }
  }
}
