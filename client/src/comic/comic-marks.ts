// Drawn marks of a fight: slashes, stabs, claw lines, impact stars, clouds and bolts, each with
// an ink edge, a colour and a white core. All of them share one instanced mesh and one draw call.
import { elevation, heightShader, surfaceY } from './terrain.ts';
import {
  DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type Color, type Scene,
} from 'three';
import { Color as Tint } from 'three';

export const SHAPES = { slash: 0, thrust: 1, claw: 2, wave: 3, star: 4, puff: 5, ice: 6, bite: 7, bolt: 8, cross: 9 } as const;
export type Shape = keyof typeof SHAPES;
interface Mark { shape: number; color: Color; age: number; life: number; seed: number; x: number; y: number; z: number; sx: number; sy: number; q: Quaternion; upright: boolean }

const MAX = 700;
const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2), UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, 1);

const material = (): ShaderMaterial => new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide,
  uniforms: { uElevation: { value: elevation } },
  vertexShader: `${heightShader}
attribute vec3 tint; attribute vec3 info; varying vec2 vP; varying vec3 vTint; varying vec3 vInfo;
void main() {
  vP = position.xy; vTint = tint; vInfo = info;
  vec4 p = instanceMatrix * vec4(position, 1.);
  if (info.z < 0.) { p.y += surface(p.xz); vInfo.z = -info.z - 1.; }
  gl_Position = projectionMatrix * modelViewMatrix * p;
}`,
  // v is how deep a point lies inside the shape: 0 on its edge, 1 in its middle.
  fragmentShader: `varying vec2 vP; varying vec3 vTint; varying vec3 vInfo;
float tri(float x) { return abs(fract(x) * 2. - 1.); }
float hash(float n) { return fract(sin(n * 91.7) * 4375.5); }
void main() {
  vec2 p = vP; float shape = vInfo.x, t = vInfo.y, seed = vInfo.z, r = length(p), v = -1.;
  float open = 1. - pow(1. - min(1., t * 1.7), 3.), shut = smoothstep(.45, 1., t), ang = atan(p.x, p.y);
  if (shape < .5) {
    float head = mix(1.5, -1.75, open), len = mix(2.5, .5, shut), k = (ang - head) / len;
    if (k > 0. && k < 1.) v = 1. - abs(r - .74 + k * .05) / (.25 * pow(1. - k, .7) * (1. - shut * .7) * smoothstep(0., .06, k) + .001);
  } else if (shape < 1.5) {
    float head = mix(-.5, 1., open), tail = mix(-1., .8, shut), k = (p.y - tail) / max(.01, head - tail);
    if (k > 0. && k < 1.) v = 1. - abs(p.x) / (.3 * pow(k, .8) * smoothstep(1., .72, k) + .001);
  } else if (shape < 2.5) {
    for (int i = -1; i <= 1; i++) {
      float x = p.x - float(i) * .42 - .22 * p.y * p.y + .1, lo = mix(.95, -.95, open) - abs(float(i)) * -.12, hi = mix(.95, -.7, shut);
      float k = (p.y - lo) / max(.01, hi - lo);
      if (k > 0. && k < 1.) v = max(v, 1. - abs(x) / (.17 * sin(k * 3.1416) + .001));
    }
  } else if (shape < 3.5) {
    float edge = mix(.2, .9, open) * (1. - .13 * tri(ang * 1.75 + seed));
    v = 1. - abs(r - edge) / (.2 * (1. - t) + .002);
  } else if (shape < 4.5) {
    float R = mix(.34, .98, pow(tri(ang * 1.4324 + seed), 1.6) * (.72 + .28 * hash(floor(ang * 1.4324 + seed)))) * mix(.4, 1., open);
    v = (R - r) / R; if (r < shut * .8) v = -1.;
  } else if (shape < 5.5) {
    float R = (.72 + .24 * abs(sin(ang * 3.5 + seed * 6.))) * mix(.35, 1., open);
    v = (R - r) / (R * .8);
    vec2 h = p - vec2(sin(seed * 6.) * .2, .12); float hole = shut * 1.25 * (.8 + .2 * sin(ang * 5.));
    if (length(h) < hole) v = -1.; else v = min(v, (length(h) - hole) * 3. + step(hole, .001) * 3.);
  } else if (shape < 6.5) {
    float s = abs(cos(ang * 3. + seed)), R = (.2 + .78 * pow(s, 9.)) * mix(.3, 1., open);
    v = (R - r) / (R * .75); if (r < shut * .9) v = -1.;
  } else if (shape < 7.5) {
    float gap = mix(.62, .3, min(1., t * 3.2)) + .3 * p.x * p.x, y = abs(p.y) - gap, tooth = .42 * tri(p.x * 2.1 + step(0., p.y) * .5) * (1. - .5 * p.x * p.x), jaw = .24 * (1. - p.x * p.x) * (1. - shut);
    if (abs(p.x) < .95 && y > -tooth && y < jaw) v = min(1., min((y + tooth) * 3., (jaw - y) * 5.));
  } else if (shape < 8.5) {
    float cell = (p.y + 1.) * 3.5, i = floor(cell), j = floor(t * 9.), a = hash(i + seed * 40. + j) - .5, b = hash(i + 1. + seed * 40. + j) - .5, ends = smoothstep(1., .75, abs(p.y));
    v = 1. - abs(p.x - mix(a, b, fract(cell)) * 1.15 * ends) / (.34 * (1. - t * .8));
  } else {
    float a = abs(p.x), b = abs(p.y), k = max(a, b) / mix(.4, 1., open);
    v = k < 1. ? 1. - min(a, b) / (.2 * (1. - k) * (1. - shut * .8) + .012) : -1.;
  }
  if (v <= 0.) discard;
  // A bright mark burns white in the middle; a dark one, such as smoke or a curse, only gets a little lighter.
  float hot = mix(.14, .82, smoothstep(.17, .28, dot(vTint, vec3(.2126, .7152, .0722))));
  vec3 col = v < .2 ? vec3(.012, .006, .02) : v < .66 ? vTint : mix(vTint, vec3(1.), hot);
  gl_FragColor = vec4(col, 1. - smoothstep(.82, 1., t));
  #include <colorspace_fragment>
}`,
});

export class ComicMarks {
  private mesh: InstancedMesh;
  private marks: Mark[] = [];
  private spare: Mark[] = [];
  private tint = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(DynamicDrawUsage);
  private info = new InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(DynamicDrawUsage);
  private view = new Quaternion();
  private toward = new Vector3();
  private m = new Matrix4();
  private p = new Vector3();
  private s = new Vector3();
  private t = new Quaternion();
  private d = new Vector3();
  private side = new Vector3();

  constructor(scene: Scene) {
    const geo = new PlaneGeometry(2, 2, 7, 7);
    geo.setAttribute('tint', this.tint);
    geo.setAttribute('info', this.info);
    this.mesh = new InstancedMesh(geo, material(), MAX);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.count = 0;
    this.mesh.onBeforeRender = (_r, _s, camera) => { this.view.setFromRotationMatrix(camera.matrixWorld); };
    scene.add(this.mesh);
  }

  /** `delay` holds the mark back; a full page drops new marks rather than old ones. */
  private add(shape: Shape, x: number, y: number, z: number, sx: number, sy: number, color: number, life: number, delay: number): Mark | null {
    if (this.marks.length >= MAX) return null;
    const k = this.spare.pop() ?? { shape: 0, color: new Tint(), age: 0, life: 0, seed: 0, x: 0, y: 0, z: 0, sx: 0, sy: 0, q: new Quaternion(), upright: false };
    k.shape = SHAPES[shape]; k.color.setHex(color); k.age = -delay; k.life = life; k.seed = Math.random();
    k.x = x; k.y = y; k.z = z; k.sx = sx; k.sy = sy; k.upright = false;
    this.marks.push(k);
    return k;
  }

  /** Lies level in front of a body, its top edge pointing where the body faces. `roll` tips it to one side. */
  swing(shape: Shape, x: number, y: number, z: number, facing: number, roll: number, size: number, color: number, life: number, mirrored = false): void {
    const k = this.add(shape, x, y, z, mirrored ? -size : size, size, color, life, 0);
    if (k) k.q.setFromAxisAngle(UP, facing).multiply(this.t.setFromAxisAngle(AHEAD, roll)).multiply(FLAT);
  }

  /** Flat on the ground. */
  ground(shape: Shape, x: number, y: number, z: number, size: number, color: number, life: number, delay = 0): void {
    const k = this.add(shape, x, y - surfaceY(x, z) + 0.22, z, size, size, color, life, delay);
    if (k) {
      k.q.copy(FLAT);
      k.seed = -1 - k.seed; // Sign flags a projected mark without a second instance buffer.
    }
  }

  /** Turned to the viewer and drawn a little in front of the body it is on. */
  face(shape: Shape, x: number, y: number, z: number, size: number, color: number, life: number, delay = 0): void {
    const k = this.add(shape, x, y, z, size, size, color, life, delay);
    if (k) k.upright = true;
  }

  /** A jagged bolt between two points, its flat side to the viewer. */
  bolt(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, width: number, color: number, life = 0.24): void {
    this.d.set(x2 - x1, y2 - y1, z2 - z1);
    const long = this.d.length();
    if (long < 0.1) return;
    const k = this.add('bolt', (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, width, long / 2, color, life, 0);
    if (!k) return;
    this.d.divideScalar(long);
    this.side.crossVectors(this.d, this.toward.set(0, 0, 1).applyQuaternion(this.view)).normalize();
    this.toward.crossVectors(this.side, this.d);
    k.q.setFromRotationMatrix(this.m.makeBasis(this.side, this.d, this.toward));
  }

  update(dt: number): void {
    this.toward.set(0, 0, 1).applyQuaternion(this.view);
    let n = 0;
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const k = this.marks[i];
      k.age += dt;
      if (k.age >= k.life) { this.spare.push(k); this.marks[i] = this.marks[this.marks.length - 1]; this.marks.pop(); continue; }
      if (k.age < 0) continue;
      this.p.set(k.x, k.y, k.z);
      if (k.upright) this.p.addScaledVector(this.toward, 0.6 + k.sx * 0.5);
      this.mesh.setMatrixAt(n, this.m.compose(this.p, k.upright ? this.view : k.q, this.s.set(k.sx, k.sy, 1)));
      this.tint.setXYZ(n, k.color.r, k.color.g, k.color.b);
      this.info.setXYZ(n++, k.shape, k.age / k.life, k.seed);
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n === 0) return;
    for (const attr of [this.mesh.instanceMatrix, this.tint, this.info]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, n * attr.itemSize);
      attr.needsUpdate = true;
    }
  }

  get count(): number { return this.marks.length; }
}
