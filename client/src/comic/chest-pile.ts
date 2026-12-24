// The player's unopened chests, standing by the steps of the keep where nothing may be built.
// A new one drops from above and settles, so a reward is seen in the world and not only on a button.
import { Group, Mesh, type BufferGeometry, type Scene } from 'three';
import { BODY, INK, SHADE } from './comic-shading.ts';
import { Figure, fuse, STILL } from './figure.ts';
import { block, chip, egg, turned } from './sculpt.ts';

const WOOD = 0x9a5f34, LID = 0xb4713d, IRON = 0x4d4a58, GOLD = 0xffc93c;
/** Inside KEEP_CLEAR_RADIUS, to the right of the door. */
export const CHEST_SPOT = { x: 3.1, z: 4.4 } as const;
const MOST = 3, DROP_SECONDS = 0.55, DROP_FROM = 14;
/** Where each further chest of the pile stands: sideways, up, back, turn. */
const PLACES = [[0, 0, 0, -0.45], [1.75, 0, -0.75, -0.8], [0.8, 1.32, -0.35, -0.2]] as const;

function chests(count: number): BufferGeometry {
  const f = new Figure();
  for (const [x, y, z, turn] of PLACES.slice(0, count)) {
    const put = (geo: BufferGeometry): BufferGeometry => geo.rotateY(turn).translate(x, y, z);
    f.add(put(block(1.7, 0.8, 1.1, 0.08).translate(0, 0.42, 0)), WOOD).add(put(block(1.78, 0.46, 1.18, 0.3).translate(0, 1.04, 0)), LID);
    for (const s of [-0.6, 0.6]) f.add(put(block(0.2, 1.3, 1.24, 0.12).translate(s, 0.66, 0)), IRON);
    f.add(put(block(1.82, 0.12, 1.22, 0.1).translate(0, 0.82, 0)), GOLD, STILL, 0.5).add(put(block(0.36, 0.44, 0.16, 0.12).translate(0, 0.8, 0.62)), GOLD, STILL, 0.6);
  }
  // Slats, studs and corner plates.
  for (const [x, y, z, turn] of PLACES.slice(0, count)) {
    const put = (geo: BufferGeometry): BufferGeometry => geo.rotateY(turn).translate(x, y, z);
    for (const h of [0.24, 0.5]) f.add(put(chip(1.72, 0.05, 1.13).translate(0, h, 0)), 0x6e4222);
    for (const s of [-1, 1]) {
      for (const h of [0.2, 0.55, 1.05]) f.add(put(chip(0.1, 0.1, 0.06).translate(s * 0.6, h, 0.64)), GOLD);
      f.add(put(chip(0.24, 0.24, 1.2).translate(s * 0.78, 0.12, 0)), IRON).add(put(chip(0.08, 0.3, 0.36).translate(s * 0.93, 0.6, 0)), GOLD);
    }
    f.add(put(chip(0.09, 0.16, 0.05).translate(0, 0.78, 0.72)), 0x2a1c24).add(put(chip(0.5, 0.05, 0.5).translate(0, 1.28, 0)), IRON);
  }
  // A few coins that fell out.
  for (const [x, z] of [[-1.1, 0.7], [-0.7, 1.15], [0.5, 1.2]] as const) f.add(turned(egg(0.17, 0.05, 0.17, 7, 2), 0.2, x, 0.1).translate(x, 0.07, z), GOLD, STILL, 0.5);
  return fuse(f.parts, 'static');
}

export class ChestPile {
  private root = new Group();
  private meshes: Mesh[];
  private shapes: BufferGeometry[] = [];
  private count = 0;
  private landed = 0;

  constructor(scene: Scene) {
    const first = this.shape(1);
    this.meshes = [BODY, INK, SHADE].map(material => new Mesh(first, material));
    this.meshes[2].frustumCulled = false;
    this.root.position.set(CHEST_SPOT.x, 0, CHEST_SPOT.z);
    this.root.visible = false;
    this.root.add(...this.meshes);
    scene.add(this.root);
  }

  private shape(count: number): BufferGeometry { return this.shapes[count] ??= chests(count); }

  /** Returns how strongly the pile should shine, 0 with nothing to open. */
  update(count: number, time: number): number {
    if (count !== this.count) {
      if (count > this.count) this.landed = time + DROP_SECONDS;
      this.count = count;
      if (count > 0) for (const mesh of this.meshes) mesh.geometry = this.shape(Math.min(MOST, count));
    }
    this.root.visible = count > 0;
    if (count === 0) return 0;
    const left = this.landed - time, since = -left;
    if (left > 0) {
      const t = 1 - Math.min(1, left / DROP_SECONDS);
      this.root.position.y = DROP_FROM * (1 - t * t);
      this.root.scale.set(0.92, 1.12, 0.92);
      return 0.6;
    }
    // Squashed by the landing, then an impatient hop every few seconds until it is opened.
    const squash = Math.exp(-since * 7) * Math.cos(since * 22) * 0.28, beat = (since % 3.2) / 0.42;
    const hop = since > 2 && beat < 1 ? Math.sin(beat * Math.PI) : 0;
    this.root.position.y = hop * 0.35;
    this.root.scale.set(1 + squash * 0.5, 1 - squash + hop * 0.05, 1 + squash * 0.5);
    return 0.75 + Math.exp(-since * 2.5) * 0.9;
  }
}
