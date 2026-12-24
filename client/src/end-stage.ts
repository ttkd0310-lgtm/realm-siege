// How the match ends on screen: the view sinks from wherever the player was looking to a low, slow
// turn around the castle. After a win paper rains on it; after a loss the keep burns under black smoke.
import { Color, DoubleSide, Group, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import type { BufferGeometry, PerspectiveCamera, Scene } from 'three';
import { KEEP_RADIUS } from '../../shared/game-constants.ts';
import { BODY, INK } from './comic/comic-shading.ts';
import { Figure, STILL } from './comic/figure.ts';
import { loft } from './comic/sculpt.ts';
import type { GameState } from './game-state.ts';
import { comicMesh } from './model-bake.ts';
import { motion } from './motion.ts';

/** Seconds the view takes to sink into place. */
const SINK = 2.4;
const PAPERS = 170, PAPER_COLORS = [0xffd23f, 0xe5484d, 0x3f7fe0, 0xfff3da, 0x58b368];
const PUFFS = 26, PUFF_LIFE = 6.5;
const UP = new Vector3(0, 1, 0);

interface Fire { turn: number; out: number; y: number; size: number }
const ring = (turns: number[], out: number, y: number, size: number): Fire[] => turns.map((turn, i) => ({ turn, out, y, size: size + (i % 3) * 0.5 }));
/** Where the keep burns: its battlements, turrets, great roof and foot. */
const FIRES: ReadonlyArray<Fire> = [
  ...ring([0.3, 1.5, 2.6, 3.7, 4.9, 5.8], KEEP_RADIUS + 0.2, 9.8, 1.9),
  ...ring([0.79, 2.36, 3.93, 5.5], KEEP_RADIUS + 0.35, 12.4, 2),
  ...ring([0.6, 2.8, 4.7], 2, 14.6, 2.6),
  ...ring([0], 0, 18.6, 2.6),
  ...ring([0.9, 2.2, 4.1, 5.4], KEEP_RADIUS + 1.6, 0.1, 2),
];

const smooth = (t: number): number => t * t * (3 - 2 * t);
/** A steady number from 0 to 1 for the i-th thing. */
const lot = (i: number, salt: number): number => { const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return v - Math.floor(v); };

export class EndStage {
  private state: GameState;
  private scene: Scene;
  private clock = 0;
  private eye = new Vector3();
  private look = new Vector3();
  private spot = new Vector3();
  private ahead = new Vector3();
  private paper: InstancedMesh | null = null;
  private blaze: Group | null = null;
  private flames: InstancedMesh[] = [];
  private smoke: InstancedMesh[] = [];
  private m = new Matrix4();
  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();
  private axis = new Vector3();

  constructor(state: GameState, scene: Scene) {
    this.state = state;
    this.scene = scene;
  }

  /** Call after the player's camera has been placed. */
  update(dt: number, camera: PerspectiveCamera): void {
    const phase = this.state.view?.phase;
    if (phase !== 'won' && phase !== 'lost') { if (this.clock > 0) this.clear(); return; }
    this.clock += dt;
    const won = phase === 'won', share = motion.on ? smooth(Math.min(1, this.clock / SINK)) : 1;
    if (won) this.rain(); else this.burn();
    const turn = (won ? 0.42 : -0.5) + (motion.on ? Math.sin(this.clock * 0.09) * 0.3 : 0), far = won ? 74 : 72;
    this.eye.set(Math.sin(turn) * far, won ? 19 : 17, Math.cos(turn) * far);
    this.look.set(0, 8, 0);
    camera.getWorldDirection(this.ahead);
    this.spot.copy(camera.position).addScaledVector(this.ahead, camera.position.y / Math.max(0.1, -this.ahead.y)).lerp(this.look, share);
    camera.position.lerp(this.eye, share);
    camera.lookAt(this.spot);
  }

  private clear(): void {
    this.clock = 0;
    if (this.paper) this.paper.visible = false;
    if (this.blaze) this.blaze.visible = false;
  }

  /** Paper flutters down over the yard, one draw call for all of it. */
  private rain(): void {
    if (!this.paper) {
      this.paper = new InstancedMesh(new PlaneGeometry(0.75, 0.5), new MeshBasicMaterial({ side: DoubleSide }), PAPERS);
      this.paper.frustumCulled = false;
      const c = new Color();
      for (let i = 0; i < PAPERS; i++) this.paper.setColorAt(i, c.set(PAPER_COLORS[i % PAPER_COLORS.length]));
      this.scene.add(this.paper);
    }
    this.paper.visible = true;
    for (let i = 0; i < PAPERS; i++) {
      const fall = (this.clock * (2.6 + lot(i, 1) * 2) + lot(i, 2) * 42) % 42, sway = this.clock * (1 + lot(i, 3)) + i;
      this.p.set((lot(i, 4) - 0.5) * 84 + Math.sin(sway) * 1.6, 42 - fall, (lot(i, 5) - 0.5) * 84 + Math.cos(sway * 0.8) * 1.6);
      this.axis.set(lot(i, 6) - 0.5, lot(i, 7) - 0.5, lot(i, 8) - 0.5).normalize();
      this.paper.setMatrixAt(i, this.m.compose(this.p, this.q.setFromAxisAngle(this.axis, sway * 3), this.s.setScalar(1)));
    }
    this.paper.instanceMatrix.needsUpdate = true;
  }

  private light(): Group {
    const flame = comicMesh('end-flame', () => new Figure()
      .add(loft([[0, 0.3], [0.25, 0.52], [0.7, 0.4, 0.4, 0.08], [1.2, 0.18, 0.18, -0.06], [1.8, 0.02, 0.02, 0.05]], 7), 0xff6a14, STILL, 1.2)
      .add(loft([[0.05, 0.2], [0.3, 0.34], [0.8, 0.16, 0.16, 0.04], [1.15, 0.02]], 6).translate(0, 0.1, 0.22), 0xffd84a, STILL, 1.5).parts).geometry;
    const puff = comicMesh('end-smoke', () => new Figure().add(loft([[-0.95, 0.35], [-0.6, 0.82], [0, 1.05], [0.6, 0.8], [0.95, 0.3]], 7), 0x3a3142).parts).geometry;
    const make = (shape: BufferGeometry, count: number): InstancedMesh[] => {
      const pair = [BODY, INK].map(material => {
        const mesh = new InstancedMesh(shape, material, count);
        mesh.frustumCulled = false;
        return mesh;
      });
      pair[1].instanceMatrix = pair[0].instanceMatrix;
      return pair;
    };
    this.flames = make(flame, FIRES.length);
    this.smoke = make(puff, PUFFS);
    const blaze = new Group().add(...this.flames, ...this.smoke);
    this.scene.add(blaze);
    return blaze;
  }

  private burn(): void {
    this.blaze ??= this.light();
    this.blaze.visible = true;
    const t = this.clock;
    FIRES.forEach(({ turn, out, y, size }, i) => {
      const lick = 1 + Math.sin(t * 10 + i * 2.1) * 0.2 + Math.sin(t * 21 + i) * 0.09, grown = size * smooth(Math.min(1, t / 1.2));
      this.q.setFromAxisAngle(UP, t * 2.4 + i);
      this.p.set(Math.sin(turn) * out, y, Math.cos(turn) * out);
      this.flames[0].setMatrixAt(i, this.m.compose(this.p, this.q, this.s.set(grown, grown * lick, grown)));
    });
    for (let i = 0; i < PUFFS; i++) {
      // Each puff swells as it climbs, leans with the wind and shrinks away at the top.
      const age = (t / PUFF_LIFE + i / PUFFS) % 1, size = t < age * PUFF_LIFE ? 0 : (1.1 + age * 3.4) * Math.min(1, (1 - age) * 4);
      this.p.set((lot(i, 1) - 0.5) * 5 + age * 34, 13 + age * 20, (lot(i, 2) - 0.5) * 5 - age * 5);
      this.q.setFromAxisAngle(UP, t * 0.5 + i);
      this.smoke[0].setMatrixAt(i, this.m.compose(this.p, this.q, this.s.setScalar(size)));
    }
    this.flames[0].instanceMatrix.needsUpdate = this.smoke[0].instanceMatrix.needsUpdate = true;
  }
}
