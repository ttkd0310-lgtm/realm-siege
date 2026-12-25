// The houses that gather wrath, one for each faction. They fill with light as the wrath rises,
// so a glance at the courtyard tells how near the great spell is.
import type { FactionId } from '../../../shared/actor-types.ts';
import { Figure, STILL } from './figure.ts';
import { block, bone, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';

const GOLD = 0xe8b93c, STONE = 0xaaa39a, PALE = 0xe6decb, IRON = 0x4d5262, BONE = 0xf0e6cc, BARK = 0x74492c;
/** How far a house can be filled, in steps the eye can tell apart; the last one is full. */
export const WRATH_STAGES = 4;
/** The light of each faction's wrath, on the house, the meter and the spell. */
export const WRATH_LIGHT: Record<FactionId, number> = { holy: 0xffdc7a, ivory: 0x8fb4ff, fury: 0xff6a2a, wild: 0x8dff6a };
const COLD: Record<FactionId, number> = { holy: 0x8d8468, ivory: 0x4a5488, fury: 0x5c342a, wild: 0x4a6a42 };

export function wrathHouse(faction: FactionId, level: number, stage: number): Figure {
  const fig = new Figure(), light = WRATH_LIGHT[faction];
  fig.add(block(5.8, 0.3, 5.8, 0.3).translate(0, 0.15, 0), level === 1 ? 0x9a8d78 : level === 2 ? STONE : 0xcfc8bc);
  if (level >= 3) fig.add(block(5.5, 0.12, 5.5, 0.3).translate(0, 0.32, 0), GOLD);
  /** Something that is dark until the wrath has reached step `n`. */
  const lamp = (n: number): [color: number, rig: typeof STILL, glow: number] => (stage >= n ? [light, STILL, 1.25] : [COLD[faction], STILL, 0]);
  if (faction === 'holy') {
    // The tomb of the old kings: a stepped vault, a great sealed door and four crowned watchers.
    fig.add(block(5, 0.5, 5, 0.12).translate(0, 0.55, 0), PALE);
    fig.add(block(3.5, 3, 3.6, 0.05).translate(0, 2.2, -0.5), 0xf3ecda);
    fig.add(loft([[0, 2.1, 2.2], [0.3, 2.15, 2.25], [0.55, 1.75, 1.85], [1.3, 1.35, 1.45], [1.9, 0.3, 0.4]], 12, 0.6).translate(0, 3.65, -0.5), 0x3c5ca8);
    fig.add(block(3.9, 0.28, 4, 0.2).translate(0, 3.65, -0.5), GOLD);
    fig.add(loft([[0, 1, 0.16], [1.7, 1, 0.16], [2.5, 0.35, 0.14]], 10, 0.5).translate(0, 0.8, 1.3), 0x77664a);
    fig.add(loft([[0, 0.78, 0.2], [1.6, 0.78, 0.2], [2.25, 0.25, 0.18]], 10, 0.5).translate(0, 0.8, 1.32), ...lamp(1));
    fig.add(plate([[0, -0.8], [0.12, -0.1], [0.5, 0], [0.12, 0.1], [0, 0.5], [-0.12, 0.1], [-0.5, 0], [-0.12, -0.1]], 0.2, 0.1).translate(0, 2.2, 1.55), GOLD);
    for (const [i, [x, z]] of ([[-2.1, 2], [2.1, 2], [-2.1, -2.1], [2.1, -2.1]] as const).entries()) {
      fig.add(loft([[0, 0.45], [0.35, 0.42], [0.45, 0.28], [1.7, 0.36], [2, 0.16]], 8, 0.7).translate(x, 0.7, z), 0xd8d0bc);
      fig.add(egg(0.25, 0.3, 0.25, 8, 5).translate(x, 2.95, z), 0xe9e2d0);
      fig.add(loft([[0, 0.24], [0.12, 0.27], [0.34, 0.32]], 8).translate(x, 3.08, z), GOLD);
      fig.add(plate([[0, -1.1], [0.16, 0.5], [-0.16, 0.5]], 0.1).translate(x, 1.9, z + 0.42), ...lamp(i < 2 ? 2 : 3));
    }
    fig.add(turned(loft([[0, 0.95], [0.1, 1.02], [0.2, 0.95]], 14), Math.PI / 2).translate(0, 6.6, -0.55), GOLD);
    for (let i = 0; i < 8; i++) fig.add(thorn(0.14, 0.6, 5).rotateZ((i / 8) * Math.PI * 2).translate(-Math.sin((i / 8) * Math.PI * 2) * 0.95, 6.6 + Math.cos((i / 8) * Math.PI * 2) * 0.95, -0.45), GOLD);
    fig.add(egg(0.72, 0.72, 0.35, 10, 5).translate(0, 6.6, -0.45), ...lamp(4));
  } else if (faction === 'ivory') {
    // The observatory: a dome split open round a globe of stars, with rings that carry the planets.
    fig.add(loft([[0.3, 2.3], [0.5, 2.35], [2.6, 1.9], [2.8, 2.25], [3.05, 2.2]], 12), 0xd9d6f0);
    fig.add(loft([[2.72, 2.2], [2.8, 2.38], [3, 2.38], [3.08, 2.2]], 12), GOLD);
    for (const s of [-1, 1]) fig.add(plate([[0, 0], [2, 0], [1.9, 0.9], [1.5, 1.7], [0.85, 2.2], [0.6, 1.4]], 2.6, 0.1).scale(s, 1, 1).translate(s * 0.35, 3.05, -0.7), 0x4d5fc4);
    fig.add(bone([0, 3, 0], [0, 4.2, 0], 0.3, 0.2, 8), GOLD);
    fig.add(egg(1.05, 1.05, 1.05, 12, 7).translate(0, 5.3, 0), ...lamp(3));
    for (const [i, r] of [1.7, 2.15].entries()) {
      const ring = Array.from({ length: 13 }, (_, k): [number, number, number] => [Math.sin((k / 12) * Math.PI * 2) * r, 0, Math.cos((k / 12) * Math.PI * 2) * r]);
      fig.add(strand(ring, 0.09, 0.09, 5, 24).rotateX(i ? 0.5 : -0.6).rotateZ(i ? 0.5 : 0.2).translate(0, 5.3, 0), GOLD);
      fig.add(egg(0.3, 0.3, 0.3, 8, 5).translate(i ? -1.75 : 1.6, i ? 4.35 : 5.55, i ? 0.7 : 0.6), ...lamp(4));
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4, x = Math.sin(a) * 2.6, z = Math.cos(a) * 2.6;
      fig.add(loft([[0, 0.28], [0.6, 0.36], [2.2 + (i % 2) * 0.5, 0.03]], 6).translate(x, 0.3, z), ...lamp(1 + (i % 2)));
    }
    fig.add(loft([[0, 0.7, 0.14], [1.1, 0.7, 0.14], [1.75, 0.2, 0.12]], 9, 0.5).translate(0, 0.35, 2.15), 0x39407a);
  } else if (faction === 'fury') {
    // The war god's seat: a horned head of iron over a furnace, with chains and two burning bowls.
    fig.add(loft([[0.3, 2.6], [0.7, 2.4], [1.3, 2.05], [1.5, 1.9]], 9, 0.6), 0x7a4434);
    fig.add(loft([[1.4, 1.5, 1.2], [2, 1.85, 1.4], [3.2, 1.6, 1.3], [4, 1.35, 1.1], [4.7, 0.5, 0.5]], 10, 0.7), IRON);
    fig.add(block(2.5, 0.42, 0.6, 0.3).translate(0, 3.45, 1.05), 0x343846);
    for (const s of [-1, 1]) {
      fig.add(turned(egg(0.42, 0.2, 0.2, 7, 4), 0, 0, s * 0.3).translate(s * 0.68, 3.08, 1.25), ...lamp(2));
      fig.add(strand([[s * 1.2, 3.9, 0], [s * 2.3, 4.3, 0.1], [s * 2.7, 5.4, 0.3], [s * 2.2, 6.5, 0.6]], 0.42, 0.04, 7, 8), BONE);
      fig.add(bone([s * 2.2, 0.3, 2.2], [s * 2.2, 1.7, 2.2], 0.16, 0.2, 6), IRON);
      fig.add(loft([[0, 0.3], [0.3, 0.62], [0.4, 0.55]], 9).translate(s * 2.2, 1.65, 2.2), 0x343846);
      fig.add(loft([[0, 0.45], [0.3, 0.5], [0.8, 0.3, 0.3, 0.08], [1.5, 0.03, 0.03, -0.06]], 8).translate(s * 2.2, 1.95, 2.2), ...lamp(3));
      for (let i = 0; i < 4; i++) fig.add(turned(loft([[-0.05, 0.15, 0.22], [0.05, 0.15, 0.22]], 7), Math.PI / 2, i % 2 ? Math.PI / 2 : 0).translate(s * (1.6 + i * 0.17), 2.7 - i * 0.28, 1.3 + i * 0.22), 0x6b7082);
    }
    // The mouth is the door of the furnace.
    fig.add(block(1.9, 0.95, 0.5, 0.25).translate(0, 2.05, 1.2), ...lamp(1));
    for (let i = -2; i <= 2; i++) {
      fig.add(thorn(0.17, 0.5, 5).rotateX(Math.PI).translate(i * 0.38, 2.6, 1.42), BONE);
      if (i % 2) fig.add(thorn(0.2, 0.6, 5).translate(i * 0.42, 1.5, 1.42), BONE);
    }
    for (const [x, h] of [[0, 1.9], [-0.55, 1.3], [0.55, 1.4]] as const) fig.add(loft([[0, 0.4], [h * 0.3, 0.46], [h * 0.7, 0.22, 0.22, 0.1], [h, 0.02]], 8).translate(x, 4.5, -0.1), ...lamp(4));
  } else {
    // The ring of old stones, tied by roots round a seed that wakes.
    fig.add(loft([[0.3, 2.5], [0.55, 2.2], [0.7, 1.4]], 12), 0x5c8a48);
    for (let i = 0; i < 7; i++) {
      const a = ((i + 0.5) / 7) * Math.PI * 2, x = Math.sin(a) * 2.25, z = Math.cos(a) * 2.25, tall = 2.5 + (i % 3) * 0.55;
      fig.add(loft([[0, 0.5, 0.32], [tall * 0.6, 0.44, 0.28], [tall * 0.95, 0.32, 0.22], [tall, 0.18, 0.14]], 7, 0.55).rotateY(a).translate(x, 0.3, z), i % 2 ? 0x99a08e : 0x868f80);
      fig.add(egg(0.4, 0.13, 0.3, 7, 3).translate(x, 0.3 + tall, z), 0x6fae52);
      fig.add(plate([[0, -0.5], [0.16, 0], [0, 0.5], [-0.16, 0]], 0.16).rotateY(a).translate(Math.sin(a) * 2.55, 1.7, Math.cos(a) * 2.55), ...lamp(1 + (i % 2)));
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
      fig.add(strand([[x * 2.4, 0.4, z * 2.4], [x * 1.5, 1.2, z * 1.5], [x * 1.05, 2.6, z * 1.05], [x * 0.5, 4.5, z * 0.5], [Math.sin(a + 1) * 0.9, 5.7, Math.cos(a + 1) * 0.9]], 0.34, 0.06, 6, 9), BARK);
      fig.add(egg(0.62, 0.42, 0.62, 8, 4).translate(Math.sin(a + 1) * 0.95, 5.7, Math.cos(a + 1) * 0.95), i % 2 ? 0x5fae48 : 0x74c258);
    }
    fig.add(egg(0.82, 1.15, 0.82, 10, 6).translate(0, 2.6, 0), ...lamp(3));
    for (const s of [-1, 1]) fig.add(strand([[s * 0.2, 5, 0], [s * 0.9, 6.3, 0], [s * 0.7, 7.3, 0.1], [s * 1.5, 8, 0]], 0.16, 0.02, 5, 7), ...lamp(4));
  }
  return fig;
}
