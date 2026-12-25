// The four great spells of wrath. Each sweeps one side of the castle from the wall outward, and
// the picture follows the same front as the harm (shared/wrath.ts). Hundreds of bodies take part,
// so they are only pictures: one draw call for the bodies of a kind and one for their ink, with
// all movement worked out on the graphics card.
import {
  BackSide, Color, PlaneGeometry, MeshBasicMaterial, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2, type BufferGeometry, type Camera, type Scene, type WebGLRenderer,
} from 'three';
import type { FactionId } from '../../../shared/actor-types.ts';
import { CASTLE_HALF, type Side } from '../../../shared/game-constants.ts';
import { DEPTH, frontAt, FURY_BLOWS, HALF_WIDTH, SWEEP, WIND_UP } from '../../../shared/wrath.ts';
import type { ComicMarks } from './comic-marks.ts';
import { comic } from './comic-shading.ts';
import { Figure, lighterCrowd, STILL, type Rig } from './figure.ts';
import { RESERVE } from './reserve/catalog.ts';
import { block, bone, egg, loft, plate, strand, thorn, turned } from './sculpt.ts';
import { elevation, followTerrain, heightShader, surfaceY } from './terrain.ts';
import { WRATH_LIGHT } from './wrath-houses.ts';

/** Marching hosts, things that shoot up where the front passes, things that fall there, and the one giant. */
type Way = 'MARCH' | 'SPROUT' | 'FALL' | 'TITAN';
interface Seat { along: number; lag: number; size: number; seed: number }

const REACH = WIND_UP + SWEEP, TAIL = 1.6;
const OUT: ReadonlyArray<[number, number]> = [[0, -1], [1, 0], [0, 1], [-1, 0]];

const VERTEX = /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec3 color; attribute float glow; attribute vec4 rig; attribute vec4 seat;
uniform vec2 uOut; uniform float uFront, uTime, uGone, uArm, uTwist, uRise;
uniform float uGhost;
varying vec3 vColor, vNormal2, vEye; varying float vGlow, vFade;
${heightShader}
void turn(inout vec3 p, inout vec3 n, float a) {
  float c = cos(a), s = sin(a);
  p.yz -= rig.xy; p.yz = mat2(c, s, -s, c) * p.yz; n.yz = mat2(c, s, -s, c) * n.yz; p.yz += rig.xy;
}
void main() {
  vec3 p = position, n = normal;
  float ph = uTime * 11. + seat.w * 6.3, d = seat.y, lift = 0., size = seat.z;
  vFade = uGone;
  #ifdef MARCH
    d = uFront - seat.y;
    if (rig.w < 5.) turn(p, n, sin(ph) * rig.z + rig.w * .35 * sin(ph * .5));
    lift = abs(sin(ph)) * .16 * size;
    // They step out of the wall as light and go to light again at the end of their road.
    vFade = max(vFade, 1. - smoothstep(-2.5, 3., d));
    vFade = max(vFade, uGhost * (.62 - .62 * smoothstep(.0, 1.1, position.y)));
    vFade = max(vFade, smoothstep(${(DEPTH - 4).toFixed(1)}, ${(DEPTH + 8).toFixed(1)}, d));
  #endif
  #ifdef SPROUT
    float k = clamp((uFront - seat.y) / 7., 0., 1.);
    float grown = k <= 0. ? 0. : 1. + pow(1. - k, 3.) * sin(k * 9.) * 1.1 - pow(1. - k, 4.);
    p.y *= grown; p.xz *= mix(.5, 1., k) * step(.001, k);
    lift = -uGone * 9. * size;
    vFade = 0.;
  #endif
  #ifdef FALL
    float ahead = seat.y - uFront, high = max(0., ahead);
    lift = high * 3.1 - (ahead < 0. ? -.25 * size : 0.);
    d -= high * .9;
    p *= ahead > 17. ? 0. : ahead > 0. ? 1. : .8;
    // Once down, the tail is spent and only the stone is left.
    if (ahead <= 0. && p.y > 1.45) p = vec3(0.);
    if (ahead <= 0.) p.y *= 1. - uGone;
  #endif
  #ifdef TITAN
    turn(p, n, rig.w * uArm);
    float up = smoothstep(.55, 1.05, position.y), a = uTwist * max(up, step(.5, rig.w)), c = cos(a), s = sin(a);
    p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz;
    lift = (uRise - 1.) * 2.1 * size;
  #endif
  vec2 right = vec2(uOut.y, -uOut.x), at = uOut * (${CASTLE_HALF.toFixed(1)} + d) + right * seat.x;
  vec3 world = vec3(at.x, max(0., surface(at)) + lift, at.y) + vec3(right.x * p.x + uOut.x * p.z, p.y, right.y * p.x + uOut.y * p.z) * size;
  vNormal2 = normalize(vec3(right.x * n.x + uOut.x * n.z, n.y, right.y * n.x + uOut.y * n.z));
  #ifdef INK
    world += vNormal2 * min(length(cameraPosition - world) * .0017, .1 * size) * step(glow, .5);
  #endif
  vColor = color; vGlow = glow; vEye = cameraPosition - world;
  vec4 mvPosition = viewMatrix * vec4(world, 1.);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAGMENT = /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform vec3 uTint, uSun; uniform float uGhost;
varying vec3 vColor, vNormal2, vEye; varying float vGlow, vFade;
void main() {
  // Whoever comes or goes breaks up in dots, as in a printed comic; nothing has to be sorted or blended.
  vec2 cell = mat2(.7071, .7071, -.7071, .7071) * gl_FragCoord.xy / 5.;
  if (vFade > .01 && length(fract(cell) - .5) < .8 * vFade) discard;
  #ifdef INK
    gl_FragColor = vec4(mix(vec3(.012, .006, .02), uTint * .1, uGhost), 1.);
  #else
    vec3 n = normalize(vNormal2);
    float lit = dot(n, uSun), band = .45 + smoothstep(.02, .07, lit) * .4 + smoothstep(.55, .6, lit) * .3;
    float edge = 1. - abs(dot(n, normalize(vEye))), grey = dot(vColor, vec3(.3, .55, .15));
    vec3 solid = vColor * mix(band * .9, .95, min(1., vGlow)) + uTint * smoothstep(.55, .75, edge) * .3 * step(vGlow, .5);
    vec3 ghost = mix(uTint * .42, vec3(1., .98, .9), smoothstep(.12, .75, grey * band)) + uTint * smoothstep(.4, .75, edge) * .7;
    gl_FragColor = vec4(mix(solid, ghost, uGhost), 1.);
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** One kind of body and all its places in the sweep. */
class Host {
  readonly root = new Group();
  readonly seats: Seat[];
  readonly uniforms;

  constructor(figure: Figure, way: Way, seats: Seat[], tint: number, ghost: number, light = true) {
    this.seats = seats;
    const full = figure.bake(), geo = light ? lighterCrowd(full).at(-1) ?? full : full, many = new InstancedBufferGeometry();
    many.index = geo.index;
    for (const name of ['position', 'normal', 'color', 'glow', 'rig']) many.setAttribute(name, geo.attributes[name]);
    many.setAttribute('seat', new InstancedBufferAttribute(new Float32Array(seats.flatMap(s => [s.along, s.lag, s.size, s.seed])), 4));
    many.instanceCount = seats.length;
    this.uniforms = {
      uOut: { value: new Vector2() }, uFront: { value: -99 }, uTime: { value: 0 }, uGone: { value: 0 }, uArm: { value: 0 }, uTwist: { value: 0 }, uRise: { value: 1 },
      uTint: { value: new Color(tint) }, uGhost: { value: ghost }, uSun: comic.sun, uElevation: { value: elevation },
      fogColor: { value: new Color() }, fogNear: { value: 1 }, fogFar: { value: 2 },
    };
    for (const ink of [false, true]) {
      const mesh = new Mesh(many, new ShaderMaterial({
        vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, fog: true, defines: { [way]: 1, ...(ink ? { INK: 1 } : {}) }, ...(ink ? { side: BackSide } : {}),
      }));
      mesh.frustumCulled = false;
      this.root.add(mesh);
    }
  }
}

const drafted = (id: string): Figure => RESERVE.find(r => r.id === `reserve_${id}`)!.make();
/** The same scatter every time, so that everybody in the match sees the same host. */
const noise = (i: number): number => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

function ranks(rows: number, gap: number, first: number, spacing: number, size: number, salt: number): Seat[] {
  const out: Seat[] = [], n = Math.floor((CASTLE_HALF * 2 + 8) / spacing);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
    const k = r * n + i + salt;
    out.push({ along: (i - (n - 1) / 2 + (r % 2) * 0.5) * spacing + (noise(k) - 0.5) * 0.7, lag: first + r * gap + noise(k + 500) * 1.3, size: size * (0.92 + noise(k + 900) * 0.16), seed: noise(k + 1300) });
  }
  return out;
}
/** Places over the whole field, none in the way of another. */
function scatter(n: number, size: [number, number], salt: number): Seat[] {
  return Array.from({ length: n }, (_, i) => ({
    along: (((i * 0.618) % 1) - 0.5) * (CASTLE_HALF * 2 + 6), lag: 2 + ((i + noise(i + salt)) / n) * (DEPTH - 2), size: size[0] + noise(i + salt + 77) * (size[1] - size[0]), seed: noise(i + salt + 200),
  }));
}

/** A star with its tail, falling point first. */
function star(): Figure {
  const fig = new Figure();
  fig.add(loft([[-0.9, 0.05], [0, 0.9], [0.7, 0.75], [1.5, 0.1]], 6), 0xcfe0ff, STILL, 1);
  for (let i = 0; i < 3; i++) fig.add(turned(loft([[-0.4, 0.04], [0.1, 0.42], [1.1, 0.04]], 5), 0.8, (i / 3) * Math.PI * 2).translate(Math.sin((i / 3) * 6.283) * 0.5, 0.2, Math.cos((i / 3) * 6.283) * 0.5), 0x7d9cff, STILL, 0.9);
  for (const [r, h, c] of [[0.62, 9, 0x5f7dff], [0.3, 12, 0xe8f0ff]] as const) fig.add(turned(loft([[2, r], [3, r * 0.9], [h, 0.02]], 6), -0.28).translate(0, 0, 0.55), c, STILL, 1.1);
  return fig;
}
function roots(): Figure {
  const fig = new Figure();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a), h = 2 + (i % 3) * 0.9;
    fig.add(strand([[x * 0.9, -0.3, z * 0.9], [x * 0.7, h * 0.5, z * 0.7], [x * 0.1, h, z * 0.1 + 0.4]], 0.3, 0.03, 5, 5), i % 2 ? 0x74492c : 0x5c3a24);
  }
  for (let i = 0; i < 3; i++) fig.add(thorn(0.14, 0.7, 5).rotateZ(i - 1).translate((i - 1) * 0.5, 1.2, 0.2), 0x9dff6a, STILL, 0.9);
  return fig;
}
function tree(): Figure {
  const fig = new Figure();
  fig.add(loft([[-0.3, 0.7], [0.4, 0.42], [2, 0.3], [3, 0.2]], 7), 0x74492c);
  for (const [x, y, z, r, c] of [[0, 4, 0, 1.4, 0x4f9a3e], [0.9, 3.3, 0.4, 0.9, 0x3f8636], [-0.9, 3.4, 0.2, 0.95, 0x65b84c], [0, 5, 0, 0.8, 0x8ad468]] as const) fig.add(egg(r, r * 0.8, r, 7, 4).translate(x, y, z), c);
  return fig;
}
/** A walking tree: trunk legs, arms like boughs, a crown of leaves and eyes that burn green. */
function treant(): Figure {
  const fig = new Figure(), bark = 0x74492c, dark = 0x553420;
  for (const s of [-1, 1]) {
    const leg: Rig = [1, 0, s * 0.5, 0], arm: Rig = [2.25, 0, -s * 0.45, 0];
    fig.add(strand([[s * 0.32, 1.1, 0], [s * 0.42, 0.6, 0.06], [s * 0.4, 0.05, 0.02]], 0.27, 0.24, 6, 4), dark, leg);
    for (let i = -1; i <= 1; i++) fig.add(strand([[s * 0.4, 0.15, 0.05], [s * 0.4 + i * 0.25, 0.06, 0.4]], 0.12, 0.02, 5, 3), dark, leg);
    fig.add(strand([[s * 0.5, 2.25, 0], [s * 1.05, 1.9, 0.15], [s * 1.2, 1.25, 0.4], [s * 1.15, 0.75, 0.6]], 0.24, 0.16, 6, 6), bark, arm);
    for (let i = -1; i <= 1; i++) fig.add(strand([[s * 1.15, 0.8, 0.6], [s * 1.15 + i * 0.2, 0.35, 0.8]], 0.09, 0.02, 4, 3), bark, arm);
    fig.add(egg(0.42, 0.3, 0.4, 7, 4).translate(s * 0.62, 2.45, -0.05), 0x5fae48);
    fig.add(egg(0.11, 0.08, 0.08, 6, 3).translate(s * 0.17, 2.32, 0.46), 0xc8ff7a, STILL, 1.5);
    fig.add(strand([[s * 0.2, 2.7, 0], [s * 0.6, 3.3, 0], [s * 0.5, 3.8, 0.1]], 0.12, 0.02, 5, 5), bark);
  }
  fig.add(loft([[0.9, 0.5, 0.4], [1.3, 0.48, 0.4], [2, 0.62, 0.48], [2.5, 0.42, 0.4], [2.8, 0.2, 0.2]], 9), bark);
  fig.add(plate([[-0.22, 0], [0.22, 0], [0.1, -0.5], [0, -0.8], [-0.1, -0.5]], 0.16).translate(0, 2.05, 0.48), 0x7fae5a);
  for (const [x, y, z, r, c] of [[0, 3.1, -0.1, 0.72, 0x4f9a3e], [0.5, 2.95, -0.2, 0.5, 0x3f8636], [-0.5, 3, -0.1, 0.52, 0x65b84c], [0, 3.6, 0, 0.4, 0x8ad468]] as const) fig.add(egg(r, r * 0.75, r, 8, 4).translate(x, y, z), c);
  return fig;
}
/** The war god: a horned giant of black iron with fire in the cracks and an axe as long as himself. */
function wargod(): Figure {
  const fig = new Figure(), iron = 0x3a3440, plateC = 0x5a4a52, fire = 0xff7a26, hot = 0xffc04a, arm: Rig = [1.38, 0, 0, 1];
  fig.add(loft([[-0.1, 0.62, 0.5], [0.3, 0.44, 0.36], [0.6, 0.38, 0.28]], 10), 0x6b2c1c);
  fig.add(loft([[0.55, 0.36, 0.26], [0.75, 0.38, 0.28], [1.15, 0.6, 0.38], [1.42, 0.52, 0.34], [1.55, 0.2, 0.18]], 11), iron);
  fig.add(plate([[0, 0.62], [0.34, 1.08], [0.42, 1.4], [0, 1.32], [-0.42, 1.4], [-0.34, 1.08]], 0.2, 0.05).translate(0, 0, 0.33), plateC);
  for (const [x, y, r] of [[0, 1.1, 0.5], [0.14, 0.86, -0.4], [-0.16, 0.9, 0.5], [0.2, 1.24, 1.1], [-0.22, 1.22, -1.1]] as const) fig.add(plate([[0, -0.14], [0.035, 0], [0, 0.14], [-0.035, 0]], 0.08).rotateZ(r).translate(x, y, 0.44), fire, STILL, 1.4);
  // The head, with the same horns as on his seat.
  fig.add(egg(0.21, 0.24, 0.22, 9, 6).translate(0, 1.75, 0.06), iron);
  fig.add(block(0.36, 0.09, 0.14, 0.3).translate(0, 1.82, 0.22), plateC);
  for (const s of [-1, 1]) {
    fig.add(egg(0.055, 0.03, 0.04, 6, 3).translate(s * 0.09, 1.76, 0.26), hot, STILL, 1.6);
    fig.add(strand([[s * 0.16, 1.86, 0.02], [s * 0.42, 1.94, 0.04], [s * 0.52, 2.2, 0.1], [s * 0.4, 2.44, 0.18]], 0.085, 0.01, 6, 7), 0xf0e6cc);
    fig.add(egg(0.27, 0.2, 0.27, 8, 5).translate(s * 0.62, 1.44, 0), plateC);
    for (let i = 0; i < 3; i++) fig.add(thorn(0.07, 0.3, 5).rotateZ(-s * (0.3 + i * 0.4)).translate(s * (0.56 + i * 0.1), 1.56 - i * 0.04, 0), 0xf0e6cc);
    fig.add(bone([s * 0.66, 1.36, 0], [s * 0.72, 0.98, 0.1], 0.15, 0.13, 7), iron, arm);
    fig.add(bone([s * 0.72, 0.98, 0.1], [s * 0.34, 0.8, 0.5], 0.15, 0.12, 7), plateC, arm);
    fig.add(egg(0.12, 0.12, 0.12, 7, 4).translate(s * 0.32, 0.8, 0.54), iron, arm);
    for (let i = 0; i < 3; i++) fig.add(strand([[s * 0.3, 1.5, -0.25], [s * (0.5 + i * 0.12), 1.75 + i * 0.1, -0.4], [s * (0.45 + i * 0.2), 2.1 + i * 0.12, -0.42]], 0.1, 0.01, 5, 5), i % 2 ? hot : fire, STILL, 1.2);
  }
  for (let i = -2; i <= 2; i++) fig.add(strand([[i * 0.05, 1.62, 0.2], [i * 0.08, 1.45, 0.34], [i * 0.1, 1.24 - Math.abs(i) * -0.04, 0.4]], 0.06, 0.01, 5, 4), i % 2 ? hot : fire, STILL, 1.2);
  // The axe points straight ahead, edge down, so that a blow lies along the whole depth of the field.
  fig.add(bone([0, 0.8, 0.2], [0, 0.8, 2.35], 0.045, 0.045, 6), 0x5a3422, arm);
  for (const s of [-1, 1]) {
    fig.add(plate([[1.7, s * 0.05], [1.6, s * 0.42], [1.85, s * 0.62], [2.2, s * 0.5], [2.15, s * 0.05]], 0.12, 0.02).rotateY(-Math.PI / 2).rotateZ(-0.65).translate(0, 0.8, 0), 0x9aa2b6, arm);
    fig.add(plate([[1.55, s * 0.44], [1.85, s * 0.74], [2.28, s * 0.54], [2.2, s * 0.46], [1.85, s * 0.6]], 0.1).rotateY(-Math.PI / 2).rotateZ(-0.65).translate(0, 0.8, 0), fire, arm, 1.4);
  }
  // The pool of fire he climbs out of.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, k = 0.25 + (i % 3) * 0.12;
    fig.add(loft([[0, 0.14], [k * 0.4, 0.17], [k, 0.05], [k * 1.6, 0.01]], 6).translate(Math.sin(a) * 0.68, 0, Math.cos(a) * 0.68), i % 2 ? fire : hot, STILL, 1.3);
  }
  return fig;
}

const BUILD: Record<FactionId, () => Array<() => Host>> = {
  holy: () => [
    () => new Host(drafted('dawn_rider'), 'MARCH', ranks(2, 4.6, 0, 2.6, 1.5, 0), WRATH_LIGHT.holy, 0.85),
    () => new Host(drafted('pikewall'), 'MARCH', ranks(4, 3, 9.5, 1.9, 1.35, 3000), WRATH_LIGHT.holy, 0.9),
  ],
  ivory: () => [() => new Host(star(), 'FALL', scatter(84, [1.1, 2.3], 11).sort((a, b) => a.lag - b.lag), WRATH_LIGHT.ivory, 0.25)],
  fury: () => [() => new Host(wargod(), 'TITAN', [{ along: 0, lag: 9, size: 15, seed: 0 }], WRATH_LIGHT.fury, 0, false)],
  wild: () => [
    () => new Host(roots(), 'SPROUT', scatter(110, [1, 2.1], 31), WRATH_LIGHT.wild, 0),
    () => new Host(tree(), 'SPROUT', scatter(46, [1, 1.8], 301), WRATH_LIGHT.wild, 0),
    () => new Host(treant(), 'MARCH', [-21, -1, 20].map((along, i) => ({ along, lag: 8 + (i % 2) * 5, size: 4.6 - (i % 2) * 0.8, seed: i * 0.37 })), WRATH_LIGHT.wild, 0, false),
  ],
};

interface Show { faction: FactionId; side: Side; age: number; beat: number; hosts: Host[]; next: number }

/** What the rest of the game does along: shake, sound, chips of stone. */
export interface WrathBeats { rise(faction: FactionId, side: Side): void; strike(x: number, z: number, radius: number, strong: boolean): void; end(): void }

export class WrathShow {
  private scene: Scene;
  // Each player needs independent direction and timing, even within one faction.
  private stock = new Map<string, Host[]>();
  private queue: Array<() => void> = [];
  private shows: Show[] = [];
  marks: ComicMarks | null = null;
  private beats: WrathBeats;
  private renderer: WebGLRenderer;
  private camera: Camera;

  constructor(scene: Scene, renderer: WebGLRenderer, camera: Camera, beats: WrathBeats) {
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;
    this.beats = beats;
  }

  /** Gets the bodies of a faction ready, one kind a frame, long before the spell can be cast. */
  prepare(faction: FactionId, owner: number): Host[] {
    const key = `${faction}:${owner}`;
    const ready = this.stock.get(key);
    if (ready) return ready;
    const hosts: Host[] = [];
    this.stock.set(key, hosts);
    for (const make of BUILD[faction]()) this.queue.push(() => {
      const host = make();
      hosts.push(host);
      void this.renderer.compileAsync(host.root, this.camera, this.scene);
    });
    return hosts;
  }

  /** `late` is how long ago it began, for one who joins or looks away. */
  play(faction: FactionId, side: Side, owner: number, late = 0): void {
    const hosts = this.prepare(faction, owner);
    while (this.queue.length > 0) this.queue.shift()!();
    this.shows = this.shows.filter(s => s.hosts !== hosts);
    for (const h of hosts) { h.uniforms.uOut.value.set(...OUT[side]); this.scene.add(h.root); }
    this.shows.push({ faction, side, age: late, beat: 0, hosts, next: 0 });
    this.beats.rise(faction, side);
  }

  private strip: Mesh<PlaneGeometry, MeshBasicMaterial> | null = null;
  /** Lights the ground the spell would cover on one side; null puts it out. */
  aim(side: Side | null, faction: FactionId): void {
    if (!this.strip) {
      if (side === null) return;
      const material = new MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false });
      followTerrain(material);
      this.strip = new Mesh(new PlaneGeometry(HALF_WIDTH * 2, DEPTH, 40, 30).rotateX(-Math.PI / 2).translate(0, 0.35, CASTLE_HALF + DEPTH / 2), material);
      this.strip.frustumCulled = false;
      this.scene.add(this.strip);
    }
    this.strip.visible = side !== null;
    if (side === null) return;
    this.strip.material.color.setHex(WRATH_LIGHT[faction]);
    this.strip.rotation.y = Math.atan2(OUT[side][0], OUT[side][1]);
  }

  get playing(): boolean { return this.shows.length > 0; }

  update(dt: number, time: number): void {
    // Not in the middle of a show, where a dropped frame would be seen.
    if (!this.playing) this.queue.shift()?.();
    for (const s of this.shows) {
      s.age += dt;
      const front = frontAt(s.age), gone = Math.max(0, Math.min(1, (s.age - REACH - 0.4) / (TAIL - 0.4)));
      for (const { uniforms: u } of s.hosts) { u.uFront.value = front; u.uTime.value = time; u.uGone.value = gone; }
      if (s.faction === 'fury') this.swing(s, gone); else this.stir(s, front);
    }
    const over = this.shows.filter(s => s.age >= REACH + TAIL);
    if (over.length === 0) return;
    this.shows = this.shows.filter(s => s.age < REACH + TAIL);
    for (const s of over) for (const h of s.hosts) this.scene.remove(h.root);
    if (!this.playing) this.beats.end();
  }

  private spot(side: Side, along: number, out: number): [number, number] {
    const [ox, oz] = OUT[side], d = CASTLE_HALF + out;
    return [ox * d + oz * along, oz * d - ox * along];
  }

  /** Dust, sparks and blows along the front while it runs. */
  private stir(s: Show, front: number): void {
    if (s.faction === 'ivory') { this.starfall(s, front); return; }
    if (front <= 0 || front >= DEPTH || s.age < s.next) return;
    s.next = s.age + 0.09;
    const n = s.beat++, along = (((n * 0.618) % 1) - 0.5) * CASTLE_HALF * 2, [x, z] = this.spot(s.side, along, front), y = surfaceY(x, z), light = WRATH_LIGHT[s.faction];
    this.marks?.face('puff', x, y + 1, z, 3.4, s.faction === 'wild' ? 0x9a7a54 : 0xfff0c4, 0.6);
    if (n % 2 === 0) this.marks?.ground('wave', x, y, z, 5, light, 0.5);
    if (n % 5 === 0) this.beats.strike(x, z, 7, n % 15 === 0);
  }

  /** A blow for every star, at the spot and in the moment it comes down. */
  private starfall(s: Show, front: number): void {
    const { seats } = s.hosts[0];
    while (s.beat < seats.length && front > seats[s.beat].lag) {
      const n = s.beat++, seat = seats[n], [x, z] = this.spot(s.side, seat.along, seat.lag), y = surfaceY(x, z);
      this.marks?.ground('star', x, y, z, 3.2 * seat.size, 0xdfe9ff, 0.42);
      if (n % 2 === 0) this.marks?.ground('wave', x, y, z, 4 * seat.size, WRATH_LIGHT.ivory, 0.55, 0.04);
      if (n % 7 === 0) this.beats.strike(x, z, 7, n % 28 === 0);
    }
  }

  /** The giant climbs out during the wind-up, then splits the field with three blows: left, middle, right. */
  private swing(s: Show, gone: number): void {
    const u = s.hosts[0].uniforms, rise = Math.min(1, s.age / (WIND_UP * 0.7)), third = (HALF_WIDTH * 2) / 3;
    u.uRise.value = (1 - (1 - rise) ** 3) * (1 - gone * gone);
    u.uGone.value = Math.max(0, gone * 1.4 - 0.4);
    const aim = Math.atan2(third, DEPTH * 0.55), last = FURY_BLOWS.length - 1;
    let n = 0;
    while (n < last && s.age > FURY_BLOWS[n] + 0.3) n++;
    // He turns and lifts the axe slowly, then it comes down within a fifth of a second.
    const from = n === 0 ? 0 : FURY_BLOWS[n - 1] + 0.3, lift = Math.max(0, Math.min(1, (s.age - from) / Math.max(0.1, FURY_BLOWS[n] - 0.2 - from))), fall = Math.max(0, Math.min(1, (s.age - FURY_BLOWS[n] + 0.2) / 0.2));
    const ease = lift * lift * (3 - 2 * lift), start = n === 0 ? 0 : 0.42;
    u.uTwist.value = aim * (n === 0 ? ease : 2 - n - ease);
    u.uArm.value = start + (-2 - start) * ease + 2.42 * fall * fall;
    if (s.beat > last || s.age < FURY_BLOWS[s.beat]) return;
    const along = third * (1 - s.beat++), facing = Math.atan2(OUT[s.side][0], OUT[s.side][1]);
    for (let i = 0; i < 5; i++) {
      const out = (i + 0.5) * DEPTH / 5, [x, z] = this.spot(s.side, along, out), y = surfaceY(x, z), late = i * 0.035;
      if (i % 2 === 0) this.marks?.ground('wave', x, y, z, third * 0.62, 0xff6a2a, 0.6, late);
      this.marks?.ground('star', x, y, z, 8, 0xffc04a, 0.5, late);
      for (const w of [-1, 1]) {
        const [px, pz] = this.spot(s.side, along + w * 5, out);
        this.marks?.face('puff', px, surfaceY(px, pz) + 2.2, pz, 5, 0x7a4434, 0.75, late + 0.04);
      }
      if (i % 2 === 0) this.beats.strike(x, z, 9, i === 2);
    }
    const [x, z] = this.spot(s.side, along * 0.6, 16);
    this.marks?.swing('slash', x, 13, z, facing, Math.PI / 2, 26, 0xff8a2a, 0.35);
  }

  clear(): void {
    for (const s of this.shows) for (const h of s.hosts) this.scene.remove(h.root);
    if (this.playing) this.beats.end();
    this.shows = [];
  }
}
