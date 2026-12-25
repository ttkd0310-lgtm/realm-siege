// Places the rank and file for the crowd pool, which draws them all together, plus
// instanced HP bars. Beasts, bosses and other jointed models go to the creature renderer.
import { surfaceY, WATER } from './comic/terrain.ts';
import {
  Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Scene, Vector3,
} from 'three';
import type { BufferAttribute, PerspectiveCamera } from 'three';
import { ACTORS } from '../../shared/actor-catalog.ts';
import type { ActorDef } from '../../shared/actor-types.ts';
import { packRank, rankScale } from '../../shared/ages.ts';
import { TICK_SECONDS, SNAPSHOT_EVERY_TICKS, WALL_HEIGHT } from '../../shared/game-constants.ts';
import { FLAG_AIRBORNE, FLAG_ATTACKING, FLAG_BUFFED, FLAG_ON_WALL, FLAG_STUNNED, OWNER_NONE } from '../../shared/snapshot-codec.ts';
import { strikePose } from './attack-poses.ts';
import { carriage, collectFallen, eachFallen, remember, suppleness, tickBodies } from './body-motion.ts';
import { castPose } from './cast-poses.ts';
import { comic } from './comic/comic-shading.ts';
import { lighterCrowd } from './comic/figure.ts';
import { rankGear, troopGeometry } from './comic/troop-catalog.ts';
import { CrowdPool, type Kind, type Placement } from './crowd-pool.ts';
import { CreatureRenderer } from './creatures/creature-renderer.ts';
import { footing, tickFooting } from './footing.ts';
import type { GameState } from './game-state.ts';
import { LOD_LEVELS, pickLod } from './geometry-lod.ts';
import { motion } from './motion.ts';

const BAR_CAPACITY = 900;
const MAX_TRAITS = 4; // Three late-game traits, plus the hunt target's extra trait.
interface TroopModel {
  body: Kind;
  top: number;
  gear: Array<{ kind: Kind; top: number } | undefined>;
}
const SNAPSHOT_MS = TICK_SECONDS * SNAPSHOT_EVERY_TICKS * 1000;
const FLY_HEIGHT = 7;
/** Metres per second at which a winged monster takes off and settles. */
const LIFT = 12;
/** Height of a fighter's model at scale 1, for judging its size on screen. */
const TROOP_HEIGHT = 1.9;
/** Bodies are drawn larger than their collision size so they read from the siege camera. */
export const VISUAL_SCALE = 1.5;
const WHITE = new Color(1, 1, 1);
const SLOW_TINT = new Color(0x6fb7ff), POISON_TINT = new Color(0x7dd957), GOLD_TINT = new Color(0xffe27a), STUN_TINT = new Color(0x777788);
/** Brighter than white: a body lights up from the skill it is throwing. */
const FLARE = new Color(1.7, 1.55, 1.15), HURT = new Color(2.1, 1.7, 1.6), ASH = new Color(0.35, 0.33, 0.4);
/** Added to the id of a dead beast, past any id the server gives out. */
const DEAD = 100000;

/** Sends only the instances in use to the GPU instead of the whole buffer. */
function uploadRange(attr: BufferAttribute, count: number): void {
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, count * attr.itemSize);
  attr.needsUpdate = true;
}

export class UnitRenderer {
  private pool: CrowdPool;
  /** Models by kind of fighter. The lighter copies arrive in the lobby. */
  private kinds = new Map<string, TroopModel>();
  /** Detail level each entity id was last drawn at. */
  private levels = new Uint8Array(65536);
  private eye = new Vector3();
  /** Screen pixels covered by one metre at a distance of one metre. */
  private pixelsAtOne = 0;
  private bars: InstancedMesh;
  private barBacks: InstancedMesh;
  private m = new Matrix4();
  private p = new Vector3();
  private s = new Vector3();
  private c = new Color();
  private barQ = new Quaternion();
  private time = 0;
  private spot: Placement = { x: 0, y: 0, z: 0, facing: 0, pitch: 0, wide: 1, tall: 1, phase: 0, stride: 0, blow: 0, strike: 0, flinch: 0, supple: 1, tint: this.c, foe: false };
  private creatures: CreatureRenderer;
  /** Kinds whose models are not all built yet; the lobby builds one kind per frame. */
  private waiting: Array<{ def: ActorDef; stage: number }>;

  constructor(scene: Scene) {
    this.pool = new CrowdPool(scene);
    this.creatures = new CreatureRenderer(scene);
    const kinds = Object.values(ACTORS).filter((d): d is ActorDef => !!d);
    this.waiting = kinds.filter(d => d.cls === 'giant').flatMap(def => [{ def, stage: 2 }, { def, stage: 1 }]);
    for (const def of kinds) this.waiting.push({ def, stage: 0 });
    // The view is read as it is drawn, so sizes are one frame old at worst.
    const before = scene.onBeforeRender;
    scene.onBeforeRender = (renderer, s, camera, ...rest) => {
      before.call(scene, renderer, s, camera, ...rest);
      this.eye.setFromMatrixPosition(camera.matrixWorld);
      this.pixelsAtOne = (camera as PerspectiveCamera).projectionMatrix.elements[5] * renderer.domElement.height / 2;
    };
    const barGeo = new PlaneGeometry(1, 0.14);
    barGeo.translate(0.5, 0, 0);
    this.barBacks = new InstancedMesh(barGeo, new MeshBasicMaterial({ color: 0x15151a, depthTest: false, transparent: true, opacity: 0.8 }), BAR_CAPACITY);
    this.bars = new InstancedMesh(barGeo, new MeshBasicMaterial({ depthTest: false, transparent: true }), BAR_CAPACITY);
    this.bars.setColorAt(0, WHITE);
    for (const mesh of [this.barBacks, this.bars]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
    }
    this.barBacks.renderOrder = 10;
    this.bars.renderOrder = 11;
  }

  private kindOf(def: ActorDef): TroopModel {
    let kind = this.kinds.get(def.id);
    if (!kind) {
      const geo = troopGeometry(def);
      geo.computeBoundingBox();
      const top = Math.max(2.15, geo.boundingBox!.max.y + 0.05);
      const gear: TroopModel['gear'] = [];
      for (let rank = 1; rank <= MAX_TRAITS; rank++) {
        const extra = rankGear(def, rank);
        if (!extra) continue;
        extra.computeBoundingBox();
        gear[rank] = { kind: this.pool.add(extra), top: Math.max(top, extra.boundingBox!.max.y + 0.05) };
      }
      this.kinds.set(def.id, kind = { body: this.pool.add(geo), top, gear });
    }
    return kind;
  }

  /** Builds everything one kind needs, so nothing has to be made in the middle of a fight. */
  private prepare(def: ActorDef, stage: number): void {
    if (this.creatures.handles(def)) { this.creatures.prepare(def, stage); return; }
    const kind = this.kindOf(def);
    for (const geo of lighterCrowd(troopGeometry(def))) this.pool.add(geo, kind.body);
    kind.gear.forEach((extra, rank) => {
      if (extra) for (const geo of lighterCrowd(rankGear(def, rank)!)) this.pool.add(geo, extra.kind);
    });
    if (kind.body.length !== LOD_LEVELS) console.warn('visual.lod_missing', { actor: def.id, levels: kind.body.length });
  }

  /** Bars face the camera; its orientation is fixed, so one quaternion serves them all. */
  setCameraQuaternion(q: Quaternion): void {
    this.barQ.copy(q);
  }

  /** Places the body in `spot` and the gear its rank has earned; returns the height of the two. */
  private dress(kind: TroopModel, level: number, rank: number): number {
    const gear = kind.gear[rank];
    this.pool.place(kind.body, level, this.spot);
    if (gear) this.pool.place(gear.kind, level, this.spot);
    return gear?.top ?? kind.top;
  }

  private drawFallen(): void {
    eachFallen((f, pose) => {
      const { x, z, facing, scale, level, foe, rank } = f.look;
      if (this.creatures.handles(f.def)) {
        const pixels = scale * this.pixelsAtOne / Math.max(1, Math.hypot(x - this.eye.x, pose.y - this.eye.y, z - this.eye.z));
        this.creatures.place(DEAD + f.id, f.def, x, pose.y, z, facing, scale, this.time - f.age, false, false, false, pixels, foe, rank, undefined, pose.pitch * 0.9, pose.wide, pose.tall);
        return;
      }
      const s = this.spot;
      s.x = x; s.y = pose.y; s.z = z; s.facing = facing; s.pitch = pose.pitch;
      s.wide = scale * pose.wide; s.tall = scale * pose.tall;
      // Limbs hang where the last step and the last blow left them.
      s.phase = f.step; s.stride = 0.5; s.blow = 0; s.strike = 0; s.flinch = 0.8; s.supple = suppleness(f.def.id) * 0.6; s.foe = foe;
      this.c.copy(WHITE).lerp(ASH, Math.max(0, 1 - pose.dim));
      this.dress(this.kindOf(f.def), Math.max(1, level), rank);
    });
  }

  update(state: GameState, dt: number): void {
    this.time += dt;
    tickFooting(dt);
    tickBodies(dt);
    const standing = (id: number): boolean => (state.view?.structureHp[id] ?? 1) > 0;
    comic.time.value = this.time;
    if (this.waiting.length) {
      const { def, stage } = this.waiting.pop()!;
      this.prepare(def, stage);
      if (!this.waiting.length) this.pool.send();
    }
    const alpha = Math.min(1.25, (performance.now() - state.snapshotAt) / SNAPSHOT_MS);
    this.pool.begin();
    let barCount = 0;
    this.creatures.beginFrame();

    for (const t of state.tracks.values()) {
      const e = t.cur;
      const def = ACTORS[e.def];
      if (!def) continue;
      const kind = this.creatures.handles(def) ? null : this.kindOf(def), foe = e.owner === OWNER_NONE;

      t.x = t.prevX + (e.x - t.prevX) * alpha;
      t.z = t.prevZ + (e.z - t.prevZ) * alpha;
      const moving = Math.abs(e.x - t.prevX) + Math.abs(e.z - t.prevZ) > 0.02;
      const airborne = (e.flags & FLAG_AIRBORNE) !== 0;
      const attacking = (e.flags & FLAG_ATTACKING) !== 0;
      const scale = def.scale * VISUAL_SCALE * rankScale(def.cls, packRank(e.level, e.rank));
      const body = carriage(t, def, scale, moving && !airborne, dt);
      if (!motion.on) body.flinch = 0;
      const giant = def.cls === 'monster' && def.hp >= 10000;
      // A moth at rest only fans its wings.
      if (kind && def.flying && !airborne) body.step += dt * 2 * (1 - body.gait);
      let y = airborne ? FLY_HEIGHT + Math.sin(this.time * 3 + e.id) * 0.5 : (e.flags & FLAG_ON_WALL) ? WALL_HEIGHT : 0;
      // Highest as one leg passes the other.
      if (kind && !airborne) y += Math.abs(Math.cos(body.step)) * 0.12 * def.scale * body.gait;

      let face = e.facing - t.prevFacing;
      if (face > Math.PI) face -= Math.PI * 2; else if (face < -Math.PI) face += Math.PI * 2;
      // Moves the fighter as well, so it has to come before anything that uses its place.
      const foot = footing(t, def.behavior === 'climber' && !airborne, y, t.prevFacing + face * Math.min(1, alpha), dt, standing), { facing, pitch } = foot;
      const ground = surfaceY(t.x, t.z), floor = ground - (!airborne && ground === WATER ? 0.13 : 0);
      y = foot.y + floor;
      // Winged monsters and bosses rise and settle instead of jumping between heights.
      if (kind && def.cls === 'monster' && (def.flying || giant)) y = t.y + Math.max(-LIFT * dt, Math.min(LIFT * dt, y - t.y));
      t.y = y;
      // Whoever stands on the wall falls on the wall.
      const rest = floor + (!airborne && e.flags & FLAG_ON_WALL ? WALL_HEIGHT : 0);
      const cast = castPose(e.id), blow = cast ? null : strikePose(e.id);
      if (cast) t.y = y += cast.lift * scale;
      const pixels = scale * this.pixelsAtOne / Math.max(1, Math.hypot(t.x - this.eye.x, y - this.eye.y, t.z - this.eye.z));
      let top: number;
      if (kind) {
        const level = this.levels[e.id] = pickLod(TROOP_HEIGHT * pixels, this.levels[e.id]);
        // A short forward lunge adds weight to the swing of the arms.
        const lunge = blow ? blow.lunge * (def.range < 6 ? 0.55 : -0.16) * def.scale : 0;
        // Models carry their own colours; the tint only tells of a lasting effect.
        this.c.copy(WHITE);
        if (e.flags & FLAG_STUNNED) this.c.lerp(STUN_TINT, 0.7);
        else if (e.status & 32 || e.flags & FLAG_BUFFED) this.c.lerp(GOLD_TINT, 0.4 + Math.sin(this.time * 8) * 0.2);
        else if (e.status & 3) this.c.lerp(SLOW_TINT, 0.7);
        else if (e.status & 4) this.c.lerp(POISON_TINT, 0.6);
        if (cast) this.c.lerp(FLARE, cast.flare);
        else if (body.flinch > 0) this.c.lerp(HURT, body.flinch * 0.45);
        const s = this.spot;
        s.x = t.x + Math.sin(facing) * lunge; s.y = y; s.z = t.z + Math.cos(facing) * lunge;
        s.facing = facing; s.pitch = pitch;
        s.wide = cast ? scale * cast.wide : scale; s.tall = cast ? scale * cast.tall : scale;
        s.phase = airborne ? this.time * 7 + e.id : body.step; s.stride = body.gait;
        s.blow = cast ? cast.swing : blow ? blow.swing : 0; s.strike = cast ? 1.3 : blow ? 1.25 : 0;
        s.flinch = body.flinch; s.supple = suppleness(def.id); s.foe = foe;
        top = this.dress(kind, level, e.rank);
        remember(e.id, t.x, y, t.z, facing, scale, level, rest, foe, e.rank);
      } else {
        top = this.creatures.place(e.id, def, t.x, y, t.z, facing, scale * (cast?.tall ?? 1), this.time, moving, attacking || !!cast, airborne, pixels, foe, e.rank, body) + 0.2;
        remember(e.id, t.x, y, t.z, facing, scale, 0, rest, foe, e.rank);
      }

      if (barCount < BAR_CAPACITY && (e.hp < 250 || def.hp >= 10000)) {
        const boss = def.hp >= 10000;
        const w = boss ? 7 : Math.max(1, def.scale * 0.9);
        const h = boss ? 3 : 1;
        this.p.set(t.x - w / 2, y + top * scale + 0.4, t.z);
        this.s.set(w, h, 1);
        this.barBacks.setMatrixAt(barCount, this.m.compose(this.p, this.barQ, this.s));
        this.s.set(Math.max(0.02, (e.hp / 255) * w), h, 1);
        this.bars.setMatrixAt(barCount, this.m.compose(this.p, this.barQ, this.s));
        this.bars.setColorAt(barCount, this.c.setHex(e.owner === OWNER_NONE ? 0xe5484d : e.owner === state.myId ? 0x5ee06a : 0x62b5ff));
        barCount++;
      }
    }

    // Whoever is gone in the middle of a night was killed; by day houses are sold and guests leave.
    collectFallen(state.view?.phase === 'night', f => this.creatures.rename(f.id, DEAD + f.id));
    this.drawFallen();
    this.creatures.endFrame();
    this.pool.upload();
    for (const mesh of [this.barBacks, this.bars]) {
      mesh.count = barCount;
      mesh.visible = barCount > 0;
      if (barCount === 0) continue;
      uploadRange(mesh.instanceMatrix, barCount);
      if (mesh.instanceColor) uploadRange(mesh.instanceColor, barCount);
    }
  }
}
