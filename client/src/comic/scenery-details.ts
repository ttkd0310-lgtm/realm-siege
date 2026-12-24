// The second layer on the places around the castle: lattice, lids, nails, moss and flowers.
// These places are drawn at full detail from any distance, so every piece here is a plain chip or plate.
import type { Figure } from './figure.ts';
import { hash } from './landscape.ts';
import { facing, tint } from './masonry.ts';
import { bone, chip, egg, hoop, loft, plate, thorn, turned } from './sculpt.ts';

const BEAM = 0x5e3c24, IRON = 0x565d6e, MOSS = 0x7f9a52;

/** Moss lying on top of stone. */
export function moss(f: Figure, spots: ReadonlyArray<[x: number, y: number, z: number, r: number]>, color = MOSS): void {
  for (const [x, y, z, r] of spots) f.add(egg(r, r * 0.3, r * 0.8, 6, 3).translate(x, y, z), color);
}

/** A few flowers on stalks. */
export function flowers(f: Figure, x: number, z: number, n: number, color: number, spread = 0.4): void {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = spread * Math.sqrt((i + 0.5) / n), h = 0.3 + hash(i, x * 7) * 0.25, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
    f.add(chip(0.04, h, 0.04).translate(px, h / 2, pz), 0x5f8a3c).add(thorn(0.11, 0.1, 5).rotateX(Math.PI).translate(px, h + 0.1, pz), i % 3 === 2 ? 0xfff6dc : color);
  }
}

/** Spokes on the side of a wheel whose axle lies along X. */
export function spokes(f: Figure, x: number, y: number, z: number, r: number, color = 0x8a5a34): void {
  for (const a of [0.3, 0.3 + Math.PI / 3, 0.3 + (Math.PI * 2) / 3]) f.add(turned(chip(0.06, r * 1.7, r * 0.16), a).translate(x, y, z), color);
  f.add(egg(0.12, r * 0.24, r * 0.24, 6, 3).translate(x, y, z), IRON);
}

/** The lattice that carries a windmill's sail, drawn pointing up from the hub. */
export function sailFrame(f: Figure, y: number, z: number, turn: number, length: number): void {
  const put = (w: number, h: number, u: number, v: number): void => { f.add(chip(w, h, 0.07).translate(u, v, 0).rotateZ(-turn).translate(0, y, z), BEAM); };
  for (let v = 1.1; v < length; v += 0.72) put(1.3, 0.09, 0.62, v);
  put(0.09, length - 1, 1.24, (length + 1) / 2 - 0.05);
}

/** Engraving, a crack and moss on a headstone standing at the origin. */
export function engrave(f: Figure, n: number): void {
  f.add(chip(0.08, 0.5, 0.05).translate(0.02, 0.88, 0.2), 0x7c766e).add(chip(0.36, 0.08, 0.05).translate(0.02, 0.98, 0.2), 0x7c766e);
  for (const y of [0.52, 0.38]) f.add(chip(0.5, 0.05, 0.05).translate(0, y, 0.22), 0x8f897f);
  moss(f, [[-0.3, 0.1, 0.15, 0.3], [0.32, 1.12, 0.02, 0.17]]);
  if (n % 2) flowers(f, 0.1, 0.9, 4, 0xd8432a, 0.35);
}

/** A cask with two hoops and a lid. */
export function cask(f: Figure, x: number, y: number, z: number, wood: number): void {
  f.add(loft([[0, 0.38], [0.5, 0.5], [1.05, 0.38]], 9).translate(x, y, z), wood);
  for (const h of [0.2, 0.74]) f.add(hoop([x, y + h, z], [x, y + h + 0.1, z], 0.485, 9), IRON);
  f.add(loft([[1.03, 0.32], [1.08, 0.32]], 8).translate(x, y, z), tint(wood, 1.25)).add(chip(0.5, 0.02, 0.05).translate(x, y + 1.09, z), BEAM);
}

/** Corner battens and a cross board on one face of a crate. */
export function crateFace(f: Figure, x: number, y: number, z: number, w: number, h: number, turn: number, wood: number): void {
  const m = facing(x, z, turn), put = (g: ReturnType<typeof chip>): void => { f.add(g.translate(0, y, 0).applyMatrix4(m), wood); };
  for (const s of [-1, 1]) { put(chip(0.1, h, 0.06).translate(s * (w / 2 - 0.05), 0, 0)); put(chip(w, 0.1, 0.06).translate(0, s * (h / 2 - 0.05), 0)); }
  put(turned(chip(0.09, Math.hypot(w, h) * 0.86, 0.05), 0, 0, Math.atan2(w, h)));
}

/** A round shield hung on something, looking along +Z. */
export function hungShield(f: Figure, x: number, y: number, z: number, color: number): void {
  f.add(turned(loft([[0, 0.42], [0.06, 0.4], [0.12, 0.16]], 9), Math.PI / 2).translate(x, y, z), color).add(egg(0.12, 0.12, 0.08, 6, 3).translate(x, y, z + 0.13), 0xd8a83a);
  f.add(plate([[-0.04, 0.38], [0.04, 0.38], [0.04, -0.38], [-0.04, -0.38]], 0.05).translate(x, y, z + 0.09), 0xf0e6cc);
}

/** Scattered roof tiles and boards where a house has fallen in. */
export function rubble(f: Figure, x: number, z: number, n: number, reach: number, color: number): void {
  for (let i = 0; i < n; i++) f.add(turned(chip(0.42, 0.08, 0.5), hash(i, 3) * 0.7, i * 1.9, hash(i, 4) * 0.7).translate(x + (hash(i, 5) - 0.5) * reach, 0.55 + hash(i, 6) * 0.2, z + (hash(i, 7) - 0.5) * reach), i % 3 ? color : tint(color, 0.7));
}

/** A rope hanging from a crossbar with a bucket on its end. */
export function bucket(f: Figure, x: number, y: number, z: number, drop: number): void {
  f.add(bone([x, y, z], [x, y - drop, z], 0.03, 0.03, 4), 0xc9ab74).add(loft([[0, 0.17], [0.38, 0.24], [0.4, 0.2]], 7).translate(x, y - drop - 0.38, z), 0x8a5a34).add(hoop([x, y - drop - 0.2, z], [x, y - drop - 0.12, z], 0.235, 7), IRON);
}
