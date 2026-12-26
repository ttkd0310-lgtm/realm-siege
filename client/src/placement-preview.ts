// What the player sees while holding a house: its footprint on the ground, the
// formation reach, the houses it would team up with, and a note beside the cursor.
import {
  AdditiveBlending, BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, type Scene,
} from 'three';
import { AGES, ageOf } from '../../shared/ages.ts';
import { findActor } from '../../shared/actor-catalog.ts';
import type { ActorDef } from '../../shared/actor-types.ts';
import { INFLUENCE_RADIUS, type BuildingKind } from '../../shared/building-catalog.ts';
import { formationsOf, FORMATION_RADIUS } from '../../shared/formations.ts';
import { neighbourNotes, placed, type PlacedHouse, placeNotes } from '../../shared/house-place.ts';
import { placementProblem, snapRect, type Rect } from '../../shared/placement-rules.ts';
import { techSum } from '../../shared/tech-catalog.ts';
import { HouseFire } from './comic/house-fire.ts';
import { YardFronts } from './comic/yard-fronts.ts';
import type { GameState } from './game-state.ts';
import { isTouch } from './touch.ts';
import { esc, h } from './ui/dom-helpers.ts';

const MAX_PARTNER_MARKS = 8;
const OK_COLOR = 0x7dff9a, BAD_COLOR = 0xff5a5a;

export interface HeldHouse { kind: BuildingKind; unit: ActorDef | null; movingId: number }

/** The house in the player's hand, whether new or being moved. */
export function heldHouse(state: GameState): HeldHouse | null {
  const place = state.place;
  if (place.type === 'build') return { kind: place.kind, unit: place.unit ?? null, movingId: -1 };
  if (place.type !== 'move') return null;
  const b = state.view?.buildings.find(x => x.id === place.id);
  return b ? { kind: b.kind, unit: b.unit ? findActor(b.unit) ?? null : null, movingId: b.id } : null;
}

export class PlacementPreview {
  readonly hint = h('div', { id: 'place-hint', class: 'panel' });
  private root = new Group();
  private box: Mesh;
  private boxMat = new MeshBasicMaterial({ color: OK_COLOR, transparent: true, opacity: 0.45, depthWrite: false });
  private marks: Mesh[] = [];
  /** Inputs the current picture was made from; it is only redone when they change. */
  private key = '';
  private fronts: YardFronts;
  private fire: HouseFire;

  constructor(scene: Scene) {
    this.fronts = new YardFronts(scene);
    this.fire = new HouseFire(scene);
    this.box = new Mesh(new BoxGeometry(1, 2.6, 1), this.boxMat);
    this.box.position.y = 1.3;
    const ring = new Mesh(
      new RingGeometry(FORMATION_RADIUS - 0.18, FORMATION_RADIUS, 72),
      new MeshBasicMaterial({ color: 0xffd76b, transparent: true, opacity: 0.8, depthWrite: false, side: DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.16;
    this.root.add(this.box, ring);
    this.root.visible = false;
    scene.add(this.root);
    const markMat = new MeshBasicMaterial({ color: 0xffd76b, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false });
    for (let i = 0; i < MAX_PARTNER_MARKS; i++) {
      const m = new Mesh(new PlaneGeometry(1, 1), markMat);
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.14;
      m.visible = false;
      this.marks.push(m);
      scene.add(m);
    }
    this.hint.hidden = true;
  }

  /** Where the held house would land, or null when nothing is held or the cursor is off the map. */
  rectAt(state: GameState, p: { x: number; z: number } | null): Rect | null {
    const held = heldHouse(state);
    return held && p ? snapRect(held.kind, held.unit, p.x, p.z, state.rot) : null;
  }

  problemAt(state: GameState, rect: Rect): string | null {
    const movingId = heldHouse(state)?.movingId;
    return placementProblem(rect, (state.view?.buildings ?? []).filter(b => b.slot < 0 && b.id !== movingId), AGES[ageOf(state.view?.night ?? 1)].yard);
  }

  update(state: GameState, p: { x: number; z: number } | null, screenX: number, screenY: number): void {
    const held = heldHouse(state);
    const rect = this.rectAt(state, p);
    this.root.visible = !!rect;
    this.hint.hidden = !rect;
    this.fire.update(state.view, rect && !this.problemAt(state, rect) ? rect : null, held?.movingId ?? -1, performance.now() / 1000);
    if (!held || !rect || !state.view) {
      this.key = '';
      for (const m of this.marks) m.visible = false;
      this.fronts.hide();
      return;
    }
    const layout = state.view.buildings.map(b => `${b.id}:${b.x}:${b.z}`).join();
    const key = `${held.kind}|${held.unit?.id}|${held.movingId}|${rect.x}|${rect.z}|${rect.w}|${layout}|${state.view.attackSides}`;
    if (key !== this.key) this.redraw(state, held, rect, key);
    // Set after the words, for the note is as tall as they make it. Near the bottom it goes above the cursor.
    const { offsetWidth: w, offsetHeight: h } = this.hint, below = screenY + 18;
    this.hint.style.left = `${Math.min(innerWidth - w - 8, screenX + 22)}px`;
    this.hint.style.top = `${below + h > innerHeight - 8 ? Math.max(8, screenY - h - 18) : below}px`;
  }

  private redraw(state: GameState, held: HeldHouse, rect: Rect, key: string): void {
    this.key = key;
    this.root.position.set(rect.x, 0, rect.z);
    this.box.scale.set(rect.w - 0.2, 1, rect.d - 0.2);
    // Only troops fight for a side, so a support house divides nothing.
    if (held.unit) this.fronts.show(rect.x, rect.z, state.view!.attackSides); else this.fronts.hide();
    const problem = this.problemAt(state, rect);
    this.boxMat.color.setHex(problem ? BAD_COLOR : OK_COLOR);
    this.describe(state, held, rect, problem);
  }

  /** Says what the house gains and risks on this spot, and what it does to its neighbours. */
  private describe(state: GameState, held: HeldHouse, rect: Rect, problem: string | null): void {
    const yard = state.view!.buildings.filter(b => b.slot < 0), views = yard.filter(b => b.owner === state.myId), own = views.map(placed);
    const mine: PlacedHouse = { id: held.movingId, kind: held.kind, unit: held.unit, ...rect };
    const partners = new Set(formationsOf(mine, own).flatMap(f => f.partners));
    const reach = INFLUENCE_RADIUS + techSum(state.me?.tech ?? [], 'influence');
    const lines = problem ? [] : [...placeNotes(mine, own, yard.map(placed), state.view!.attackSides, reach), ...neighbourNotes(mine, own)]
      .map(n => `<div class="${n.tone === 'plain' ? 'dim' : n.tone}">${n.tone === 'good' ? '＋ ' : n.tone === 'bad' ? '－ ' : ''}${esc(n.text)}</div>`);
    this.marks.forEach((m, i) => {
      const b = views.find(v => v.id === [...partners][i]);
      m.visible = !!b && !problem;
      if (b) { m.position.x = b.x; m.position.z = b.z; m.scale.set(b.w + 0.6, b.d + 0.6, 1); }
    });
    if (held.unit && !state.view!.forecast.scouted) {
      lines.splice(1, 0, '<div class="unknown">Dò bầy quái ở bảng Đêm tới để thấy vùng bị đánh.</div>');
    }
    this.hint.innerHTML = (problem ? `<div class="bad">${esc(problem)}</div>` : lines.slice(0, 7).join(''))
      + (isTouch() ? '' : '<div class="dim">R: xoay nhà · Chuột phải: thôi</div>');
  }
}
