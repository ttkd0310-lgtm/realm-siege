// Things the horde leaves standing about.
import { Figure, STILL } from './figure.ts';
import { egg, loft, strand } from './sculpt.ts';

/** An egg of the brood queen: a sickly glowing sac in a claw of slime, with something dark curled up inside. */
export function broodEgg(): Figure {
  const f = new Figure();
  f.add(loft([[0, 1.02, 0.96], [0.1, 0.98, 0.9], [0.26, 0.6, 0.56]], 9), 0x5a2a5e);
  f.add(loft([[0.1, 0.42], [0.4, 0.68], [0.85, 0.74], [1.35, 0.58], [1.72, 0.32], [1.88, 0.06]], 10), 0xd9e27a, STILL, 0.55);
  // The young one shows through the skin.
  f.add(egg(0.36, 0.46, 0.18, 7, 4).translate(0.04, 0.86, 0.6), 0x4a5a22);
  for (const s of [-1, 1]) f.add(egg(0.08, 0.1, 0.05, 5, 3).translate(0.04 + s * 0.13, 1.02, 0.77), 0xff4a3a, STILL, 1.8);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 0.6, x = Math.sin(a), z = Math.cos(a);
    f.add(strand([[x * 1.02, 0.02, z * 1.02], [x * 0.92, 0.6, z * 0.92], [x * 0.6, 1.3, z * 0.6]], 0.13, 0.03, 5, 5), 0x8a3a7a);
  }
  return f;
}
