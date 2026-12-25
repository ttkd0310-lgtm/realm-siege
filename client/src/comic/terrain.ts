// One fixed relief for the drawn map, troop footing and cursor. Simulation remains in x/z.
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, type MeshBasicMaterial, type Ray, type Vector3 } from 'three';
import { LAIR_SPOTS, STONE_DISTANCE } from '../../../shared/wilds.ts';

import { REGIONS } from '../../../shared/expeditions.ts';
import { CASTLE_HALF } from '../../../shared/game-constants.ts';
import { HILL, STREAM } from '../../../shared/terrain-sides.ts';
export { REGIONS };
export const PONDS = [[88, -70, 13], [-90, 66, 14], [-86, -84, 9], [84, 82, 10]] as const;
export const HALF = 150, STEP = 1.5, CELLS = 2 * HALF / STEP;
export const WATER = -0.85, CROSSING = 85.5, SPAN = 7.5, WIDTH = 4.5;

function ramp(a: number, b: number, x: number): number {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
}

export function stream(side: number, z: number): number {
  const bend = 5 * Math.sin(z * 0.098 + side) + 3.2 * Math.sin(z * 0.17 - side) + 1.8 * Math.sin(z * 0.31);
  return side * (CROSSING + bend * ramp(5, 22, Math.abs(z)));
}

/** The stream before the eastern wall and the bridge that can be brought down. */
export const FORD = CASTLE_HALF + STREAM.out, FORD_SPAN = 5.6;
export const fordDeck = (offset: number): number => 0.95 - (offset / FORD_SPAN) ** 2;
/** Metres from its bank, below 0 in the water. It ends short of the farm in the south-east. */
function ford(x: number, z: number): number {
  const bend = 0.7 * Math.sin(z * 0.24) * ramp(6, 14, Math.abs(z));
  return Math.hypot(x - FORD - bend, Math.max(0, z - 26.5, -30 - z)) - STREAM.half + 0.1;
}
/** The hill before the southern wall, level on its top. */
const knoll = (x: number, z: number): number => HILL.height * (1 - ramp(HILL.top, HILL.radius - STEP, Math.hypot(x - HILL.t, z - CASTLE_HALF - HILL.out)));

function shore(x: number, z: number): number {
  const east = x > 0;
  let d = Math.hypot(x - stream(east ? 1 : -1, z), Math.max(0, (east ? -70 : -84) - z, z - (east ? 82 : 66)))
    - 3.6 - 0.55 * Math.sin(z * 0.33);
  for (const [u, v, r] of PONDS) {
    const a = Math.atan2(z - v, x - u);
    d = Math.min(d, Math.hypot(x - u, (z - v) / 0.78) - r - Math.sin(a * 3 + r) - 0.8 * Math.cos(a * 5));
  }
  return d;
}

// Broad folds in the meadow, then two shelves of exposed stone beyond the approaches.
function relief(x: number, z: number): number {
  const u = Math.abs(x), v = Math.abs(z), edge = Math.max(u, v), lane = Math.min(u, v);
  if (edge < 42 || edge >= HALF) return 0;
  const d = Math.min(u > 60 && u < 119 && v < 110 ? shore(x, z) : 30, x > 0 && v < 42 ? ford(x, z) : 30);
  const bank = (WATER - 1.25) * (1 - ramp(-3.4, 2.6, d));
  let mask = ramp(42, 50, edge) * ramp(STONE_DISTANCE + 5, 67, Math.hypot(x, z)) * ramp(7, 23, lane);
  for (const [a, b] of REGIONS) mask *= ramp(18, 30, Math.hypot(x - a, z - b));
  for (const [a, b] of LAIR_SPOTS) mask *= ramp(17, 26, Math.hypot(x - a, z - b));
  const roll = Math.sin(0.126 * x + 0.05 * z) + Math.cos(0.15 * z - 0.074 * x);
  const folds = 0.55 * Math.sin(x * 0.31 + z * 0.18) + 0.32 * Math.cos(z * 0.41 - x * 0.16);
  const hill = Math.max(0, 2.7 + 1.74 * roll + folds);
  // Packs arrive up to 48 metres either side of each road, out to 124 metres.
  const rim = Math.max(ramp(49, 67, lane), ramp(125, 137, edge));
  const crest = edge + 4 * roll + 3 * folds + 9 * ramp(72, 94, -z);
  const bluff = 6 * ramp(109, 114, crest) + 9 * ramp(121, 127, crest) + 4 * ramp(126, 132, crest);
  const land = bank + mask * (hill + bluff * rim) * ramp(2, 14, d) * (1 - ramp(135, HALF, edge)), top = knoll(x, z);
  return top > 0 ? Math.max(top, land) : land;
}

const N = CELLS + 1;
const heights = Float32Array.from({ length: N * N }, (_, i) => relief(i % N * STEP - HALF, Math.floor(i / N) * STEP - HALF));

const summit = heights.reduce((peak, y) => Math.max(peak, y), 0);

/** Same diagonal as PlaneGeometry. Never interpolate across a bank or up through the bridge. */
export function groundY(x: number, z: number): number {
  if (Math.abs(x) >= HALF || Math.abs(z) >= HALF) return 0;
  const u = (x + HALF) / STEP, v = (z + HALF) / STEP, i = Math.floor(u), j = Math.floor(v);
  const a = u - i, b = v - j, k = j * N + i;
  return a + b <= 1
    ? heights[k] * (1 - a - b) + heights[k + 1] * a + heights[k + N] * b
    : heights[k + N + 1] * (a + b - 1) + heights[k + 1] * (1 - b) + heights[k + N] * (1 - a);
}

export function deckY(offset: number): number { return 1.05 - (offset / SPAN) ** 2; }

/** How far the near stream has run dry behind a dam, and how foul it is; both 0 to 1. */
export const streamState = { dry: { value: 0 }, taint: { value: 0 } };

/** Whether the near bridge stands, and whether its stream is frozen over. */
export const fordState = { bridge: true, ice: { value: 0 } };

export function surfaceY(x: number, z: number): number {
  if (fordState.bridge && Math.abs(x - FORD) <= FORD_SPAN && Math.abs(z) <= STREAM.bridge) return fordDeck(x - FORD);
  const dx = Math.abs(x) - CROSSING;
  if (Math.abs(dx) <= SPAN && Math.abs(z - Math.sign(x) * STEP) <= WIDTH) return deckY(dx);
  return Math.max(WATER, groundY(x, z));
}

/** Stop at the first visible slope, even when the ray also crosses a valley behind it. */
export function pickTerrain(ray: Ray, hit: Vector3): Vector3 | null {
  const { origin, direction } = ray;
  // A low camera can see a ridge above its own horizon. Only march inside the map.
  const down = direction.y < 0;
  const plane = down ? -origin.y / direction.y : -1;
  const start = down ? Math.max(0, (summit - origin.y) / direction.y) : 0;
  let end = down ? (WATER - origin.y) / direction.y : Infinity;
  for (const axis of ['x', 'z'] as const) {
    const dir = direction[axis];
    if (dir) end = Math.min(end, (Math.sign(dir) * HALF - origin[axis]) / dir);
  }
  const beyond = () => plane >= 0 ? ray.at(plane, hit) : null;
  if (end < start || !Number.isFinite(end)) return beyond();
  const step = 0.5;
  let lo = start, hi = start;
  for (;;) {
    ray.at(hi, hit);
    if (hit.y <= surfaceY(hit.x, hit.z) + 1e-7) break;
    if (hi >= end || (!down && hit.y > summit)) return beyond();
    lo = hi;
    hi = Math.min(end, hi + step);
  }
  for (let i = 0; i < 13; i++) {
    const t = (lo + hi) * 0.5;
    ray.at(t, hit);
    if (hit.y > surfaceY(hit.x, hit.z)) lo = t;
    else hi = t;
  }
  return ray.at(hi, hit);
}

// One filterable height texture, shared by the water, projected shadows and targeting overlays.
export const elevation = new DataTexture(Uint16Array.from(heights, h => DataUtils.toHalfFloat(h)), N, N, RedFormat, HalfFloatType);
elevation.minFilter = elevation.magFilter = LinearFilter;
elevation.needsUpdate = true;
/** Raises or lowers the near bridge in the height texture, so that marks and shadows lie on it or on the water. */
export function setFordBridge(up: boolean, ice = false): void {
  fordState.ice.value = ice ? 1 : 0;
  if (fordState.bridge === up) return;
  fordState.bridge = up;
  paintFord();
}
function paintFord(): void {
  const data = elevation.image.data as unknown as Uint16Array;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * STEP - HALF, z = j * STEP - HALF;
    if (Math.abs(x - FORD) > FORD_SPAN || Math.abs(z) > STREAM.bridge) continue;
    data[j * N + i] = DataUtils.toHalfFloat(fordState.bridge ? fordDeck(x - FORD) : heights[j * N + i]);
  }
  elevation.needsUpdate = true;
}
paintFord();
export const heightShader = `
uniform sampler2D uElevation;
float bed(vec2 p) { return texture2D(uElevation, p / ${(N * STEP).toFixed(2)} + .5).r; }
float surface(vec2 p) {
  float dx = (abs(p.x) - ${CROSSING}) / ${SPAN};
  if (abs(dx) <= 1. && abs(p.y - sign(p.x) * ${STEP}) <= ${WIDTH}) return 1.05 - dx * dx;
  return max(${WATER}, bed(p));
}
`;

export function followTerrain(mat: MeshBasicMaterial): void {
  mat.onBeforeCompile = shader => {
    shader.uniforms.uElevation = { value: elevation };
    shader.vertexShader = heightShader + shader.vertexShader.replace('#include <project_vertex>', `
      vec4 spot = modelMatrix * vec4(transformed, 1.);
      spot.y += surface(spot.xz);
      vec4 mvPosition = viewMatrix * spot;
      gl_Position = projectionMatrix * mvPosition;`);
  };
}
