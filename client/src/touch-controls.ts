// Fingers on the field and on the skills. One finger orders the hero, or pulls a squad when it starts on its flag;
// two fingers move and zoom the view. A skill is loosed by a tap, or aimed by pulling away from its button.
import { ACTORS } from '../../shared/actor-catalog.ts';
import type { SkillDef } from '../../shared/actor-types.ts';
import { heroSkill } from '../../shared/hero-kits.ts';
import type { Command } from '../../shared/protocol.ts';
import type { CameraController } from './camera-controller.ts';
import type { GameState } from './game-state.ts';
import type { InputController } from './input-controller.ts';
import { byFinger, TAP_PX, wasHeld } from './touch.ts';
import { kitView, type AimedSkill } from './ui/skill-bar.ts';

/** A dragged thing hangs this far above the finger, in pixels, so the finger does not hide the spot. */
const LIFT = 46;
/** Pulling a skill this far from its button aims it as far as it reaches. */
const FULL_PULL = 110;
/** Two fingers have to travel this far together before the view lets go of the hero. */
const PAN_PX = 16;
const DEFAULT_REACH = 14;

interface Shot { id: number; slot: number; def: SkillDef; reach: number; from: { x: number; z: number; facing: number } }
interface Point { x: number; y: number }

/** Whether a skill is meant for monsters; the others go to where their caster stands. */
const harms = (def: SkillDef): boolean => !!def.flight || !!def.rush || def.ops.some(op => op.op === 'damage' || op.op === 'strikes');

export class TouchControls {
  private fingers = new Map<number, Point>();
  private doing: 'none' | 'press' | 'lead' | 'squad' | 'place' | 'view' = 'none';
  private start: Point = { x: 0, y: 0 };
  private squad = -1;
  private flag = -1;
  private view = { apart: 1, x: 0, y: 0, gone: 0 };
  private skill: { finger: number; at: Point; shot: Shot; aimed: boolean; drawn: boolean } | null = null;

  private dom: HTMLElement;
  private input: InputController;
  private camera: CameraController;
  private state: GameState;
  private send: (cmd: Command) => void;
  private troops: () => AimedSkill[];

  constructor(dom: HTMLElement, input: InputController, camera: CameraController, state: GameState, send: (cmd: Command) => void, troops: () => AimedSkill[]) {
    this.dom = dom;
    this.input = input;
    this.camera = camera;
    this.state = state;
    this.send = send;
    this.troops = troops;
    addEventListener('pointerdown', ev => { if (byFinger(ev)) this.down(ev); }, true);
    addEventListener('pointermove', ev => { if (byFinger(ev)) this.move(ev); });
    addEventListener('pointerup', ev => { if (byFinger(ev)) this.up(ev); });
    addEventListener('pointercancel', ev => { if (byFinger(ev)) this.lost(ev.pointerId); });
    addEventListener('blur', () => { for (const id of [...this.fingers.keys()]) this.lost(id); if (this.skill) this.dropSkill(false); });
  }

  private down(ev: PointerEvent): void {
    const el = ev.target instanceof Element ? ev.target : null, phase = this.state.view?.phase;
    if (!el || (phase !== 'day' && phase !== 'night')) return;
    const button = el.closest<HTMLElement>('#skillbar .aimed[data-act]');
    if (button) { if (!this.skill && this.takeSkill(button, ev)) ev.stopPropagation(); return; }
    if (el !== this.dom && !el.closest('#squad-flags')) return;
    ev.preventDefault();
    ev.stopPropagation();
    this.hold(ev);
    this.fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (this.fingers.size === 2) { this.stop(); this.beginView(); return; }
    if (this.fingers.size > 2) return;
    this.start = { x: ev.clientX, y: ev.clientY };
    this.input.point(ev.clientX, ev.clientY);
    if (this.state.place.type !== 'none') { this.doing = 'place'; this.input.holdHouse(false); return; }
    this.doing = 'press';
    ({ squad: this.squad, flag: this.flag } = this.input.squadByFinger());
  }

  /** The buttons and flags are redrawn under the finger, so its moves are sent to the canvas, which stays. */
  private hold(ev: PointerEvent): void {
    try { this.dom.setPointerCapture(ev.pointerId); } catch { /* the finger is already gone */ }
  }

  private move(ev: PointerEvent): void {
    if (this.skill?.finger === ev.pointerId) { this.aim(ev); return; }
    const f = this.fingers.get(ev.pointerId);
    if (!f) return;
    f.x = ev.clientX;
    f.y = ev.clientY;
    if (this.doing === 'view') { this.moveView(); return; }
    const far = Math.hypot(f.x - this.start.x, f.y - this.start.y);
    if (this.doing === 'press' && far > TAP_PX) {
      if (this.squad >= 0) { this.doing = 'squad'; this.input.grab(this.squad, () => {}, { x: -999, y: -999 }); }
      else { this.doing = 'lead'; this.input.lead(true); }
    }
    const lift = this.doing === 'squad' || (this.doing === 'place' && far > TAP_PX) ? LIFT : 0;
    if (this.doing === 'place' && far > TAP_PX) this.input.holdHouse(false);
    if (this.doing !== 'none') this.input.point(f.x, f.y - lift);
  }

  private up(ev: PointerEvent): void {
    if (this.skill?.finger === ev.pointerId) { this.loose(ev); return; }
    if (!this.fingers.delete(ev.pointerId)) return;
    const doing = this.doing;
    if (doing === 'view') { if (this.fingers.size === 0) this.doing = 'none'; return; }
    this.doing = 'none';
    if (doing === 'press') {
      if (this.flag >= 0) this.state.select(this.flag);
      else this.input.tap();
    } else if (doing === 'squad') this.input.dropSquad();
    else if (doing === 'lead') this.input.lead(false);
    else if (doing === 'place') {
      const { type } = this.state.place;
      if (type === 'build' || type === 'move') this.input.holdHouse(true);
      else this.input.useHand();
    }
    this.input.lift();
  }

  private lost(id: number): void {
    if (this.skill?.finger === id) this.dropSkill(false);
    if (!this.fingers.delete(id)) return;
    this.stop();
    if (this.fingers.size === 0) this.doing = 'none';
  }

  /** Forgets what the first finger was doing. */
  private stop(): void {
    this.input.lead(false);
    this.input.letSquadGo();
    if (this.doing === 'place') this.input.holdHouse(true);
    this.input.lift();
    this.doing = 'none';
  }

  // --- The view ------------------------------------------------------------
  private pair(): { apart: number; x: number; y: number } {
    const [a, b] = [...this.fingers.values()];
    return { apart: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  private beginView(): void {
    this.doing = 'view';
    this.view = { ...this.pair(), gone: 0 };
  }

  private moveView(): void {
    if (this.fingers.size < 2) return;
    const now = this.pair(), was = this.view, dx = now.x - was.x, dy = now.y - was.y, gone = was.gone + Math.hypot(dx, dy);
    if (gone > PAN_PX && this.state.followHero) { this.state.followHero = false; this.camera.follow = null; this.state.notify(); }
    this.camera.pinch(now.apart / was.apart, dx, dy);
    this.view = { ...now, gone };
  }

  // --- Skills --------------------------------------------------------------
  /** Takes a skill that is ready in hand; false leaves the press to the button itself, which says what is missing. */
  private takeSkill(el: HTMLElement, ev: PointerEvent): boolean {
    const n = Number(el.dataset.arg), shot = el.dataset.act === 'hero' ? this.heroShot(n) : this.troopShot(n);
    if (!shot) return false;
    ev.preventDefault();
    this.hold(ev);
    const drawn = shot.id < 0 && !!shot.def.gather;
    this.skill = { finger: ev.pointerId, at: { x: ev.clientX, y: ev.clientY }, shot, aimed: false, drawn };
    if (drawn) {
      this.state.drawing = { slot: shot.slot, since: performance.now() };
      this.input.aimAt = this.nearest(shot);
      this.send({ t: 'gather', slot: shot.slot });
    }
    return true;
  }

  private heroShot(slot: number): Shot | null {
    const { me, tracks } = this.state, hero = me && tracks.get(me.heroId);
    if (!me?.heroAlive || !hero || (me.heroSkills[slot] ?? 0) === 0 || (me.heroCooldowns[slot] ?? 0) > 0) return null;
    const def = heroSkill(me.faction, slot, kitView(me));
    return def && { id: -1, slot, def, reach: def.flight?.length ?? def.rush?.length ?? (def.range || DEFAULT_REACH), from: { x: hero.x, z: hero.z, facing: hero.cur.facing } };
  }

  private troopShot(index: number): Shot | null {
    const s = this.troops()[index], house = s && this.state.view?.buildings.find(b => b.id === s.id);
    if (!s || !house || s.cooldown > 0) return null;
    const men = house.members.map(id => this.state.tracks.get(id)).filter(t => !!t);
    if (men.length === 0) return null;
    const mean = (pick: (t: typeof men[number]) => number): number => men.reduce((sum, t) => sum + pick(t), 0) / men.length;
    return { id: s.id, slot: s.slot, def: s.skill, reach: s.range || DEFAULT_REACH, from: { x: mean(t => t.x), z: mean(t => t.z), facing: men[0].cur.facing } };
  }

  /** The nearest monster in reach; without one straight ahead, or at the caster's own feet for a skill that helps. */
  private nearest(shot: Shot): { x: number; z: number } {
    const { from, def } = shot;
    if (!harms(def)) return { x: from.x, z: from.z };
    let best: { x: number; z: number } | null = null, bestD = shot.reach + def.radius + 2;
    for (const t of this.state.tracks.values()) {
      if (ACTORS[t.cur.def]?.team !== 1) continue;
      const d = Math.hypot(t.x - from.x, t.z - from.z);
      if (d < bestD) { best = { x: t.x, z: t.z }; bestD = d; }
    }
    return best ?? { x: from.x + Math.sin(from.facing) * 8, z: from.z + Math.cos(from.facing) * 8 };
  }

  private aim(ev: PointerEvent): void {
    const s = this.skill!, dx = ev.clientX - s.at.x, dy = ev.clientY - s.at.y, far = Math.hypot(dx, dy);
    if (!s.aimed && far <= TAP_PX) return;
    // The caster may be running, so its place is read again.
    const { shot } = s, now = shot.id < 0 ? this.state.tracks.get(this.state.me?.heroId ?? -1) : undefined;
    if (now) Object.assign(shot.from, { x: now.x, z: now.z });
    if (!s.aimed) {
      s.aimed = true;
      if (!s.drawn) this.state.setPlace({ type: 'cast', id: shot.id, slot: shot.slot, radius: shot.def.radius, range: shot.reach });
    }
    const k = Math.min(1, far / FULL_PULL) * shot.reach / Math.max(1, far);
    this.input.aimAt = { x: shot.from.x + dx * k, z: shot.from.z + dy * k };
  }

  private loose(ev: PointerEvent): void {
    const s = this.skill!, back = s.aimed && Math.hypot(ev.clientX - s.at.x, ev.clientY - s.at.y) <= TAP_PX * 1.6;
    // A drawn skill cannot be put back; the rest is called off by returning to the button, or by only asking what it does.
    this.dropSkill(s.drawn || !(back || (!s.aimed && wasHeld())));
  }

  private dropSkill(cast: boolean): void {
    const { shot, aimed, drawn } = this.skill!, at = aimed && this.input.aimAt ? this.input.aimAt : this.nearest(shot);
    this.skill = null;
    this.input.aimAt = null;
    if (drawn) this.state.drawing = null;
    if (this.state.place.type === 'cast') this.state.setPlace({ type: 'none' });
    if (cast || drawn) this.send({ t: 'cast', id: shot.id, slot: shot.slot, x: Math.max(-200, Math.min(200, at.x)), z: Math.max(-200, Math.min(200, at.z)) });
  }
}
