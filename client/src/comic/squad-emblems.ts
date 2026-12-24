// The great sign on the roof of a squad house: one per kind of fighter, big enough to tell
// the hunters' hall from the acolytes' at the far end of the courtyard.
import { TorusGeometry } from 'three';
import { shade } from '../creatures/creature-kit.ts';
import { Figure, STILL } from './figure.ts';
import { blade, block, bone, chip, egg, hoop, loft, plate, strand, thorn, turned } from './sculpt.ts';

type Geo = ReturnType<typeof bone>;
type Outline = Array<[number, number]>;
/** Draws around the origin, about 1.6 m tall, standing on y = 0 and facing +Z. */
type Sign = (fig: Figure, color: number) => void;

const STEEL = 0xd6dce6, IRON = 0x5d6373, GOLD = 0xe6b93f, WOOD = 0x8a5a34, BONE = 0xf0e6cc, DARK = 0x2a2030;
const SIDES = [-1, 1] as const;

const disc = (r: number, d: number, sides = 14): Geo => turned(loft([[-d, r * 0.88], [-d * 0.6, r], [d * 0.6, r], [d, r * 0.88]], sides), Math.PI / 2);
const star = (n: number, r: number, inner: number, thick: number): Geo => plate(Array.from({ length: n * 2 }, (_, i): [number, number] => { const a = (i / (n * 2)) * Math.PI * 2, k = i % 2 ? inner : r; return [Math.sin(a) * k, Math.cos(a) * k]; }), thick, 0.03);
const BOLT: Outline = [[-0.04, 0], [0.24, 0], [0.09, 0.32], [0.3, 0.32], [-0.14, 1], [0, 0.48], [-0.2, 0.48]];

function sword(fig: Figure, lean: number, x: number, color: number, glow = 0, k = 1): void {
  const at = (g: Geo, c: number, light = 0): void => { fig.add(turned(g.scale(k, k, k), 0, 0, lean).translate(x, 0.85, 0), c, STILL, light); };
  at(blade(0.3, 1.25, 0.14).translate(0, -0.35, 0), color, glow);
  at(block(0.62, 0.13, 0.2).translate(0, -0.38, 0), GOLD);
  at(bone([0, -0.72, 0], [0, -0.38, 0], 0.07, 0.06, 6), DARK);
  at(egg(0.1, 0.1, 0.1, 7, 4).translate(0, -0.78, 0), GOLD);
}
function axe(fig: Figure, lean: number, x: number, head: number, both: boolean, k = 1, glow = 0): void {
  const at = (g: Geo, c: number, light = 0): void => { fig.add(turned(g.scale(k, k, k), 0, 0, lean).translate(x, 0.8, 0), c, STILL, light); };
  at(bone([0, -0.8, 0], [0, 0.85, 0], 0.07, 0.07, 6), WOOD);
  for (const s of both ? SIDES : [lean > 0 ? -1 : 1]) {
    at(plate(([[0, 0.16], [0.2, 0.12], [0.55, 0.42], [0.66, 0], [0.55, -0.42], [0.2, -0.12], [0, -0.16]] as Outline).map(([a, b]) => [a * s, b]), 0.17, 0.02).translate(0, 0.55, 0), head, glow);
    at(plate(([[0.52, 0.4], [0.62, 0.5], [0.78, 0], [0.62, -0.5], [0.52, -0.4], [0.64, 0]] as Outline).map(([a, b]) => [a * s, b]), 0.1).translate(0, 0.55, 0), STEEL, glow);
  }
  for (const y of [-0.5, 0.1]) at(hoop([0, y, 0], [0, y + 0.13, 0], 0.11, 7), 0xb8432a);
}
function spear(fig: Figure, lean: number, x: number, head = STEEL, long = 1.9): void {
  const at = (g: Geo, c: number): void => { fig.add(turned(g, 0, 0, lean).translate(x, 0.8, -0.06), c); };
  at(bone([0, -0.85, 0], [0, long - 0.95, 0], 0.055, 0.05, 6), WOOD);
  at(plate([[0, 0], [0.15, 0.17], [0, 0.6], [-0.15, 0.17]], 0.13, 0.03).translate(0, long - 1, 0), head);
}
/** Stands on its lower tip with the string to the left. */
function bow(fig: Figure, wood: number, glow = 0, k = 1): void {
  const at = (g: Geo, c: number, light = 0): void => { fig.add(g.scale(k, k, k), c, STILL, light); };
  at(strand([[-0.35, 0, 0], [0.12, 0.28, 0], [0.42, 0.62, 0], [0.34, 0.85, 0], [0.42, 1.08, 0], [0.12, 1.42, 0], [-0.35, 1.7, 0]], 0.1, 0.1, 7, 16), wood, glow);
  at(bone([-0.33, 0.04, 0], [-0.33, 1.66, 0], 0.022, 0.022, 4), 0xfff6e0);
  at(hoop([0.35, 0.74, 0], [0.35, 0.96, 0], 0.13, 7), GOLD);
  at(bone([-0.6, 0.85, 0], [0.85, 0.85, 0], 0.04, 0.04, 5), WOOD);
  at(turned(plate([[-0.14, 0], [0.14, 0], [0, 0.36]], 0.12), 0, 0, -Math.PI / 2).translate(0.82, 0.85, 0), STEEL);
  for (const s of SIDES) at(plate([[-0.62, 0.02 * s], [-0.36, 0.02 * s], [-0.46, 0.17 * s], [-0.72, 0.17 * s]], 0.07).translate(0, 0.85, 0), 0xd8402e);
}
function flame(fig: Figure, y: number, k: number, outer: number, inner: number): void {
  fig.add(loft([[0, 0.2 * k], [0.18 * k, 0.4 * k], [0.5 * k, 0.3 * k, 0.3 * k, 0.06], [0.85 * k, 0.13 * k, 0.13 * k, -0.06], [1.2 * k, 0.01, 0.01, 0.05]], 8).translate(0, y, 0), outer, STILL, 1);
  for (const s of SIDES) fig.add(strand([[s * 0.24 * k, y + 0.1, 0], [s * 0.44 * k, y + 0.45 * k, 0], [s * 0.32 * k, y + 0.85 * k, 0]], 0.13 * k, 0.01, 6, 5), outer, STILL, 1);
  fig.add(loft([[0, 0.12 * k], [0.16 * k, 0.24 * k], [0.45 * k, 0.12 * k], [0.7 * k, 0.01]], 7).translate(0, y, 0.2 * k), inner, STILL, 1.6);
}
function skull(fig: Figure, y: number, k: number, light: number): void {
  fig.add(loft([[-0.34 * k, 0.18 * k, 0.18 * k, 0, 0.06], [-0.1 * k, 0.32 * k, 0.32 * k], [0.18 * k, 0.36 * k, 0.36 * k], [0.4 * k, 0.16 * k, 0.18 * k]], 9).translate(0, y, 0), BONE);
  for (const s of SIDES) fig.add(egg(0.1 * k, 0.11 * k, 0.06, 7, 4).translate(s * 0.15 * k, y + 0.04 * k, 0.32 * k), light, STILL, 1.4);
  for (const x of [-0.1, 0, 0.1]) fig.add(chip(0.05 * k, 0.12 * k, 0.05).translate(x * k, y - 0.3 * k, 0.24 * k), DARK);
}
function book(fig: Figure, cover: number, y: number, k: number): void {
  for (const s of SIDES) {
    fig.add(turned(block(0.72 * k, 0.1 * k, 0.95 * k, 0.1), 0.95, 0, s * 0.3).translate(s * 0.35 * k, y, 0), cover);
    fig.add(turned(block(0.64 * k, 0.16 * k, 0.84 * k, 0.15), 0.95, 0, s * 0.3).translate(s * 0.34 * k, y + 0.05 * k, 0.07 * k), 0xfff6e0);
    for (const v of [-0.18, 0, 0.18]) fig.add(turned(chip(0.42 * k, 0.03, 0.05 * k), 0.95, 0, s * 0.3).translate(s * 0.35 * k, y + 0.1 * k - v * 0.8 * k, 0.15 * k + v * 0.6 * k), 0x8a7a6a);
  }
}
function crossShield(fig: Figure, field: number, k: number): void {
  const outline: Outline = [[-0.62, 1.5], [0, 1.7], [0.62, 1.5], [0.62, 0.75], [0, -0.1], [-0.62, 0.75]];
  const fit = (r: number): Outline => outline.map(([x, y]) => [x * r * k, ((y - 0.8) * r + 0.8) * k]);
  fig.add(plate(fit(1), 0.2, 0.06), GOLD).add(plate(fit(0.84), 0.27, 0.08), field);
  fig.add(block(0.16 * k, 1 * k, 0.4, 0.2).translate(0, 0.85 * k, 0), 0xfff6e0).add(block(0.68 * k, 0.16 * k, 0.4, 0.2).translate(0, 1.08 * k, 0), 0xfff6e0);
}
function antlers(fig: Figure, y: number, color: number, k = 1): void {
  for (const s of SIDES) {
    fig.add(strand([[s * 0.1 * k, y, 0], [s * 0.46 * k, y + 0.24 * k, -0.06], [s * 0.72 * k, y + 0.72 * k, 0], [s * 0.6 * k, y + 1.08 * k, 0.1]], 0.085 * k, 0.03, 6, 8), color);
    for (const [a, b] of [[[0.4, 0.2], [0.36, 0.62]], [[0.62, 0.46], [0.98, 0.66]]] as const) fig.add(strand([[s * a[0] * k, y + a[1] * k, -0.04], [s * (a[0] + b[0]) / 2 * k, y + (a[1] + b[1]) / 2 * k, 0.04], [s * b[0] * k, y + b[1] * k, 0.08]], 0.06 * k, 0.015, 5, 4), color);
  }
}
/** The head of a beast looking out over the yard. */
function beastHead(fig: Figure, coat: number, muzzle: number, ear: 'point' | 'round', long: number): void {
  fig.add(egg(0.46, 0.44, 0.42, 10, 6).translate(0, 0.7, 0), coat);
  fig.add(loft([[0, 0.28, 0.24], [long * 0.6, 0.2, 0.18], [long, 0.12, 0.11]], 8).rotateX(Math.PI / 2 + 0.12).translate(0, 0.6, 0.28), muzzle).add(egg(0.11, 0.08, 0.08, 6, 3).translate(0, 0.62 - long * 0.12, 0.3 + long), DARK);
  for (const s of SIDES) {
    fig.add(ear === 'point' ? turned(thorn(0.2, 0.55, 4), -0.15, 0, s * -0.25).translate(s * 0.26, 0.98, -0.04) : egg(0.17, 0.18, 0.1, 7, 4).translate(s * 0.36, 1.08, -0.04), shade(coat, 0.7));
    fig.add(egg(0.075, 0.06, 0.04, 6, 3).translate(s * 0.19, 0.8, 0.38), 0xffd23d, STILL, 1.6).add(turned(chip(0.26, 0.08, 0.12), 0, 0, s * 0.35).translate(s * 0.19, 0.92, 0.35), shade(coat, 0.6));
    fig.add(turned(thorn(0.05, 0.24, 4), Math.PI).translate(s * 0.1, 0.54, 0.2 + long * 0.8), 0xffffff);
    for (const a of [1.5, 2, 2.5]) fig.add(turned(plate([[-0.13, 0], [0.13, 0], [0, 0.46]], 0.09, 0.03), 0, 0, s * -a).translate(s * 0.34, 0.6 - a * 0.05, -0.1), shade(coat, a === 2 ? 1.2 : 0.75));
  }
}
const rim = (r: number, tube: number): Geo => new TorusGeometry(r, tube, 6, 20) as unknown as Geo;

const SIGNS: Record<string, Sign> = {
  // Holy
  holy_militia: f => { spear(f, 0.55, -0.1); spear(f, -0.55, 0.1); f.add(disc(0.52, 0.12).translate(0, 0.85, 0.12), 0x6f8fc8).add(disc(0.2, 0.2, 9).translate(0, 0.85, 0.14), STEEL); },
  holy_guard: f => crossShield(f, 0x2f4fa8, 1.1),
  holy_knight: f => {
    f.add(bone([0, 0, -0.3], [0, 0.85, 0.05], 0.36, 0.24, 9), 0xe9e2d4).add(loft([[0, 0.24, 0.26], [0.4, 0.17, 0.18], [0.72, 0.11, 0.12]], 8).rotateX(Math.PI / 2 + 0.6).translate(0, 1.05, 0), 0xe9e2d4).add(egg(0.26, 0.26, 0.26, 8, 5).translate(0, 1.02, 0), 0xe9e2d4);
    for (let i = 0; i < 5; i++) f.add(turned(plate([[-0.09, 0], [0.09, 0], [0.12, 0.42], [-0.1, 0.3]], 0.14), -0.7 - i * 0.14).translate(0, 1.2 - i * 0.22, -0.14 - i * 0.09), 0x5a3a2a);
    for (const s of SIDES) f.add(thorn(0.08, 0.28, 4).translate(s * 0.13, 1.22, -0.02), 0xe9e2d4).add(egg(0.045, 0.06, 0.05, 6, 3).translate(s * 0.2, 1.06, 0.2), DARK).add(strand([[s * 0.18, 0.86, 0.38], [s * 0.26, 0.8, 0.1], [s * 0.3, 0.5, -0.1]], 0.035, 0.035, 5, 5), 0xc22f38);
    f.add(hoop([0, 0.86, 0.32], [0, 0.82, 0.38], 0.21, 9), GOLD); spear(f, -0.5, 0.3, GOLD, 2.3);
  },
  holy_paladin: f => { sword(f, Math.PI, 0, 0xfff3c8, 0.35, 1.15); for (const s of SIDES) for (const [i, a] of [0.5, 0.85, 1.2].entries()) f.add(turned(plate([[-0.12, 0], [0.12, 0], [0.14, 0.62], [0, 0.98 - i * 0.12], [-0.14, 0.55]], 0.09, 0.03), 0, 0, s * -a).translate(s * 0.1, 0.95 - i * 0.12, -0.05), i % 2 ? 0xe8dcc0 : 0xffffff); },
  holy_hunter: f => { skull(f, 0.62, 0.85, DARK); antlers(f, 0.85, BONE, 0.95); },
  holy_crossbow: f => {
    f.add(turned(block(0.2, 0.2, 1.9, 0.15), -0.45).translate(0, 0.75, 0), WOOD).add(turned(strand([[-0.95, 0, -0.35], [-0.5, 0, 0.12], [0, 0, 0.26], [0.5, 0, 0.12], [0.95, 0, -0.35]], 0.09, 0.09, 6, 12), -0.45).translate(0, 1.02, 0.45), STEEL);
    f.add(turned(plate([[-0.93, -0.33], [0, -0.62], [0.93, -0.33], [0, -0.55]], 0.04).rotateX(Math.PI / 2), -0.45).translate(0, 1.04, 0.45), 0xfff6e0).add(turned(thorn(0.13, 0.42, 4), Math.PI / 2 - 0.45).translate(0, 1.28, 0.95), IRON).add(bone([0, 0, 0], [0, 0.75, 0], 0.13, 0.1, 6), WOOD);
  },
  holy_lightbow: f => { f.add(star(12, 0.95, 0.66, 0.08).translate(0, 0.9, -0.14), 0xffe88a, STILL, 0.7); bow(f, 0xffd24a, 0.35, 1.05); },
  holy_apprentice: f => { f.add(loft([[0, 0.36], [0.08, 0.36], [0.16, 0.12], [0.6, 0.1], [0.7, 0.26]], 8), WOOD); book(f, 0x4a6ab8, 0.95, 1.1); },
  holy_priest: f => { f.add(block(0.26, 1.9, 0.24, 0.12).translate(0, 0.95, 0), GOLD).add(block(1.15, 0.26, 0.24, 0.12).translate(0, 1.3, 0), GOLD).add(star(8, 0.42, 0.2, 0.34).translate(0, 1.3, 0), 0xfffbe0, STILL, 0.9); },
  holy_exorcist: (f, c) => {
    f.add(loft([[0.3, 0.3], [0.38, 0.42], [0.46, 0.36]], 8), IRON).add(egg(0.3, 0.42, 0.3, 8, 5).translate(0, 0.85, 0), c, STILL, 1.3).add(loft([[1.24, 0.42], [1.32, 0.44], [1.6, 0.06]], 8), IRON);
    for (let i = 0; i < 6; i++) { const a = i * 1.047; f.add(bone([Math.sin(a) * 0.38, 0.4, Math.cos(a) * 0.38], [Math.sin(a) * 0.38, 1.3, Math.cos(a) * 0.38], 0.04, 0.04, 5), DARK); }
    f.add(rim(0.16, 0.045).translate(0, 1.76, 0), IRON).add(bone([0, 0, 0], [0, 0.32, 0], 0.09, 0.09, 6), IRON);
  },
  holy_lightmage: f => { f.add(star(12, 1, 0.62, 0.14).translate(0, 0.95, 0), 0xffb83a, STILL, 0.6).add(disc(0.55, 0.16).translate(0, 0.95, 0), 0xfff0a0, STILL, 1.2); },
  // Ivory
  ivory_militia: (f, c) => { sword(f, 2.6, -0.2, STEEL); sword(f, -2.6, 0.2, STEEL); f.add(disc(0.42, 0.13, 8).translate(0, 0.85, 0.14), c).add(star(4, 0.3, 0.1, 0.34).translate(0, 0.85, 0.14), 0xe0d8f4); },
  ivory_apprentice: f => { book(f, 0x6a5ac0, 0.55, 1); f.add(star(5, 0.36, 0.16, 0.12).translate(0, 1.35, 0), 0xfff0a0, STILL, 1.2); },
  ivory_fire: f => { f.add(loft([[0, 0.3], [0.1, 0.2], [0.3, 0.24], [0.5, 0.56], [0.6, 0.52]], 10), IRON); flame(f, 0.5, 1.15, 0xff6a2a, 0xffe45a); },
  ivory_frost: f => { for (let i = 0; i < 6; i++) { const at = (g: Geo): Geo => turned(g, 0, 0, i * Math.PI / 3).translate(0, 0.95, 0); f.add(at(plate([[-0.075, 0], [0.075, 0], [0.06, 0.82], [0, 0.98], [-0.06, 0.82]], 0.16, 0.02)), 0xdff4ff, STILL, 0.35); for (const s of SIDES) f.add(at(turned(plate([[-0.05, 0], [0.05, 0], [0, 0.36]], 0.13), 0, 0, s * -0.9).translate(0, 0.5, 0)), 0x7fd4ff, STILL, 0.5); } f.add(disc(0.22, 0.17, 6).translate(0, 0.95, 0), 0x7fd4ff, STILL, 0.8); },
  ivory_storm: f => { f.add(plate(BOLT.map(([x, y]) => [x * 1.7, y * 1.95 + 0.05]), 0.22, 0.03), 0xffe84a, STILL, 1); for (const [y, r] of [[0.3, 0.42], [0.62, 0.55]] as const) f.add((rim(r, 0.05) as Geo).rotateX(Math.PI / 2 + 0.2).translate(0, y, 0), 0x5a6ac0); },
  ivory_hexer: (f, c) => { f.add(plate([[-0.95, 0.9], [-0.45, 1.36], [0, 1.5], [0.45, 1.36], [0.95, 0.9], [0.45, 0.44], [0, 0.3], [-0.45, 0.44]], 0.18, 0.05), 0xf4ecff).add(disc(0.42, 0.16).translate(0, 0.9, 0.06), c, STILL, 0.7).add(plate([[0, -0.36], [0.1, 0], [0, 0.36], [-0.1, 0]], 0.5).translate(0, 0.9, 0.06), DARK); for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) f.add(turned(thorn(0.07, 0.34, 4), 0, 0, -x).translate(x, 1.44 - Math.abs(x) * 0.36, 0), 0x4a2a6a); },
  ivory_summoner: f => { f.add((rim(0.72, 0.14) as Geo).translate(0, 0.9, 0), 0xb8b2d0).add(disc(0.6, 0.05).translate(0, 0.9, 0), 0x4affa0, STILL, 0.9); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5; f.add(turned(block(0.24, 0.3, 0.36, 0.25), 0, 0, -a).translate(Math.sin(a) * 0.74, 0.9 + Math.cos(a) * 0.74, 0), i % 2 ? 0x46a06a : 0x8a5a34); } f.add(strand([[0.35, 0.55, 0.06], [-0.3, 0.7, 0.14], [0.2, 1, 0.16], [0, 1.1, 0.1]], 0.07, 0.02, 5, 9), 0xe4ffee, STILL, 1.2); },
  ivory_void: f => { f.add(egg(0.52, 0.52, 0.52, 12, 8).translate(0, 0.95, 0), 0x1c1446).add(egg(0.2, 0.2, 0.1, 8, 4).translate(-0.12, 1.1, 0.44), 0x8a7bff, STILL, 1.4); f.add((rim(0.86, 0.07) as Geo).rotateX(1.2).rotateZ(0.35).translate(0, 0.95, 0), 0x8a7bff, STILL, 1.2).add((rim(1.02, 0.035) as Geo).rotateX(1.2).rotateZ(0.35).translate(0, 0.95, 0), 0xd8d0ff, STILL, 0.9); },
  ivory_spellblade: f => { sword(f, 0, 0, 0x8fd0ff, 0.8, 1.25); for (const y of [0.55, 1.05]) f.add((rim(0.5 - y * 0.12, 0.04) as Geo).rotateX(Math.PI / 2 - 0.25).translate(0, y + 0.3, 0), 0xdff0ff, STILL, 1); },
  ivory_golem: f => { f.add(block(1, 0.85, 0.85, 0.14).translate(0, 0.55, 0), 0xa2a8b8).add(block(1.12, 0.2, 0.98, 0.15).translate(0, 1.02, 0), 0x747a8c).add(chip(0.78, 0.2, 0.1).translate(0, 0.66, 0.42), DARK).add(block(0.56, 0.2, 0.2, 0.15).translate(0, 0.26, 0.42), 0x747a8c); for (const s of SIDES) f.add(egg(0.12, 0.08, 0.05, 7, 3).translate(s * 0.22, 0.67, 0.47), 0x7fe0ff, STILL, 1.8); for (const x of [-0.42, 0, 0.42]) for (const z of [-0.36, 0.36]) f.add(chip(0.25, 0.26, 0.22).translate(x, 1.24, z), 0xb8beca); },
  // Fury
  fury_militia: f => { axe(f, 0.6, 0.15, 0x9aa0ac, false); f.add(disc(0.45, 0.13, 10).translate(0, 0.8, 0.14), 0xb0713a).add(egg(0.14, 0.14, 0.12, 7, 4).translate(0, 0.8, 0.28), IRON); },
  fury_hunter: f => { spear(f, 0.5, -0.05, BONE); spear(f, -0.5, 0.05, BONE); skull(f, 0.8, 0.85, 0xffb03a); },
  fury_apprentice: f => mask(f, 0xb0713a, 0xffc23a),
  fury_berserker: f => { axe(f, 0.62, 0.2, 0xc23a26, true); axe(f, -0.62, -0.2, 0xc23a26, true); },
  fury_headsman: f => { axe(f, 0, 0, IRON, true, 1.3); f.add(loft([[0, 0.42], [0.3, 0.38], [0.42, 0.2]], 9), 0x5c3a24); },
  fury_wolfrider: f => beastHead(f, 0x8a8076, 0xd0c6b4, 'point', 0.6),
  fury_bonewall: f => { f.add(disc(0.62, 0.12, 9).translate(0, 0.85, 0), 0x7a4a2c); for (const [i, a] of [-0.9, -0.45, 0, 0.45, 0.9].entries()) f.add(turned(strand([[0, -0.75, 0], [0.09, 0, 0.12], [0, 0.85, 0.02]], 0.1, 0.04, 6, 6), 0, 0, a * -0.5).translate(a * 0.62, 0.85, 0.14), i % 2 ? 0xd8ccb0 : BONE); skull(f, 0.86, 0.62, 0xff8a2a); },
  fury_javelin: f => { for (const [i, a] of [-0.7, -0.35, 0, 0.35, 0.7].entries()) spear(f, a, a * -0.45, i % 2 ? STEEL : BONE, 2.1); f.add(loft([[0, 0.32], [0.5, 0.42], [0.58, 0.38]], 9), 0x7a4a2c).add(hoop([0, 0.36, 0], [0, 0.46, 0], 0.43, 9), 0xd83a22); },
  fury_shaman: f => { f.add(loft([[0.2, 0.55], [0.35, 0.68], [0.7, 0.62], [1.05, 0.72], [1.15, 0.7]], 12), 0xb0452a).add(loft([[1.12, 0.68], [1.22, 0.6]], 12), 0xf6e6c0); for (let i = 0; i < 8; i++) { const a = i * 0.785; f.add(bone([Math.sin(a) * 0.68, 0.36, Math.cos(a) * 0.68], [Math.sin(a + 0.39) * 0.73, 1.06, Math.cos(a + 0.39) * 0.73], 0.035, 0.035, 4), BONE); } for (const s of SIDES) f.add(bone([s * 0.15, 1.28, 0.2], [s * 0.75, 1.85, -0.1], 0.05, 0.05, 5), WOOD).add(egg(0.14, 0.14, 0.14, 7, 4).translate(s * 0.13, 1.3, 0.22), 0xffa52e); },
  fury_witchdoctor: f => { f.add(loft([[0.15, 0.3], [0.3, 0.58], [0.65, 0.68], [0.95, 0.5], [1.02, 0.6], [1.08, 0.56]], 11), 0x33303e).add(loft([[1, 0.5], [1.1, 0.42]], 11), 0x9aff4a, STILL, 1); for (const [x, y, k] of [[0.15, 1.24, 0.17], [-0.2, 1.4, 0.13], [0.06, 1.62, 0.1], [0.32, 1.5, 0.07]] as const) f.add(egg(k, k, k, 7, 4).translate(x, y, 0), 0xc4ff7a, STILL, 1); for (const a of [0.5, 2.6, 4.7]) f.add(bone([Math.sin(a) * 0.45, 0.3, Math.cos(a) * 0.45], [Math.sin(a) * 0.62, -0.05, Math.cos(a) * 0.62], 0.07, 0.05, 5), 0x33303e); },
  fury_fireaxe: f => { axe(f, 0.25, 0.1, 0xff8a2a, false, 1.15, 0.5); flame(f, 0.95, 0.62, 0xff6a1c, 0xffe45a); },
  // Wild
  wild_militia: f => { spear(f, 0.5, 0); f.add(plate([[0, 0], [0.5, 0.5], [0.42, 1.05], [0, 1.55], [-0.42, 1.05], [-0.5, 0.5]], 0.16, 0.05).translate(0, 0, 0.12), 0x8cc24a).add(plate([[-0.04, 0], [0.04, 0], [0.02, 1.45], [-0.02, 1.45]], 0.36).translate(0, 0.03, 0.12), 0xe4f0a8); },
  wild_hunter: f => { antlers(f, 0.55, 0xb98a5a, 1.05); bow(f, 0x8a6a34, 0, 0.8); },
  wild_apprentice: f => sprout(f, 0x86c850),
  wild_archer: f => bow(f, 0x4fa85a, 0, 1.1),
  wild_sniper: f => { f.add(loft([[0, 0.36, 0.3], [0.4, 0.5, 0.42], [0.95, 0.46, 0.42], [1.3, 0.36, 0.34], [1.42, 0.2, 0.2]], 10), 0x4f6b4a); for (const s of SIDES) { f.add(disc(0.24, 0.07, 10).translate(s * 0.2, 1.08, 0.36), 0xf0e6cc).add(disc(0.14, 0.09, 9).translate(s * 0.2, 1.08, 0.39), 0xa8ff5a, STILL, 1.3).add(turned(thorn(0.13, 0.4, 4), 0, 0, s * -0.45).translate(s * 0.27, 1.32, 0), 0x3a5038).add(plate(([[0, 0.5], [0.3, 0.3], [0.32, -0.3], [0.1, -0.5]] as Outline).map(([x, y]) => [x * s, y]), 0.3, 0.04).translate(s * 0.34, 0.6, -0.04), 0x3a5038); } f.add(turned(thorn(0.09, 0.26, 4), Math.PI - 0.5).translate(0, 1, 0.42), GOLD); },
  wild_blade: f => { for (const s of SIDES) { f.add(turned(plate([[-0.08, -0.85], [0.08, -0.85], [0.2, -0.1], [0.08, 0.75], [-0.25, 1.05], [-0.06, 0.2]].map(([x, y]) => [x * -s, y] as [number, number]), 0.13, 0.03), 0, 0, s * 0.55).translate(0, 0.85, s * 0.09), s > 0 ? 0xdcead0 : 0xf0e08a); } f.add(star(6, 0.3, 0.17, 0.42).translate(0, 0.85, 0), 0x6aae44); },
  wild_bear: f => beastHead(f, 0x7a5238, 0xc89a68, 'round', 0.42),
  wild_rootdruid: f => { f.add(loft([[0, 0.4], [0.3, 0.26], [0.7, 0.3], [0.95, 0.12]], 8), 0x7a5a38); antlers(f, 0.7, 0x8a6a48, 1.15); for (const [x, y] of [[-0.85, 1.75], [0.85, 1.75], [-1, 1.45], [1, 1.45], [0, 1.1]] as const) f.add(egg(0.22, 0.17, 0.2, 7, 4).translate(x * 0.85, y, 0.05), y > 1.6 ? 0x86c850 : 0x5f9a44); },
  wild_nymph: f => { f.add(loft([[0, 0.3], [0.12, 0.24], [0.3, 0.2], [0.45, 0.62], [0.56, 0.68], [0.6, 0.6]], 12), 0xd4eee8).add(loft([[0.5, 0.58], [0.58, 0.5]], 12), 0x5fcfd8, STILL, 0.6).add(loft([[0.5, 0.05], [0.72, 0.28], [0.95, 0.36], [1.2, 0.26], [1.7, 0.01]], 10), 0x8af0f8, STILL, 0.6); for (const a of [0.4, 1.7, 2.9, 4.2, 5.4]) f.add(strand([[Math.sin(a) * 0.1, 1.1, Math.cos(a) * 0.1], [Math.sin(a) * 0.45, 1.2, Math.cos(a) * 0.45], [Math.sin(a) * 0.6, 0.62, Math.cos(a) * 0.6]], 0.05, 0.04, 5, 6), 0xe4ffff, STILL, 0.6); },
  wild_windmage: f => { for (let i = 0; i < 4; i++) f.add(turned(plate([[0, 0], [0.5, 0.12], [0.42, 0.62], [0, 0.95]], 0.09, 0.05), 0.25, 0, i * Math.PI / 2 + 0.3).translate(0, 1, 0), i % 2 ? 0xf4faff : 0x8ab4d0); f.add(egg(0.14, 0.14, 0.16, 8, 4).translate(0, 1, 0.08), GOLD).add(bone([0, 0, -0.1], [0, 1, -0.1], 0.08, 0.07, 6), WOOD); },
};

function mask(f: Figure, wood: number, light: number): void {
  f.add(plate([[-0.42, 1.45], [0.42, 1.45], [0.58, 0.95], [0.4, 0.3], [0, 0], [-0.4, 0.3], [-0.58, 0.95]], 0.2, 0.09), wood);
  for (const s of SIDES) f.add(turned(chip(0.32, 0.13, 0.14), 0, 0, s * 0.35).translate(s * 0.22, 0.98, 0.16), light, STILL, 1.3).add(turned(thorn(0.1, 0.5, 5), 0, 0, s * -1).translate(s * 0.45, 1.3, 0), BONE);
  f.add(block(0.42, 0.18, 0.16, 0.2).translate(0, 0.42, 0.16), DARK).add(chip(0.12, 0.4, 0.16).translate(0, 0.76, 0.17), shade(wood, 1.3));
  for (const [i, a] of [-0.7, -0.35, 0, 0.35, 0.7].entries()) f.add(turned(plate([[-0.08, 0], [0.08, 0], [0.1, 0.4], [0, 0.6], [-0.1, 0.4]], 0.07), 0, 0, -a).translate(a * 0.5, 1.42, -0.05), [0xd8432a, 0xf0c85a, 0x3fb0a0][i % 3]);
}
function sprout(f: Figure, leaf: number): void {
  f.add(egg(0.4, 0.3, 0.4, 9, 5).translate(0, 0.2, 0), 0x7a5236).add(strand([[0, 0.4, 0], [0.08, 0.8, 0], [0, 1.15, 0]], 0.08, 0.06, 6, 5), 0x5a9a3c);
  for (const s of SIDES) f.add(turned(plate([[0, 0], [0.24, 0.32], [0.2, 0.7], [0, 0.95], [-0.2, 0.7], [-0.24, 0.32]], 0.12, 0.05), -0.2, 0, s * -1).translate(0, 1.1, 0), s > 0 ? leaf : shade(leaf, 1.25));
}

/** Units without a sign of their own hang out a shield in their colour. */
const FALLBACK: Sign = (f, c) => { f.add(disc(0.6, 0.14).translate(0, 0.85, 0), c).add(star(5, 0.4, 0.18, 0.34).translate(0, 0.85, 0), GOLD); };

export const EMBLEM_IDS = Object.keys(SIGNS);

/** Puts the sign of `unit` with its foot at the given point, leaning back a little toward the camera. */
export function raiseEmblem(fig: Figure, unit: string, color: number, x: number, y: number, z: number, size: number): void {
  const sign = new Figure();
  (SIGNS[unit] ?? FALLBACK)(sign, color);
  for (const part of sign.parts) {
    part.geo.scale(size, size, size).rotateX(-0.2).translate(x, y, z);
    fig.parts.push(part);
  }
}
