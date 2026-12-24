// When a boss walks onto the field, the view sweeps down in front of it for a moment and its
// name fills the screen. Any key or click gives the view straight back.
import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import { ACTORS } from '../../shared/actor-catalog.ts';
import { FLAG_AIRBORNE, OWNER_NONE } from '../../shared/snapshot-codec.ts';
import type { EntityTrack, GameState } from './game-state.ts';
import { motion } from './motion.ts';
import { VISUAL_SCALE } from './unit-renderer.ts';

/** Seconds to sweep in, to hold, and to sweep back. */
const IN = 0.7, HOLD = 1.9, OUT = 0.6;
const BOSS_HP = 10000;
/** A boss first seen nearer to the keep than this did not just arrive: we joined late. */
const ARRIVAL = 45;
/** With the keep this low nobody wants to look at anything else. */
const DANGER = 0.4;

const smooth = (t: number): number => t * t * (3 - 2 * t);

export class BossEntrance {
  /** Told when the show starts and ends; a lone player's match waits meanwhile. */
  onShow: (on: boolean) => void = () => undefined;
  private root = document.createElement('div');
  private name = document.createElement('b');
  private from = document.createElement('span');
  private state: GameState;
  private met = new Set<number>();
  private boss: EntityTrack | null = null;
  private clock = 0;
  /** The show runs on real time: a slow machine must not sit through a longer one. */
  private last = 0;
  private spot = new Vector3();
  private eye = new Vector3();
  private look = new Vector3();
  private ahead = new Vector3();

  constructor(state: GameState) {
    this.state = state;
    this.root.id = 'boss-entrance';
    this.root.hidden = true;
    this.root.append(this.name, this.from);
    document.body.append(this.root);
    // The click that ends the show must not also order troops about.
    this.root.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); this.end(); });
    // A key held down since before, such as walking, does not count.
    addEventListener('keydown', e => { if (!e.repeat) this.end(); });
    addEventListener('wheel', () => this.end(), { passive: true });
  }

  /** Call after the player's camera has been placed and before anything reads it. */
  update(camera: PerspectiveCamera): void {
    if (this.state.view?.phase !== 'night') { this.met.clear(); this.end(); return; }
    if (!this.boss) this.watch();
    const boss = this.boss;
    if (!boss) return;
    const now = performance.now();
    // One long hitch, such as building the boss's model, must not swallow the whole show.
    this.clock += Math.min(0.5, (now - this.last) / 1000);
    this.last = now;
    if (this.clock >= IN + HOLD + OUT || !this.state.tracks.has(boss.cur.id)) { this.end(); return; }
    if (this.clock > IN + HOLD) this.root.classList.add('leaving');
    const share = this.clock < IN ? smooth(this.clock / IN) : this.clock < IN + HOLD ? 1 : 1 - smooth((this.clock - IN - HOLD) / OUT);

    const flying = (boss.cur.flags & FLAG_AIRBORNE) !== 0;
    // Raised wings and a long neck make a flyer much taller than a walker of the same scale.
    const tall = (flying ? 3.7 : 2.4) * VISUAL_SCALE * (ACTORS[boss.cur.def]?.scale ?? 3), away = Math.hypot(boss.x, boss.z) || 1;
    const dx = -boss.x / away, dz = -boss.z / away, creep = this.clock * 0.9;
    // In front of the boss, a little to one side and low, so that it towers over the viewer.
    this.eye.set(boss.x + dx * (tall * 2.35 - creep) - dz * tall * 0.7, boss.y * 0.7 + tall * 0.28, boss.z + dz * (tall * 2.35 - creep) + dx * tall * 0.7);
    this.look.set(boss.x, boss.y + tall * 0.52, boss.z);
    // Blend from where the player is looking now, which keeps moving underneath.
    camera.getWorldDirection(this.ahead);
    this.spot.copy(camera.position).addScaledVector(this.ahead, camera.position.y / Math.max(0.1, -this.ahead.y)).lerp(this.look, share);
    camera.position.lerp(this.eye, share);
    camera.lookAt(this.spot);
  }

  private watch(): void {
    const { view, tracks } = this.state;
    for (const t of tracks.values()) {
      const def = ACTORS[t.cur.def];
      if (!def || def.hp < BOSS_HP || t.cur.owner !== OWNER_NONE || this.met.has(t.cur.id)) continue;
      this.met.add(t.cur.id);
      const busy = document.querySelector('#card-table:not([hidden])') !== null || view!.keepHp < view!.keepMax * DANGER;
      if (!motion.on || busy || Math.hypot(t.cur.x, t.cur.z) < ARRIVAL) continue;
      this.boss = t;
      this.clock = 0;
      this.last = performance.now();
      this.name.textContent = def.name;
      const { x, z } = t.cur;
      this.from.textContent = `Tiến đến từ phía ${Math.abs(x) > Math.abs(z) ? (x > 0 ? 'Đông' : 'Tây') : z > 0 ? 'Nam' : 'Bắc'}`;
      this.root.classList.remove('leaving');
      this.root.hidden = false;
      document.body.classList.add('boss-show');
      this.onShow(true);
      return;
    }
  }

  private end(): void {
    if (!this.boss) return;
    this.boss = null;
    this.root.hidden = true;
    document.body.classList.remove('boss-show');
    this.onShow(false);
  }
}
