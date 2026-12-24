// Screen shake, view kick and flashes: one switch the player sets in the game's own settings.
// Windows' "animation effects" option is often off just for speed, so it does not decide this.
const KEY = 'realm-siege-shake';
export const motion = { on: localStorage.getItem(KEY) !== 'off' };
export function setMotion(on: boolean): void {
  motion.on = on;
  localStorage.setItem(KEY, on ? 'on' : 'off');
}
