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
import { DOWN, RAISED, strikePose } from './attack-poses.ts';
import { BossThrows } from './boss-throws.ts';
import { bossBody, clearBosses, exitBody, exits, isLeaving, tickBosses, type BossBody } from './boss-moves.ts';
import { drawnScale } from './body-size.ts';
import { castPose } from './cast-poses.ts';
import { comic } from './comic/comic-shading.ts';
import { lighterCrowd } from './comic/figure.ts';
import { workBeat } from './comic/land-plots.ts';
import { rankGear, troopGeometry } from './comic/troop-catalog.ts';
import { CrowdPool, type Kind } from './crowd-pool.ts';
import { CreatureRenderer } from './creatures/creature-renderer.ts';
import { FLIGHT, footing, overYard, tickFooting } from './footing.ts';
import type { GameState, EntityTrack } from './game-state.ts';
import { EXIT_SECONDS, farewells, pose, sayFarewell } from './comic/farewells.ts';
import { LOD_LEVELS, pickLod } from './geometry-lod.ts';
import { tickVeil, unveil } from './wall-veil.ts';

const BAR_CAPACITY = 900;
const MAX_TRAITS = 4; // Three late-game traits, plus the hunt target's extra trait.
interface TroopModel {
  body: Kind;
  top: number;
  gear: Array<{ kind: Kind; top: number } | undefined>;
}
const SNAPSHOT_MS = TICK_SECONDS * SNAPSHOT_EVERY_TICKS * 1000;
/** Metres per second at which a winged monster takes off and settles. */
const LIFT = 12;
/** What is left of the size of a winged boss once it is over the courtyard. */
const YARD_SIZE = 0.62;
/** Height of a fighter's model at scale 1, for judging its size on screen. */
const TROOP_HEIGHT = 1.9;
const WHITE = new Color(1, 1, 1);
const SLOW_TINT = new Color(0x6fb7ff), POISON_TINT = new Color(0x7dd957), GOLD_TINT = new Color(0xffe27a), STUN_TINT = new Color(0x777788);
/** Brighter than white: a body lights up from the skill it is throwing. */
const FLARE = new Color(1.7, 1.55, 1.15);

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
  private creatures: CreatureRenderer;
  private throws: BossThrows;
  /** Kinds whose models are not all built yet; the lobby builds one kind per frame. */
  private waiting: Array<{ def: ActorDef; stage: number }>;

  constructor(scene: Scene) {
    this.pool = new CrowdPool(scene);
    this.creatures = new CreatureRenderer(scene);
    this.throws = new BossThrows(scene);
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

  /** Bodies seen in the last frame, to notice who has fallen. */
  private seen = new Map<number, EntityTrack>();
  /** Fallen bodies on their way out (see farewells.ts). */
  private leave(state: GameState, dt: number): void {
    const night = state.view?.phase === 'night';
    if (night) for (const [id, t] of this.seen) {
      const def = ACTORS[t.cur.def];
      if (!state.tracks.has(id) && def && !this.creatures.handles(def)) sayFarewell(def, t.x, t.y, t.z, t.cur.facing, t.cur.owner === OWNER_NONE);
    }
    this.seen.clear();
    if (night) for (const [id, t] of state.tracks) this.seen.set(id, t);
    else farewells.length = 0;
    for (let i = farewells.length - 1; i >= 0; i--) {
      const f = farewells[i];
      f.age += dt;
      if (f.age >= EXIT_SECONDS[f.exit]) { farewells.splice(i, 1); continue; }
      const p = pose(f), size = drawnScale(f.def);
      this.c.copy(WHITE);
      if (f.exit === 'soul') this.c.setRGB(1.9, 2.3, 2.9);
      this.pool.place(this.kindOf(f.def).body, 0, p.x, p.y, p.z, p.facing, p.pitch, size * p.wide, size * p.tall, this.time * 9, f.exit === 'flat' ? 0 : 1, 0, this.c, f.foe);
    }
  }

  /** Fallen bosses, each going down in its own way (see boss-poses.ts). */
  private fall(): void {
    for (const e of exits) {
      const b = exitBody(e), size = drawnScale(e.def);
      const y = e.y + (surfaceY(e.x, e.z) - e.y) * Math.min(1, e.age / 0.75) + b.lift * size;
      this.placeBoss(e.id, e.def, e.x, y, e.z, e.facing, size, b, 400, true, false, e.rank, WHITE);
    }
  }

  /** Draws a boss in a given pose; returns the height of its model at scale 1. */
  private placeBoss(id: number, def: ActorDef, x: number, y: number, z: number, facing: number, size: number, b: BossBody, pixels: number, moving: boolean, airborne: boolean, rank: number, tint: Color): number {
    if (this.creatures.handles(def)) return this.creatures.place(id, def, x, y, z, facing, size, this.time, moving, b.weight > 0, airborne, pixels, true, rank, b);
    const kind = this.kindOf(def), striking = b.weight > 0;
    const swing = (RAISED + (DOWN - RAISED) * (b.beat + 1) / 2) / 0.8;
    this.pool.place(kind.body, 0, x, y, z, facing + b.yaw, b.pitch, size * b.wide, size * b.tall,
      striking ? swing : airborne ? this.time * 7 : b.stride, moving && !striking ? 1 : 0, b.weight * 1.25, tint, true);
    return kind.top;
  }

  /** Bars face the camera; its orientation is fixed, so one quaternion serves them all. */
  setCameraQuaternion(q: Quaternion): void {
    this.barQ.copy(q);
  }

  update(state: GameState, dt: number): void {
    this.time += dt;
    tickFooting(dt);
    tickVeil(dt);
    tickBosses(dt);
    this.throws.update(dt);
    if (state.view?.phase === 'lobby') clearBosses();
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
      if (!def || isLeaving(e.id)) continue;
      const kind = this.creatures.handles(def) ? null : this.kindOf(def);

      t.x = t.prevX + (e.x - t.prevX) * alpha;
      t.z = t.prevZ + (e.z - t.prevZ) * alpha;
      const moving = Math.abs(e.x - t.prevX) + Math.abs(e.z - t.prevZ) > 0.02;
      const airborne = (e.flags & FLAG_AIRBORNE) !== 0;
      const attacking = (e.flags & FLAG_ATTACKING) !== 0;
      const giant = def.cls === 'monster' && def.hp >= 10000;
      // A boss takes long strides, and a moth at rest only fans its wings.
      const phase = this.time * (airborne ? 3 : giant ? 4.5 : def.flying && !moving ? 2 : 11) + e.id;
      let y = airborne ? FLIGHT + Math.sin(phase) * 0.5 : (e.flags & FLAG_ON_WALL) ? WALL_HEIGHT : 0;
      if (!airborne && moving && !giant) y += Math.abs(Math.sin(phase)) * 0.14 * def.scale;

      let face = e.facing - t.prevFacing;
      if (face > Math.PI) face -= Math.PI * 2; else if (face < -Math.PI) face += Math.PI * 2;
      // Moves the fighter as well, so it has to come before anything that uses its place.
      const foot = footing(t, def.behavior === 'climber' && !airborne, y, t.prevFacing + face * Math.min(1, alpha), dt, standing), { facing, pitch } = foot;
      const floor = surfaceY(t.x, t.z);
      const rest = foot.y + floor - (!airborne && floor === WATER ? 0.13 : 0);
      t.y = y = kind && def.cls === 'monster' && (def.flying || giant) ? t.y + Math.max(-LIFT * dt, Math.min(LIFT * dt, rest - t.y)) : rest;
      const near = giant && airborne ? 1 - (1 - YARD_SIZE) * overYard(t.x, t.z) : 1;
      unveil(t.x, y, t.z, this.eye);
      const scale = drawnScale(def) * near * rankScale(def.cls, packRank(e.level, e.rank));
      const cast = castPose(e.id), blow = cast ? null : strikePose(e.id), work = cast || blow || moving ? -1 : workBeat(def.id, e.id, t.x, t.z, this.time);
      // Slowly up, then down hard.
      const labour = work < 0 ? 0 : RAISED + (DOWN - RAISED) * (work < 0.65 ? 1 - work / 0.65 : (work - 0.65) / 0.35);
      if (cast) t.y = y += cast.lift * scale;
      const pixels = scale * this.pixelsAtOne / Math.max(1, Math.hypot(t.x - this.eye.x, y - this.eye.y, t.z - this.eye.z));
      const boss = giant ? bossBody(e.id, def, t.x, t.y, t.z, facing, e.rank, moving, airborne, blow, dt) : null;
      let top: number;
      if (boss) {
        y += boss.lift * scale;
        this.c.copy(WHITE);
        if (e.flags & FLAG_STUNNED) this.c.lerp(STUN_TINT, 0.7);
        else if (e.status & 32 || e.flags & FLAG_BUFFED) this.c.lerp(GOLD_TINT, 0.4 + Math.sin(this.time * 8) * 0.2);
        else if (e.status & 3) this.c.lerp(SLOW_TINT, 0.7);
        top = this.placeBoss(e.id, def, t.x, y, t.z, facing, scale, boss, pixels, moving, airborne, e.rank, this.c) + (kind ? 0 : 0.2);
      } else if (kind) {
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
        const gear = kind.gear[e.rank];
        top = gear?.top ?? kind.top;
        for (let layer = 0; layer < (gear ? 2 : 1); layer++) {
          this.pool.place(layer ? gear!.kind : kind.body, level, t.x + Math.sin(facing) * lunge, y, t.z + Math.cos(facing) * lunge, facing, pitch, cast ? scale * cast.wide : scale, cast ? scale * cast.tall : scale,
            airborne ? this.time * 7 + e.id : cast ? cast.swing : blow ? blow.swing : labour || phase, moving && !cast && !blow ? 1 : 0, cast ? 1.3 : blow || labour ? 1.25 : 0, this.c, e.owner === OWNER_NONE);
        }
      } else {
        top = this.creatures.place(e.id, def, t.x, y, t.z, facing, scale * (cast?.tall ?? 1), this.time, moving, attacking || !!cast, airborne, pixels, e.owner === OWNER_NONE, e.rank) + 0.2;
      }

      if (barCount < BAR_CAPACITY && !(boss && boss.lift < -2) && (e.hp < 250 || def.hp >= 10000)) {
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

    this.leave(state, dt);
    this.fall();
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
