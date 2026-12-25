// Now and then a fallen body does not just vanish: it is knocked clean over the horizon, pressed flat
// like a pancake, or its soul drifts up with a word of complaint. A few at a time, drawn with the crowd.
import type { ActorDef } from '../../../shared/actor-types.ts';
import type { Mood } from '../ui/banter-lines.ts';

export type Exit = 'fly' | 'flat' | 'soul';
export interface Farewell { def: ActorDef; exit: Exit; x: number; y: number; z: number; facing: number; dx: number; dz: number; age: number; foe: boolean }
export const EXIT_SECONDS: Record<Exit, number> = { fly: 1.5, flat: 1.3, soul: 2.4 };
const MOST = 5, CHANCE = 0.16;

export const farewells: Farewell[] = [];
/** Told of each silly exit, for the last word. */
export const farewellWords: { say: (mood: Mood, x: number, y: number, z: number) => void } = { say: () => {} };

export function sayFarewell(def: ActorDef, x: number, y: number, z: number, facing: number, foe: boolean): void {
  if (farewells.length >= MOST || Math.random() > (foe ? CHANCE : 0.5)) return;
  // The big ones have their own explosion; machines and beasts keep their dignity.
  if (def.hp >= 10000 || def.scale > 2.2 || def.cls === 'giant' || def.cls === 'summon') return;
  const roll = Math.random(), exit: Exit = !foe ? 'soul' : roll < 0.45 ? 'fly' : roll < 0.7 ? 'flat' : 'soul';
  // Away from the castle, whatever hit it.
  const d = Math.hypot(x, z) || 1;
  farewells.push({ def, exit, x, y, z, facing, dx: x / d, dz: z / d, age: 0, foe });
  farewellWords.say(exit === 'fly' ? 'foeFly' : exit === 'flat' ? 'foeFlat' : foe ? 'foeSoul' : 'soul', x, y, z);
}

/** Place, pitch and size of a leaving body at its age. */
export function pose(f: Farewell): { x: number; y: number; z: number; facing: number; pitch: number; wide: number; tall: number } {
  const t = f.age, k = t / EXIT_SECONDS[f.exit];
  if (f.exit === 'fly') {
    const far = t * 52, size = 1 - k * k * 0.85;
    return { x: f.x + f.dx * far, y: f.y + 30 * t - 6 * t * t, z: f.z + f.dz * far, facing: f.facing + t * 9, pitch: t * 13, wide: size, tall: size };
  }
  if (f.exit === 'flat') {
    const press = Math.min(1, t / 0.09), out = k > 0.75 ? 1 - (k - 0.75) * 4 : 1;
    return { x: f.x, y: f.y, z: f.z, facing: f.facing, pitch: 0, wide: (1 + press * 0.7) * Math.max(0.01, out), tall: Math.max(0.06, 1 - press * 0.92) };
  }
  const size = Math.min(1, t * 5) * (k > 0.7 ? 1 - (k - 0.7) * 3.2 : 1) * 0.85;
  return { x: f.x + Math.sin(t * 3.4) * 0.5, y: f.y + t * 3.2, z: f.z, facing: f.facing + Math.sin(t * 1.7) * 0.8, pitch: 0, wide: Math.max(0.01, size), tall: Math.max(0.01, size) };
}
