// Draws every rank-and-file fighter on the map, whatever its kind, with one call for the
// bodies, one for the ink and one for the shadows. All models share one set of buffers and
// all fighters one table; a list tells the graphics card which model goes with which rows.
import { BufferAttribute, BufferGeometry, DataTexture, FloatType, Mesh, NearestFilter, RGBAFormat } from 'three';
import type { Color, Material, Scene, WebGLRenderer } from 'three';
import { CROWD_BODY, CROWD_INK, CROWD_SHADE, RELIEF } from './comic/comic-shading.ts';

const TABLE_WIDTH = 1024;
/**
 * Per fighter: place and turn, then width, height, phase and stride, then tint and strike, then tilt, strike phase,
 * hurt and suppleness. The horde has FOE added to its suppleness, which itself never goes above 1.
 */
const FOE = 2;
const TEXELS = 4, FLOATS = TEXELS * 4;
/** The first two rows of the table say where the fighters of each draw start: bodies and ink, then shadows. */
const HEADER_ROWS = 2;
const LAYOUT = { position: 3, normal: 3, color: 3, glow: 1, rig: 4 } as const;
type Attribute = keyof typeof LAYOUT;
const ATTRIBUTES = Object.keys(LAYOUT) as Attribute[];

/** How one fighter is drawn this frame. */
export interface Placement {
  x: number; y: number; z: number; facing: number; pitch: number; wide: number; tall: number;
  /** Walk phase, how much of it shows, strike phase, how much of that shows. */
  phase: number; stride: number; blow: number; strike: number;
  /** Thrown back by a hit, 0 to 1. */ flinch: number; supple: number; tint: Color; foe: boolean;
}

/** One model at one detail level, and the fighters that wear it this frame. */
interface Shape { first: number; corners: number; bodies: Float32Array; used: number }
/** The detail levels of one kind, full first. */
export type Kind = Shape[];

interface MultiDraw {
  multiDrawElementsInstancedWEBGL(mode: number, counts: Int32Array, countsAt: number, type: number, offsets: Int32Array, offsetsAt: number, instances: Int32Array, instancesAt: number, draws: number): void;
}

/** What one pass draws: matching lists of index counts, byte offsets and fighters. */
class DrawList {
  counts = new Int32Array(TABLE_WIDTH);
  offsets = new Int32Array(TABLE_WIDTH);
  instances = new Int32Array(TABLE_WIDTH);
  length = 0;

  add(shape: Shape, fighters: number): void {
    this.counts[this.length] = shape.corners;
    this.offsets[this.length] = shape.first * 4;
    this.instances[this.length++] = fighters;
  }

  draw(renderer: WebGLRenderer): void {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const multi = renderer.extensions.get('WEBGL_multi_draw') as MultiDraw | null;
    if (multi) {
      multi.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, this.counts, 0, gl.UNSIGNED_INT, this.offsets, 0, this.instances, 0, this.length);
    } else {
      const at = gl.getUniformLocation(gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram, 'uDraw');
      for (let i = 0; i < this.length; i++) {
        gl.uniform1i(at, i);
        gl.drawElementsInstanced(gl.TRIANGLES, this.counts[i], gl.UNSIGNED_INT, this.offsets[i], this.instances[i]);
      }
    }
    // Keeps the triangle count on the performance line honest.
    let corners = 0;
    for (let i = 0; i < this.length; i++) corners += this.counts[i] * this.instances[i];
    renderer.info.render.triangles += corners / 3;
  }
}

export class CrowdPool {
  private table: { value: DataTexture };
  private kinds: Kind[] = [];
  private data = Object.fromEntries(ATTRIBUTES.map(a => [a, new Float32Array(LAYOUT[a] * 65536)])) as Record<Attribute, Float32Array>;
  private index = new Uint32Array(262144);
  /** The first corner is a triangle without area, which three draws in place of the real thing. */
  private corners = 3;
  /** How many of the corners the graphics card has; sending them is slow, so models go over in few big loads. */
  private sent = 0;
  private vertices = 1;
  private meshes: Mesh[];
  private stand = new DrawList();
  private shadow = new DrawList();

  constructor(scene: Scene) {
    this.table = { value: this.makeTable(HEADER_ROWS + 4) };
    const passes = [[CROWD_BODY, 0, this.stand], [CROWD_INK, 0, this.stand], [CROWD_SHADE, 1, this.shadow]] as const;
    this.meshes = passes.map(([material, header, list]) => {
      this.teach(material, header);
      const mesh = new Mesh(new BufferGeometry(), material);
      mesh.frustumCulled = false;
      mesh.visible = false;
      // Three has set up the shader, buffers and table by now, so only the real draw is left.
      mesh.onAfterRender = renderer => list.draw(renderer);
      return mesh;
    });
    this.renew();
    scene.add(...this.meshes);
  }

  /** Adds a model; pass the kind to add a lighter copy of it, lightest last. */
  add(geo: BufferGeometry, kind?: Kind): Kind {
    const verts = geo.attributes.position.count, source = geo.index!, first = this.corners;
    for (const a of ATTRIBUTES) {
      while ((this.vertices + verts) * LAYOUT[a] > this.data[a].length) this.data[a] = doubled(this.data[a], new Float32Array(this.data[a].length * 2));
      this.data[a].set(geo.attributes[a].array as Float32Array, this.vertices * LAYOUT[a]);
    }
    while (this.corners + source.count > this.index.length) this.index = doubled(this.index, new Uint32Array(this.index.length * 2));
    for (let i = 0; i < source.count; i++) this.index[this.corners + i] = source.getX(i) + this.vertices;
    this.vertices += verts;
    this.corners += source.count;
    const shape: Shape = { first, corners: source.count, bodies: new Float32Array(FLOATS * 16), used: 0 };
    if (kind) kind.push(shape);
    else this.kinds.push(kind = [shape]);
    return kind;
  }

  /** Sends the models added so far. One that is needed sooner goes over by itself. */
  send(): void {
    if (this.sent < this.corners) this.renew();
  }

  begin(): void {
    for (const kind of this.kinds) for (const shape of kind) shape.used = 0;
  }

  place(kind: Kind, level: number, p: Readonly<Placement>): void {
    let shape = kind[Math.min(level, kind.length - 1)];
    // A lighter copy still waiting to be sent is no reason to send everything now.
    if (shape.first >= this.sent) shape = kind[0];
    const at = shape.used++ * FLOATS;
    if (at >= shape.bodies.length) shape.bodies = doubled(shape.bodies, new Float32Array(shape.bodies.length * 2));
    const b = shape.bodies;
    b[at] = p.x; b[at + 1] = p.y; b[at + 2] = p.z; b[at + 3] = p.facing;
    b[at + 4] = p.wide; b[at + 5] = p.tall; b[at + 6] = p.phase; b[at + 7] = p.stride;
    b[at + 8] = p.tint.r; b[at + 9] = p.tint.g; b[at + 10] = p.tint.b; b[at + 11] = p.strike;
    b[at + 12] = p.pitch; b[at + 13] = p.blow; b[at + 14] = p.flinch; b[at + 15] = p.supple + (p.foe ? FOE : 0);
  }

  /** Packs this frame's fighters into the table, those of one kind side by side. */
  upload(): void {
    let total = 0, missing = false;
    for (const kind of this.kinds) for (const shape of kind) {
      total += shape.used;
      if (shape.used > 0 && shape.first >= this.sent) missing = true;
    }
    if (missing) this.renew();
    const rows = HEADER_ROWS + Math.ceil(total * TEXELS / TABLE_WIDTH);
    let table = this.table.value;
    if (rows > table.image.height) {
      table.dispose();
      table = this.table.value = this.makeTable(rows * 2);
    }
    const data = table.image.data as Float32Array, body = HEADER_ROWS * TABLE_WIDTH * 4;
    this.stand.length = this.shadow.length = 0;
    let next = 0;
    for (const kind of this.kinds) {
      const start = next;
      for (const shape of kind) {
        if (shape.used === 0) continue;
        data[this.stand.length * 4] = next;
        data.set(shape.bodies.subarray(0, shape.used * FLOATS), body + next * FLOATS);
        this.stand.add(shape, shape.used);
        next += shape.used;
      }
      if (next === start) continue;
      // Shadows come from the lightest copy: flat on the ground nobody can tell the two apart.
      data[(TABLE_WIDTH + this.shadow.length) * 4] = start;
      const lightest = kind[kind.length - 1];
      this.shadow.add(lightest.first < this.sent ? lightest : kind[0], next - start);
    }
    for (const mesh of this.meshes) mesh.visible = total > 0;
    if (total > 0) table.needsUpdate = true;
  }

  private makeTable(rows: number): DataTexture {
    const t = new DataTexture(new Float32Array(TABLE_WIDTH * rows * 4), TABLE_WIDTH, rows, RGBAFormat, FloatType);
    t.minFilter = t.magFilter = NearestFilter;
    t.generateMipmaps = false;
    return t;
  }

  /** Puts all models into a new geometry; buffers cannot grow on the graphics card. */
  private renew(): void {
    const geo = new BufferGeometry(), old = this.meshes[0].geometry;
    for (const a of ATTRIBUTES) geo.setAttribute(a, new BufferAttribute(this.data[a].slice(0, this.vertices * LAYOUT[a]), LAYOUT[a]));
    geo.setIndex(new BufferAttribute(this.index.slice(0, this.corners), 1));
    geo.setDrawRange(0, 3);
    for (const mesh of this.meshes) mesh.geometry = geo;
    old.dispose();
    this.sent = this.corners;
  }

  /** Makes a crowd material read its fighter from the table instead of per-instance buffers. */
  private teach(material: Material, header: number): void {
    const inner = material.onBeforeCompile, key = material.customProgramCacheKey();
    (material as Material & { extensions: { multiDraw: boolean } }).extensions = { multiDraw: true };
    material.onBeforeCompile = (shader, renderer) => {
      inner.call(material, shader, renderer);
      const listed = renderer.extensions.has('WEBGL_multi_draw');
      shader.uniforms.uFighters = this.table;
      shader.vertexShader = shader.vertexShader
        .replace('attribute vec3 act; attribute vec4 mood;', `
#define USE_INSTANCING
uniform highp sampler2D uFighters;
${listed ? '#define DRAW gl_DrawID' : 'uniform int uDraw;\n#define DRAW uDraw'}
mat4 instanceMatrix; vec3 act; vec4 mood; vec3 fighterTint; float foe;
vec4 fighterTexel(int i) { return texelFetch(uFighters, ivec2(i % ${TABLE_WIDTH}, i / ${TABLE_WIDTH} + ${HEADER_ROWS}), 0); }
void readFighter() {
  int i = (int(texelFetch(uFighters, ivec2(DRAW, ${header}), 0).x + .5) + gl_InstanceID) * ${TEXELS};
  vec4 spot = fighterTexel(i), size = fighterTexel(i + 1), look = fighterTexel(i + 2), more = fighterTexel(i + 3);
  foe = step(1.5, more.w); more.w -= foe * ${FOE.toFixed(1)};
  float pitch = more.x, c = cos(spot.w), s = sin(spot.w), cp = cos(pitch), sp = sin(pitch);
  instanceMatrix = mat4(vec4(c, 0., -s, 0.) * size.x, vec4(s * sp, cp, c * sp, 0.) * size.y, vec4(s * cp, -sp, c * cp, 0.) * size.x, vec4(spot.xyz, 1.));
  act = vec3(size.zw, look.w); mood = vec4(more.yzw, 0.); fighterTint = look.rgb;
}`)
        .replace('void main() {', 'void main() {\n  readFighter();')
        .replace('vGlow = glow;', `vGlow = glow;${RELIEF}\n  vColor.rgb *= fighterTint;`);
    };
    material.customProgramCacheKey = () => `pool-${header}-${key}`;
  }
}

function doubled<T extends Float32Array | Uint32Array>(from: T, to: T): T {
  to.set(from);
  return to;
}
