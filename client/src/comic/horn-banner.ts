// The great banner that stands where the war horn has called the squads, one for each player who blew it.
import { BackSide, BoxGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry, type Scene } from 'three';
import { FACTIONS } from '../../../shared/actor-catalog.ts';
import type { GameState } from '../game-state.ts';
import { surfaceY } from './terrain.ts';
import { plate } from './sculpt.ts';

const INK = 0x1d1226, RISE_SECONDS = 0.35;

interface Banner { root: Group; cloth: Group; ring: Mesh; x: number; z: number; since: number }

export class HornBanners {
  private scene: Scene;
  private banners = new Map<number, Banner>();
  private pole = new BoxGeometry(0.22, 6.4, 0.22).translate(0, 3.2, 0);
  private flag = plate([[0, 0], [3.4, -0.25], [2.6, -1.05], [3.4, -1.9], [0, -2.1]], 0.08);
  private rim = plate([[-0.14, 0.16], [3.72, -0.12], [2.82, -1.05], [3.72, -2.08], [-0.14, -2.26]], 0.02);
  private circle = new RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2);
  private ink = new MeshBasicMaterial({ color: INK });
  private inkBack = new MeshBasicMaterial({ color: INK, side: BackSide });

  constructor(scene: Scene) { this.scene = scene; }

  private raise(id: number, color: number): Banner {
    const root = new Group(), cloth = new Group(), paint = new MeshBasicMaterial({ color });
    cloth.position.y = 6.2;
    cloth.add(new Mesh(this.flag, paint), new Mesh(this.rim, this.ink), new Mesh(this.rim, this.inkBack));
    const ring = new Mesh(this.circle, new MeshBasicMaterial({ color, transparent: true, depthWrite: false, depthTest: false }));
    ring.position.y = 0.2;
    root.add(new Mesh(this.pole, this.ink), cloth, ring);
    this.scene.add(root);
    const b = { root, cloth, ring, x: NaN, z: NaN, since: 0 };
    this.banners.set(id, b);
    return b;
  }

  update(state: GameState, time: number): void {
    const playing = state.view?.phase === 'day' || state.view?.phase === 'night';
    for (const p of state.view?.players ?? []) {
      const at = playing ? p.horn : null, b = this.banners.get(p.id) ?? (at ? this.raise(p.id, FACTIONS[p.faction].color) : null);
      if (!b) continue;
      b.root.visible = !!at;
      if (!at) { b.x = NaN; continue; }
      if (at[0] !== b.x || at[1] !== b.z) {
        [b.x, b.z] = at;
        b.since = time;
        b.root.position.set(b.x, surfaceY(b.x, b.z), b.z);
        (b.cloth.children[0] as Mesh<never, MeshBasicMaterial>).material.color.setHex(FACTIONS[p.faction].color);
      }
      // It is rammed into the ground, and its circle beats as long as the call holds.
      const k = Math.min(1, (time - b.since) / RISE_SECONDS);
      b.root.scale.setScalar(0.3 + 0.7 * k);
      b.cloth.rotation.y = Math.sin(time * 2.6) * 0.22;
      b.ring.scale.setScalar(2.6 + Math.sin(time * 4) * 0.3);
    }
  }
}
