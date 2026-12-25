// Fire between houses that stand too close (burnsWith): a standing warning while a house is in the
// hand, and embers that leap across when one is hit and its neighbour takes a share.
import { Color, Euler, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type Scene } from 'three';
import { burnsWith } from '../../../shared/house-place.ts';
import type { Rect } from '../../../shared/placement-rules.ts';
import type { BuildingView, MatchView } from '../../../shared/protocol.ts';
import { GlowBatch } from './glow-batch.ts';
import { plate } from './sculpt.ts';

const OUTER = new Color(0xff5a1f), INNER = new Color(0xffd84a), GROUND = new Color(0xff3a22);
const FLAMES = 160, LEAP_SECONDS = 0.55, EMBERS = 5;
/** Shares arrive with every blow, so one pair of houses throws embers only this often. */
const LEAP_EVERY = 0.7;

interface Leap { from: Rect; to: Rect; at: number }

export class HouseFire {
  private flames: GlowBatch;
  private floor: GlowBatch;
  private leaps: Leap[] = [];
  private hp = new Map<number, number>();
  private last = new Map<string, number>();
  private seen: MatchView | null = null;
  private p = new Vector3();
  private s = new Vector3();
  private lean = new Quaternion().setFromEuler(new Euler(-0.75, 0, 0));
  private flat = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0));

  constructor(scene: Scene) {
    const over = (opacity: number): MeshBasicMaterial => new MeshBasicMaterial({ transparent: true, opacity, depthTest: false, depthWrite: false, fog: false });
    this.floor = new GlowBatch(scene, new PlaneGeometry(1, 1), over(0.38), 8, {}, 5);
    this.flames = new GlowBatch(scene, plate([[0, 0], [-0.42, 0.3], [-0.36, 0.72], [-0.1, 1.05], [0.02, 1.5], [0.24, 1.02], [0.42, 0.62], [0.36, 0.24]], 0.02), over(1), FLAMES, {}, 8);
  }

  /** `held` is where the house in the hand would stand, `movingId` the house it already is. */
  update(view: MatchView | null, held: Rect | null, movingId: number, time: number): void {
    this.flames.begin();
    this.floor.begin();
    if (view) {
      const yard = view.buildings.filter(b => b.slot < 0);
      if (view !== this.seen) { this.seen = view; this.watch(yard, time); }
      if (held) for (const b of yard) if (b.id !== movingId && burnsWith(b, held)) this.warn(held, b, time);
    }
    this.leaps = this.leaps.filter(l => time - l.at < LEAP_SECONDS);
    for (const l of this.leaps) this.leap(l, time);
    this.flames.end();
    this.floor.end();
  }

  /** A house that lost health beside one that lost more took its share of that blow. */
  private watch(yard: BuildingView[], time: number): void {
    const lost = new Map(yard.map(b => [b.id, (this.hp.get(b.id) ?? b.hp) - b.hp]));
    this.hp = new Map(yard.map(b => [b.id, b.hp]));
    for (const a of yard) for (const b of yard) {
      const la = lost.get(a.id)!, lb = lost.get(b.id)!;
      if (lb <= 0 || la <= lb || !burnsWith(a, b)) continue;
      const key = `${a.id}:${b.id}`;
      if (time - (this.last.get(key) ?? -9) < LEAP_EVERY) continue;
      this.last.set(key, time);
      this.leaps.push({ from: a, to: b, at: time });
    }
  }

  /** A row of flames from the middle of one house to the other, and the neighbour's ground in red. */
  private warn(a: Rect, b: Rect, time: number): void {
    this.floor.add(this.p.set(b.x, 0.15, b.z), this.flat, this.s.set(b.w + 0.8, b.d + 0.8, 1), GROUND, 1);
    const n = Math.max(4, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 1.1));
    for (let i = 0; i <= n; i++) {
      const k = i / n, size = (1.15 + Math.sin(time * 9 + i * 2.1) * 0.22) * (0.75 + Math.sin(k * Math.PI) * 0.5);
      this.flame(a.x + (b.x - a.x) * k, 0.4, a.z + (b.z - a.z) * k, size);
    }
  }

  private leap(l: Leap, time: number): void {
    const t = (time - l.at) / LEAP_SECONDS;
    for (let i = 0; i < EMBERS; i++) {
      const k = Math.min(1, Math.max(0, t * 1.5 - i * 0.12)), side = (i - (EMBERS - 1) / 2) * 0.35;
      if (k <= 0 || k >= 1) continue;
      this.flame(l.from.x + (l.to.x - l.from.x) * k + side, 2 + Math.sin(k * Math.PI) * 2.6, l.from.z + (l.to.z - l.from.z) * k + side, 1.1 - k * 0.4);
    }
  }

  private flame(x: number, y: number, z: number, size: number): void {
    this.flames.add(this.p.set(x, y, z), this.lean, this.s.setScalar(size), OUTER, 1);
    this.flames.add(this.p.set(x, y + 0.06, z + 0.06), this.lean, this.s.setScalar(size * 0.55), INNER, 1);
  }
}
