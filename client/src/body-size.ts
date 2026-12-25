// How large bodies are drawn, against the size the rules have them at.
import type { ActorDef } from '../../shared/actor-types.ts';

/** Bodies are drawn larger than their collision size so they read from the siege camera. */
export const VISUAL_SCALE = 1.3;
/** Heroes are built taller than the ranks already, so they need less of it to stand out. */
const HERO_SHARE = 0.9;
export const drawnScale = (def: ActorDef): number => def.scale * VISUAL_SCALE * (def.cls === 'hero' ? HERO_SHARE : 1);
