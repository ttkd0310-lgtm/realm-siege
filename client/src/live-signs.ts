// Shows on the field that a choice of the player is at work: a small label where the blow landed, while the
// flag of the squad behind it beats once; and a wave of light round a squad that has just grown stronger.
// The server picks what is worth a word and sends at most one every two seconds.
import { Color, MeshBasicMaterial, Quaternion, RingGeometry, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { GlowBatch } from './comic/glow-batch.ts';
import { surfaceY } from './comic/terrain.ts';
import type { GameState } from './game-state.ts';
import { esc, h } from './ui/dom-helpers.ts';
import { signText, type SignEvent } from './ui/live-sign-text.ts';

const LIFE = 1.7, LABELS = 3, WAVE_SECONDS = 1, MAX_RINGS = 60, TALL = 2.6;
const GOLD = new Color(0xffcf4a);

interface Label { el: HTMLElement; x: number; y: number; z: number; age: number }

export class LiveSigns {
  readonly root = h('div', { id: 'live-signs' });
  /** Makes the flag of a squad beat; -1 is the hero, who has none. */
  onSquad: (id: number, good: boolean) => void = () => {};
  /** While this holds the waves wait: the card table hides the field and stops the match. */
  covered: () => boolean = () => false;
  private labels: Label[] = [];
  private grown = new Set<number>();
  private waves: Array<{ squad: number; age: number }> = [];
  private rings: GlowBatch;
  private at = new Vector3();
  private turn = new Quaternion();
  private size = new Vector3();
  private state: GameState;

  constructor(scene: Scene, state: GameState) {
    this.state = state;
    this.rings = new GlowBatch(scene, new RingGeometry(0.72, 1, 28).rotateX(-Math.PI / 2), new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false }), MAX_RINGS, {}, 7);
    for (let i = 0; i < LABELS; i++) {
      const el = h('div', { hidden: true });
      this.root.append(el);
      this.labels.push({ el, x: 0, y: 0, z: 0, age: LIFE });
    }
  }

  show(ev: SignEvent): void {
    const { me, view, myId } = this.state;
    if (ev[1] !== myId || !me || !view) return;
    const { pic, name, worth, good } = signText(ev, me, view.buildings);
    if (!name) return;
    const [, , squad, , , , , x, z] = ev, l = this.labels.reduce((a, o) => (o.age > a.age ? o : a));
    Object.assign(l, { x, z, y: surfaceY(x, z) + TALL, age: 0 });
    l.el.className = good ? '' : 'bad';
    l.el.innerHTML = `${pic}<span><b>${esc(name)}</b>${esc(worth)}</span>`;
    this.onSquad(squad, good);
  }

  gain(owner: number, squad: number): void {
    if (owner === this.state.myId) this.grown.add(squad);
  }

  private bodies(squad: number): number[] {
    if (squad < 0) return [this.state.me?.heroId ?? -1];
    return this.state.view?.buildings.find(b => b.id === squad)?.members ?? [];
  }

  update(dt: number, camera: PerspectiveCamera): void {
    const phase = this.state.view?.phase, playing = phase === 'day' || phase === 'night';
    if (!playing) { this.grown.clear(); this.waves = []; }
    for (const l of this.labels) {
      if (l.age >= LIFE) continue;
      l.age += dt;
      const p = this.at.set(l.x, l.y, l.z).project(camera), k = l.age / LIFE;
      l.el.hidden = !playing || k >= 1 || p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1;
      if (l.el.hidden) continue;
      const pop = Math.min(1, l.age / 0.15);
      l.el.style.transform = `translate(${((p.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((0.5 - p.y * 0.5) * innerHeight - 34 * k).toFixed(1)}px) translate(-50%, -100%) scale(${(0.6 + 0.4 * pop).toFixed(2)})`;
      l.el.style.opacity = Math.min(1, (1 - k) * 4).toFixed(2);
    }
    if (this.grown.size > 0 && !this.covered()) {
      for (const squad of this.grown) { this.waves.push({ squad, age: 0 }); this.onSquad(squad, true); }
      this.grown.clear();
    }
    this.rings.begin();
    for (const w of this.waves) {
      w.age += dt;
      const k = Math.min(1, w.age / WAVE_SECONDS);
      for (const id of this.bodies(w.squad)) {
        const t = this.state.tracks.get(id);
        if (t && k < 1) this.rings.add(this.at.set(t.x, t.y + 0.15 + k * 1.6, t.z), this.turn, this.size.setScalar(0.5 + k * 1.1), GOLD, 1.2 * (1 - k * 0.5));
      }
    }
    this.rings.end();
    this.waves = this.waves.filter(w => w.age < WAVE_SECONDS);
  }
}
