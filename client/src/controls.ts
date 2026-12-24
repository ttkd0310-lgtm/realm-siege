// Two ways to play the hero, kept in this browser: with the mouse as in a MOBA, or on WASD.
export type ControlScheme = 'moba' | 'wasd';
const KEY = 'realm-siege-controls';

interface HeroKey { code: string; label: string }
const key = (letter: string): HeroKey => ({ code: `Key${letter}`, label: letter });
const KEYS: Record<ControlScheme, HeroKey[]> = { moba: ['Q', 'W', 'E', 'R'].map(key), wasd: ['Q', 'E', 'X', 'R'].map(key) };

let scheme: ControlScheme = globalThis.localStorage?.getItem(KEY) === 'wasd' ? 'wasd' : 'moba';
export const controls = (): ControlScheme => scheme;
/** Keys of the four hero skills, in slot order. */
export const heroKeys = (): ReadonlyArray<HeroKey> => KEYS[scheme];
export function setControls(next: ControlScheme): void {
  scheme = next;
  localStorage.setItem(KEY, next);
}
