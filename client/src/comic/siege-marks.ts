// A breach leaves a fading scorch outside the wall even after repairs.
// This is local history only, with one reusable decal per structure.
import { CanvasTexture, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry } from 'three';
import { sidePoint, STRUCTURE_SPOTS } from '../../../shared/castle-layout.ts';
import type { MatchView } from '../../../shared/protocol.ts';
import { hash, patch } from './landscape.ts';

export class BreachHistory {
  readonly burns = new Uint8Array(STRUCTURE_SPOTS.length);
  private night = 0;
  private lost = false;

  update(view: Pick<MatchView, 'night' | 'phase' | 'structureHp'>): boolean {
    const n = view.night ?? 0;
    const reset = !n || n < this.night || view.phase === 'lobby' || (this.lost && view.phase === 'day');
    let changed = this.night !== n;
    this.night = n;
    this.lost = view.phase === 'lost';
    if (reset) {
      changed ||= this.burns.some(Boolean);
      this.burns.fill(0);
    }
    if (n && view.phase !== 'lobby') for (const { id } of STRUCTURE_SPOTS) {
      if (view.structureHp[id] <= 0 && this.burns[id] !== n) {
        this.burns[id] = n;
        changed = true;
      }
    }
    return changed;
  }
}

function soot() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  g.fillStyle = 'rgba(40,22,34,.26)';
  patch(g, 64, 64, 48, 31, 0.81);
  g.fillStyle = 'rgba(42,24,31,.36)';
  patch(g, 64, 64, 36, 71, 0.75);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 32 + hash(i, 2) * 23;
    patch(g, 64 + Math.sin(a) * r, 64 + Math.cos(a) * r, 1.5 + hash(i, 4) * 5, i);
  }
  return new CanvasTexture(canvas);
}

export class SiegeMarks {
  private history = new BreachHistory();
  readonly mesh = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({
    map: soot(), transparent: true, depthWrite: false, opacity: 0.87,
  }), STRUCTURE_SPOTS.length);

  constructor() {
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
  }

  update(view: MatchView): void {
    if (!this.history.update(view)) return;
    const m = new Matrix4(), mesh = this.mesh;
    mesh.count = 0;
    for (const { t, id, side } of STRUCTURE_SPOTS) {
      const date = this.history.burns[id], age = view.night - date;
      if (!date || age > 2) continue;
      const k = 1 - age * 0.25;
      m.makeScale(k * 10, 1, k * 8).premultiply(new Matrix4().makeRotationY(side * Math.PI / 2 + hash(id, 18) * 0.47));
      const [x, z] = sidePoint(side, t, 4.8);
      m.setPosition(x, 0.003, z);
      mesh.setMatrixAt(mesh.count++, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.visible = mesh.count > 0;
  }
}
