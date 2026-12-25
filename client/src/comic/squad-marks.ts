// Marks on the ground for squads under orders: a ring under every member of the one in command,
// and a run of darts from a squad to where it has been sent, for as long as it is on its way.
import { Color, MeshBasicMaterial, Quaternion, RingGeometry, Vector3, type Scene } from 'three';
import { findActor, standsOnWall } from '../../../shared/actor-catalog.ts';
import { sidePoint } from '../../../shared/castle-layout.ts';
import { WALL_HEIGHT } from '../../../shared/game-constants.ts';
import type { BuildingView } from '../../../shared/protocol.ts';
import type { GameState } from '../game-state.ts';
import { GlowBatch } from './glow-batch.ts';
import { plate } from './sculpt.ts';
import { surfaceY } from './terrain.ts';

const ORDER = new Color(0x2fb4ff), UP = new Vector3(0, 1, 0);
const MAX_RINGS = 80, MAX_DARTS = 120;
/** Metres between two darts, how fast they run, and how near the squad and the goal they stay away. */
const STEP = 2.4, SPEED = 4, CLEAR = 2;

export class SquadMarks {
  private rings: GlowBatch;
  private darts: GlowBatch;
  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();

  constructor(scene: Scene) {
    const over = (): MeshBasicMaterial => new MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true, fog: false });
    this.rings = new GlowBatch(scene, new RingGeometry(0.74, 1, 24).rotateX(-Math.PI / 2), over(), MAX_RINGS, {}, 7);
    this.darts = new GlowBatch(scene, plate([[-0.7, -0.5], [0, 0.55], [0.7, -0.5], [0, -0.12]], 0.02).rotateX(Math.PI / 2), over(), MAX_DARTS, {}, 7);
  }

  update(state: GameState, time: number): void {
    this.rings.begin();
    this.darts.begin();
    const { commanded } = state, playing = state.view?.phase === 'day' || state.view?.phase === 'night';
    if (playing) for (const b of state.squads) {
      const chosen = b === commanded;
      if (!chosen && !(b.pinned && b.doing === 'move')) continue;
      const def = findActor(b.unit!);
      let x = 0, z = 0, n = 0;
      for (const id of b.members) {
        const t = state.tracks.get(id);
        if (!t) continue;
        x += t.x; z += t.z; n++;
        if (chosen) this.rings.add(this.p.set(t.x, t.y + 0.1, t.z), this.q.identity(), this.s.setScalar(0.95 * (def?.scale ?? 1) * (1 + Math.sin(time * 5) * 0.05)), ORDER, 0.95);
      }
      if (n === 0) continue;
      // While the order is still being aimed the darts run to the cursor.
      if (chosen && state.cursor && state.place.type === 'none') this.run(x / n, z / n, state.cursor.x, state.cursor.z, 0, time, 1.15);
      else if (b.doing === 'move') { const [gx, gz, y] = goal(b); this.run(x / n, z / n, gx, gz, y, time, 1); }
    }
    this.rings.end();
    this.darts.end();
  }

  private run(x: number, z: number, gx: number, gz: number, goalY: number, time: number, strength: number): void {
    const dx = gx - x, dz = gz - z, far = Math.hypot(dx, dz);
    this.rings.add(this.p.set(gx, goalY + surfaceY(gx, gz) + 0.15, gz), this.q.identity(), this.s.setScalar(1.7 + Math.sin(time * 5) * 0.15), ORDER, strength);
    if (far < CLEAR * 2) return;
    this.q.setFromAxisAngle(UP, Math.atan2(dx, dz));
    for (let at = CLEAR + ((time * SPEED) % STEP); at < far - CLEAR; at += STEP) {
      const k = at / far, px = x + dx * k, pz = z + dz * k, size = 1.5 * Math.min(1, (at - CLEAR) / STEP + 0.3, (far - CLEAR - at) / STEP + 0.3);
      this.darts.add(this.p.set(px, surfaceY(px, pz) + 0.2 + goalY * Math.max(0, k * 4 - 3), pz), this.q, this.s.setScalar(size), ORDER, strength);
    }
  }
}

/** Where an ordered squad is headed: the point it was given, or its place at the side it was given. */
function goal(b: BuildingView): [number, number, number] {
  const unit = findActor(b.unit ?? ''), up = !!unit && standsOnWall(unit);
  const [x, z] = b.rally ?? sidePoint(b.side, 0, up ? 0 : b.stance === 'sortie' ? 8 : -6);
  return [x, z, up ? WALL_HEIGHT : 0];
}
