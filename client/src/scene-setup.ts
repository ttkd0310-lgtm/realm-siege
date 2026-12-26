// Renderer, lighting and the day/night mood shared by the whole scene.
import {
  AmbientLight, Color, DirectionalLight, Fog, HemisphereLight, NeutralToneMapping, Scene, SRGBColorSpace, WebGLRenderer,
} from 'three';
import { Backdrop } from './comic/backdrop.ts';
import { comic, installComicBands, setComicPasses } from './comic/comic-shading.ts';
import { ash, makeGround, makeWilds } from './comic/landscape.ts';
import { LandPlots, plotStage } from './comic/land-plots.ts';
import { LandSides } from './comic/land-sides.ts';
import { makeRivers } from './comic/riverland.ts';
import { LivingWorld } from './comic/living-world.ts';
import type { GameState } from './game-state.ts';
import { NightTorches } from './night-torches.ts';
import { PixelBudget } from './pixel-budget.ts';
import { isTouch } from './touch.ts';

export type Quality = 'low' | 'medium' | 'high';

/** Day is sunlit and open; the night is deep moonlit blue, against which the orange fires, eyes and spells burn. */
const DAY = { sky: new Color(0x9fd0ee), sun: new Color(0xfff0cf), sunPower: 2.92, up: new Color(0xd4e8ff), down: new Color(0x8276a9), hemi: 1.25, fog: new Color(0xb5cfd6), shade: 0.49 };
const NIGHT = { sky: new Color(0x26395f), sun: new Color(0x8dbaff), sunPower: 1.68, up: new Color(0x7da4ff), down: new Color(0x463a6e), hemi: 1.12, fog: new Color(0x415886), shade: 0.55 };

// Three builds its shaders from shared text, so the bands must be in place before any material is used.
installComicBands();

export class SceneSetup {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  private sun = new DirectionalLight(0xffffff, 2);
  private hemi = new HemisphereLight(0xcfe4ff, 0x3a4a2a, 1);
  private fog = new Fog(0x000000, 260, 560);
  private nightAmount = 0;
  private torches = new NightTorches();
  private backdrop = new Backdrop();
  private ground = makeGround(4);
  private rivers = makeRivers();
  private land = new LandSides();
  private plots = plotStage.land = new LandPlots();
  private richBanks = true;
  private outdoors = new LivingWorld();
  private sky = new Color();
  private pixels = new PixelBudget();

  constructor(canvas: HTMLCanvasElement) {
    // The stencil keeps overlapping shadows from darkening the same spot twice.
    this.renderer = new WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
    // Reading shader logs back stalls the page for each shader; ?debug in the address turns the checks on again.
    this.renderer.debug.checkShaderErrors = location.search.includes('debug');
    this.renderer.outputColorSpace = SRGBColorSpace;
    // Neutral keeps flat colours as they were picked; a filmic curve would grey them.
    this.renderer.toneMapping = NeutralToneMapping;
    this.scene.fog = this.fog;
    this.sun.position.set(-60, 120, 70);
    comic.sun.value.copy(this.sun.position).normalize();
    this.scene.add(this.sun, this.hemi, new AmbientLight(0xffffff, 0.18));
    this.scene.add(this.ground, this.rivers.root, this.land.root, this.plots.root, makeWilds(), this.outdoors.root, this.torches.root, this.backdrop.root);
    // Haze starts behind whatever the camera looks at, so the field stays crisp at any zoom.
    this.scene.onBeforeRender = (_r, _s, camera) => {
      const down = Math.max(0.2, camera.matrixWorld.elements[9]), reach = Math.min(260, camera.matrixWorld.elements[13] / down);
      this.outdoors.setDistance(reach);
      this.rivers.detail(this.richBanks && reach < 150);
      this.fog.near = reach + 10;
      this.fog.far = reach + Math.max(90, reach * 1.65);
    };
    this.setQuality('medium');
    this.applyMood(0);
  }

  setQuality(q: Quality): void {
    // On a phone the page is laid out larger than the glass, so one pixel each is already fine.
    const cap = q === 'low' ? 1 : isTouch() ? (q === 'medium' ? 1.2 : 1.6) : q === 'medium' ? 1.5 : 2;
    // High is a choice for sharpness, so it gives up less of it when a battle gets heavy.
    this.renderer.setPixelRatio(this.pixels.reset(Math.min(devicePixelRatio, cap), q === 'high' ? 1 : isTouch() ? 0.68 : 0.85));
    setComicPasses(q !== 'low');
    this.torches.setHalos(q === 'high');
    this.outdoors.setQuality(q);
    this.richBanks = q !== 'low';
    this.backdrop.setRich(q !== 'low');
  }

  resize(w: number, h: number): void {
    this.renderer.setSize(w, h, false);
  }

  /** Eases toward day (0) or night (1). */
  update(dt: number, night: boolean, state?: GameState): void {
    const ratio = this.pixels.frame(performance.now());
    if (ratio !== null) this.renderer.setPixelRatio(ratio);
    const want = night ? 1 : 0;
    this.rivers.update(dt, state);
    this.land.update(dt, state);
    this.plots.update(dt, state);
    this.backdrop.update(dt);
    if (this.nightAmount !== want) {
      const step = dt / 3;
      this.nightAmount = want > this.nightAmount ? Math.min(want, this.nightAmount + step) : Math.max(want, this.nightAmount - step);
      this.applyMood(this.nightAmount);
    }
    this.torches.update(dt, this.nightAmount);
    this.outdoors.update(dt, this.nightAmount, state);
  }

  private applyMood(n: number): void {
    this.sky.copy(DAY.sky).lerp(NIGHT.sky, n);
    this.scene.background = this.sky;
    this.fog.color.copy(DAY.fog).lerp(NIGHT.fog, n);
    this.sun.color.copy(DAY.sun).lerp(NIGHT.sun, n);
    this.sun.intensity = DAY.sunPower + (NIGHT.sunPower - DAY.sunPower) * n;
    this.hemi.color.copy(DAY.up).lerp(NIGHT.up, n);
    this.hemi.groundColor.copy(DAY.down).lerp(NIGHT.down, n);
    this.hemi.intensity = DAY.hemi + (NIGHT.hemi - DAY.hemi) * n;
    ash.value = n;
    comic.moon.value = n;
    comic.relief.value = 0.4 + 0.6 * n;
    this.backdrop.setMood(n, this.fog.color);
    comic.shadowAlpha.value = DAY.shade + (NIGHT.shade - DAY.shade) * n;
  }
}
