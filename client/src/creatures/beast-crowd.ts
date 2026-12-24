// Draws all jointed creatures of one kind and detail level in a single batch. Every
// joint of every creature goes into one shared table that the vertex shader looks up,
// so a pack of ogres costs the same few draw calls as one ogre.
import {
  DataTexture, DynamicDrawUsage, FloatType, InstancedBufferAttribute, InstancedMesh, Matrix4, NearestFilter, RGBAFormat,
} from 'three';
import type { BufferGeometry, Material, Object3D, Scene } from 'three';
import { bodyMaterial, INK, inkMaterial, RELIEF, SHADE, shadeMaterial } from '../comic/comic-shading.ts';

/** Most creatures of one kind and detail level on screen at once. */
const CAPACITY = 128;
const TABLE_WIDTH = 1024;
/** Each joint takes three texels: the rows of its placement, without the constant last one. */
const JOINT_TEXELS = 3;

/** The joints of all creatures on screen, packed one after the other. */
class JointTable {
  readonly uniform: { value: DataTexture } = { value: this.make(4) };
  private used = 0;

  private make(rows: number): DataTexture {
    const t = new DataTexture(new Float32Array(TABLE_WIDTH * rows * 4), TABLE_WIDTH, rows, RGBAFormat, FloatType);
    t.minFilter = t.magFilter = NearestFilter;
    t.generateMipmaps = false;
    return t;
  }

  begin(): void {
    this.used = 0;
  }

  /** Stores the joints of one creature and returns where they start. */
  add(joints: ReadonlyArray<Object3D>): number {
    const start = this.used, end = start + joints.length * JOINT_TEXELS;
    let table = this.uniform.value;
    if (end > TABLE_WIDTH * table.image.height) {
      const bigger = this.make(table.image.height * 2);
      (bigger.image.data as Float32Array).set(table.image.data as Float32Array);
      table.dispose();
      table = this.uniform.value = bigger;
    }
    const data = table.image.data as Float32Array;
    let o = start * 4;
    for (const joint of joints) {
      const m = joint.matrixWorld.elements;
      for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) data[o++] = m[col * 4 + row];
    }
    this.used = end;
    return start;
  }

  upload(): void {
    if (this.used > 0) this.uniform.value.needsUpdate = true;
  }
}

export const jointTable = new JointTable();

/** Teaches a comic material to place each part by its joint in the shared table. */
function jointed<M extends Material>(material: M, name: string): M {
  const inner = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    inner.call(material, shader, renderer);
    shader.uniforms.uJoints = jointTable.uniform;
    shader.vertexShader = shader.vertexShader
      .replace('vRim = vec3(0.);', `float foe = jointStart.y;${RELIEF}`)
      .replace('#include <skinning_pars_vertex>', `
uniform highp sampler2D uJoints;
attribute vec4 skinIndex;
/** Where the joints start, then 1 for the horde and 0 for our side. */
attribute vec2 jointStart;
mat4 jointPlace() {
  int i = int(jointStart.x + .5) + int(skinIndex.x + .5) * ${JOINT_TEXELS};
  vec4 r[3];
  for (int k = 0; k < 3; k++) r[k] = texelFetch(uJoints, ivec2((i + k) % ${TABLE_WIDTH}, (i + k) / ${TABLE_WIDTH}), 0);
  return transpose(mat4(r[0], r[1], r[2], vec4(0., 0., 0., 1.)));
}`)
      .replace('#include <skinbase_vertex>', 'mat4 place = jointPlace();')
      .replace('#include <skinnormal_vertex>', 'objectNormal = mat3(place) * objectNormal;')
      .replace('#include <skinning_vertex>', 'transformed = (place * vec4(transformed, 1.)).xyz;');
  };
  material.customProgramCacheKey = () => `beast-${name}`;
  return material;
}

const BEAST_BODY = jointed(bodyMaterial(false, true), 'body');
const BEAST_INK = jointed(inkMaterial(false, 0.13), 'ink');
const BEAST_SHADE = jointed(shadeMaterial(false), 'shade');

/** Follows the quality setting, which switches the ink and shadow of single models. */
export function syncBeastPasses(): void {
  BEAST_INK.visible = INK.visible;
  BEAST_SHADE.visible = SHADE.visible;
}

export class BeastCrowd {
  private count = 0;
  private body: InstancedMesh;
  private passes: InstancedMesh[];
  private start: InstancedBufferAttribute;
  private m = new Matrix4();

  constructor(scene: Scene, source: BufferGeometry) {
    const geo = source.clone();
    this.start = new InstancedBufferAttribute(new Float32Array(CAPACITY * 2), 2).setUsage(DynamicDrawUsage);
    geo.setAttribute('jointStart', this.start);
    this.body = new InstancedMesh(geo, BEAST_BODY, CAPACITY);
    this.body.instanceMatrix.setUsage(DynamicDrawUsage);
    this.passes = [this.body, ...[BEAST_INK, BEAST_SHADE].map(material => {
      const mesh = new InstancedMesh(geo, material, 0);
      mesh.instanceMatrix = this.body.instanceMatrix;
      return mesh;
    })];
    for (const mesh of this.passes) {
      mesh.frustumCulled = false;
      mesh.visible = false;
    }
    scene.add(...this.passes);
  }

  /** Throws the shadow of a lighter copy: flat on the ground nobody can tell the two apart. */
  castFrom(lightest: BufferGeometry): void {
    const geo = lightest.clone();
    geo.setAttribute('jointStart', this.start);
    this.passes[2].geometry = geo;
  }

  begin(): void {
    this.count = 0;
  }

  /** The joints' own placements must be relative to the creature's spot on the map. */
  add(joints: ReadonlyArray<Object3D>, x: number, y: number, z: number, foe: boolean): void {
    if (this.count >= CAPACITY) return;
    this.start.setXY(this.count, jointTable.add(joints), foe ? 1 : 0);
    this.body.setMatrixAt(this.count++, this.m.makeTranslation(x, y, z));
  }

  upload(): void {
    for (const mesh of this.passes) {
      mesh.count = this.count;
      mesh.visible = this.count > 0;
    }
    if (this.count === 0) return;
    for (const attr of [this.body.instanceMatrix, this.start]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, this.count * attr.itemSize);
      attr.needsUpdate = true;
    }
  }
}
