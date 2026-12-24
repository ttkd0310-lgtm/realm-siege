// Uniform grid over the battlefield for neighbour queries.
import { WORLD_HALF } from '../../shared/game-constants.ts';
import type { Entity } from './sim-types.ts';

const CELL = 8;
const SIZE = Math.ceil((WORLD_HALF * 2) / CELL);

export class SpatialHash {
  private readonly buckets: Entity[][] = Array.from({ length: SIZE * SIZE }, () => []);

  rebuild(entities: ReadonlyArray<Entity>): void {
    for (const b of this.buckets) b.length = 0;
    for (const e of entities) {
      if (e.alive) this.buckets[this.index(e.x, e.z)].push(e);
    }
  }

  private index(x: number, z: number): number {
    const cx = Math.max(0, Math.min(SIZE - 1, Math.floor((x + WORLD_HALF) / CELL)));
    const cz = Math.max(0, Math.min(SIZE - 1, Math.floor((z + WORLD_HALF) / CELL)));
    return cz * SIZE + cx;
  }

  /** Calls visit for every living entity within radius of the point. */
  forEachNear(x: number, z: number, radius: number, visit: (e: Entity, distSq: number) => void): void {
    const x0 = Math.max(0, Math.floor((x - radius + WORLD_HALF) / CELL));
    const x1 = Math.min(SIZE - 1, Math.floor((x + radius + WORLD_HALF) / CELL));
    const z0 = Math.max(0, Math.floor((z - radius + WORLD_HALF) / CELL));
    const z1 = Math.min(SIZE - 1, Math.floor((z + radius + WORLD_HALF) / CELL));
    const r2 = radius * radius;
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        const bucket = this.buckets[cz * SIZE + cx];
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (!e.alive) continue;
          const dx = e.x - x, dz = e.z - z;
          const d2 = dx * dx + dz * dz;
          if (d2 <= r2) visit(e, d2);
        }
      }
    }
  }

  /** Nearest living entity that passes the filter, or null. */
  nearest(x: number, z: number, radius: number, accept: (e: Entity) => boolean): Entity | null {
    let best: Entity | null = null;
    let bestD = Infinity;
    this.forEachNear(x, z, radius, (e, d2) => {
      if (d2 < bestD && accept(e)) { best = e; bestD = d2; }
    });
    return best;
  }

  countNear(x: number, z: number, radius: number, accept: (e: Entity) => boolean): number {
    let n = 0;
    this.forEachNear(x, z, radius, e => { if (accept(e)) n++; });
    return n;
  }
}
