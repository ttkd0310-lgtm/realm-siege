// Many lights of one shape in a single draw call. Refilled every frame: begin, add, end.
// With additive light a fading piece is simply a darker one, so strength goes into the colour.
import {
  BufferGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, ShaderMaterial, type Material, type Quaternion, type Scene, type Vector3,
} from 'three';

export class GlowBatch {
  private mesh: InstancedMesh;
  private extra = new Map<string, InstancedBufferAttribute>();
  private tint: InstancedBufferAttribute;
  private n = 0;
  private max: number;
  private m = new Matrix4();

  /** `extra` names further values each piece carries to its shader, with how many numbers they take. */
  constructor(scene: Scene, geo: BufferGeometry, material: Material, max: number, extra: Record<string, number> = {}, order = 0) {
    this.max = max;
    this.mesh = new InstancedMesh(geo, material, max);
    this.tint = new InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(DynamicDrawUsage);
    // Three's own materials read the colour as instanceColor, hand-written ones as `tint`.
    if (material instanceof ShaderMaterial) geo.setAttribute('tint', this.tint); else this.mesh.instanceColor = this.tint;
    for (const [name, size] of Object.entries(extra)) {
      const attr = new InstancedBufferAttribute(new Float32Array(max * size), size).setUsage(DynamicDrawUsage);
      geo.setAttribute(name, attr);
      this.extra.set(name, attr);
    }
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  begin(): void { this.n = 0; }

  /** Returns the number of the piece, for `set`. With every place taken the last one is used again. */
  add(at: Vector3, turn: Quaternion, size: Vector3, color: Color, strength: number): number {
    const i = Math.min(this.n, this.max - 1);
    this.mesh.setMatrixAt(i, this.m.compose(at, turn, size));
    this.tint.setXYZ(i, color.r * strength, color.g * strength, color.b * strength);
    this.n = i + 1;
    return i;
  }

  set(name: string, i: number, ...values: number[]): void { this.extra.get(name)!.set(values, i * values.length); }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n === 0) return;
    for (const attr of [this.mesh.instanceMatrix, this.tint, ...this.extra.values()]) attr.needsUpdate = true;
  }
}
