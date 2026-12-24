// The drawn part of every skill. It goes with the Eteru effect of the same name, gives each one
// a silhouette of its own, and is all there is on the lowest quality, where Eteru is off.
import { surfaceY } from './terrain.ts';
import type { ComicMarks, Shape } from './comic-marks.ts';

type Lay = 'ground' | 'face';
/** Shape, how it lies, size as a share of the radius, colour, seconds, delay, height, and copies spread over the area. */
type Step = [shape: Shape, lay: Lay, size: number, color: number, life: number, delay?: number, y?: number, copies?: number];

const SCORES: Record<string, Step[]> = {
  fireExplosion: [['star', 'face', 0.95, 0xffc42e, 0.35, 0, 1.6], ['puff', 'face', 0.7, 0xff6a1f, 0.6, 0.08, 1.8], ['wave', 'ground', 1.05, 0xff7a2b, 0.5], ['puff', 'face', 0.3, 0x5a4048, 0.7, 0.18, 2.4, 4]],
  fireImpact: [['star', 'face', 0.7, 0xffa52e, 0.32, 0, 1.3], ['wave', 'ground', 0.95, 0xff7a2b, 0.4]],
  meteor: [['star', 'face', 1.05, 0xffd23e, 0.45, 0.1, 2], ['puff', 'face', 0.75, 0xff5a1f, 0.8, 0.18, 2.4], ['wave', 'ground', 1.15, 0xff8a2b, 0.7, 0.1], ['puff', 'face', 0.28, 0x4a3840, 0.9, 0.3, 2.6, 6]],
  frostNova: [['ice', 'ground', 1.1, 0x8fe4ff, 0.8], ['wave', 'ground', 1.1, 0x6fc8ff, 0.5], ['ice', 'face', 0.26, 0xc4f2ff, 0.6, 0.12, 1.5, 6]],
  frostBreath: [['ice', 'ground', 1, 0x8fffe4, 0.7], ['puff', 'face', 0.34, 0xbff4ff, 0.7, 0.05, 1.2, 5]],
  chainLightning: [['star', 'face', 0.8, 0x9cc0ff, 0.3, 0, 1.4], ['wave', 'ground', 1, 0x7fb4ff, 0.35]],
  lightningStrike: [['star', 'face', 0.7, 0xbcd4ff, 0.35, 0.02, 1.5], ['wave', 'ground', 1.1, 0x9fc4ff, 0.45]],
  heal: [['cross', 'face', 0.16, 0x6dffa8, 0.8, 0, 2.2, 5], ['wave', 'ground', 1, 0x5fe89a, 0.55]],
  healRain: [['cross', 'face', 0.17, 0x8dffb4, 1, 0.1, 2.4, 9], ['wave', 'ground', 1.05, 0x7dffb0, 0.6], ['wave', 'ground', 0.6, 0xe8ffd0, 0.6, 0.2]],
  holySmite: [['cross', 'face', 0.75, 0xffe27a, 0.55, 0, 2.4], ['star', 'ground', 1.05, 0xffcf4a, 0.45, 0.04], ['wave', 'ground', 1.15, 0xffe58a, 0.5, 0.08]],
  resurrect: [['cross', 'face', 0.4, 0xffe58a, 1, 0, 3], ['wave', 'ground', 1, 0xffe58a, 0.6], ['wave', 'ground', 0.7, 0xfff4c8, 0.6, 0.2]],
  shield: [['wave', 'ground', 1, 0x8fb4ff, 0.5], ['wave', 'ground', 0.65, 0xffe08a, 0.5, 0.12]],
  poisonCloud: [['puff', 'face', 0.36, 0x9be33a, 0.95, 0, 1.4, 6], ['wave', 'ground', 1, 0x7fc42a, 0.55]],
  curse: [['star', 'ground', 0.95, 0x7a2fd0, 1.1, 0.05], ['wave', 'ground', 1.05, 0x9a35f0, 0.9], ['claw', 'face', 0.5, 0x9a35f0, 0.7, 0.1, 2.4], ['puff', 'face', 0.22, 0x6a28b8, 1, 0.2, 1.8, 5]],
  summon: [['star', 'ground', 1, 0x7f9cff, 0.6], ['puff', 'face', 0.4, 0xc4ccff, 0.6, 0.1, 1.2, 3]],
  roots: [['star', 'ground', 1, 0x6ab84a, 0.7], ['thrust', 'face', 0.32, 0xb07a42, 0.6, 0.06, 1.4, 7]],
  implosion: [['wave', 'ground', 0.6, 0xa86bff, 0.6, 0.15], ['star', 'ground', 1.05, 0x6a35b8, 0.5], ['star', 'face', 0.4, 0xd8a8ff, 0.35, 0.3, 1.8]],
  tornado: [['slash', 'ground', 1, 0xc4fff0, 0.5], ['slash', 'ground', 0.75, 0xffffff, 0.5, 0.12, 1.4], ['slash', 'ground', 0.95, 0xa8f0e0, 0.5, 0.24, 2.8]],
  arrowRain: [['wave', 'ground', 1.05, 0xc8f08a, 0.7], ['star', 'ground', 0.2, 0xe8dcb0, 0.35, 0.2, 0, 8]],
  heavyShot: [['star', 'face', 1.1, 0xffc24a, 0.4, 0.06, 1.6], ['wave', 'ground', 1.3, 0xffd98a, 0.45, 0.06]],
  warCry: [['wave', 'ground', 0.5, 0xffb03a, 0.55], ['wave', 'ground', 0.8, 0xff8a3a, 0.55, 0.14], ['wave', 'ground', 1.1, 0xff6a3a, 0.55, 0.28]],
  slash: [['slash', 'ground', 1.05, 0xffb04a, 0.4, 0, 1.1], ['slash', 'ground', 0.8, 0xfff0c0, 0.35, 0.1, 1.5], ['star', 'face', 0.4, 0xffe08a, 0.25, 0.14, 1.4]],
  groundSlam: [['star', 'ground', 1.1, 0xe3a860, 0.6], ['wave', 'ground', 1.2, 0xffe0a8, 0.5], ['puff', 'face', 0.3, 0xc8ab84, 0.7, 0.06, 0.9, 6]],
  boulder: [['star', 'face', 0.7, 0xf0d8a8, 0.35, 0, 1.4], ['wave', 'ground', 1.1, 0xd8c09a, 0.5], ['puff', 'face', 0.32, 0xb8a88c, 0.75, 0.05, 1, 5]],
  boneDust: [['star', 'ground', 1, 0xe8d9bd, 0.5], ['puff', 'face', 0.36, 0xe8d9bd, 0.6, 0.05, 1, 4]],
  // A blow on an enemy already held fast: the ice, the vines or the daze break off it.
  shatter: [['star', 'face', 1.15, 0x9fe6ff, 0.34, 0, 1.6], ['ice', 'face', 0.75, 0xffffff, 0.3, 0.04, 1.6], ['thrust', 'face', 0.42, 0xc4f2ff, 0.42, 0.05, 1.9, 5]],
  wallCrater: [['star', 'face', 0.8, 0xf0dcb0, 0.4, 0, 2], ['puff', 'face', 0.36, 0xa89c88, 0.9, 0.06, 1.6, 6]],
};
export const hasSkillMarks = (name: string): boolean => name in SCORES;

export function skillMarks(marks: ComicMarks, name: string, x: number, y0: number, z: number, radius: number, color: number): void {
  const r = Math.max(1.6, Math.min(12, radius));
  const score = SCORES[name] ?? [];
  // Whatever else is drawn, the edge of the real area always is.
  if (!score.some(step => step[0] === 'wave')) marks.ground('wave', x, y0, z, r * 1.1, color, 0.5);
  for (const [shape, lay, share, tint, life, delay = 0, up = 0, copies = 1] of score) {
    const y = y0 + up;
    const size = Math.min(lay === 'face' ? 5.5 : 14, r * share * (lay === 'face' && copies > 1 ? Math.min(1, 5 / r + 0.35) : 1));
    const turn = Math.random() * 6.28;
    for (let i = 0; i < copies; i++) {
      // The golden angle spreads any number of copies evenly.
      const a = turn + i * 2.4, d = copies > 1 ? r * 0.85 * Math.sqrt((i + 0.6) / copies) : 0;
      const wait = delay + (copies > 1 ? i * 0.045 : 0);
      const u = x + Math.sin(a) * d, v = z + Math.cos(a) * d;
      marks[lay](shape, u, d ? y + surfaceY(u, v) - surfaceY(x, z) : y, v, size, tint, life, wait);
    }
  }
}
