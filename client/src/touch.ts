// Playing by finger: whether the last press was one, the page width that lets the whole interface fit on a phone,
// taps that do not fire while a panel is being scrolled, and a long press in place of the hovering mouse.

// The tests load this file without a browser.
const here = typeof matchMedia === 'function';
/** ?touch in the address lets a mouse stand in for a finger, to try things out on a computer. */
const forced = here && /[?&]touch\b/.test(location.search);
const coarse = here && (matchMedia('(pointer: coarse)').matches || forced);
let touch = coarse;
/** A note about a key, for those who have keys. */
export const keyNote = (text: string): string => (touch ? '' : text);
const listeners: Array<(on: boolean) => void> = [];

/** Whether the player is using fingers. Follows the latest press, since some machines have both. */
export const isTouch = (): boolean => touch;

export const byFinger = (ev: PointerEvent): boolean => ev.pointerType === 'touch' || forced;

function set(on: boolean): void {
  if (on !== touch) {
    touch = on;
    for (const fn of listeners) fn(on);
  }
  document.body.classList.toggle('touch', on);
  document.getElementById('ui')?.classList.toggle('touch', on);
}

/** Told at once and after every change. */
export function onTouchChange(fn: (on: boolean) => void): void {
  listeners.push(fn);
  fn(touch);
}

/** A press may wander this far, in pixels, and still be a tap. */
export const TAP_PX = 14;
const HOLD_MS = 480;

/** How wide the page pretends to be on a phone held sideways; the browser shrinks it to the glass. */
const WIDE = 1120, WIDEST_PHONE = 1000;

function fitPhone(): void {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta || !coarse) return;
  const long = Math.max(screen.width, screen.height), short = Math.min(screen.width, screen.height);
  // The width of the glass itself: this product stays the same however the page is laid out or shrunk.
  const glass = Math.round((visualViewport?.width ?? innerWidth) * (visualViewport?.scale ?? 1));
  // Held upright the page asks to be turned, so it keeps its real size and stays readable.
  const sideways = matchMedia('(orientation: landscape)').matches, scale = (glass / WIDE).toFixed(4);
  // Without the scale spelled out a browser may keep the old one and cut the page off at the right.
  const want = long > WIDEST_PHONE || short > 600 || !sideways ? 'width=device-width, initial-scale=1, user-scalable=no, viewport-fit=cover'
    : `width=${WIDE}, initial-scale=${scale}, minimum-scale=${scale}, maximum-scale=${scale}, user-scalable=no, viewport-fit=cover`;
  if (meta.content !== want) meta.content = want;
}

/** Shows what the mouse would have shown by hovering; null puts it away. */
type Tell = (el: HTMLElement | null) => void;

export function startTouch(tell: Tell): void {
  set(touch);
  fitPhone();
  addEventListener('resize', fitPhone);
  addEventListener('pointerdown', ev => set(byFinger(ev)), true);
  // Safari zooms the page by pinching and by double taps whatever the page asks for.
  for (const name of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(name, ev => ev.preventDefault(), { passive: false });

  let hold = 0, at = { x: 0, y: 0 }, told = false;
  const stop = (): void => { clearTimeout(hold); if (told) tell(null); told = false; };
  addEventListener('pointerdown', ev => {
    stop();
    heldLong = false;
    if (!touch || !(ev.target instanceof Element)) return;
    const el = ev.target.closest<HTMLElement>('[data-tip], [title]');
    if (!el || !el.closest('#ui')) return;
    at = { x: ev.clientX, y: ev.clientY };
    hold = window.setTimeout(() => { told = heldLong = true; tell(el); }, HOLD_MS);
  }, true);
  addEventListener('pointermove', ev => { if (Math.hypot(ev.clientX - at.x, ev.clientY - at.y) > TAP_PX) stop(); }, true);
  addEventListener('pointerup', stop);
  addEventListener('pointercancel', stop);
  // A finger coming down also counts as hovering, which would flash the notes at every tap.
  addEventListener('pointerover', ev => { if (ev.isTrusted && byFinger(ev)) ev.stopPropagation(); }, true);
}

let heldLong = false;
/** The press now ending was a long one that only asked what a button is. */
export const wasHeld = (): boolean => heldLong;
