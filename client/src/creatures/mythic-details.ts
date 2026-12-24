import type { Object3D } from 'three';
import { jewel, leaf } from '../comic/regalia.ts';
import { loft, plate } from '../comic/sculpt.ts';
import { horn, type Kit, type V3 } from './creature-kit.ts';

/** A swept crest, attached to the animated skull. The longer second row opens at maturity. */
export function crest(kit: Kit, head: Object3D, stage: number, edge: number, light: number, k = 1): void {
  if (!stage) return;
  const pos = (x: number, y: number, z: number): V3 => [x * k, y * k, z * k];
  for (const s of [-1, 1]) {
    for (let i = 0; i < (stage === 1 ? 1 : 3); i++) {
      const tilt: V3 = [-0.62, 0, -s * (0.64 + 0.39 * i)];
      const h = (0.43 + stage * 0.166 - i * 0.1) * k;
      kit.add(head, leaf(0.134 * k, h), edge, pos(s * 0.168, 0.16 - i * 0.05, 0.02), tilt);
      kit.add(head, leaf(0.064 * k, h * 0.8), light, pos(s * 0.178, 0.18 - i * 0.05, 0.078), tilt, 0.76);
    }
    if (stage > 1) kit.add(head, horn([pos(s * 0.15, 0.17, -0.05), pos(s * 0.28, 0.57, -0.19), pos(s * 0.2, 0.86, -0.09)], 0.084 * k), edge);
  }
  kit.add(head, jewel(0.108 * k, 0.17 * k), edge, pos(0, 0.278, 0.219), [-0.61, 0, 0]);
  kit.add(head, jewel(0.058 * k, 0.096 * k), light, pos(0, 0.293, 0.26), [-0.61, 0, 0], 1.22);
}

/** Layered armour or scales. The socket is on one side of the moving torso. */
export function mantle(kit: Kit, body: Object3D, stage: number, [x, y, z]: V3, edge: number, inset: number, light: number): void {
  if (!stage) return;
  for (const s of [-1, 1]) {
    const tilt: V3 = [0, s * 0.24, -s * 0.29];
    for (let i = 0; i < stage; i++) {
      const a = s * (x + 0.045 * i), b = y - 0.16 * i;
      kit.add(body, loft([[-0.15, 0.275, 0.284], [-0.08, 0.339, 0.313], [0.05, 0.276, 0.26], [0.18, 0.14, 0.16]], 8), i ? inset : edge, [a, b, z - 0.05 * i], tilt);
    }
    for (let i = 0; i < (stage === 1 ? 1 : 3); i++) {
      const angle: V3 = [-0.36, 0, -s * (0.42 + i * 0.44)];
      const h = (stage === 1 ? 0.52 : 0.91) - i * 0.168;
      kit.add(body, leaf(0.164, h), inset, [s * x, y + 0.082 - i * 0.034, z], angle);
      kit.add(body, leaf(0.086, h * 0.82), light, [s * x, y + 0.104 - i * 0.034, z + 0.069], angle, 0.73);
    }
    const shield = (w: number) => plate([[0, w], [w, 0.02], [w * 0.7, -w], [0, -1.41 * w], [-w * 0.7, -w], [-w, 0.02]], 0.081);
    kit.add(body, shield(0.238), edge, [s * x, y, z + 0.279], tilt);
    kit.add(body, shield(0.18), inset, [s * x, y, z + 0.33], tilt);
    kit.add(body, jewel(0.083, 0.143), light, [s * x, y - 0.026, z + 0.389], tilt, 1.03);
  }
}

/** Each feather stays on its own side of the wrist, even during a dive. */
export function wingInlay(kit: Kit, stage: number, side: number, span: number, edge: number, light: number) {
  if (!stage) return undefined;
  return (shoulder: Object3D, wrist: Object3D): void => {
    for (const [joint, width] of [[shoulder, span * 0.45], [wrist, span * 0.55]] as const) {
      const n = stage === 1 ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const x = side * width * (i + 0.5) / n, h = (stage === 1 ? 0.6 : 1.06) - 0.1 * i;
        const tilt: V3 = [-1.46, -side * 0.26, 0];
        kit.add(joint, leaf(0.208, h), edge, [x, 0.13, 0.021], tilt);
        kit.add(joint, leaf(0.097, h * 0.81), light, [x, 0.185, 0.023], tilt, 0.71);
        if (stage > 1) {
          kit.add(joint, jewel(0.098, 0.202), light, [x, 0.03, 0.124], [0.42, 0, -side * 0.53], 0.98);
          kit.add(joint, jewel(0.106, 0.31), edge, [x, -0.084, -0.34], tilt);
        }
      }
    }
  };
}
