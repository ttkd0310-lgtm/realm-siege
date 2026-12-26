// Shows the tutorial: one step at a time where the advice usually stands, with a ring around the button it talks about.
// The steps themselves, and when each one is over, live in shared/tutorial-steps.ts.
import { findActor, standsOnWall } from '../../../shared/actor-catalog.ts';
import type { ActorDef } from '../../../shared/actor-types.ts';
import type { Command, MatchView, PlayerView } from '../../../shared/protocol.ts';
import { provenSteps, TUTORIAL, tutorialStep, type Practice, type TutorialStep } from '../../../shared/tutorial-steps.ts';
import { controls, heroKeys } from '../controls.ts';
import { isTouch } from '../touch.ts';
import { esc, h, onAction, setHtml } from './dom-helpers.ts';

const KEY = 'realm-siege-tutorial';
/** Finding the button to point at makes the browser measure the page, so it is not done every frame. */
const LOOK_EVERY_MS = 150;
const PRAISE_MS = 1100;

/** These steps ask for one kind of squad, so only the cards of that kind may be pointed at. */
const FITS: Partial<Record<string, (def: ActorDef) => boolean>> = { melee: def => def.cls === 'melee', wall: standsOnWall };
/** While one of these is open it does the talking, and a ring around a button behind it would only confuse. */
const PANELS = ['#tech', '#card-table', '#notebook', '#hero-sheet'].map(p => `#ui ${p}:not([hidden])`).join();
/** Where to point once the panel behind the first button is open. */
const INSIDE: Partial<Record<string, string[]>> = { tech: ['#tech .primary[data-act="learn"]'] };

/** The lesson a command proves, if any. */
export function lessonOf(cmd: Command): Practice | null {
  if (cmd.t === 'steer') return cmd.x !== 0 || cmd.z !== 0 ? 'move' : null;
  if (cmd.t === 'plot' && cmd.how === 'pull') return 'pull';
  if (cmd.t === 'hero') return cmd.attack ? 'fight' : 'move';
  if (cmd.t === 'focus') return 'fight';
  if (cmd.t === 'wrath') return 'wrath';
  if (cmd.t === 'post') return 'post';
  if (cmd.t === 'horn') return cmd.on ? 'horn' : null;
  return cmd.t === 'cast' && cmd.id === -1 ? 'skill' : null;
}

/** The keys behind a lesson, which depend on how the player steers. */
function keysFor(practice: Practice, me: PlayerView): string {
  // Without keys the step itself says what to do with the fingers.
  if (isTouch()) return practice === 'skill' ? 'Kéo ngược về ô chiêu rồi thả để <b>hủy</b>' : '';
  if (practice === 'wrath') return '<b>B</b> hai lần để đánh mặt đang sáng · <b>Esc</b> để hủy';
  if (practice === 'post') return 'Giữ <b>chuột trái</b> vào lính hoặc cờ tròn, kéo đi rồi thả';
  if (practice === 'horn') return 'Phím <b>Space</b>, bấm lần nữa để thu quân';
  if (practice === 'pull') return 'Bấm <b>Giật bẫy</b> trong bảng Âm mưu đêm nay';
  if (practice === 'move') return controls() === 'moba' ? '<b>Chuột phải</b> xuống đất' : 'Phím <b>W A S D</b>';
  return practice === 'fight' ? 'Chuột <b>trái</b> hay <b>phải</b> đều được' : `Phím <b>${esc(heroKeys()[Math.max(0, me.heroSkills.findIndex(r => r > 0))].label)}</b>, chiêu bay về phía con trỏ`;
}

let scrolledFor = '';
/** Brings a button further down the house panel into view, once, so that the player can still scroll away from it. */
function revealInHouse(step: TutorialStep): void {
  const el = step.target.map(s => document.querySelector<HTMLElement>(s)).find(e => e?.closest('#selection:not([hidden])'));
  const now = el ? step.id : '';
  if (el && scrolledFor !== now) el.scrollIntoView({ block: 'center' });
  scrolledFor = now;
}

/** The first of these buttons the player can really see and press: not hidden, and not under an open panel. */
function visibleTarget(step: TutorialStep): DOMRect | null {
  const fits = FITS[step.id];
  const inside = INSIDE[step.id] ?? [];
  for (const s of document.querySelector(PANELS) ? inside : step.target) {
    for (const el of document.querySelectorAll<HTMLElement>(s)) {
      const def = el.dataset.act === 'unit' ? findActor(el.dataset.arg ?? '') : undefined;
      if (def && fits && !fits(def)) continue;
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      if (top && (el.contains(top) || top.contains(el) || top.id === 'scene')) return box;
    }
  }
  return null;
}

export class HeroCoach {
  readonly root = h('div', { id: 'coach', class: 'panel', hidden: true });
  private ring = h('div', { id: 'coach-ring', hidden: true });
  private seen = new Set<string>();
  private off = false;
  private step: TutorialStep | null = null;
  private praise = { title: '', until: 0 };
  private nextLook = 0;

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { seen?: string[]; off?: boolean };
      this.seen = new Set(saved.seen);
      this.off = saved.off === true;
    } catch { /* A broken note only means the tutorial starts over. */ }
    onAction(this.root, act => {
      if (act === 'ok' && this.step) this.finish(this.step.id);
      else if (act === 'skip') { this.off = true; this.save(); }
      this.nextLook = 0;
    });
  }

  private save(): void {
    localStorage.setItem(KEY, JSON.stringify({ seen: [...this.seen], off: this.off }));
  }

  private finish(id: string): void {
    if (this.seen.has(id)) return;
    this.seen.add(id);
    this.save();
  }

  /** Shows the tutorial again from the first step that still applies. */
  restart(): void {
    this.seen.clear();
    this.off = false;
    this.save();
    this.nextLook = 0;
  }

  watch(cmd: Command): void {
    const lesson = lessonOf(cmd), step = lesson && TUTORIAL.find(s => s.practice === lesson);
    if (step) this.finish(step.id);
  }

  update(view: MatchView | null, playerId: number): void {
    const now = performance.now();
    if (now < this.nextLook) return;
    this.nextLook = now + LOOK_EVERY_MS;
    if (!this.ring.isConnected) this.root.closest('#ui')?.append(this.ring);
    const me = view?.players[playerId], step = view && !this.off ? tutorialStep(view, playerId, this.seen) : null;
    const over = (s: TutorialStep): boolean => this.seen.has(s.id) || (!!view && !!me && !!s.done?.(view, me));
    // A step that was really finished gets a moment of praise, so the player sees that the press counted.
    if (this.step && this.step !== step && !this.off && this.step.id !== 'goal' && over(this.step)) this.praise = { title: this.step.title, until: now + PRAISE_MS };
    if (view && !this.off) for (const id of provenSteps(view, playerId)) this.finish(id);
    this.step = step;
    const praised = !this.off && !!me && now < this.praise.until;
    this.root.hidden = !praised && !step;
    this.root.classList.toggle('praised', praised);
    if (step && !praised) revealInHouse(step);
    const box = step && !praised ? visibleTarget(step) : null;
    this.ring.hidden = !box;
    // A flag is small and moves, so there the ring keeps close to it.
    const room = box && box.width < 40 ? 3 : 7;
    this.ring.classList.toggle('tight', room < 7);
    if (box) this.ring.style.cssText = `left:${box.x - room}px;top:${box.y - room}px;width:${box.width + room * 2}px;height:${box.height + room * 2}px`;
    if (praised) setHtml(this.root, `<h4>✓ ${esc(this.praise.title)}</h4><p>Xong!</p>`);
    else if (step) {
      const keys = step.practice ? keysFor(step.practice, me!) : '';
      setHtml(this.root, `<small>Hướng dẫn · ${TUTORIAL.filter(over).length + 1}/${TUTORIAL.length}</small><h4>${esc(step.title)}</h4><p>${esc(isTouch() ? step.touch ?? step.text : step.text)}</p>
        ${keys ? `<p class="keys">${keys}</p>` : ''}<p class="why">${esc(step.why)}</p>
        <div class="row">${step.done || step.practice ? '' : '<button class="primary" data-act="ok">Đã hiểu</button>'}<button class="skip" data-act="skip">Bỏ qua hướng dẫn</button></div>`);
    }
  }
}
