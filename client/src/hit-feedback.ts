// What the player feels when their own hero fights: numbers that pop off the target, sparks,
// a sound for every blow that rises with a streak, and a red edge when the hero is hurt.
import { Vector3, type PerspectiveCamera } from 'three';
import { ACTORS } from '../../shared/actor-catalog.ts';
import type { GameSounds } from './audio/game-sounds.ts';
import type { CameraController } from './camera-controller.ts';
import type { GameState } from './game-state.ts';
import { motion } from './motion.ts';
import { h } from './ui/dom-helpers.ts';
import type { VfxManager } from './vfx-manager.ts';

export const HIT = 0, HEAVY_HIT = 1, KILL = 2;

const POOL = 24, LIFE = 0.75, MERGE_SECONDS = 0.35;
const STREAK_SECONDS = 1.6;
/** Sideways and upward shifts in pixels, nearest first. */
const SPOTS = [0, 30, 60, 90, 120].flatMap(up => [0, -64, 64].map(side => [side, up] as const));
const SWING_SECONDS = 0.15, SWING_NUMBERS = 4;
/** Metres per second a shot is taken to fly, so that its number does not appear before it lands. */
const SHOT_SPEED = 60, CLOSE = 7;
const HURT_SHARE = 0.05, LOW_SHARE = 0.3;
const KEY = 'realm-siege-numbers';

interface Mark { el: HTMLElement; target: number; x: number; y: number; z: number; age: number; sum: number; kind: number; lean: number; lift: number; sx: number; sy: number }
interface Blow { at: number; target: number; x: number; z: number; amount: number; kind: number }

export class HitFeedback {
  readonly root = h('div', { id: 'hits' });
  readonly edge = h('div', { id: 'hurt-edge' });
  numbers = localStorage.getItem(KEY) !== 'off';
  private marks: Mark[] = [];
  private waiting: Blow[] = [];
  private clock = 0;
  private streak = 0;
  private lastKill = -99;
  private lastHp = -1;
  private lost = 0;
  private hurtAt = 0;
  private at = new Vector3();
  private eye: PerspectiveCamera | null = null;
  private state: GameState;
  private vfx: VfxManager;
  private camera: CameraController;
  private sounds: GameSounds;

  constructor(state: GameState, vfx: VfxManager, camera: CameraController, sounds: GameSounds) {
    this.state = state;
    this.vfx = vfx;
    this.camera = camera;
    this.sounds = sounds;
    for (let i = 0; i < POOL; i++) {
      const el = h('b', {});
      this.root.append(el);
      this.marks.push({ el, target: -1, x: 0, y: 0, z: 0, age: LIFE, sum: 0, kind: HIT, lean: 0, lift: 0, sx: 0, sy: 0 });
    }
  }

  setNumbers(on: boolean): void {
    this.numbers = on;
    localStorage.setItem(KEY, on ? 'on' : 'off');
  }

  /** One blow of a hero, as told by the server; those of other players' heroes stay silent. */
  blow(owner: number, target: number, x: number, z: number, amount: number, kind: number): void {
    if (owner !== this.state.myId) return;
    const hero = this.state.tracks.get(this.state.me?.heroId ?? -1);
    const far = hero ? Math.hypot(hero.x - x, hero.z - z) : 0;
    const blow = { at: this.clock + (far > CLOSE ? Math.min(0.4, far / SHOT_SPEED) : 0), target, x, z, amount, kind };
    if (blow.at <= this.clock) this.land(blow);
    else this.waiting.push(blow);
  }

  private land(b: Blow): void {
    const track = this.state.tracks.get(b.target), scale = track ? ACTORS[track.cur.def]?.scale ?? 1 : 1;
    const x = track?.x ?? b.x, z = track?.z ?? b.z, y = (track?.y ?? 0) + 1.5 * scale;
    this.vfx.burst(x, y * 0.7, z, b.kind === HIT ? 0.5 : 0.85, b.kind === HIT ? 0xfff1c4 : 0xffc93c, b.kind === HIT ? 3 : 7);
    if (b.kind === KILL) {
      this.streak = this.clock - this.lastKill < STREAK_SECONDS ? this.streak + 1 : 0;
      this.lastKill = this.clock;
      this.sounds.heroKill(this.streak);
    } else this.sounds.heroHit(b.kind === HEAVY_HIT);
    if (b.kind === HEAVY_HIT) this.camera.addShake(0.35);
    if (this.numbers) this.show(b, x, y + 0.6 * scale, z);
  }

  private show(b: Blow, x: number, y: number, z: number): void {
    // Quick blows on one target add up instead of covering it with numbers.
    let m = this.marks.find(o => o.target === b.target && o.age < MERGE_SECONDS);
    if (m) { m.sum += b.amount; m.kind = Math.max(m.kind, b.kind); }
    // One swing through a crowd shows its heaviest blows only; the server sends those first.
    else if (this.marks.filter(o => o.age < SWING_SECONDS).length >= SWING_NUMBERS) return;
    else {
      m = this.marks.reduce((a, o) => (o.age > a.age ? o : a));
      m.sum = b.amount;
      m.kind = b.kind;
      m.target = b.target;
      m.x = x; m.y = y; m.z = z;
      this.findRoom(m);
    }
    m.age = 0;
    m.el.textContent = String(Math.max(1, Math.round(m.sum)));
    m.el.className = m.kind === KILL ? 'kill' : m.kind === HEAVY_HIT ? 'heavy' : '';
  }

  /** Picks the nearest spot around the target that no other number covers. */
  private findRoom(m: Mark): void {
    if (!this.eye) return;
    const [x, y] = this.onScreen(m);
    const taken = this.marks.filter(o => o !== m && o.age < LIFE);
    for (const [lean, lift] of SPOTS) {
      m.lean = lean;
      m.lift = lift;
      if (!taken.some(o => Math.abs(o.sx - x - lean) < 58 && Math.abs(o.sy - y + lift) < 28)) break;
    }
    m.sx = x + m.lean;
    m.sy = y - m.lift;
  }

  private onScreen(m: Mark): [number, number] {
    this.at.set(m.x, m.y, m.z).project(this.eye!);
    return [(this.at.x * 0.5 + 0.5) * innerWidth, (0.5 - this.at.y * 0.5) * innerHeight];
  }

  update(dt: number, camera: PerspectiveCamera): void {
    this.eye = camera;
    this.clock += dt;
    if (this.waiting.length > 0) {
      const due = this.waiting.filter(b => b.at <= this.clock);
      if (due.length > 0) {
        this.waiting = this.waiting.filter(b => b.at > this.clock);
        for (const b of due) this.land(b);
      }
    }
    for (const m of this.marks) {
      if (m.age >= LIFE) continue;
      m.age += dt;
      const k = m.age / LIFE;
      const [px, py] = this.onScreen(m);
      if (k >= 1 || this.at.z > 1) { m.age = LIFE; m.el.style.opacity = '0'; continue; }
      // Pops up large, settles, drifts away.
      const size = (m.kind === HIT ? 1 : 1.35) * (motion.on ? 1 + 0.7 * Math.max(0, 1 - k * 7) : 1);
      m.sx = px + m.lean;
      m.sy = py - m.lift - 24 * (1 - (1 - k) ** 2);
      m.el.style.transform = `translate(${m.sx.toFixed(1)}px, ${m.sy.toFixed(1)}px) translate(-50%, -50%) scale(${size.toFixed(2)})`;
      m.el.style.opacity = k < 0.6 ? '1' : String(((1 - k) / 0.4).toFixed(2));
    }
  }

  /** Called with every match view: shows that the hero has just lost a good part of its health. */
  watchHero(): void {
    const me = this.state.me, fighting = this.state.view?.phase === 'night' && !!me?.heroAlive;
    const hp = fighting && me ? me.heroHp : -1;
    // Many small bites count together, and are forgotten within a few seconds.
    const passed = Math.min(5, this.clock - this.hurtAt);
    this.hurtAt = this.clock;
    this.lost = this.lost * 0.5 ** passed + (hp >= 0 && this.lastHp > hp ? this.lastHp - hp : 0);
    if (hp < 0) this.lost = 0;
    if (me && hp >= 0 && this.lost > me.heroMaxHp * HURT_SHARE) {
      this.lost = 0;
      this.edge.animate([{ opacity: 0.6 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
      this.sounds.heroHurt();
      this.camera.addShake(0.3);
    }
    this.edge.classList.toggle('low', !!me && hp >= 0 && hp < me.heroMaxHp * LOW_SHARE);
    this.lastHp = hp;
  }
}
