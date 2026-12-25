// Mouse and keyboard on the 3D view: placing buildings, picking, hero orders, skill targeting.
import { followTerrain, pickTerrain } from './comic/terrain.ts';
import {
  AdditiveBlending, Box3, Mesh, MeshBasicMaterial, Plane, PlaneGeometry, Raycaster, RingGeometry, Scene, Vector2, Vector3, type Camera,
} from 'three';
import { ACTORS, findActor } from '../../shared/actor-catalog.ts';
import { heroSkill } from '../../shared/hero-kits.ts';
import type { SkillDef } from '../../shared/actor-types.ts';
import { TOWER_SLOTS } from '../../shared/castle-layout.ts';
import { WALL_HEIGHT } from '../../shared/game-constants.ts';
import { rectContains, type Rotation } from '../../shared/placement-rules.ts';
import type { Command } from '../../shared/protocol.ts';
import { controls, heroKeys } from './controls.ts';
import type { GameState } from './game-state.ts';
import { PlacementPreview } from './placement-preview.ts';
import { kitView } from './ui/skill-bar.ts';

const TOWER_PICK_RADIUS = 3.2;
/** How far beside a monster's feet a click still means that monster, on top of its own size. */
const FOE_PICK_SLACK = 1.1;
/** A click this close to a soldier on the screen, in pixels, means that soldier. */
const SOLDIER_PICK_PX = 24;
/** How tall a house is for a click on its walls or roof. */
const HOUSE_HEIGHT = 4.5;
/** While the right button is held the hero keeps following the cursor, this often. */
const FOLLOW_SECONDS = 0.15;
const GREEN = 0x7dff9a, RED = 0xff5a4a, BLUE = 0x6fd0ff;

export interface InputHooks {
  send(cmd: Command): void;
  toggleTech(): void;
  toggleExpedition(): void;
  toggleNotebook(): void;
  toggleHero?(): void;
  /** Closes any open overlay; returns true when something was closed. */
  closeOverlay(): boolean;
  /** Spends a skill point on a hero skill. */
  learn(slot: number): void;
  /** Number keys: a card while the table is open, otherwise an aimed skill. */
  digit(index: number): void;
  toggleCards(): void;
}

export class InputController {
  private state: GameState;
  private camera: Camera;
  private hooks: InputHooks;
  private ray = new Raycaster();
  private ndc = new Vector2(2, 2);
  private ground = new Plane(new Vector3(0, 1, 0), 0);
  private wallTop = new Plane(new Vector3(0, 1, 0), -WALL_HEIGHT);
  private hit = new Vector3();
  private spot = new Vector3();
  private box = new Box3();
  readonly preview: PlacementPreview;
  private screen = { x: 0, y: 0 };
  private aim: Mesh;
  private order: Mesh;
  private orderAge = 9;
  /** Strip on the ground along which a shot or a charge will go. */
  private lane: Mesh;
  private leading = false;
  private leadClock = 0;
  private held = new Set<string>();
  /** Direction last sent to the server. */
  private steer = { x: 0, z: 0 };

  constructor(scene: Scene, dom: HTMLElement, camera: Camera, state: GameState, hooks: InputHooks) {
    this.state = state;
    this.camera = camera;
    this.hooks = hooks;
    this.preview = new PlacementPreview(scene);
    const ring = new RingGeometry(0.93, 1, 48);
    ring.rotateX(-Math.PI / 2);
    this.aim = new Mesh(ring, new MeshBasicMaterial({ color: 0xffd76b, transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false }));
    this.order = new Mesh(ring, new MeshBasicMaterial({ color: 0x7dff9a, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    const strip = new PlaneGeometry(1, 1, 6, 40);
    strip.rotateX(-Math.PI / 2);
    strip.translate(0, 0, 0.5);
    this.lane = new Mesh(strip, new MeshBasicMaterial({ color: 0xffd76b, transparent: true, opacity: 0.3, depthWrite: false }));
    for (const m of [this.aim, this.order, this.lane]) {
      followTerrain(m.material as MeshBasicMaterial);
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
    }

    // A press also refreshes the cursor position: touch screens and pens press without moving first.
    const track = (ev: PointerEvent): void => {
      const r = dom.getBoundingClientRect();
      this.screen = { x: ev.clientX, y: ev.clientY };
      this.ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    };
    dom.addEventListener('pointermove', track);
    dom.addEventListener('pointerleave', () => this.ndc.set(2, 2));
    dom.addEventListener('pointerdown', ev => {
      track(ev);
      if (ev.button === 0) this.leftClick(ev.shiftKey);
      else if (ev.button === 2) this.rightClick(ev.shiftKey);
    });
    addEventListener('pointerup', ev => { if (ev.button === 2) this.leading = false; });
    // The right button belongs to the game, over the panels too; a text field keeps its menu for pasting.
    addEventListener('contextmenu', ev => {
      const el = ev.target;
      if (!(el instanceof HTMLTextAreaElement) && !(el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'number'))) ev.preventDefault();
    });
    addEventListener('keydown', ev => { if (!(ev.target instanceof HTMLInputElement)) this.held.add(ev.code); this.key(ev); });
    addEventListener('keyup', ev => { this.held.delete(ev.code); this.letGo(ev.code); });
    addEventListener('blur', () => { this.held.clear(); this.leading = false; state.drawing = null; });
  }

  private pointOn(plane: Plane): Vector3 | null {
    if (Math.abs(this.ndc.x) > 1 || Math.abs(this.ndc.y) > 1) return null;
    this.ray.setFromCamera(this.ndc, this.camera);
    return plane === this.ground ? pickTerrain(this.ray.ray, this.hit) : this.ray.ray.intersectPlane(plane, this.hit);
  }

  private towerSlotUnderCursor(): number {
    const top = this.pointOn(this.wallTop);
    if (!top) return -1;
    let best = -1, bestD = TOWER_PICK_RADIUS;
    for (const s of TOWER_SLOTS) {
      const d = Math.hypot(s.x - top.x, s.z - top.z);
      if (d < bestD) { best = s.id; bestD = d; }
    }
    return best;
  }

  private leftClick(keepPlacing: boolean): void {
    const { state } = this;
    const view = state.view;
    if (!view || (view.phase !== 'day' && view.phase !== 'night')) return;
    const place = state.place;
    if (place.type === 'tower') {
      const slot = this.towerSlotUnderCursor();
      if (slot >= 0) this.hooks.send({ t: 'tower', slot });
      if (!keepPlacing) state.setPlace({ type: 'none' });
      return;
    }
    const slot = place.type === 'none' ? this.towerSlotUnderCursor() : -1;
    const tower = slot >= 0 ? view.buildings.find(b => b.slot === slot) : undefined;
    if (tower) { state.select(tower.id); return; }
    if (place.type === 'none') {
      const squad = this.squadUnderCursor();
      if (squad >= 0) { state.command(squad); return; }
    }
    const p = this.pointOn(this.ground);
    if (!p) return;
    if (place.type === 'cast') {
      this.hooks.send({ t: 'cast', id: place.id, slot: place.slot, x: p.x, z: p.z });
      state.setPlace({ type: 'none' });
      return;
    }
    if (place.type === 'build' || place.type === 'move') {
      const rect = this.preview.rectAt(state, p);
      // A click on a bad spot keeps the house in hand; the note by the cursor says why.
      if (!rect || this.preview.problemAt(state, rect)) return;
      const spot = { x: rect.x, z: rect.z, rot: state.rot };
      if (place.type === 'move') this.hooks.send({ t: 'move', id: place.id, ...spot });
      else this.hooks.send({ t: 'build', kind: place.kind, unit: place.unit?.id, ...spot });
      if (!keepPlacing || place.type === 'move') state.setPlace({ type: 'none' });
      return;
    }
    const house = view.buildings.find(b => b.slot < 0 && rectContains(b, p.x, p.z));
    if (!house && this.attackAt(p)) return;
    state.commanding = -1;
    state.select(house?.id ?? this.houseUnderCursor());
  }

  /** How far from the cursor an entity stands on the screen, in pixels. */
  private pixelsTo(x: number, y: number, z: number): number {
    const v = this.spot.set(x, y, z).project(this.camera), { innerWidth: w, innerHeight: h } = globalThis;
    return v.z > 1 ? Infinity : Math.hypot((v.x - this.ndc.x) * w, (v.y - this.ndc.y) * h) / 2;
  }

  /** House id of the player's own squad with a soldier under the cursor; a monster closer to it goes first. */
  private squadUnderCursor(): number {
    const { state } = this, owner = new Map<number, number>();
    for (const b of state.squads) for (const id of b.members) owner.set(id, b.id);
    let best = -1, bestD = SOLDIER_PICK_PX;
    for (const [id, t] of state.tracks) {
      const squad = owner.get(id);
      if (squad === undefined && ACTORS[t.cur.def]?.team !== 1) continue;
      const d = this.pixelsTo(t.x, t.y + 1, t.z);
      if (d < bestD) { best = squad ?? -1; bestD = d; }
    }
    return best;
  }

  /** The house whose walls or roof are under the cursor, nearest first. */
  private houseUnderCursor(): number {
    this.ray.setFromCamera(this.ndc, this.camera);
    let best = -1, bestD = Infinity;
    for (const b of this.state.view?.buildings ?? []) {
      if (b.slot >= 0) continue;
      this.box.min.set(b.x - b.w / 2, 0, b.z - b.d / 2);
      this.box.max.set(b.x + b.w / 2, HOUSE_HEIGHT, b.z + b.d / 2);
      const at = this.ray.ray.intersectBox(this.box, this.spot);
      const d = at ? at.distanceTo(this.ray.ray.origin) : Infinity;
      if (d < bestD) { best = b.id; bestD = d; }
    }
    return best;
  }

  /** The monster under the cursor, if any. */
  private foeAt(p: { x: number; z: number }): number {
    let best = -1, bestD = Infinity;
    for (const [id, t] of this.state.tracks) {
      const def = ACTORS[t.cur.def];
      if (!def || def.team !== 1) continue;
      const d = Math.hypot(t.x - p.x, t.z - p.z) - 0.7 * def.scale;
      if (d < FOE_PICK_SLACK && d < bestD) { best = id; bestD = d; }
    }
    return best;
  }

  /** Sends the hero after the monster under the cursor; false when there is none. */
  private attackAt(p: { x: number; z: number }): boolean {
    const foe = this.state.me?.heroAlive ? this.foeAt(p) : -1, t = this.state.tracks.get(foe);
    if (!t) return false;
    this.hooks.send({ t: 'focus', id: foe });
    this.mark(t.x, t.z, RED);
    return true;
  }

  private mark(x: number, z: number, color: number): void {
    (this.order.material as MeshBasicMaterial).color.setHex(color);
    this.order.position.set(x, 0.2, z);
    this.orderAge = 0;
  }

  /** The hero skill in a slot as it stands now, or null while it cannot be cast. */
  private readySkill(slot: number): SkillDef | null {
    const { me } = this.state;
    return me?.heroAlive && (me.heroSkills[slot] ?? 0) > 0 && (me.heroCooldowns[slot] ?? 0) <= 1 ? heroSkill(me.faction, slot, kitView(me)) : null;
  }

  private heroKey(slot: number, learn: boolean): void {
    const { state } = this;
    if (learn) { this.hooks.learn(slot); return; }
    const def = this.readySkill(slot);
    if (state.place.type !== 'none') state.setPlace({ type: 'none' });
    if (def?.gather) {
      if ((state.me!.heroCooldowns[slot] ?? 0) > 0) return;
      state.drawing = { slot, since: performance.now() };
      this.hooks.send({ t: 'gather', slot });
      return;
    }
    // An unlearned skill still goes to the server, which says what is missing.
    if (def || (state.me?.heroSkills[slot] ?? 0) === 0) this.castHero(slot);
  }

  private castHero(slot: number): void {
    const { state } = this, hero = state.me ? state.tracks.get(state.me.heroId) : undefined;
    const at = this.pointOn(this.ground) ?? (hero && { x: hero.x + Math.sin(hero.cur.facing) * 8, z: hero.z + Math.cos(hero.cur.facing) * 8 });
    if (at) this.hooks.send({ t: 'cast', id: -1, slot, x: Math.max(-200, Math.min(200, at.x)), z: Math.max(-200, Math.min(200, at.z)) });
  }

  /** Releasing the key looses a drawn skill. */
  private letGo(code: string): void {
    const { drawing } = this.state;
    if (!drawing || heroKeys()[drawing.slot].code !== code) return;
    this.state.drawing = null;
    this.castHero(drawing.slot);
  }

  private rightClick(more: boolean): void {
    const { state } = this;
    if (state.place.type !== 'none') { state.setPlace({ type: 'none' }); return; }
    const p = this.pointOn(this.ground), squad = state.commanded;
    if (p && squad) {
      this.hooks.send({ t: 'post', id: squad.id, x: Math.max(-200, Math.min(200, p.x)), z: Math.max(-200, Math.min(200, p.z)) });
      this.mark(p.x, p.z, BLUE);
      // One order, then the right button is the hero's again; Shift keeps the squad in hand.
      if (!more) state.command(-1);
      return;
    }
    if (!p || !state.me?.heroAlive || this.attackAt(p)) return;
    this.leading = true;
    this.leadClock = 0;
    this.goTo(p, false);
    this.mark(p.x, p.z, GREEN);
  }

  private goTo(p: { x: number; z: number }, attack: boolean): void {
    this.hooks.send({ t: 'hero', x: Math.max(-200, Math.min(200, p.x)), z: Math.max(-200, Math.min(200, p.z)), attack });
  }

  private key(ev: KeyboardEvent): void {
    if (ev.target instanceof HTMLInputElement || ev.repeat) return;
    const { state } = this;
    const view = state.view;
    if (!view || (view.phase !== 'day' && view.phase !== 'night')) return;
    const slot = heroKeys().findIndex(k => k.code === ev.code), turning = state.place.type === 'build' || state.place.type === 'move';
    if (slot >= 0 && !(ev.code === 'KeyR' && turning) && !ev.ctrlKey && !ev.metaKey) {
      ev.preventDefault();
      this.heroKey(slot, ev.altKey);
      return;
    }
    if (controls() === 'moba' && (ev.code === 'KeyA' || ev.code === 'KeyS') && !ev.ctrlKey) {
      if (ev.code === 'KeyS') { this.leading = false; this.hooks.send({ t: 'halt' }); return; }
      const p = this.pointOn(this.ground);
      if (p && state.me?.heroAlive && !this.attackAt(p)) { this.goTo(p, true); this.mark(p.x, p.z, RED); }
      return;
    }
    switch (ev.code) {
      case 'Escape':
        if (state.place.type !== 'none') state.setPlace({ type: 'none' });
        else if (state.commanding >= 0) state.command(-1);
        else if (!this.hooks.closeOverlay()) state.select(-1);
        break;
      case 'Tab': {
        ev.preventDefault();
        // Hero, first squad, second squad, and round again.
        const ids = [-1, ...state.squads.map(b => b.id)], at = ids.indexOf(state.commanding);
        state.command(ids[(at + 1) % ids.length]);
        break;
      }
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4': case 'Digit5': case 'Digit6':
        this.hooks.digit(Number(ev.code.slice(5)) - 1);
        break;
      case 'KeyC': this.hooks.toggleCards(); break;
      case 'KeyT': this.hooks.toggleTech(); break;
      case 'KeyH': this.hooks.toggleHero?.(); break;
      case 'KeyG': state.followHero = !state.followHero; break;
      case 'ShiftLeft': case 'ShiftRight': this.dash(); break;
      case 'KeyM':
        if (!ev.ctrlKey && !ev.metaKey && !ev.altKey) this.hooks.toggleExpedition();
        break;
      case 'KeyN': this.hooks.toggleNotebook(); break;
      case 'KeyR': state.rot = ((state.rot + 1) % 4) as Rotation; break;
      case 'Space': {
        ev.preventDefault();
        const melee = view.buildings.filter(b => b.owner === state.myId && b.unit && findActor(b.unit)?.cls === 'melee');
        const anyOut = melee.some(b => b.stance === 'sortie');
        this.hooks.send({ t: 'stance', id: -1, stance: anyOut ? 'hold' : 'sortie' });
        break;
      }
      default:
    }
  }

  /** Direction of the held movement keys; nothing while they belong to the camera. The arrows always steer. */
  private direction(): { x: number; z: number } {
    const phase = this.state.view?.phase;
    if (!this.state.followHero || !this.state.me?.heroAlive || (phase !== 'day' && phase !== 'night')) return { x: 0, z: 0 };
    const letters = controls() === 'wasd';
    const down = (a: string, b: string): number => ((letters && this.held.has(a)) || this.held.has(b) ? 1 : 0);
    const x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), z = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp');
    const k = x !== 0 && z !== 0 ? Math.SQRT1_2 : 1;
    return { x: x * k, z: z * k };
  }

  /** Dashes the way the hero is running, or toward the cursor when it stands. */
  private dash(): void {
    const { state } = this;
    // Shift also keeps a house in hand while building, and a squad while giving it orders.
    if (state.place.type !== 'none' || state.commanded || !state.me?.heroAlive) return;
    let d = this.direction();
    const hero = state.tracks.get(state.me.heroId);
    if (d.x === 0 && d.z === 0 && hero && state.cursor) {
      const x = state.cursor.x - hero.x, z = state.cursor.z - hero.z, len = Math.hypot(x, z);
      if (len > 0.5) d = { x: x / len, z: z / len };
    }
    if (d.x !== 0 || d.z !== 0) this.hooks.send({ t: 'dash', x: d.x, z: d.z });
  }

  /** Ring for skills that land somewhere, a lane for shots and charges. */
  private showAim(p: Vector3 | null): void {
    const { state } = this, { place, drawing } = state, hero = state.me ? state.tracks.get(state.me.heroId) : undefined;
    const slot = drawing?.slot ?? (place.type === 'cast' && place.id === -1 ? place.slot : -1);
    const def = slot >= 0 && state.me ? heroSkill(state.me.faction, slot, kitView(state.me)) : null;
    const line = def?.flight ?? def?.rush;
    this.lane.visible = !!line && !!p && !!hero;
    if (line && p && hero) {
      const full = drawing && def?.gather ? Math.min(1, (performance.now() - drawing.since) / 1000 / def.gather.seconds) : 0;
      this.lane.position.set(hero.x, 0.22, hero.z);
      this.lane.rotation.y = Math.atan2(p.x - hero.x, p.z - hero.z);
      this.lane.scale.set(Math.max(1, line.width * 2), 1, line.length);
      (this.lane.material as MeshBasicMaterial).opacity = 0.22 + full * 0.4;
    }
    this.aim.visible = place.type === 'cast' && !!p && !line;
    if (!this.aim.visible || !p || place.type !== 'cast') return;
    this.aim.position.set(p.x, 0.25, p.z);
    this.aim.scale.setScalar(Math.max(1.5, place.radius));
  }

  /** Per-frame: cursor position for the UI and the placement / aiming markers. */
  update(dt: number): void {
    const { state } = this;
    const p = this.pointOn(this.ground);
    state.cursor = p ? { x: p.x, z: p.z } : null;
    const place = state.place;
    this.preview.update(state, p, this.screen.x, this.screen.y);
    this.showAim(p);
    if (this.leading && p && place.type === 'none' && state.me?.heroAlive && (this.leadClock += dt) > FOLLOW_SECONDS) {
      this.leadClock = 0;
      this.goTo(p, false);
    }
    const d = this.direction();
    if (d.x !== this.steer.x || d.z !== this.steer.z) {
      this.steer = d;
      this.hooks.send({ t: 'steer', x: d.x, z: d.z });
    }
    this.orderAge += dt;
    this.order.visible = this.orderAge < 0.5;
    if (this.order.visible) {
      this.order.scale.setScalar(2 - this.orderAge * 3);
      (this.order.material as MeshBasicMaterial).opacity = 1 - this.orderAge * 2;
    }
  }
}
