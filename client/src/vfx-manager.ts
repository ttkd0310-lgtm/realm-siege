// Skill and impact effects. The main picture of each skill comes from an Eteru
// preset; drawn marks always go with it and show the real radius, so the area stays
// readable even on the lowest quality, where the presets are skipped entirely.
import { surfaceY } from './comic/terrain.ts';
import {
  Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshLambertMaterial,
  Quaternion, Scene, Vector3, type Camera, type WebGLRenderer,
} from 'three';
import { createNamedEffect, presets, type EteruEffect } from '../third-party/eteru-vfx.mjs';
import type { ComicMarks } from './comic/comic-marks.ts';
import { EpicEffects } from './comic/epic-effects.ts';
import { HeavyShots } from './comic/heavy-shot.ts';
import { skillMarks } from './comic/skill-marks.ts';
import { Volleys } from './comic/volley.ts';
import type { Quality } from './scene-setup.ts';

interface Live { name: string; fx: EteruEffect; age: number; life: number; baseScale: number; radius: number }
interface Chip { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; size: number }

/** Radius in metres that a preset covers at scale 1, measured in the game camera. */
const NATIVE_RADIUS: Record<string, number> = {
  fireExplosion: 2.2, fireImpact: 1.4, frostNova: 2.6, chainLightning: 2.2, heal: 1.5, healRain: 3.2,
  holySmite: 1.6, resurrect: 1.8, poisonCloud: 2.2, shield: 4, meteor: 2.4, boulder: 2, groundSlam: 2.4, roots: 2.4, tornado: 1.8,
  curse: 1.6, summon: 2.4, implosion: 2.4, warCry: 2.4, slash: 1.6, frostBreath: 2.4, wallCrater: 1.8, boneDust: 1.2,
};
/** What heroes and the first squads can do from night one. Built first, so the opening fights already have their full effects. */
const FIRST = ['slash', 'groundSlam', 'shield', 'fireImpact', 'frostNova', 'warCry', 'roots', 'tornado', 'heal', 'holySmite', 'fireExplosion'];
const RING_COLORS: Record<string, number> = {
  fireExplosion: 0xff7a2b, fireImpact: 0xff7a2b, meteor: 0xff5a1f, slash: 0xff9a3d, frostNova: 0x8fdcff, frostBreath: 0x8fdcff,
  chainLightning: 0x7fb4ff, lightningStrike: 0x9fc4ff, heal: 0x6dffa8, healRain: 0x7dffb0, holySmite: 0xffe58a, resurrect: 0xffe58a,
  shield: 0x7fa8ff, poisonCloud: 0x9be33a, curse: 0xb57bff, summon: 0x7f9cff, roots: 0xc98d4a, implosion: 0xc98d4a, tornado: 0xd5f3f7,
  arrowRain: 0xc8f08a, warCry: 0xff8a3a, groundSlam: 0xe3b77a, boulder: 0xc9b99a, wallCrater: 0xc9b99a, boneDust: 0xe8d9bd,
  heavyShot: 0xffc24a, shatter: 0x9fe6ff,
};
const LIMITS: Record<Quality, { live: number; lod: number }> = { low: { live: 0, lod: 3 }, medium: { live: 6, lod: 2 }, high: { live: 14, lod: 1 } };
/** From this radius on a skill counts as a big one and always gets its full effect. */
const BIG = 6;
/**
 * Layers left out below high quality, by their order in the effect. Each covers a large part of
 * the screen in light: together they cost more than all the rest and barely change the picture.
 */
const HEAVY_LAYERS: Record<string, number[]> = { tornado: [0], frostNova: [9], shield: [0], implosion: [4, 7] };
/** Layers that never fit the skill: a war cry is sound, not a pond. */
const WRONG_LAYERS: Record<string, number[]> = { warCry: [0] };
/** Colours put in place of the effect's own: dark, middle and light. */
const RECOLOR: Record<string, [dark: number, middle: number, light: number]> = {
  warCry: [0x5a1608, 0xff7a2e, 0xffe2a8], healRain: [0x126a10, 0x5ee04a, 0xf4ffd8],
};
const DARK = ['deep', 'ink', 'shade', 'base'], MIDDLE = ['tint', 'hue', 'mid'], LIGHT = ['light', 'fire', 'bright', 'tip'];
/** Skills that lay a glowing disc over the ground and whoever stands there. Two on one spot hide the fight. */
const DISCS = new Set(['heal', 'healRain', 'curse', 'shield', 'resurrect', 'summon']);
const LOOP_SECONDS = 2.6;
const MAX_CHIPS = 700;
const POOL_PER_EFFECT = 5;

export class VfxManager {
  private scene: Scene;
  private quality: Quality = 'medium';
  private live: Live[] = [];
  private pool = new Map<string, EteruEffect[]>();
  private broken = new Set<string>();
  /** Effects whose shaders are built; the others show only their ring until they are. */
  private ready = new Set<string>();
  private warmRun = 0;
  /** True while shaders are being built, when a low frame rate says nothing about the machine. */
  warming = false;
  private renderer: WebGLRenderer;
  private camera: Camera;
  /** Where the drawn part of every effect goes; one draw call for all of them. */
  marks: ComicMarks | null = null;
  private chips: Chip[] = [];
  private chipMesh: InstancedMesh;
  private m = new Matrix4();
  private q = new Quaternion();
  private p = new Vector3();
  private s = new Vector3();
  private c = new Color();
  private epic: EpicEffects;
  private shots: HeavyShots;
  private volleys: Volleys;
  /** Called when the relic of an ultimate strikes the ground, for shake and sound. */
  onUltimateLand: (x: number, z: number, radius: number) => void = () => {};

  constructor(scene: Scene, renderer: WebGLRenderer, camera: Camera) {
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;
    this.chipMesh = new InstancedMesh(new IcosahedronGeometry(0.16, 0), new MeshLambertMaterial({ color: 0xffffff }), MAX_CHIPS);
    this.chipMesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.chipMesh.setColorAt(0, this.c.set(0xffffff));
    this.chipMesh.frustumCulled = false;
    this.chipMesh.count = 0;
    scene.add(this.chipMesh);
    this.epic = new EpicEffects(scene);
    this.shots = new HeavyShots(scene);
    this.volleys = new Volleys(scene);
    this.epic.onLand = (x, z, radius, color) => {
      const y = surfaceY(x, z);
      this.ring(x, y, z, radius * 1.25, color);
      this.ring(x, y + 0.2, z, radius * 0.7, 0xffffff);
      this.burst(x, y, z, 3.4, 0x8d8378, 40);
      this.burst(x, y, z, 2.2, color, 26);
      this.onUltimateLand(x, z, radius);
    };
    console.info('visual.vfx_ready', { presets: Object.keys(presets).length });
  }

  setQuality(q: Quality): void {
    if (q === this.quality && this.warmRun > 0) return;
    this.quality = q;
    // Another detail level means other shaders, so running and pooled effects are rebuilt for it.
    for (const l of this.live) { this.scene.remove(l.fx.group); l.fx.dispose(); }
    this.live.length = 0;
    for (const list of this.pool.values()) for (const fx of list) fx.dispose();
    this.pool.clear();
    this.ready.clear();
    void this.warmUp();
  }

  /**
   * Builds the shaders of every effect ahead of time, one effect after another in the
   * background. Built on first use instead, each one freezes the game for up to seconds.
   */
  private async warmUp(): Promise<void> {
    const run = ++this.warmRun;
    const limit = LIMITS[this.quality];
    this.warming = limit.live > 0;
    if (!this.warming) return;
    const started = performance.now();
    for (const name of new Set([...FIRST, ...Object.keys(NATIVE_RADIUS)])) {
      if (this.broken.has(name) || !(name in presets)) continue;
      try {
        const fx = this.make(name, limit.lod);
        fx.update(0);
        await this.renderer.compileAsync(fx.group, this.camera, this.scene);
        if (run !== this.warmRun) { fx.dispose(); return; }
        const list = this.pool.get(name) ?? [];
        list.push(fx);
        this.pool.set(name, list);
        this.ready.add(name);
      } catch (err) {
        this.broken.add(name);
        console.warn('visual.vfx_failed', { name, error: String(err) });
      }
    }
    this.warming = false;
    console.info('visual.vfx_warm', { effects: this.ready.size, ms: Math.round(performance.now() - started) });
  }

  private make(name: string, lod: number): EteruEffect {
    const fx = createNamedEffect(name, { lod });
    const off = [...(WRONG_LAYERS[name] ?? []), ...(this.quality === 'high' ? [] : HEAVY_LAYERS[name] ?? [])], colors = RECOLOR[name];
    let i = 0;
    fx.group.traverse(o => {
      if (!('isMesh' in o || 'isPoints' in o)) return;
      if (off.includes(i++)) o.layers.disableAll();
      const uniforms = colors && (o as unknown as { material?: { uniforms?: Record<string, { value: unknown }> } }).material?.uniforms;
      if (uniforms) [DARK, MIDDLE, LIGHT].forEach((names, k) => { for (const n of names) if (uniforms[n]?.value instanceof Color) uniforms[n].value.setHex(colors[k]); });
    });
    return fx;
  }

  /** Announces a cast: a rune circle in the skill's colour, or the whole show for an ultimate. */
  cast(skill: string, x: number, z: number, radius: number): void {
    this.epic.cast(skill, x, z, radius, fx => RING_COLORS[fx] ?? 0xfff0c0);
  }

  /** A honeycomb ward. */
  ward(x: number, z: number, radius: number, color: number, seconds: number): void {
    this.epic.ward(x, z, radius, color, seconds);
  }

  /** Plays a named skill effect centred on the ground point, sized to the real radius. */
  play(name: string, x: number, z: number, radius: number, y = surfaceY(x, z)): void {
    const r = Math.max(1.2, radius);
    if (this.marks) skillMarks(this.marks, name, x, y, z, r, RING_COLORS[name] ?? 0xffffff);
    if (name === 'heavyShot') {
      this.shots.strike(x, y, z, r);
      this.burst(x, y, z, 1.6, 0xffc24a, 10);
      this.burst(x, y, z, 1.4, 0x8d8378, 12);
      return;
    }
    if (name === 'arrowRain') { this.volleys.loose(x, y, z, r, this.quality === 'low' ? 0.5 : 1); return; }
    if (name === 'lightningStrike') { this.thunder(x, y, z, r); return; }
    const limit = LIMITS[this.quality];
    if (limit.live === 0 || this.broken.has(name) || !this.ready.has(name)) return;
    // Layers of light on one spot cost the most and show the least: the second of two alike stays a drawing.
    if (this.live.some(l => l.name === name && l.age < l.life * 0.6 && Math.hypot(l.fx.group.position.x - x, l.fx.group.position.z - z) < Math.max(l.radius, r) * 0.8)) return;
    // A disc over another disc, or a small skill where two already play, stays a drawing too, so bodies keep showing.
    const near = this.live.filter(l => l.age < l.life * 0.75 && Math.hypot(l.fx.group.position.x - x, l.fx.group.position.z - z) < Math.max(l.radius, r) * 0.8);
    if (r < BIG && near.length >= 2) return;
    if (DISCS.has(name) && near.some(l => DISCS.has(l.name) && l.radius > r * 0.7)) return;
    // The last places are kept for big skills; those push out the oldest small one.
    if (r < BIG && this.live.length >= limit.live * 0.7) return;
    if (this.live.length >= limit.live) this.release(this.live.splice(Math.max(0, this.live.findIndex(l => l.radius < BIG)), 1)[0]);
    try {
      const fx = this.pool.get(name)?.pop() ?? this.make(name, limit.lod);
      const baseScale = r / (NATIVE_RADIUS[name] ?? 2);
      fx.setLOD(limit.lod);
      fx.group.position.set(x, y, z);
      fx.group.scale.setScalar(baseScale);
      fx.update(0);
      this.scene.add(fx.group);
      const preset = presets[name];
      this.live.push({ name, fx, age: 0, life: preset.loop ? LOOP_SECONDS : Math.min(4, preset.duration), baseScale, radius: r });
    } catch (err) {
      this.broken.add(name);
      console.warn('visual.vfx_failed', { name, error: String(err) });
    }
  }

  /** One great bolt out of the sky, broken twice on its way, with side strokes over the area. */
  private thunder(x: number, y: number, z: number, radius: number): void {
    const marks = this.marks;
    if (!marks) return;
    const off = (n: number): number => (Math.random() - 0.5) * n, wide = Math.min(2.6, 1.3 + radius * 0.1);
    let ax = x + off(12), ay = y + 40, az = z + off(6);
    for (const [height, sway] of [[25, 7], [11, 4], [0, 0]] as const) {
      const bx = x + off(sway), by = y + height, bz = z + off(sway);
      marks.bolt(ax, ay, az, bx, by, bz, wide, 0xbcd4ff, 0.42);
      if (height > 0) {
        const turn = Math.random() * 6.28, d = radius * (0.5 + Math.random() * 0.45), ex = x + Math.sin(turn) * d, ez = z + Math.cos(turn) * d;
        marks.bolt(bx, by, bz, ex, surfaceY(ex, ez), ez, wide * 0.6, 0x8fb8ff, 0.32);
        marks.ground('star', ex, surfaceY(ex, ez), ez, Math.min(3, radius * 0.35), 0xbcd4ff, 0.35, 0.05);
      }
      ax = bx; ay = by; az = bz;
    }
  }

  private release(l: Live): void {
    this.scene.remove(l.fx.group);
    const list = this.pool.get(l.name) ?? [];
    if (list.length < POOL_PER_EFFECT) { list.push(l.fx); this.pool.set(l.name, list); } else l.fx.dispose();
  }

  private ring(x: number, y: number, z: number, radius: number, color: number): void {
    this.marks?.ground('wave', x, y, z, radius * 1.1, color, 0.6);
  }

  /** Bone and stone chips thrown up by a death or a collapsing wall. */
  burst(x: number, y: number, z: number, scale: number, color: number, count = 6): void {
    const n = this.quality === 'low' ? Math.ceil(count / 3) : count;
    for (let i = 0; i < n && this.chips.length < MAX_CHIPS; i++) {
      const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 3.5 * Math.sqrt(scale);
      this.chips.push({
        x, y: y + 0.6 * scale, z, vx: Math.cos(a) * sp, vy: 3 + Math.random() * 4 * Math.sqrt(scale), vz: Math.sin(a) * sp, age: 0,
        size: (0.6 + Math.random() * 0.9) * Math.min(3, scale),
      });
      this.chipMesh.setColorAt(this.chips.length - 1, this.c.setHex(color).multiplyScalar(0.7 + Math.random() * 0.5));
    }
  }

  update(dt: number): void {
    this.epic.update(dt);
    this.shots.update(dt);
    this.volleys.update(dt);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const l = this.live[i];
      l.age += dt;
      if (l.age >= l.life) { this.release(l); this.live.splice(i, 1); continue; }
      // Looping presets have no ending of their own: shrink them out over the last moments.
      const fade = Math.min(1, (l.life - l.age) / 0.35);
      l.fx.group.scale.setScalar(l.baseScale * (presets[l.name].loop ? fade : 1));
      try { l.fx.update(l.age); } catch (err) {
        this.broken.add(l.name);
        console.warn('visual.vfx_failed', { name: l.name, error: String(err) });
        this.scene.remove(l.fx.group);
        this.live.splice(i, 1);
      }
    }
    let n = 0;
    for (let i = 0; i < this.chips.length; i++) {
      const ch = this.chips[i];
      ch.age += dt;
      ch.vy -= 16 * dt;
      ch.x += ch.vx * dt; ch.y += ch.vy * dt; ch.z += ch.vz * dt;
      const ground = surfaceY(ch.x, ch.z) + 0.05;
      if (ch.y < ground) { ch.y = ground; ch.vy *= -0.3; ch.vx *= 0.5; ch.vz *= 0.5; }
      if (ch.age > 1.4) continue;
      if (n !== i) {
        this.chips[n] = ch;
        this.chipMesh.getColorAt(i, this.c);
        this.chipMesh.setColorAt(n, this.c);
      }
      const k = ch.size * Math.min(1, (1.4 - ch.age) * 3);
      this.chipMesh.setMatrixAt(n, this.m.compose(this.p.set(ch.x, ch.y, ch.z), this.q, this.s.set(k, k, k)));
      n++;
    }
    this.chips.length = n;
    this.chipMesh.count = n;
    this.chipMesh.instanceMatrix.needsUpdate = true;
    if (this.chipMesh.instanceColor) this.chipMesh.instanceColor.needsUpdate = true;
  }

  clear(): void {
    for (const l of this.live) this.release(l);
    this.live.length = 0;
    this.chips.length = 0;
    this.epic.clear();
    this.shots.clear();
    this.volleys.clear();
  }

  get stats(): { live: number; marks: number; chips: number; broken: number; ready: number } {
    return { live: this.live.length, marks: this.marks?.count ?? 0, chips: this.chips.length, broken: this.broken.size, ready: this.ready.size };
  }
}
