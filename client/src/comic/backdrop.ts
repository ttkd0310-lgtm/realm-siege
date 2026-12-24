// Everything beyond the battlefield: a faceted storm sky, crags, far ranges and drifting mist.
// It gives the field depth, and a pale horizon for dark monsters to stand out against.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  PlaneGeometry, Quaternion, ShaderMaterial, Vector3,
} from 'three';
import { BODY, CRAG_INK } from './comic-shading.ts';
import { Figure, fuse } from './figure.ts';
import { hash } from './landscape.ts';
import { bone, egg, loft } from './sculpt.ts';

/** Smooth value noise for cloud shapes. */
function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const row = (j: number): number => hash(ix, iy + j) * (1 - sx) + hash(ix + 1, iy + j) * sx;
  return row(0) * (1 - sy) + row(1) * sy;
}

/** One flat colour per facet, for fair weather and for the storm; the shader blends the two. */
function makeSky(mood: { value: number }): Mesh {
  const geo = new IcosahedronGeometry(1, 17), pos = geo.attributes.position as BufferAttribute, n = pos.count;
  const day = new Float32Array(n * 3), storm = new Float32Array(n * 3), c = new Color(), d = new Color(), at = new Vector3();
  for (let i = 0; i < n; i += 3) {
    at.set(0, 0, 0);
    for (let k = 0; k < 3; k++) at.add(new Vector3().fromBufferAttribute(pos, i + k));
    at.normalize();
    const up = Math.max(0, at.y), a = Math.atan2(at.x, -at.z), wide = 3.2 / (0.35 + up);
    const cloud = noise(at.x * wide + 9, at.z * wide + 4) * 0.65 + noise(at.x * wide * 2.3, at.z * wide * 2.3) * 0.35;
    const jitter = (hash(i, 5) - 0.5) * 0.05;
    c.setHex(0xcfe8f2).lerp(d.setHex(0x5aa6dc), Math.min(1, up * 1.9));
    if (cloud > 0.56) c.lerp(d.setHex(0xffffff), Math.min(0.85, (cloud - 0.56) * 6));
    c.offsetHSL(0, 0, jitter * 0.5);
    day.set([c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b], i * 3);
    // Storm: a pale band on the horizon under a heavy lid, torn open to the north.
    c.setHex(0x7f9cc4).lerp(d.setHex(0x2b4170), Math.min(1, up * 3.4)).lerp(d.setHex(0x1b2a4c), Math.max(0, Math.min(1, (cloud - 0.42) * 2.4)) * Math.min(1, up * 5));
    const tear = Math.hypot((a - 0.35) * 1.1, (up - 0.42) * 2.1) + (cloud - 0.5) * 0.3;
    if (tear < 0.42) c.lerp(d.setHex(tear < 0.2 ? 0xe2f6ff : 0x86b8e6), tear < 0.2 ? 0.95 : 0.75);
    c.offsetHSL(0, 0, jitter);
    storm.set([c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('day', new BufferAttribute(day, 3));
  geo.setAttribute('storm', new BufferAttribute(storm, 3));
  const sky = new Mesh(geo, new ShaderMaterial({
    uniforms: { uMood: mood }, depthWrite: false, side: 2,
    vertexShader: `attribute vec3 day; attribute vec3 storm; uniform float uMood; varying vec3 vTone;
void main() { vTone = mix(day, storm, uMood); vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`,
    fragmentShader: `varying vec3 vTone;
void main() { gl_FragColor = vec4(vTone, 1.);\n#include <colorspace_fragment>\n}`,
  }));
  sky.frustumCulled = false;
  // Drawn after the solid world, so hidden sky costs nothing.
  sky.renderOrder = 1;
  return sky;
}

/** A tall split rock with grass on its shoulders and a few bent pines. */
function crag(seed: number): Figure {
  const fig = new Figure(), tone = [0x8d8378, 0x7b726b, 0x9c9184];
  const spire = (x: number, z: number, r: number, h: number, k: number): void => {
    const lean = (hash(seed, k) - 0.5) * 0.25;
    const ring = (t: number, w: number): [number, number, number, number, number] => [h * t, r * w, r * w * 0.86, lean * h * t * 0.4, (hash(seed + k, t * 10) - 0.5) * r * 0.16];
    fig.add(loft([ring(0, 1.25), ring(0.16, 1.02), ring(0.2, 0.92), ring(0.45, 0.84), ring(0.5, 0.7), ring(0.78, 0.6), ring(0.84, 0.46), ring(1, 0.3), ring(1.02, 0.08)], 7).rotateY(seed + k).translate(x, 0, z), tone[(seed + k) % 3]);
    // Moss lies on some shoulders and on the very top, never all the way round.
    fig.add(egg(r * 0.4, h * 0.03, r * 0.34, 7, 3).translate(x + lean * h * 0.4, h * 1.01, z), 0x6f9650);
    for (const [t, w, a] of [[0.19, 0.85, 0.5], [0.49, 0.66, -0.6], [0.82, 0.42, 0.9]] as const) {
      const b = a + (hash(seed, k + 60) - 0.5) * 2;
      fig.add(egg(r * w * 0.5, h * 0.022, r * w * 0.4, 7, 3).translate(x + lean * h * t * 0.4 + Math.sin(b) * r * w * 0.72, h * t, z + Math.cos(b) * r * w * 0.62), 0x5f8544);
    }
    for (let i = 0; i < 2; i++) {
      const a = 0.4 + hash(seed, k * 5 + i) * 2.4 - 1.2, t = i ? 0.48 : 0.82, w = i ? 0.74 : 0.5, px = x + Math.sin(a) * r * w, pz = z + Math.cos(a) * r * w, y = h * t;
      fig.add(bone([px, y - 0.4, pz], [px + Math.sin(a) * 1.6, y + 3, pz + 0.6], 0.32, 0.2, 5), 0x5c4030);
      // A ledge of broken rock juts out under every pine.
      fig.add(egg(r * 0.24, h * 0.035, r * 0.2, 6, 3).translate(px, y - h * 0.02, pz), tone[(seed + k + 1) % 3]);
      fig.add(egg(1.5, 0.5, 1.2, 7, 3).translate(px + Math.sin(a) * 2.7, y + 2.7, pz + 1), 0x3f6c3c);
      fig.add(egg(2, 0.7, 1.6, 7, 3).translate(px + Math.sin(a) * 1.8, y + 3.4, pz + 0.6), 0x4a7a45);
      fig.add(egg(1.3, 0.55, 1.1, 7, 3).translate(px + Math.sin(a) * 0.9, y + 4.3, pz + 0.4), 0x588a4e);
    }
  };
  spire(0, 0, 13, 40, 0);
  spire(-13, 5, 9, 25, 1);
  spire(12, 6, 10, 18, 2);
  spire(3, 13, 8, 9, 3);
  return fig;
}

/** Angle from north (radians), distance, size and shape; the south stays low so it never hides the field. */
const CRAGS: ReadonlyArray<[number, number, number, number]> = [
  [-0.42, 158, 1.15, 0], [0.5, 172, 1.05, 1], [-0.85, 176, 1.35, 1], [0.95, 168, 1.2, 0], [-1.3, 166, 0.95, 0], [1.38, 178, 1, 1],
  [-1.85, 172, 0.85, 1], [1.95, 170, 0.8, 0], [0.12, 225, 1.5, 1], [-0.2, 232, 1.35, 0],
];

function makeRanges(root: Group): void {
  // Two flat cut-out ranges, paler the farther they stand.
  for (const [radius, tall, seed, color] of [[330, 85, 3, 0x6d7f86], [440, 150, 8, 0x8ea2aa]] as const) {
    const n = 72, p: number[] = [];
    const peak = (i: number): number => tall * (0.35 + noise((i % n) * 0.42, seed) * 0.6 + (i % 2) * 0.13);
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map(k => (k / n) * Math.PI * 2);
      const [ax, az, bx, bz] = [Math.sin(a) * radius, -Math.cos(a) * radius, Math.sin(b) * radius, -Math.cos(b) * radius];
      p.push(ax, -5, az, bx, -5, bz, bx, peak(i + 1), bz, ax, -5, az, bx, peak(i + 1), bz, ax, peak(i), az);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    root.add(new Mesh(geo, new MeshBasicMaterial({ color, side: 2 })));
  }
}

function softTexture(): CanvasTexture {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!;
  canvas.width = canvas.height = 64;
  const fade = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,.9)');
  fade.addColorStop(0.5, 'rgba(255,255,255,.35)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

export class Backdrop {
  readonly root = new Group();
  private mood = { value: 0 };
  private mist: InstancedMesh<PlaneGeometry, MeshBasicMaterial>;
  private rays = new Group();
  private rayMat: ShaderMaterial;
  private time = 0;
  private rich = true;

  constructor() {
    this.root.add(makeSky(this.mood));
    makeRanges(this.root);
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0);
    for (const shape of [0, 1]) {
      const geo = fuse(crag(shape * 3 + 1).parts, 'static'), spots = CRAGS.filter(c => c[3] === shape);
      for (const material of [BODY, CRAG_INK]) {
        const mesh = new InstancedMesh(geo, material, spots.length);
        spots.forEach(([a, r, size], i) => mesh.setMatrixAt(i, m.compose(new Vector3(Math.sin(a) * r, -1, -Math.cos(a) * r), q.setFromAxisAngle(up, a * -1 + i), new Vector3(size, size, size))));
        mesh.computeBoundingSphere();
        this.root.add(mesh);
      }
    }
    // Banks of mist at the feet of the crags.
    this.mist = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: softTexture(), transparent: true, depthWrite: false, opacity: 0.4, fog: false }), 20);
    for (let i = 0; i < 20; i++) {
      const a = (i / 19 - 0.5) * 4.4, r = 142 + hash(i, 91) * 45;
      this.mist.setMatrixAt(i, m.compose(new Vector3(Math.sin(a) * r, 7 + hash(i, 92) * 9, -Math.cos(a) * r), q.setFromAxisAngle(up, -a), new Vector3(75 + hash(i, 93) * 45, 24 + hash(i, 94) * 16, 1)));
    }
    this.mist.renderOrder = 2;
    this.mist.computeBoundingSphere();
    this.root.add(this.mist);
    // Shafts of light through the torn clouds.
    this.rayMat = new ShaderMaterial({
      transparent: true, depthWrite: false, side: 2, blending: AdditiveBlending, uniforms: { uAlpha: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 vUv; uniform float uAlpha; void main() { float a = smoothstep(0., .35, vUv.x) * smoothstep(1., .65, vUv.x) * smoothstep(0., .5, vUv.y); gl_FragColor = vec4(vec3(.75, .95, 1.) * a * uAlpha, 1.); }',
    });
    for (let i = 0; i < 6; i++) {
      const ray = new Mesh(new PlaneGeometry(10 + (i % 3) * 7, 190), this.rayMat);
      ray.position.set(62 + (i - 2.5) * 24, 78, -205);
      ray.rotation.z = (i - 2.5) * 0.13;
      ray.renderOrder = 2;
      this.rays.add(ray);
    }
    this.root.add(this.rays);
  }

  /** Mist and light shafts are the see-through part, so a weak machine goes without. */
  setRich(on: boolean): void {
    this.rich = on;
    this.mist.visible = on;
    this.rays.visible = on && this.mood.value > 0.05;
  }

  /** 0 is a fair day, 1 the storm that comes with the horde. */
  setMood(n: number, haze: Color): void {
    this.mood.value = n;
    this.mist.material.color.copy(haze).lerp(new Color(0xffffff), 0.35);
    this.mist.material.opacity = 0.25 + n * 0.3;
    this.rays.visible = this.rich && n > 0.05;
  }

  update(dt: number): void {
    this.time += dt;
    this.mist.position.x = Math.sin(this.time * 0.05) * 9;
    this.rayMat.uniforms.uAlpha.value = this.mood.value * (0.2 + Math.sin(this.time * 0.6) * 0.04);
  }
}
