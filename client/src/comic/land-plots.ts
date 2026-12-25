// Shows the plots of the horde (shared/plots.ts) on the land itself: what can be found by day, the work
// growing under the hands of its gang by night, the disaster when nobody stopped it, and the ruin when somebody did.
import { DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, RingGeometry, Sphere, Vector3, type BufferGeometry } from 'three';
import { ACTORS } from '../../../shared/actor-catalog.ts';
import { CASTLE_HALF, WALL_HEIGHT } from '../../../shared/game-constants.ts';
import { sidePoint } from '../../../shared/castle-layout.ts';
import { plotDef, plotSpot, PLOT_RADIUS, type PlotId, type PlotView } from '../../../shared/plots.ts';
import { drawnScale } from '../body-size.ts';
import { bossStage } from '../boss-moves.ts';
import { throwAt } from '../boss-throws.ts';
import type { GameState } from '../game-state.ts';
import { LANE, outline } from '../ground-warnings.ts';
import { egg } from './sculpt.ts';
import { BODY, INK } from './comic-shading.ts';
import { fuse, type Figure } from './figure.ts';
import { disc, flat } from './ground-discs.ts';
import { PLOT_CREW, PLOT_MODELS } from './plot-models.ts';
import { ambushBush, brokenDam, floodCrest, rollingSlab, traceModel, trapKegs, wallWebs, wreckage } from './plot-scenery.ts';
import { streamState, surfaceY } from './terrain.ts';

const MATRIX = new Matrix4();
const GOLD = 0xffcf4a, WATER_BLUE = 0x46b8e0;
/** Facing the castle from each side. */
const TOWARDS = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
/** How wide the flood and the rolling slab are. */
export const FLOOD_WIDTH = 11, SLAB_WIDTH = 5;

const shapes = new Map<string, BufferGeometry>();
function body(key: string, make: () => Figure): Group {
  let geo = shapes.get(key);
  if (!geo) shapes.set(key, geo = fuse(make().parts, 'static'));
  const group = new Group();
  for (const mat of [BODY, INK]) group.add(new Mesh(geo, mat));
  return group;
}

/** A bank of poison fog along the top of the northern wall: one body, drawn once. */
const PUFFS = 26;
function fogBank(): InstancedMesh {
  const mesh = new InstancedMesh(egg(1, 0.62, 0.85, 9, 5), new MeshBasicMaterial({ color: 0x9bd63a, transparent: true, opacity: 0.34, depthWrite: false }), PUFFS);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

/** Everything that belongs to the plot of one side. */
interface Site { key: string; root: Group; trace: Group; rising: Group | null; ruin: Group; kegs: Group; bush: Group; webs: Group | null; rings: Mesh<BufferGeometry, MeshBasicMaterial>[]; fills: Mesh<BufferGeometry, MeshBasicMaterial>[]; stage: PlotView['stage']; next: number }
interface Rush { kind: 'flood' | 'rockfall'; root: Group; x: number; z: number; x2: number; z2: number; age: number; life: number; next: number; wake: Mesh<BufferGeometry, MeshBasicMaterial> | null }

/** The gangs at work right now, so that their arms can swing (see unit-renderer.ts). */
const working: Array<{ crew: string; x: number; z: number }> = [];
/** 0 to 1 through one stroke of work, or -1 for whoever has something else to do. */
export function workBeat(def: string, id: number, x: number, z: number, time: number): number {
  if (!working.length || !PLOT_CREW.has(def)) return -1;
  return working.some(w => w.crew === def && Math.hypot(w.x - x, w.z - z) < 9) ? (time * 0.9 + id * 0.37) % 1 : -1;
}

export class LandPlots {
  readonly root = new Group();
  private sites: (Site | null)[] = [null, null, null, null];
  private rushes: Rush[] = [];
  private pulses: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  private fog = fogBank();
  private thick = 0;
  private pointers: Array<{ mesh: Mesh<BufferGeometry, MeshBasicMaterial>; age: number }> = [];
  private time = 0;
  private dry = 0;
  private taint = 0;

  constructor() {
    this.fog.visible = false;
    this.root.add(this.fog);
  }

  /** The fog rolls in over a few seconds and thins out again once the nest is gone. */
  private roll(dt: number, on: boolean): void {
    this.thick = Math.max(0, Math.min(1, this.thick + (on ? dt : -dt) / 3));
    this.fog.visible = this.thick > 0;
    if (!this.fog.visible) return;
    for (let i = 0; i < PUFFS; i++) {
      const lane = i % 2 ? 1 : -1, t = ((i / PUFFS + this.time * 0.008 * lane + 2) % 1 - 0.5) * 2, size = (2.5 + (i * 7 % 5) * 0.32 + Math.sin(this.time * 0.9 + i * 1.7) * 0.3) * this.thick * Math.min(1, (1 - Math.abs(t)) * 8);
      MATRIX.makeScale(size * 1.25, size, size).setPosition(t * (CASTLE_HALF - 1), WALL_HEIGHT + 0.7 + Math.sin(this.time * 0.7 + i) * 0.35, -CASTLE_HALF + lane * 1.1);
      this.fog.setMatrixAt(i, MATRIX);
    }
    this.fog.instanceMatrix.needsUpdate = true;
  }

  private open(side: number, plot: PlotView, key: string): Site {
    const [x, z] = plotSpot(plot), root = new Group(), id = plot.id, def = id ? plotDef(id) : null;
    root.position.set(x, 0, z);
    const place = (g: Group, u = x, v = z, turn = TOWARDS[side], y = surfaceY(u, v)): Group => { g.position.set(u - x, y, v - z); g.rotation.y = turn; root.add(g); return g; };
    // The dam stands in the water, level with the banks.
    const wet = id === 'flood', trace = place(body(`trace-${id}`, () => traceModel(id)), x, z, wet ? -Math.PI / 2 : TOWARDS[side], wet ? 0 : undefined);
    const ruin = place(wet ? body('ruin-flood', brokenDam) : body('ruin', wreckage), x, z, wet ? -Math.PI / 2 : TOWARDS[side], wet ? 0 : undefined);
    // Down in the gorge nobody would see it, so there it lies on the lip of the cliff.
    if (side === 3) ruin.position.set(0, 7.3, -8.6);
    let rising: Group | null = null;
    if (def?.work) {
      rising = place(body(def.work, PLOT_MODELS[def.work as keyof typeof PLOT_MODELS]));
      rising.userData.size = drawnScale(Object.values(ACTORS).find(a => a?.id === def.work) ?? Object.values(ACTORS)[0]!);
    }
    const [ax, az] = def?.ambush ?? [x, z];
    const kegs = place(body('kegs', trapKegs)), bush = place(body('bush', ambushBush), ax, az);
    const webs = id === 'webs' ? place(body('wall-webs', wallWebs), ...sidePoint(3, 0, 1.1), -Math.PI / 2, 0) : null;
    const rings = [], fills = [];
    for (const [u, v] of [plotSpot(plot)]) {
      const ring = new Mesh(disc(PLOT_RADIUS - 0.36, PLOT_RADIUS), flat(GOLD, 0.85)), fill = new Mesh(disc(0, PLOT_RADIUS - 0.36), flat(GOLD, 0.42));
      for (const [mesh, y] of [[ring, 0.2], [fill, 0.17]] as const) { mesh.position.set(u - x, y, v - z); mesh.renderOrder = 2; mesh.geometry.boundingSphere = new Sphere(new Vector3(), PLOT_RADIUS + 6); root.add(mesh); }
      rings.push(ring); fills.push(fill);
    }
    this.root.add(root);
    return { key, root, trace, rising, ruin, kegs, bush, webs, rings, fills, stage: plot.stage, next: 0 };
  }

  private close(side: number): void {
    const site = this.sites[side];
    if (!site) return;
    this.root.remove(site.root);
    for (const mesh of [...site.rings, ...site.fills]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    this.sites[side] = null;
  }

  update(dt: number, state?: GameState): void {
    this.time += dt;
    const view = state?.view, playing = view?.phase === 'day' || view?.phase === 'night';
    const plots = (playing && (view as { plots?: PlotView[] }).plots) || [];
    working.length = 0;
    let dry = 0, taint = 0, drum = false;
    for (let side = 0; side < 4; side++) {
      const plot = plots.find(p => p.side === side), key = plot ? `${plot.id}` : '';
      if (this.sites[side] && this.sites[side]!.key !== key) this.close(side);
      if (!plot) continue;
      const site = this.sites[side] ??= this.open(side, plot, key);
      if (site.stage !== plot.stage) { this.turn(site, plot); site.stage = plot.stage; }
      this.show(site, plot, view!.phase === 'day');
      if (plot.stage === 'work' && plot.id) { const [x, z] = plotSpot(plot); working.push({ crew: plotDef(plot.id).crew, x, z }); }
      if (plot.id === 'flood') dry = plot.stage === 'trace' ? 0.75 : plot.stage === 'work' ? 0.75 + plot.progress * 0.25 : 0;
      if (plot.id === 'poison') taint = plot.stage === 'trace' ? 0.45 : plot.stage === 'work' ? 0.45 + plot.progress * 0.3 : plot.stage === 'done' ? 1 : 0;
      if (plot.id === 'drum' && plot.stage === 'done') drum = true;
      if (plot.stage === 'done') this.harm(site, plot, state!);
    }
    const ease = (now: number, want: number, pace: number): number => now + Math.max(-dt * pace, Math.min(dt * pace, want - now));
    streamState.dry.value = this.dry = ease(this.dry, dry, 1.1);
    streamState.taint.value = this.taint = ease(this.taint, taint, 0.5);
    this.beat(drum, plots);
    this.roll(dt, plots.some(p => p.id === 'spores' && p.stage === 'done'));
    for (const p of [...this.pointers]) {
      p.age += dt;
      p.mesh.material.opacity = Math.max(0, 0.55 + 0.4 * Math.sin(p.age * 9)) * Math.min(1, (3 - p.age) * 2);
      if (p.age < 3) continue;
      this.root.remove(p.mesh);
      p.mesh.geometry.dispose(); p.mesh.material.dispose();
      this.pointers.splice(this.pointers.indexOf(p), 1);
    }
    this.run(dt);
  }

  private show(site: Site, plot: PlotView, day: boolean): void {
    const { stage } = plot, over = stage === 'foiled' || stage === 'broken';
    // A tower leaves only its stumps behind; a dam or a slab that has let go is gone.
    site.trace.visible = !over && !(stage === 'done' && plotDef(plot.id ?? 'tower').work === null);
    site.ruin.visible = over || (stage === 'done' && plot.id === 'flood');
    site.kegs.visible = plot.trap && (stage === 'trace' || stage === 'work');
    site.bush.visible = plot.ambush >= 0 && stage === 'trace';
    if (site.webs) site.webs.visible = stage === 'done';
    if (site.rising) {
      const k = stage === 'work' ? plot.progress : 0, size = site.rising.userData.size as number, shake = Math.sin(this.time * 24) * 0.012 * size;
      site.rising.visible = k > 0.02;
      site.rising.scale.set(size * (0.8 + 0.2 * k), size * Math.max(0.05, k), size * (0.8 + 0.2 * k));
      site.rising.rotation.z = shake;
    }
    const open = stage === 'trace' && day;
    for (const ring of site.rings) { ring.visible = open; ring.material.opacity = 0.62 + 0.28 * Math.sin(this.time * (plot.hero > 0 ? 11 : 3.2)); }
    for (const fill of site.fills) { fill.visible = open && plot.hero > 0; fill.geometry.setDrawRange(0, Math.round(plot.hero * 48) * 12); }
  }

  /** The moment a plot is stopped, finished or torn down. */
  private turn(site: Site, plot: PlotView): void {
    const { vfx, shake } = bossStage, [x, z] = plotSpot(plot), y = surfaceY(x, z);
    if (!vfx) return;
    if (plot.stage === 'foiled' || plot.stage === 'broken') {
      vfx.play('boulder', x, z, 5);
      vfx.burst(x, y + 1.6, z, 2.6, 0xd09a5a, 40);
      vfx.marks?.face('star', x, y + 3, z, 6, 0x7fc4ff, 0.5);
      for (let i = 0; i < 5; i++) vfx.marks?.face('puff', x + (i - 2) * 1.3, y + 1 + (i % 2), z, 2.2, 0xb8a89a, 1.1, i * 0.07);
      shake(0.5);
    } else if (plot.stage === 'done' && plotDef(plot.id ?? 'tower').work) {
      const tone = plot.id === 'spores' || plot.id === 'poison' ? 0xa8f03a : plot.id === 'webs' ? 0xe6d4ff : 0xff5a2a;
      vfx.burst(x, y + 2, z, 3, tone, 46);
      vfx.marks?.face('star', x, y + 4, z, 9, tone, 0.6);
      vfx.marks?.ground('star', x, y + 0.3, z, 13, tone, 0.8);
      shake(0.9);
    }
    site.next = 0;
  }

  /** What a finished work keeps doing for as long as it stands. */
  private harm(site: Site, plot: PlotView, state: GameState): void {
    const { vfx } = bossStage;
    if (!vfx || this.time < site.next) return;
    const [x, z] = plotSpot(plot), r = Math.random;
    if (plot.id === 'spores') {
      site.next = this.time + 0.2;
      // The fog creeps from the nest to the wall and lies along it.
      const k = r(), t = (r() - 0.5) * 2 * CASTLE_HALF * 0.94, u = x + (t - x) * k, v = z + (-CASTLE_HALF - z) * k;
      vfx.marks?.face('puff', k > 0.72 ? t : u, (k > 0.72 ? WALL_HEIGHT : surfaceY(u, v)) + 1 + r() * 1.2, k > 0.72 ? -CASTLE_HALF + (r() - 0.5) * 2 : v, 2 + r() * 1.8, r() > 0.3 ? 0x9bd63a : 0x7a5ab8, 2.1);
    } else if (plot.id === 'poison') {
      site.next = this.time + 0.2;
      // It rises from whoever has drunk of the water, and from the kettle.
      const ours = [...state.tracks.values()].filter(e => e.cur.owner < 4), sick = r() > 0.25 ? ours[Math.floor(r() * ours.length)] : undefined;
      const u = sick ? sick.x : x + (r() - 0.5) * 3, v = sick ? sick.z : z + (r() - 0.5) * 3, up = sick ? sick.y + 1.6 : surfaceY(u, v) + 1;
      vfx.marks?.face('puff', u, up + r() * 0.6, v, 1 + r() * 0.6, r() > 0.4 ? 0xa8f03a : 0xb46ae8, 1.6);
    } else if (plot.id === 'webs') {
      site.next = this.time + 1.2;
      vfx.marks?.face('puff', x + (r() - 0.5) * 4, surfaceY(x, z) + 1.5, z + (r() - 0.5) * 4, 1.3, 0xe6d4ff, 1);
    }
  }

  /** Rings of noise that roll out from the war drum over the whole field. */
  private beat(on: boolean, plots: PlotView[]): void {
    if (on && !this.pulses.length) for (let i = 0; i < 2; i++) {
      const ring = new Mesh(new RingGeometry(0.965, 1, 56, 3).rotateX(-Math.PI / 2), flat(0xff4a2a, 0.6));
      ring.material.side = DoubleSide;
      ring.frustumCulled = false;
      ring.renderOrder = 2;
      this.root.add(ring);
      this.pulses.push(ring);
    }
    const plot = plots.find(p => p.id === 'drum');
    this.pulses.forEach((ring, i) => {
      ring.visible = on;
      if (!on || !plot) return;
      const k = (this.time / 1.5 + i * 0.5) % 1, [x, z] = plotSpot(plot), size = 2.5 + 30 * k;
      ring.position.set(x, 0.24, z);
      ring.scale.set(size, 1, size);
      ring.material.opacity = 0.75 * (1 - k) ** 1.4;
    });
  }

  /** Rings around houses for three seconds, when the player has to pick one of them. */
  point(spots: ReadonlyArray<{ x: number; z: number }>): void {
    for (const { x, z } of spots) {
      const mesh = new Mesh(disc(4.4, 5), flat(GOLD, 0.9));
      mesh.position.set(x, 0.25, z);
      mesh.renderOrder = 2;
      this.root.add(mesh);
      this.pointers.push({ mesh, age: 0 });
    }
  }

  /** The event 'k': something is on its way and lands after `seconds`. */
  strike(id: PlotId, side: number, x: number, z: number, x2: number, z2: number, seconds: number): void {
    const { vfx, shake } = bossStage;
    if (id === 'battery') {
      const y = surfaceY(x, z) + 2.6, far = Math.hypot(x2 - x, z2 - z) || 1, mx = x + (x2 - x) / far * 3.4, mz = z + (z2 - z) / far * 3.4;
      throwAt(-9, 'rock', { x: mx, y, z: mz }, x2, z2, 0, seconds, 0.85);
      vfx?.burst(mx, y, mz, 2, 0xffb02e, 24);
      vfx?.marks?.face('star', mx, y, mz, 4.6, 0xffd04a, 0.28);
      for (let i = 0; i < 4; i++) vfx?.marks?.face('puff', mx + (x2 - x) / far * i * 0.9, y + i * 0.2, mz + (z2 - z) / far * i * 0.9, 1.8, 0xc8c0c8, 1, i * 0.05);
      shake(0.35);
      setTimeout(() => { bossStage.vfx?.play('boulder', x2, z2, 4.5); bossStage.vfx?.burst(x2, surfaceY(x2, z2) + 2, z2, 2.4, 0x8a8478, 30); bossStage.shake(0.7); }, seconds * 1000);
      return;
    }
    if (id !== 'flood' && id !== 'rockfall') return;
    const root = body(id, id === 'flood' ? floodCrest : rollingSlab);
    root.rotation.y = Math.atan2(x2 - x, z2 - z);
    this.root.add(root);
    let wake: Rush['wake'] = null;
    if (id === 'flood') {
      const lane = outline(LANE, x2 - x, z2 - z, FLOOD_WIDTH * 0.92);
      lane.edge.dispose(); lane.ink.dispose();
      wake = new Mesh(lane.fill, flat(WATER_BLUE, 0.72));
      wake.position.set(x, 0.3, z);
      wake.frustumCulled = false;
      wake.renderOrder = 2;
      this.root.add(wake);
      vfx?.burst(x, 1.5, z, 3.4, 0xd09a5a, 60);
    } else vfx?.burst(x, 4, z, 3, 0xa39586, 40);
    shake(0.8);
    this.rushes.push({ kind: id, root, x, z, x2, z2, age: 0, life: Math.max(0.3, seconds), next: 0, wake });
  }

  private run(dt: number): void {
    const { vfx, shake } = bossStage;
    for (let i = this.rushes.length - 1; i >= 0; i--) {
      const r = this.rushes[i], before = r.age / r.life;
      r.age += dt;
      // Both gather speed on the way.
      const k = Math.min(1, r.age / r.life), run = k ** 1.5, u = r.x + (r.x2 - r.x) * run, v = r.z + (r.z2 - r.z) * run, far = Math.hypot(r.x2 - r.x, r.z2 - r.z);
      if (k < 1) {
        const slab = r.kind === 'rockfall';
        r.root.position.set(u, slab ? surfaceY(u, v) + 2.2 + Math.abs(Math.sin(run * 11)) * 0.7 : Math.max(0, surfaceY(u, v)) + Math.sin(this.time * 9) * 0.18, v);
        if (slab) r.root.children.forEach(m => { m.rotation.x = run * far / 2.3; });
        else r.root.scale.setScalar(0.7 + 0.45 * k);
        if (r.wake) r.wake.geometry.setDrawRange(0, Math.floor(r.wake.geometry.index!.count / 36 * Math.ceil(run * 36)));
        if ((r.next -= dt) < 0) {
          r.next = 0.09;
          vfx?.marks?.face('puff', u + (Math.random() - 0.5) * (slab ? 4 : FLOOD_WIDTH), surfaceY(u, v) + 0.8, v + (Math.random() - 0.5) * 4, 2.2, slab ? 0xc2ad94 : 0xeafcff, 0.7);
          shake(0.14 + 0.35 * k);
        }
        continue;
      }
      if (before < 1) {
        this.root.remove(r.root);
        vfx?.burst(r.x2, 3, r.z2, 4, r.kind === 'flood' ? 0xbff2ff : 0xa39586, 80);
        vfx?.burst(r.x2, WALL_HEIGHT, r.z2, 3, r.kind === 'flood' ? 0x46b8e0 : 0x8a8478, 50);
        vfx?.marks?.face('star', r.x2, 4, r.z2, 13, r.kind === 'flood' ? 0xe0fbff : 0xffd8a0, 0.45);
        if (r.kind === 'rockfall') vfx?.play('groundSlam', r.x2, r.z2, 8);
        shake(1.5);
      }
      // The water runs off over a few seconds.
      const left = 1 - (r.age - r.life) / 6;
      if (r.wake && left > 0) { r.wake.material.opacity = 0.72 * left; continue; }
      if (r.wake) { this.root.remove(r.wake); r.wake.geometry.dispose(); r.wake.material.dispose(); }
      this.rushes.splice(i, 1);
    }
  }
}

/** The one on stage, for the events of the server. */
export const plotStage: { land: LandPlots | null } = { land: null };
