// Tiny DOM helpers shared by the UI panels.
import { byFinger, TAP_PX, wasHeld } from '../touch.ts';

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K, attrs: Record<string, string | boolean | undefined> = {}, ...children: Array<Node | string>
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children);
  return el;
}

/** Escapes text placed inside an HTML template (player names come from other people). */
export function esc(text: string): string {
  return text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
}

export const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

let refuse: (why: string) => void = () => {};
/** Told the reason whenever a press lands on something locked. */
export function onRefuse(fn: (why: string) => void): void { refuse = fn; }
/** Marks a button as locked. It still takes the press, and answers with the reason. */
export const locked = (why: string | null | undefined): string => (why ? `data-why="${esc(why)}" aria-disabled="true"` : '');

/**
 * Reacts to presses on elements carrying data-act inside a panel. Panels are
 * rebuilt from server state several times a second, so a plain click (down and
 * up on the same element) could be lost between two rebuilds. A finger acts when it is
 * lifted, for until then it may be scrolling the panel or asking what the button is.
 */
export function onAction(root: HTMLElement, handler: (act: string, arg: string, el: HTMLElement) => void): void {
  root.addEventListener('pointerdown', ev => {
    if (ev.button !== 0) return;
    const el = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!el || el.hasAttribute('disabled') || el.classList.contains('disabled')) return;
    const act = el.dataset.act!, arg = el.dataset.arg ?? '', { why } = el.dataset;
    const run = (): void => { if (why) refuse(why); else handler(act, arg, el); };
    if (byFinger(ev)) { onTap(ev, run); return; }
    ev.preventDefault();
    run();
  });
}

function onTap(down: PointerEvent, run: () => void): void {
  const off = (): void => { removeEventListener('pointerup', up); removeEventListener('pointercancel', gone); };
  const gone = (ev: PointerEvent): void => { if (ev.pointerId === down.pointerId) off(); };
  const up = (ev: PointerEvent): void => {
    if (ev.pointerId !== down.pointerId) return;
    off();
    if (!wasHeld() && Math.hypot(ev.clientX - down.clientX, ev.clientY - down.clientY) <= TAP_PX) run();
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', gone);
}

/** Rebuilds a panel only when its content really changed. */
export function setHtml(el: HTMLElement, html: string): void {
  if (lastHtml.get(el) === html) return;
  lastHtml.set(el, html);
  el.innerHTML = html;
}
const lastHtml = new WeakMap<HTMLElement, string>();
