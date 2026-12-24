// What the player sees while holding a house: its footprint on the ground, the
// formation reach, the houses it would team up with, and a note beside the cursor.
import {
  AdditiveBlending, BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, type Scene,
} from 'three';
import { AGES, ageOf } from '../../shared/ages.ts';
import { findActor } from '../../shared/actor-catalog.ts';
import type { ActorDef } from '../../shared/actor-types.ts';
import { supportDef, type BuildingKind } from '../../shared/building-catalog.ts';
import { formationDef, formationsOf, FORMATION_RADIUS, type FormationId, type House } from '../../shared/formations.ts';
import { placementProblem, snapRect, type Rect } from '../../shared/placement-rules.ts';
import type { BuildingView } from '../../shared/protocol.ts';
import type { GameState } from './game-state.ts';
import { esc, h } from './ui/dom-helpers.ts';

const MAX_PARTNER_MARKS = 8;
const OK_COLOR = 0x7dff9a, BAD_COLOR = 0xff5a5a;

const toHouse = (b: BuildingView): House => ({ id: b.id, kind: b.kind, unit: b.unit ? findActor(b.unit) ?? null : null, x: b.x, z: b.z });
const nameOf = (house: House): string => house.unit?.name ?? supportDef(house.kind)?.name ?? house.kind;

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

  constructor(scene: Scene) {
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
    if (!held || !rect || !state.view) {
      this.key = '';
      for (const m of this.marks) m.visible = false;
      return;
    }
    this.hint.style.left = `${Math.min(innerWidth - 290, screenX + 22)}px`;
    this.hint.style.top = `${Math.min(innerHeight - 150, screenY + 18)}px`;
    const layout = state.view.buildings.map(b => `${b.id}:${b.x}:${b.z}`).join();
    const key = `${held.kind}|${held.unit?.id}|${held.movingId}|${rect.x}|${rect.z}|${rect.w}|${layout}`;
    if (key === this.key) return;
    this.key = key;
    this.root.position.set(rect.x, 0, rect.z);
    this.box.scale.set(rect.w - 0.2, 1, rect.d - 0.2);
    const problem = this.problemAt(state, rect);
    this.boxMat.color.setHex(problem ? BAD_COLOR : OK_COLOR);
    this.describe(state, held, rect, problem);
  }

  /** Lists formations this spot would complete and those it would break for other houses. */
  private describe(state: GameState, held: HeldHouse, rect: Rect, problem: string | null): void {
    const views = state.view!.buildings.filter(b => b.slot < 0 && b.owner === state.myId);
    const before = views.map(toHouse);
    const mine: House = { id: held.movingId, kind: held.kind, unit: held.unit, x: rect.x, z: rect.z };
    const after = [...before.filter(b => b.id !== held.movingId), mine];
    const gains = formationsOf(mine, after);
    const partners = new Set(gains.flatMap(f => f.partners));
    const lines = gains.map(f => `<div class="good">＋ ${formationDef(f.id).name}: ${formationDef(f.id).effect}</div>`);
    if (!problem) {
      for (const b of after) {
        if (b.id === held.movingId) continue;
        const had = formationsOf(b, before).map(f => f.id), has = formationsOf(b, after).map(f => f.id);
        const note = (ids: FormationId[], cls: string, sign: string) => {
          for (const id of ids) lines.push(`<div class="${cls}">${sign} ${esc(nameOf(b))}: ${formationDef(id).name}</div>`);
        };
        note(has.filter(id => !had.includes(id)), 'good', '＋');
        note(had.filter(id => !has.includes(id)), 'bad', '－');
      }
    }
    this.marks.forEach((m, i) => {
      const b = views.find(v => v.id === [...partners][i]);
      m.visible = !!b && !problem;
      if (b) { m.position.x = b.x; m.position.z = b.z; m.scale.set(b.w + 0.6, b.d + 0.6, 1); }
    });
    this.hint.innerHTML = (problem ? `<div class="bad">${esc(problem)}</div>` : lines.slice(0, 6).join(''))
      + '<div class="dim">R: xoay nhà · Chuột phải: thôi</div>';
  }
}
