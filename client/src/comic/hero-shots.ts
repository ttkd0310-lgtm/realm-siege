// The skills a hero aims by hand: great missiles that fly straight ahead, the streak left by a
// charge, and the light that gathers while a bow is drawn. Purely cosmetic.
import { surfaceY } from './terrain.ts';
import { Quaternion, Vector3 } from 'three';
import { ACTORS } from '../../../shared/actor-catalog.ts';
import type { FactionId } from '../../../shared/actor-types.ts';
import { setDrawing } from '../cast-poses.ts';
import type { GameState } from '../game-state.ts';
import type { ComicMarks } from './comic-marks.ts';
import type { Missile } from './attack-styles.ts';

/** Draws one missile and its streak this frame. */
export type DrawMissile = (model: Missile, at: Vector3, turn: Quaternion, size: number, color: number, trail: number, wide: number) => void;

interface Flight {
  id: number; model: Missile; color: number; x: number; z: number; dx: number; dz: number;
  length: number; speed: number; back: boolean; size: number; age: number; marked: number;
}
interface Runner { x: number; z: number; mx: number; mz: number; fast: boolean }

const HEIGHT = 1.7, UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, 1);
/** A hero faster than this is charging; faster than the second, it was put somewhere else. */
const CHARGE = 17, JUMP = 170;
const LOOK: Record<FactionId, { model: Missile; color: number; size: number }> = {
  holy: { model: 'crescent', color: 0xffcf4a, size: 1.35 }, ivory: { model: 'orb', color: 0x7f9cff, size: 1 },
  fury: { model: 'greataxe', color: 0xff8a3a, size: 1 }, wild: { model: 'lance', color: 0xb4ff6a, size: 1 },
};
const STREAK: Record<FactionId, number> = { holy: 0xffcf4a, ivory: 0x9cb8ff, fury: 0xff7a3a, wild: 0xa8f0c4 };

export class HeroShots {
  private marks: ComicMarks;
  private flights: Flight[] = [];
  private runners = new Map<number, Runner>();
  private drawn = -1;
  private spark = 0;
  private p = new Vector3();
  private q = new Quaternion();
  private spin = new Quaternion();

  constructor(marks: ComicMarks) { this.marks = marks; }

  /** The hero who stands where the missile starts tells what it looks like. */
  private thrower(state: GameState | null, x: number, z: number): FactionId | null {
    let best: FactionId | null = null, near = 6;
    if (state) for (const t of state.tracks.values()) {
      const def = ACTORS[t.cur.def];
      if (def?.cls !== 'hero' || !def.faction) continue;
      const d = Math.hypot(t.cur.x - x, t.cur.z - z);
      if (d < near) { near = d; best = def.faction; }
    }
    return best;
  }

  fly(state: GameState | null, id: number, fx: string, x: number, z: number, dx: number, dz: number, length: number, speed: number, width: number, back: boolean): void {
    const span = Math.hypot(dx, dz) || 1;
    const who = this.thrower(state, x, z) ?? (fx === 'heavyShot' ? 'wild' : fx === 'fireImpact' ? 'ivory' : back ? 'fury' : 'holy');
    const look = LOOK[who], burning = fx === 'fireExplosion';
    this.flights.push({
      id, model: look.model, color: burning ? 0xff6a1f : look.color, x, z, dx: dx / span, dz: dz / span, length, speed: Math.max(1, speed), back,
      size: look.size * Math.max(0.7, Math.min(1.8, width / (who === 'wild' ? 1.2 : who === 'ivory' ? 1.4 : 2))), age: 0, marked: 0,
    });
    this.marks.face('star', x + (dx / span) * 1.2, HEIGHT + surfaceY(x, z), z + (dz / span) * 1.2, 1.3, look.color, 0.2);
  }

  /** The missile struck or was spent. */
  stop(id: number): void {
    const i = this.flights.findIndex(f => f.id === id);
    if (i < 0) return;
    const f = this.flights[i], d = this.distance(f);
    this.flights.splice(i, 1);
    this.marks.face('star', f.x + f.dx * d, HEIGHT + surfaceY(f.x + f.dx * d, f.z + f.dz * d), f.z + f.dz * d, 1.5 * f.size, f.color, 0.28);
  }

  private distance(f: Flight): number {
    const gone = f.age * f.speed;
    return gone <= f.length || !f.back ? Math.min(gone, f.length) : Math.max(0, 2 * f.length - gone);
  }

  /** How far the own hero has drawn the bow, 0 to 1; null when the hand is empty. */
  draw(state: GameState, heroId: number, strength: number | null, dt: number): void {
    if (strength === null || heroId < 0) {
      if (this.drawn >= 0) setDrawing(this.drawn, null);
      this.drawn = -1;
      return;
    }
    const t = state.tracks.get(heroId);
    if (!t) return;
    const full = strength >= 1;
    this.drawn = heroId;
    setDrawing(heroId, strength);
    this.spark -= dt;
    if (this.spark > 0) return;
    this.spark = full ? 0.16 : 0.09;
    const f = t.cur.facing, hx = t.x + Math.sin(f) * 1.6, hz = t.z + Math.cos(f) * 1.6, y = t.y + 2.1;
    // Strokes run in from all around towards the arrowhead; at full draw it shines steadily.
    const a = Math.random() * Math.PI * 2, r = 2.6 - strength;
    this.marks.swing('thrust', hx - Math.sin(a) * r, y, hz - Math.cos(a) * r, a, 0, 0.55 + strength * 0.4, 0xb4ff6a, 0.2);
    this.marks.face('star', hx, y, hz, 0.35 + strength * (full ? 0.85 : 0.45), full ? 0xffe45a : 0xb4ff6a, full ? 0.24 : 0.16);
  }

  private chase(state: GameState, dt: number): void {
    for (const [id, t] of state.tracks) {
      const def = ACTORS[t.cur.def];
      if (def?.cls !== 'hero' || !def.faction) continue;
      let run = this.runners.get(id);
      if (!run) { this.runners.set(id, run = { x: t.x, z: t.z, mx: t.x, mz: t.z, fast: false }); continue; }
      const dx = t.x - run.x, dz = t.z - run.z, speed = Math.hypot(dx, dz) / Math.max(0.004, dt);
      run.x = t.x; run.z = t.z;
      const fast = speed > CHARGE && speed < JUMP;
      if (!fast) { run.mx = t.x; run.mz = t.z; run.fast = false; continue; }
      const step = Math.hypot(t.x - run.mx, t.z - run.mz);
      if (step < 1.8) continue;
      const way = Math.atan2(t.x - run.mx, t.z - run.mz), cx = (t.x + run.mx) / 2, cz = (t.z + run.mz) / 2, color = STREAK[def.faction], m = this.marks;
      const y = surfaceY(cx, cz);
      if (def.faction === 'ivory') {
        m.bolt(run.mx, surfaceY(run.mx, run.mz) + 1.5, run.mz, t.x, t.y + 1.5, t.z, 1, color, 0.32);
        if (!run.fast) m.face('star', run.mx, surfaceY(run.mx, run.mz) + 1.6, run.mz, 1.8, color, 0.3);
      } else {
        m.swing('thrust', cx, y + 1.3, cz, way, 0, step * 0.75 + 0.9, color, 0.34);
        if (def.faction === 'fury') m.face('puff', cx, y + 0.6, cz, 0.7, 0xd9b48a, 0.45);
        else if (def.faction === 'wild') m.swing('slash', cx, y + 1.2, cz, way, 1.2, 1.3, color, 0.34, Math.random() < 0.5);
        else m.face('star', cx, y + 1.4, cz, 0.6, 0xfff0a0, 0.26);
      }
      run.mx = t.x; run.mz = t.z; run.fast = true;
    }
    if (this.runners.size > 40) for (const id of this.runners.keys()) if (!state.tracks.has(id)) this.runners.delete(id);
  }

  update(state: GameState | null, dt: number, draw: DrawMissile): void {
    if (state) this.chase(state, dt);
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i];
      f.age += dt;
      const total = f.length * (f.back ? 2 : 1), gone = f.age * f.speed;
      if (gone >= total) { this.flights.splice(i, 1); continue; }
      const d = this.distance(f), home = f.back && gone > f.length, x = f.x + f.dx * d, z = f.z + f.dz * d;
      const y = HEIGHT + surfaceY(x, z);
      this.p.set(x, y, z);
      this.q.setFromAxisAngle(UP, Math.atan2(f.dx, f.dz) + (home ? Math.PI : 0));
      if (f.model === 'greataxe') this.q.multiply(this.spin.setFromAxisAngle(UP, f.age * 22));
      else if (f.model === 'orb') this.q.multiply(this.spin.setFromAxisAngle(AHEAD, f.age * 9));
      const axe = f.model === 'greataxe';
      // An axe turns flat, so its streak would turn with it; drawn cuts follow it instead.
      draw(f.model, this.p, this.q, f.size, f.color, axe ? 0 : Math.min(gone, f.model === 'lance' ? 9 : 5), f.model === 'orb' ? 3.4 : 2);
      if (gone - f.marked > (axe ? 2.4 : 4.5)) {
        f.marked = gone;
        if (axe) this.marks.ground('slash', x, y - 0.4, z, 1.7 * f.size, f.color, 0.26);
        else if (f.model === 'orb') this.marks.face('wave', x, y, z, 0.9 * f.size, f.color, 0.24);
        else if (f.model === 'lance') this.marks.face('wave', x, y, z, 0.75 * f.size, f.color, 0.22);
      }
    }
  }

  clear(): void {
    this.flights.length = 0;
    this.runners.clear();
  }
}
