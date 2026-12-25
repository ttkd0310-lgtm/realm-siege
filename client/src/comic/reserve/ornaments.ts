import { TorusGeometry } from 'three';
import { Figure, type Rig, STILL } from '../figure.ts';
import { gold, jewel, leaf, pearl } from '../regalia.ts';
import { bone, egg, strand, thorn, type V3 } from '../sculpt.ts';

export const sides = [-1, 1] as const;
export const dark = 0x251c37, brass = 0xbc6d30, ivory = 0xffe5b0;
export const hoop = (radius: number, tube = 0.035) => new TorusGeometry(radius, tube, 5, 28);

export function gem(f: Figure, [x, y, z]: V3, size: number, color: number, rig: Rig = STILL): void {
  f.add(jewel(size, size * 1.4).translate(x, y, z), gold, rig);
  f.add(jewel(size * 0.7, size).translate(x, y, z + 0.028), color, rig, 0.66);
  f.add(jewel(size * 0.2, size * 0.32).translate(x - size * 0.15, y + size * 0.42, z + 0.054), pearl, rig, 1.4);
}

export function glare(f: Figure, width: number, y: number, z: number, size: number, color: number, rig: Rig = STILL): void {
  for (const s of sides) {
    const x = s * width;
    f.add(egg(size * 1.32, size, size * 0.57, 7, 3).rotateZ(s * 0.32).translate(x, y, z), dark, rig);
    f.add(egg(size, size * 0.62, size * 0.34, 7, 3).rotateZ(s * 0.32).translate(x, y, z + size * 0.37), color, rig, 1.6);
  }
}

/** Segment the horns so the tip reads against dark rock and the base against the sky. */
export function horns(f: Figure, [x, y, z]: V3, k: number, c: number, rig: Rig = STILL): void {
  for (const s of sides) {
    const at = (u: number, v: number, d: number): V3 => [s * (x + u * k), y + v * k, z + d * k];
    f.add(strand([at(0, 0, 0), at(0.37, 0.08, -0.07), at(0.59, 0.37, -0.19), at(0.55, 0.73, -0.14)], 0.18 * k, 0.008, 7), c, rig);
    for (let i = 0; i < 3; i++) {
      const a = i * 0.08;
      f.add(bone(at(a, a * 0.15, 0), at(a + 0.03, a * 0.15, 0), (0.187 - a * 0.28) * k, (0.18 - a * 0.28) * k, 7), i === 1 ? dark : gold, rig);
    }
  }
}

export function aureole(f: Figure, [x, y, z]: V3, r: number, c: number, rays: number): void {
  f.add(hoop(r, 0.045).translate(x, y, z), brass);
  f.add(hoop(r * 0.91, 0.018).translate(x, y, z), c, STILL, 1.2);
  for (let i = 0; i < rays; i++) {
    const a = i * 2 * Math.PI / rays;
    const dx = Math.sin(a), dy = Math.cos(a);
    f.add(leaf(0.09 * r, (i % 2 ? 0.23 : 0.43) * r).rotateZ(-a).translate(x + dx * r, y + dy * r, z), gold);
    if (!(i % 2)) f.add(jewel(0.052 * r, 0.11 * r).rotateZ(-a).translate(x + dx * r, y + dy * r, z + 0.06), c, STILL, 1);
  }
}

export function coronet(f: Figure, y: number, r: number, c: number, rig: Rig = STILL): void {
  f.add(hoop(r, 0.061).rotateX(Math.PI / 2).translate(0, y, 0), gold, rig);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, x = Math.sin(a) * r, z = Math.cos(a) * r;
    const h = r * (i % 2 ? 0.64 : 1.1);
    f.add(thorn(0.11, h, 5).translate(x, y, z), i % 2 ? brass : gold, rig);
    f.add(egg(0.055, 0.077, 0.055, 5, 2).translate(x, y + h, z), c, rig, 1.25);
  }
}
