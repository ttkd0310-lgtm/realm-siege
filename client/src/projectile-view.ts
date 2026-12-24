// Everything a common attack shows: the mark of a blow, the missile of a shot, and what both
// leave where they land. Purely cosmetic: the server has already applied the damage.
import { surfaceY } from './comic/terrain.ts';
import {
  AdditiveBlending, Color, ConeGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Scene, Vector3, type BufferGeometry,
} from 'three';
import { ACTORS } from '../../shared/actor-catalog.ts';
import { CASTLE_HALF, WALL_HEIGHT } from '../../shared/game-constants.ts';
import type { ActorDef } from '../../shared/actor-types.ts';
import { FLAG_ATTACKING } from '../../shared/snapshot-codec.ts';
import { tickStrikes, watchStrike } from './attack-poses.ts';
import { castPose } from './cast-poses.ts';
import { landings } from './footing.ts';
import { BorneWings } from './comic/borne-wings.ts';
import { attackStyle, type AttackStyle, type Missile } from './comic/attack-styles.ts';
import { ComicMarks } from './comic/comic-marks.ts';
import { BODY, INK } from './comic/comic-shading.ts';
import { missileGeometry, MISSILES, type MissileLook } from './comic/missile-models.ts';
import { HeroShots, type DrawMissile } from './comic/hero-shots.ts';
import type { GameState } from './game-state.ts';

interface Shot {
  x1: number; y1: number; z1: number; x2: number; y2: number; z2: number; age: number; life: number; arc: number;
  model: Missile; look: MissileLook; color: number; size: number; splash: number; heavy: boolean; landed?: boolean;
}

const MAX_SHOTS = 500, PER_MODEL = 200;
const FORWARD = new Vector3(0, 0, 1);
/** Bodies are drawn half again as large as the rules have them; see unit-renderer.ts. */
const BODY_SIZE = 1.5;
const RANGED = 6;
/** How long a rope hangs after its harpoon has hit, and its colour. */
const ROPE_SECONDS = 0.4, ROPE = 0xf0dcb0;
/** With this many marks on screen the smallest ones are left out. */
const CROWDED = 220;

export class ProjectileView {
  readonly marks: ComicMarks;
  private heroes: HeroShots;
  private wings: BorneWings;
  private trailCount = 0;
  private state: GameState | null = null;
  private shots: Shot[] = [];
  /** Tapered streaks of light behind whatever flies. */
  private trails: InstancedMesh;
  private models = new Map<Missile, { body: InstancedMesh; ink: InstancedMesh; count: number }>();
  private tint = new Color();
  private m = new Matrix4();
  private q = new Quaternion();
  private spin = new Quaternion();
  private axis = new Vector3();
  private p = new Vector3();
  private d = new Vector3();
  private s = new Vector3(1, 1, 1);
  /** Called when a catapult stone lands. */
  onImpact: (x: number, z: number) => void = () => {};

  constructor(scene: Scene) {
    this.trails = new InstancedMesh(new ConeGeometry(0.2, 1, 5, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.5),
      new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false }), MAX_SHOTS);
    this.trails.setColorAt(0, this.tint);
    this.trails.instanceMatrix.setUsage(DynamicDrawUsage);
    this.trails.frustumCulled = false;
    this.trails.count = 0;
    scene.add(this.trails);
    for (const name of Object.keys(MISSILES) as Missile[]) {
      const geo: BufferGeometry = missileGeometry(name), body = new InstancedMesh(geo, BODY, PER_MODEL), ink = new InstancedMesh(geo, INK, 0);
      ink.instanceMatrix = body.instanceMatrix.setUsage(DynamicDrawUsage);
      for (const mesh of [body, ink]) { mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); }
      this.models.set(name, { body, ink, count: 0 });
    }
    this.marks = new ComicMarks(scene);
    this.heroes = new HeroShots(this.marks);
    this.wings = new BorneWings(scene);
  }

  /** Whose blows to follow. */
  watch(state: GameState): void { this.state = state; }

  /** One attack of a fighter who shoots: a missile, a volley of them, or a bolt of lightning. */
  fire(style: AttackStyle, def: ActorDef, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): void {
    const body = def.scale * BODY_SIZE, model = style.shot ?? 'arrow', big = def.scale > 1.7;
    const dx = x2 - x1, dz = z2 - z1, span = Math.hypot(dx, dz) || 1;
    // Out of the hand or the mouth, not out of the middle of the body.
    const reach = Math.min(span * 0.5, (big ? 1 : 0.55) * body), fx = x1 + (dx / span) * reach, fz = z1 + (dz / span) * reach, fy = y1 + (def.flying ? 0.7 : 1.25) * body;
    const size = big ? 1 + def.scale * 0.35 : def.scale;
    if (MISSILES[model].magic || big) this.marks.face('star', fx, fy, fz, 0.6 * size, style.color, 0.18);
    if (model === 'spark') { this.lightning(fx, fy, fz, x2, y2, z2, style.color, 0.7 * size); return; }
    const count = style.volley ?? 1;
    for (let i = 0; i < count; i++) {
      const off = count > 1 ? (i - (count - 1) / 2) * 0.9 : 0, sx = (-dz / span) * off, sz = (dx / span) * off;
      this.launch(model, fx, fy, fz, x2 + sx, y2, z2 + sz, style.color, count > 1 ? size * 0.8 : size, i === 0 ? def.splash : 0, !!style.heavy, i * 0.07);
    }
  }

  private launch(model: Missile, x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color: number, size: number, splash: number, heavy: boolean, delay = 0): void {
    if (this.shots.length >= MAX_SHOTS) return;
    const look = MISSILES[model], span = Math.hypot(x2 - x1, z2 - z1);
    this.shots.push({ x1, y1, z1, x2, y2, z2, age: -delay, life: Math.min(look.longest, 0.1 + span / look.speed), arc: span * look.arc, model, look, color, size, splash, heavy });
  }

  /** Shots of towers and engines. kind: 0 arrow, 1 magic bolt, 2 catapult stone. */
  shoot(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, kind: number, color = 0xffd45a): void {
    if (kind === 2) this.launch('rock', x1, y1, z1, x2, y2, z2, 0xe0b070, 1.5, 0, true);
    else this.launch(kind === 1 ? 'magic' : 'bolt', x1, y1, z1, x2, y2, z2, color, 1.1, 0, false);
  }

  lightning(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color = 0x9cb8ff, width = 0.8): void {
    this.marks.bolt(x1, y1, z1, x2, y2, z2, width, color);
    this.marks.face('star', x2, y2, z2, 0.9 + width * 0.6, color, 0.26, 0.03);
  }

  /** The fighter standing at a point, for shots the server reports only by where they start. */
  shooterAt(x: number, z: number): { def: ActorDef; y: number } | null {
    if (!this.state) return null;
    for (const t of this.state.tracks.values()) {
      if (Math.abs(t.cur.x - x) > 0.8 || Math.abs(t.cur.z - z) > 0.8 || !(t.cur.flags & FLAG_ATTACKING)) continue;
      const def = ACTORS[t.cur.def];
      if (def && def.range > RANGED) return { def, y: t.y };
    }
    return null;
  }

  /** A skill missile aimed by a hero; it flies until its length is spent or `stopFlight`. */
  fly(id: number, fx: string, x: number, z: number, dx: number, dz: number, length: number, speed: number, width: number, back: boolean): void {
    this.heroes.fly(this.state, id, fx, x, z, dx, dz, length, speed, width, back);
  }
  stopFlight(id: number): void { this.heroes.stop(id); }

  private drawMissile: DrawMissile = (name, at, turn, size, color, trail, wide) => {
    if (trail > 0 && this.trailCount < MAX_SHOTS) {
      this.trails.setColorAt(this.trailCount, this.tint.setHex(color).multiplyScalar(0.9));
      this.trails.setMatrixAt(this.trailCount++, this.m.compose(at, turn, this.s.set(wide * size, wide * size, trail)));
    }
    const model = this.models.get(name)!;
    if (model.count < PER_MODEL) model.body.setMatrixAt(model.count++, this.m.compose(at, turn, this.s.setScalar(size)));
  };

  /** The mark of a blow struck at arm's length. */
  private strike(def: ActorDef, x: number, y: number, z: number, facing: number, id: number): void {
    const style = attackStyle(def), kind = style.blow ?? 'slash', body = def.scale * BODY_SIZE, sx = Math.sin(facing), sz = Math.cos(facing);
    const left = Math.random() < 0.5, chest = y + 1.15 * body, ahead = 0.55 * body;
    const color = style.color, m = this.marks;
    if (kind === 'slash') m.swing('slash', x + sx * ahead, chest, z + sz * ahead, facing, left ? 0.4 : -0.4, 1.35 * body, color, 0.26, left);
    else if (kind === 'cleave') m.swing('slash', x + sx * ahead, chest, z + sz * ahead, facing, left ? 0.75 : -0.75, 1.75 * body, color, 0.34, left);
    else if (kind === 'thrust') m.swing('thrust', x + sx * 1.5 * body, chest, z + sz * 1.5 * body, facing, 0, 1.15 * body, color, 0.22);
    else if (kind === 'claw') m.face('claw', x + sx * 1.1 * body, chest, z + sz * 1.1 * body, 0.85 * body, color, 0.3);
    else if (kind === 'bite' && def.behavior === 'climber' && Math.max(Math.abs(x), Math.abs(z)) > CASTLE_HALF) m.face('bite', x, WALL_HEIGHT + 1.2, z, 0.9 * body, color, 0.34);
    else if (kind === 'bite') m.face('bite', x + sx * 1.35 * body, chest, z + sz * 1.35 * body, 0.8 * body, color, 0.34);
    else m.ground('wave', x + sx * 1.35 * body, y, z + sz * 1.35 * body, Math.max(1.1 * body, def.splash), color, 0.4, 0.04);
    // Where it lands: a star on the one struck, and a wide mark for blows that catch many.
    const far = Math.max(1.35 * body, def.range * 0.9), hx = x + sx * far, hz = z + sz * far;
    if (def.scale > 1.7 || kind === 'smash') {
      m.face('star', hx, y + 0.8 * body, hz, 0.6 * body, color, 0.26, 0.05);
      if (def.splash > 0) m.ground('star', hx, y, hz, def.splash * 1.1, color, 0.42, 0.05);
      if (def.scale > 1.7) for (let i = 0; i < 3; i++) m.face('puff', hx + (i - 1) * 0.7 * body, 0.35 * body + y, hz + ((id + i) % 3 - 1) * 0.4 * body, 0.32 * body, 0xd9c4a0, 0.5, 0.06 + i * 0.03);
    } else if (m.count < CROWDED) m.face('star', hx, chest, hz, 0.42 * body, 0xffe9a8, 0.2, 0.05);
  }

  private land(s: Shot): void {
    const m = this.marks, k = s.size;
    if (s.heavy) this.onImpact(s.x2, s.z2);
    const [shape, size, life] = s.look.hit;
    m.face(shape, s.x2, s.y2, s.z2, size * k, s.color, life);
    if (s.splash > 0) {
      m.ground('wave', s.x2, Math.max(surfaceY(s.x2, s.z2), s.y2 - 1.4), s.z2, s.splash * 1.05, s.color, 0.4);
      m.face('puff', s.x2, s.y2 + 0.3, s.z2, s.splash * 0.42, s.color, 0.45, 0.05);
    }
  }

  update(dt: number): void {
    tickStrikes(dt);
    if (this.state) {
      const { me, drawing } = this.state;
      this.heroes.draw(this.state, me?.heroId ?? -1, drawing ? Math.min(1, (performance.now() - drawing.since) / 1000) : null, dt);
    }
    if (this.state) for (const [id, t] of this.state.tracks) {
      const def = ACTORS[t.cur.def];
      if (!def || !watchStrike(id, t.cur.def, (t.cur.flags & FLAG_ATTACKING) !== 0, def.interval)) continue;
      // A skill raises the same flag and has its own picture.
      if (def.range <= RANGED && !castPose(id)) this.strike(def, t.x, t.y, t.z, t.cur.facing, id);
    }

    for (const { x, z } of landings) {
      const y = surfaceY(x, z);
      this.marks.ground('wave', x, y, z, 1.5, 0xe8d4a8, 0.4);
      this.marks.face('puff', x - 0.6, y + 0.5, z, 0.6, 0xd9c4a0, 0.5);
      this.marks.face('puff', x + 0.6, y + 0.45, z + 0.3, 0.5, 0xd9c4a0, 0.5, 0.05);
    }
    landings.length = 0;
    this.wings.update();

    let trails = 0;
    for (const model of this.models.values()) model.count = 0;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const sh = this.shots[i];
      sh.age += dt;
      if (sh.age >= sh.life && !sh.landed) { this.land(sh); sh.landed = true; }
      if (sh.age >= sh.life + (sh.look.rope ? ROPE_SECONDS : 0)) {
        this.shots[i] = this.shots[this.shots.length - 1];
        this.shots.pop();
        continue;
      }
      if (sh.age < 0) continue;
      const t = Math.min(1, sh.age / sh.life);
      const lift = (k: number) => Math.max(
        sh.y1 + (sh.y2 - sh.y1) * k + Math.sin(k * Math.PI) * sh.arc,
        surfaceY(sh.x1 + (sh.x2 - sh.x1) * k, sh.z1 + (sh.z2 - sh.z1) * k) + 0.18,
      );
      this.p.set(sh.x1 + (sh.x2 - sh.x1) * t, lift(t), sh.z1 + (sh.z2 - sh.z1) * t);
      const t2 = t + 0.05;
      this.d.set(sh.x1 + (sh.x2 - sh.x1) * t2, lift(t2), sh.z1 + (sh.z2 - sh.z1) * t2).sub(this.p).normalize();
      this.q.setFromUnitVectors(FORWARD, this.d);
      // The streak grows out of the hand and never reaches back past it.
      const gone = t * Math.hypot(sh.x2 - sh.x1, sh.z2 - sh.z1), long = Math.min(sh.look.trail * sh.size, gone);
      if (sh.look.rope) {
        // Straight from the shaft back to the hand, whatever the curve of the flight.
        this.d.set(this.p.x - sh.x1, this.p.y - sh.y1, this.p.z - sh.z1);
        const rope = this.d.length() + 0.1;
        this.trails.setColorAt(trails, this.tint.setHex(ROPE));
        this.trails.setMatrixAt(trails++, this.m.compose(this.p, this.spin.setFromUnitVectors(FORWARD, this.d.normalize()), this.s.set(sh.look.wide, sh.look.wide, rope)));
      } else {
      this.trails.setColorAt(trails, this.tint.setHex(sh.color).multiplyScalar(sh.look.magic ? 0.9 : 0.55));
      this.trails.setMatrixAt(trails++, this.m.compose(this.p, this.q, this.s.set(sh.look.wide * sh.size, sh.look.wide * sh.size, long + 0.1)));
      }
      const model = this.models.get(sh.model)!;
      if (model.count >= PER_MODEL) continue;
      if (sh.look.spin) this.q.multiply(this.spin.setFromAxisAngle(this.axis.set(sh.look.spin[0], sh.look.spin[1], sh.look.spin[2]), sh.age * sh.look.spin[3]));
      model.body.setMatrixAt(model.count++, this.m.compose(this.p, this.q, this.s.setScalar(sh.size)));
    }
    this.trailCount = trails;
    this.heroes.update(this.state, dt, this.drawMissile);
    trails = this.trailCount;
    this.trails.count = trails;
    this.trails.visible = trails > 0;
    if (trails) this.trails.instanceMatrix.needsUpdate = this.trails.instanceColor!.needsUpdate = true;
    for (const { body, ink, count } of this.models.values()) {
      body.count = ink.count = count;
      body.visible = ink.visible = count > 0;
      if (count === 0) continue;
      body.instanceMatrix.clearUpdateRanges();
      body.instanceMatrix.addUpdateRange(0, count * 16);
      body.instanceMatrix.needsUpdate = true;
    }
    this.marks.update(dt);
  }
}
