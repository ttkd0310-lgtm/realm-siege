// The lair and the singing stones outside the castle, with signs at the edge of the screen
// that lead the player to them by day.
import { Mesh, MeshBasicMaterial, RingGeometry, type Group, type PerspectiveCamera, type Scene, Vector3 } from 'three';
import { actorById } from '../../shared/actor-catalog.ts';
import { REGIONS, SITES, unavailable, unprepared, VISIT_RADIUS, type VisitView } from '../../shared/expeditions.ts';
import type { MatchView } from '../../shared/protocol.ts';
import { FOIL_SECONDS, plotDef, plotSpot } from '../../shared/plots.ts';
import { TERRAIN } from '../../shared/terrain-sides.ts';
import { surfaceY } from './comic/terrain.ts';
import { makeLair, makeSongStone } from './comic/wild-models.ts';
import { h, setHtml } from './ui/dom-helpers.ts';
import { icon } from './ui/icon-set.ts';
import { plotIcon, plotName, plotWord } from './ui/plot-bar.ts';

/** Room kept for the panels around the free middle of the screen, in pixels. */
const MARGIN = { left: 350, top: 125, right: 115, bottom: 290 };

const spot = new Vector3();
/** Where at the edge of the free middle of the screen a sign for a place belongs; null while the place is in sight. */
export function edgeSpot(x: number, z: number, camera: PerspectiveCamera, margin = MARGIN): { x: number; y: number } | null {
  const p = spot.set(x, 5, z).project(camera);
  // Behind the camera the projection is mirrored.
  const flip = p.z > 1 ? -1 : 1;
  const midX = (margin.left + innerWidth - margin.right) / 2, midY = (margin.top + innerHeight - margin.bottom) / 2;
  const halfX = Math.max(40, innerWidth - margin.right - midX), halfY = Math.max(40, innerHeight - margin.bottom - midY);
  const dx = ((p.x * flip + 1) / 2) * innerWidth - midX, dy = ((1 - p.y * flip) / 2) * innerHeight - midY;
  const over = Math.max(Math.abs(dx) / halfX, Math.abs(dy) / halfY, 0.01);
  return flip < 0 || over > 1 ? { x: Math.round(midX + dx / over), y: Math.round(midY + dy / over) } : null;
}

export class WildSites {
  /** Signs drawn over the scene, below the panels. */
  readonly signs = h('div', { id: 'wild-signs' });
  private scene: Scene;
  private lair: ReturnType<typeof makeLair> | null = null;
  private stones: Group[] = [];
  private pool: HTMLElement[] = [];
  private circles: Mesh<RingGeometry, MeshBasicMaterial>[] = [];
  private labels: HTMLElement[] = [];
  /** What the horde is up to on the land, over the spot where it is done. */
  private lands = TERRAIN.map(() => h('div', { class: 'panel site-label land-label', hidden: true }));

  constructor(scene: Scene) {
    this.scene = scene;
    const ring = new RingGeometry(VISIT_RADIUS - 0.33, VISIT_RADIUS, 64).rotateX(-Math.PI / 2);
    SITES.forEach((s, i) => {
      const [x, z] = REGIONS[i];
      const circle = new Mesh(ring, new MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0.72, depthWrite: false }));
      circle.position.set(x, 0.2, z);
      circle.visible = false;
      scene.add(circle);
      this.circles.push(circle);
      const label = h('div', { class: 'panel site-label', hidden: true });
      this.signs.append(label);
      this.labels.push(label);
    });
    this.signs.append(...this.lands);
    this.signs.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden';
  }

  update(view: MatchView | null, camera: PerspectiveCamera, hero: { x: number; z: number } | null, time: number, visit?: VisitView): void {
    const playing = !!view && (view.phase === 'day' || view.phase === 'night');
    SITES.forEach((s, i) => {
      const circle = this.circles[i], label = this.labels[i];
      const available = !!visit && view?.phase === 'day' && !unavailable(s.id, visit, unprepared(view));
      const aimed = visit?.destination === s.id;
      circle.visible = available;
      label.hidden = true;
      if (!available) return;
      circle.material.opacity = aimed ? 0.8 + 0.2 * Math.sin(time * 5) : 0.45;
      const [x, z] = REGIONS[i], at = spot.set(x, 4, z - VISIT_RADIUS).project(camera);
      if (at.z > 1 || Math.abs(at.x) > 0.87 || at.y > 0.75 || at.y < -0.48) return;
      label.hidden = false;
      label.style.transform = `translate(${(at.x + 1) * 50}vw, ${(1 - at.y) * 50}vh) translate(-50%,-50%)`;
      setHtml(label, `${icon(s.icon)}${s.name}${aimed && visit.progress ? ' · ' + visit.progress + '%' : ''}`);
    });
    TERRAIN.forEach((t, i) => {
      const label = this.lands[i], plot = playing ? view.plots.find(p => p.side === t.side) : undefined;
      label.hidden = true;
      // Nothing to say once it is over; a tower on its way speaks for itself.
      if (!plot || plot.stage === 'foiled' || plot.stage === 'broken' || plot.stage === 'done' && (plot.id === 'tower' || !plotDef(plot.id!).work)) return;
      const [x, z] = plotSpot(plot), near = !!hero && Math.hypot(hero.x - x, hero.z - z) < 15, day = plot.stage === 'trace' && view!.phase === 'day';
      const at = spot.set(x, surfaceY(x, z) + 4.5, z).project(camera);
      if (at.z > 1 || Math.abs(at.x) > 0.87 || at.y > 0.75 || at.y < -0.48) return;
      label.hidden = false;
      label.style.transform = `translate(${(at.x + 1) * 50}vw, ${(1 - at.y) * 50}vh) translate(-50%,-50%)`;
      const share = Math.round((day ? plot.hero : plot.progress) * 100), spent = !!visit && (visit.site !== null || visit.plot !== null);
      const note = !day ? plotWord(plot) : !near ? '' : spent ? 'Hôm nay tướng đã đi một chuyến rồi.' : `Đứng yên ${FOIL_SECONDS} giây để phá tận gốc. Mất chuyến đi hôm nay.`;
      setHtml(label, `${plotIcon(plot)}<span><b>${plotName(plot)}</b>${share ? ` · ${share}%` : ''}${note ? `<small>${note}</small>` : ''}</span>${share ? `<i style="width:${share}%"></i>` : ''}`);
    });
    const lair = playing ? view.lair : null, stones = playing ? view.stones : [];
    if (lair && !this.lair) this.scene.add((this.lair = makeLair()).root);
    if (this.lair) {
      this.lair.root.visible = !!lair;
      if (lair) {
        // The mouth looks towards the castle; its lord stands in front of it.
        const d = Math.hypot(lair.x, lair.z) || 1;
        this.lair.root.position.set(lair.x + (lair.x / d) * 7, 0, lair.z + (lair.z / d) * 7);
        this.lair.root.rotation.y = Math.atan2(-lair.x, -lair.z);
        this.lair.setCleared(lair.cleared);
      }
    }
    while (this.stones.length < stones.length) {
      const stone = makeSongStone();
      this.stones.push(stone);
      this.scene.add(stone);
    }
    this.stones.forEach((s, i) => {
      s.visible = i < stones.length;
      if (s.visible) s.position.set(stones[i][0], Math.sin(time * 2 + i) * 0.12, stones[i][1]);
    });
    const signs: Array<[x: number, z: number, art: string, name: string]> = [];
    if (playing && view.phase === 'day') {
      if (lair && !lair.cleared) signs.push([lair.x, lair.z, 'skull', actorById(lair.unit).name]);
      for (const [x, z] of stones) signs.push([x, z, 'element-life', 'Đá hát']);
    }
    signs.forEach((s, i) => this.sign(i, s, camera, hero));
    for (let i = signs.length; i < this.pool.length; i++) this.pool[i].hidden = true;
  }

  private sign(i: number, [x, z, art, name]: [number, number, string, string], camera: PerspectiveCamera, hero: { x: number; z: number } | null): void {
    let el = this.pool[i];
    if (!el) {
      el = this.pool[i] = h('div', { class: 'panel wild-sign' });
      el.style.cssText = 'position:absolute;left:0;top:0;padding:3px 9px;display:flex;gap:6px;align-items:center;font-size:12.5px;white-space:nowrap';
      this.signs.append(el);
    }
    const at = edgeSpot(x, z, camera);
    el.hidden = !at;
    el.style.display = at ? 'flex' : 'none';
    if (!at) return;
    // Leave the top-right travel controls and the return button clear.
    if (at.x > innerWidth - 355 && at.y < 212) at.y = 212;
    el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`;
    const metres = hero ? ` · ${Math.round(Math.hypot(x - hero.x, z - hero.z))} m` : '';
    setHtml(el, `${icon(art)}<span><b>${name}</b>${metres}</span>`);
  }
}
