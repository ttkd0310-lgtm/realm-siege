// The painted ground around the castle and what grows on it: trees, rocks and tufts of grass.
import {
  BufferGeometry, CanvasTexture, Color, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3,
} from 'three';
import { CASTLE_HALF, GATE_HALF_WIDTH, ROAD_WIDTH } from '../../../shared/game-constants.ts';
import { CELLS, CROSSING, groundY, HALF, PONDS, REGIONS, STEP, WATER } from './terrain.ts';
export { PONDS, REGIONS } from './terrain.ts';
import { BODY, INK } from './comic-shading.ts';
import { fuse, STILL } from './figure.ts';
import type { Part } from './figure.ts';
import { bone, egg, loft, plate, turned } from './sculpt.ts';

/** Cheap repeatable noise in [0, 1) for scatter. */
export function hash(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Half-size in metres of the painted map; beyond it the plain grass colour goes on. */
const MAP_HALF = HALF;
const GRASS = '#7fae4e';

/** Fills a lumpy closed patch with a crisp edge. */
export function patch(g: CanvasRenderingContext2D, x: number, y: number, r: number, seed: number, squash = 1): void {
  const n = 11, at = (i: number): [number, number] => {
    const a = (i / n) * Math.PI * 2, k = r * (0.72 + hash(seed, i % n) * 0.5);
    return [x + Math.cos(a) * k, y + Math.sin(a) * k * squash];
  };
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const [ax, ay] = at(i), [bx, by] = at(i + 1);
    if (i === 0) g.moveTo((ax + bx) / 2, (ay + by) / 2);
    else g.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
  }
  g.fill();
}

type Spot = readonly [x: number, z: number];
/** Footpaths from the places in the corners to the nearest road: start, bend, end. */
const TRAILS: ReadonlyArray<readonly [Spot, Spot, Spot]> = [
  [[55, -45], [66, -22], [70, 0]], [[-54, -44], [-70, -24], [-72, 0]], [[-48, 46], [-22, 58], [0, 74]], [[55, 40], [76, 24], [80, 0]],
];
/** Ground worn by what stands on it: burnt village, graveyard, old battlefield, farm. The centres follow war-scenery.ts. */
const PLACES: ReadonlyArray<{ at: Spot; edge: string; fill: string; marks: string }> = [
  { at: [56, -48], edge: '#668a3c', fill: '#a8905c', marks: '#6f6250' },
  { at: [-54, -48], edge: '#5c7f40', fill: '#7f8f5e', marks: '#6c7c50' },
  { at: [-55, 47], edge: '#6b7f3a', fill: '#948053', marks: '#6e5a3f' },
  { at: [57, 47], edge: '#668a3c', fill: '#b0935a', marks: '#977a48' },
];
/** Feather the four colours into the meadow before the roads are painted over them. */
function paintRegions(g: CanvasRenderingContext2D): void {
  const tones = [
    ['#446e65bd', '#37575ab3', '#708573b3'], ['#896443bd', '#4d4442b3', '#755343b3'],
    ['#9e6f48bd', '#875f48b3', '#b48d64b3'], ['#bb8c3bbd', '#9ea845b3', '#d4ac54b3'],
  ];
  REGIONS.forEach(([x, z], t) => {
    for (let i = 0; i < 27; i++) {
      const a = i * 2.4, d = 12 + hash(i, t) * 7;
      g.fillStyle = tones[t][0];
      patch(g, x + Math.cos(a) * d, z + Math.sin(a) * d * 0.86, 6 + hash(i, t + 21) * 3, i, 0.77);
    }
    for (let i = 0; i < 90; i++) {
      const a = i * 2.4, d = Math.sqrt(hash(i, 41)) * 20;
      g.fillStyle = tones[t][1 + i % 2];
      patch(g, x + Math.cos(a) * d, z + Math.sin(a) * d * 0.8, 1.1 + hash(i, 38) * 4.5, i, 0.77);
    }
    // Twin, broken cart tracks leading away from each landmark.
    g.fillStyle = '#48362956';
    for (let j = 0; j < 22; j++) for (const s of [-1, 1]) {
      patch(g, x + s * 1.26 + Math.sin(j / 4) * 1.34 + hash(j, s) * 0.46, z - 3 + j * 0.96, 0.79, j, 0.77);
    }
  });
  g.fillStyle = '#382c2fbb';
  patch(g, 50, -48, 5.3, 7, 0.77);
  patch(g, 65, -41, 5.3, 7, 0.77);
}

/** Trodden ground under each place, with scorch marks and craters where the siege has been. */
function paintPlaces(g: CanvasRenderingContext2D): void {
  PLACES.forEach(({ at: [x, z], edge, fill, marks }, p) => {
    for (const [grow, color] of [[1.2, edge], [0, fill]] as const) {
      g.fillStyle = color;
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + p, r = i === 0 ? 0 : 9 + hash(i, p + 61) * 5;
        patch(g, x + Math.cos(a) * r, z + Math.sin(a) * r, 7.5 + hash(i, p + 62) * 2.5 + grow, i + p * 20 + 60, 0.9);
      }
    }
    g.fillStyle = marks;
    for (let i = 0; i < 16; i++) patch(g, x + (hash(i, p + 63) * 2 - 1) * 15, z + (hash(i, p + 64) * 2 - 1) * 13, 0.7 + hash(i, p + 65) * (p === 0 ? 2.6 : 1.3), i + p * 20 + 160, 0.6);
    if (p !== 2) return;
    for (let i = 0; i < 6; i++) {
      const cx = x + (hash(i, 66) * 2 - 1) * 14, cz = z + (hash(i, 67) * 2 - 1) * 12, r = 1.6 + hash(i, 68) * 1.6;
      g.fillStyle = '#b39c68';
      patch(g, cx, cz, r * 1.45, i + 260, 0.8);
      g.fillStyle = '#5b4a38';
      patch(g, cx + 0.2, cz + 0.2, r, i + 270, 0.8);
    }
  });
}

/** Dark forest floor at the rim and meadows in flower. */
function paintWilds(g: CanvasRenderingContext2D): void {
  for (let i = 0; i < 130; i++) {
    const r = 8 + hash(i, 71) * 7, reach = MAP_HALF - r * 1.4, a = hash(i, 72) * Math.PI * 2, far = 122 + hash(i, 73) * 50;
    g.fillStyle = i % 3 ? '#659443' : '#5b8a40';
    patch(g, Math.max(-reach, Math.min(reach, Math.cos(a) * far)), Math.max(-reach, Math.min(reach, Math.sin(a) * far)), r, i + 300, 0.8);
  }
  for (let c = 0; c < 46; c++) {
    const a = hash(c, 74) * Math.PI * 2, far = 50 + hash(c, 75) * 66, x = Math.cos(a) * far, z = Math.sin(a) * far;
    if (Math.abs(x) < 11 || Math.abs(z) < 11 || Math.max(Math.abs(x), Math.abs(z)) < CASTLE_HALF + 14) continue;
    if (REGIONS.some(([u, v]) => Math.hypot(x - u, z - v) < 22) ||
        PONDS.some(([u, v, r]) => Math.hypot(x - u, z - v) < r + 4)) continue;
    g.fillStyle = '#93c25c';
    patch(g, x, z, 4.5, c + 350, 0.7);
    for (let i = 0; i < 22; i++) {
      const b = hash(i, c + 76) * Math.PI * 2, d = Math.sqrt(hash(i, c + 77)) * 4.2, fx = x + Math.cos(b) * d, fz = z + Math.sin(b) * d * 0.7;
      g.fillStyle = '#4f7d35';
      g.fillRect(fx - 0.12, fz, 0.24, 0.55);
      g.fillStyle = ['#fff6dc', '#ffd84f', '#ef6a50', '#b8a0ec'][c % 4];
      g.beginPath();
      g.arc(fx, fz, 0.2 + hash(i, c + 78) * 0.16, 0, 6.3);
      g.fill();
    }
  }
}

/** Paints grass, trampled earth and the four roads as flat shapes, like a comic background. */
function paintMap(size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!, px = size / (MAP_HALF * 2);
  g.fillStyle = GRASS;
  g.fillRect(0, 0, size, size);
  g.translate(size / 2, size / 2);
  g.scale(px, px);
  // Broad meadows first, then smaller clumps on top.
  for (let i = 0; i < 150; i++) {
    g.fillStyle = ['#8cbb58', '#73a247', '#88b653'][i % 3];
    const r = 5 + hash(i, 21) * 11, reach = MAP_HALF - r * 1.4;
    patch(g, (hash(i, 22) * 2 - 1) * reach, (hash(i, 23) * 2 - 1) * reach, r, i, 0.75);
  }
  paintWilds(g);
  paintPlaces(g);
  paintRegions(g);
  const trail = (width: number, color: string): void => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    g.beginPath();
    for (const [a, b, c] of TRAILS) { g.moveTo(...a); g.quadraticCurveTo(...b, ...c); }
    g.stroke();
  };
  // Roads leave every gate and wander a little on the way to the woods.
  const road = (width: number, color: string): void => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.lineCap = 'round';
    for (let s = 0; s < 4; s++) {
      g.save();
      g.rotate((s * Math.PI) / 2);
      g.beginPath();
      g.moveTo(0, CASTLE_HALF - 2);
      g.bezierCurveTo(0, 55, 6 - s * 4, 70, s * 2 - 3, 96);
      g.bezierCurveTo(s * 2 - 6, 112, 4, 122, 2, 138);
      g.stroke();
      g.restore();
    }
  };
  const churn = (grow: number, color: string): void => {
    g.fillStyle = color;
    for (let i = 0; i < 64; i++) {
      const t = (i / 16) % 1, side = Math.floor(i / 16), along = (t * 2 - 1) * (CASTLE_HALF + 6), out = CASTLE_HALF + 4 + hash(i, 31) * 3;
      const [x, y] = side === 0 ? [along, -out] : side === 1 ? [out, along] : side === 2 ? [-along, out] : [-out, -along];
      patch(g, x, y, 5.2 + hash(i, 32) * 2.4 + grow, i + 400);
    }
  };
  trail(4.6, '#6a8c40');
  road(ROAD_WIDTH + 2.6, '#6a8c40');
  churn(1.1, '#6a8c40');
  trail(3.2, '#b3915e');
  road(ROAD_WIDTH + 1, '#b3915e');
  churn(0, '#a8875a');
  trail(1.5, '#c3a270');
  road(ROAD_WIDTH - 2, '#c3a270');
  for (let i = 0; i < 90; i++) {
    const a = hash(i, 41) * Math.PI * 2, r = CASTLE_HALF + 6 + hash(i, 42) * 9;
    g.fillStyle = i % 2 ? '#95764c' : '#b99866';
    patch(g, Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12, 0.7 + hash(i, 43) * 1.4, i + 900, 0.5);
  }
  // Short pen strokes: blades of grass and scuffs in the earth.
  g.lineWidth = 0.16;
  for (let i = 0; i < 1500; i++) {
    const x = (hash(i, 51) * 2 - 1) * (MAP_HALF - 3), y = (hash(i, 52) * 2 - 1) * (MAP_HALF - 3);
    if (Math.max(Math.abs(x), Math.abs(y)) < CASTLE_HALF + 13 || Math.abs(x) < 7 || Math.abs(y) < 7) continue;
    g.strokeStyle = i % 4 ? '#5d8a3a' : '#a5d06c';
    g.beginPath();
    for (const d of [-0.35, 0, 0.35]) { g.moveTo(x + d, y); g.lineTo(x + d * 1.9, y - 0.75 + Math.abs(d) * 0.6); }
    g.stroke();
  }
  // Worn seams on the four main roads. Reuse the road curves, including their bends.
  g.save();
  g.setLineDash([1.5, 0.45, 0.6, 1.8]);
  for (const offset of [-1.15, 1.15]) {
    g.save();
    g.translate(offset, offset);
    road(0.23, '#76502f66');
    g.restore();
  }
  g.restore();
  // Contact shade is painted once. Leave the gates and the roads clear.
  g.fillStyle = 'rgba(42,29,59,.22)';
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    g.beginPath();
    g.arc(CASTLE_HALF, CASTLE_HALF, 4.4, 0, Math.PI * 2);
    g.fill();
    for (const side of [-1, 1]) g.fillRect(side * GATE_HALF_WIDTH, CASTLE_HALF, side * (CASTLE_HALF - GATE_HALF_WIDTH - 3.8), 2.3);
  }
  return canvas;
}

export function landGeometry(): PlaneGeometry {
  // One extra ring stretches the level perimeter to the horizon.
  const geo = new PlaneGeometry(2 * (HALF + STEP), 2 * (HALF + STEP), CELLS + 2, CELLS + 2).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setXYZ(i, Math.abs(x) > HALF ? Math.sign(x) * 340 : x, groundY(x, z), Math.abs(z) > HALF ? Math.sign(z) * 340 : z);
    uv.setXY(i, x / (MAP_HALF * 2) + 0.5, 0.5 - z / (MAP_HALF * 2));
  }
  geo.computeVertexNormals();
  return geo;
}

export function makeGround(anisotropy: number): Mesh<PlaneGeometry, MeshLambertMaterial> {
  const geo = landGeometry();
  const map = new CanvasTexture(paintMap(2048));
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = Math.min(4, anisotropy);
  const material = new MeshLambertMaterial({ map });
  // In the storm the meadow turns to ash and dark earth; one number fades it over.
  material.onBeforeCompile = shader => {
    shader.uniforms.uAsh = ash;
    shader.vertexShader = 'varying vec3 vLand; varying float vSlope;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = position; vSlope = normal.y;');
    shader.fragmentShader = 'varying vec3 vLand; varying float vSlope;\nuniform float uAsh;\n' + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  vec3 n = normalize(cross(dFdx(vLand), dFdy(vLand)));
  float h = vLand.y;
  float light = dot(n, normalize(vec3(-.6, .82, .54)));
  diffuseColor.rgb *= .60 + .65 * light + .12 * smoothstep(0., 5., h);
  if (vSlope < .81 && h > 2.) {
    float stratum = .205 * h + .024 * vLand.x + .031 * vLand.z + .10 * sin(vLand.x * .46 + vLand.z * .41);
    float seam = fract(stratum);
    float crack = fract(dot(vLand.xz, vec2(.117, .14)) + .043 * h + floor(stratum) * .34);
    vec3 rock = mix(vec3(.12,.10,.13), vec3(.36,.31,.28), step(.08, seam) * step(.035, crack));
    rock *= .83 + .24 * step(.52, crack) + .21 * step(.89, seam);
    diffuseColor.rgb = vSlope > .76 ? vec3(.16,.23,.073) : rock * (.82 + .52 * light);
  }
  if (h < -.02) {
    vec3 bank = h < -.61 ? vec3(.39,.25,.12) : h < -.19 ? vec3(.75,.58,.29) : vec3(.13,.26,.073);
    diffuseColor.rgb = bank * (.7 + .45 * light);
  }
  float tone = dot(diffuseColor.rgb, vec3(.35, .5, .15));
  diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.87, .95, 1.),
    (vec3(.47, .48, .50) * tone + diffuseColor.rgb * .16) * vec3(.49, .66, 1.), uAsh);`);
  };
  const mesh = new Mesh(geo, material);
  mesh.position.y = -0.05;
  return mesh;
}

/** How far the ground has turned to ash, 0 to 1. */
export const ash = { value: 0 };

const part = (geo: BufferGeometry, color: number): Part => ({ geo, color: new Color(color), glow: 0, rig: STILL, bone: 0 });

const pine = (): Part[] => [
  part(bone([0, 0, 0], [0, 2.4, 0], 0.5, 0.34, 5), 0x6b4630),
  part(loft([[1.4, 1.7], [1.7, 2.5], [2.3, 1.95], [4.4, 0.5]], 7), 0x3f7d43),
  part(loft([[3.4, 1.3], [3.7, 1.95], [4.2, 1.5], [6.2, 0.35]], 7), 0x4c9150),
  part(loft([[5.2, 0.85], [5.5, 1.35], [6, 1], [8.4, 0.05]], 7), 0x5da55c),
];
const oak = (): Part[] => [
  part(bone([0, 0, 0], [0.1, 3, 0], 0.55, 0.36, 6), 0x7a5236),
  part(egg(2.3, 1.9, 2.2, 8, 4).translate(0, 4.3, 0), 0x5c9c40),
  part(egg(1.5, 1.3, 1.5, 7, 3).translate(1.4, 3.7, 0.7), 0x4d8a38),
  part(egg(1.4, 1.2, 1.4, 7, 3).translate(-0.8, 5.5, 0.5), 0x79b850),
];
const boulder = (): Part[] => [
  part(egg(1.1, 0.8, 0.9, 6, 3).translate(0, 0.35, 0), 0x9a958c),
  part(egg(0.55, 0.45, 0.5, 5, 3).translate(0.95, 0.15, 0.35), 0x85807a),
];
const tuft = (): Part[] => [-0.5, 0, 0.5].map(a => part(turned(plate([[-0.1, 0], [0.1, 0], [0.03, 0.75]], 0.06), 0.15, a * 2, -a).translate(a * 0.25, 0, 0), a ? 0x5f9a3c : 0x79b34a));

interface Scatter { model: () => Part[]; count: number; near: number; far: number; size: number; vary: number; seed: number; lined: boolean }

/** Instances spread over a ring, cut into sectors so what is off screen is not drawn. */
function scatter(root: Group, s: Scatter): void {
  const geo = fuse(s.model(), 'static'), sectors = 8;
  const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), k = new Vector3(), up = new Vector3(0, 1, 0), tone = new Color();
  for (let sector = 0; sector < sectors; sector++) {
    const n = Math.round(s.count / sectors), body = new InstancedMesh(geo, BODY, n);
    let count = 0;
    for (let i = 0; i < n; i++) {
      const id = sector * 1000 + i;
      const a = ((sector + hash(id, s.seed)) / sectors) * Math.PI * 2, r = s.near + Math.sqrt(hash(id, s.seed + 1)) * (s.far - s.near);
      const size = s.size * (1 - s.vary + hash(id, s.seed + 2) * s.vary * 2);
      p.set(Math.cos(a) * r, -0.05, Math.sin(a) * r);
      const y = groundY(p.x, p.z);
      if (y < WATER + 0.6 || (Math.abs(Math.abs(p.x) - CROSSING) < 10 && Math.abs(p.z) < 8)) continue;
      if (s.near >= 120 && Math.min(Math.abs(p.x), Math.abs(p.z)) < 50 && Math.max(Math.abs(p.x), Math.abs(p.z)) < 130) continue;
      p.y += y - (s.near >= 120 ? 0.32 : 0);
      k.set(size, size * (0.85 + hash(id, s.seed + 3) * 0.35), size);
      if (s.near < 120 && (Math.min(Math.abs(p.x), Math.abs(p.z)) < 8 ||
        PONDS.some(([x, z, r]) => Math.hypot(p.x - x, (p.z - z) / 0.72) < r * 1.06) ||
        REGIONS.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 15))) continue;
      body.setMatrixAt(count, m.compose(p, q.setFromAxisAngle(up, hash(id, s.seed + 4) * 6.28), k));
      body.setColorAt(count++, tone.setScalar(0.86 + hash(id, s.seed + 5) * 0.24));
    }
    body.count = count;
    body.computeBoundingSphere();
    root.add(body);
    if (!s.lined) continue;
    const ink = new InstancedMesh(geo, INK, 0);
    ink.instanceMatrix = body.instanceMatrix;
    ink.count = count;
    ink.boundingSphere = body.boundingSphere;
    root.add(ink);
  }
}

/** Broken spurs at the lip of the high shelves. Keep the approaches free of tall props. */
function outcrops(root: Group): void {
  const parts: Part[] = [];
  for (let i = 0; i < 260; i++) {
    const side = i % 2 ? -1 : 1, along = (56 + hash(i, 74) * 68) * (i % 4 < 2 ? 1 : -1);
    const edge = side * (98 + hash(i, 75) * 34);
    const x = i % 8 < 4 ? along : edge, z = i % 8 < 4 ? edge : along, y = groundY(x, z);
    if (y < 5 || y > 21 || hash(i, 42) < 0.29) continue;
    const w = 1.8 + hash(i, 73) * 3.8, h = w * (0.5 + hash(i, 76) * 1.3);
    const angle = hash(i, 77) * 3;
    const rock = loft([[-7, 1.25, 1.16], [0, 1, 0.82], [h * 0.81, 0.81, 0.68, 0.18], [h, 0.62, 0.52, 0.1]], 6, 0.63);
    parts.push(part(rock.scale(w, 1, w).rotateY(angle).translate(x, y, z), [0x93857b, 0x817878, 0xa69884][i % 3]));
    if (i % 3) {
      const turf = loft([[h - 0.36, 0.75, 0.61, 0.1], [h + 0.14, 0.77, 0.63, 0.1], [h + 0.47, 0.58, 0.49, 0.1]], 6, 0.63);
      parts.push(part(turf.scale(w, 1, w).rotateY(angle).translate(x, y, z), i % 2 ? 0x739f49 : 0x609045));
    }
  }
  const geo = fuse(parts, 'static');
  root.add(new Mesh(geo, BODY), new Mesh(geo, INK));
}

export function makeWilds(): Group {
  const root = new Group();
  outcrops(root);
  scatter(root, { model: pine, count: 440, near: 126, far: 250, size: 1.15, vary: 0.35, seed: 1, lined: true });
  scatter(root, { model: oak, count: 200, near: 122, far: 215, size: 1.2, vary: 0.3, seed: 11, lined: true });
  scatter(root, { model: boulder, count: 120, near: 50, far: 125, size: 0.9, vary: 0.6, seed: 21, lined: true });
  scatter(root, { model: tuft, count: 480, near: 48, far: 125, size: 1.1, vary: 0.4, seed: 31, lined: false });
  return root;
}
