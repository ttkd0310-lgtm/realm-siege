// The ground inside the walls. It grows up with the castle: trodden earth and planks at first,
// then paved ways, then a dressed square. Ground this age has not cleared yet lies rough and
// littered, so the edge of the building ground can be seen without opening a menu. All of it is
// one painted picture; the litter joins the castle's own mesh, so neither adds a draw call.
import { CanvasTexture, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { AGES } from '../../../shared/ages.ts';
import { CASTLE_HALF, GATE_HALF_WIDTH, KEEP_RADIUS, ROAD_WIDTH } from '../../../shared/game-constants.ts';
import type { Placed } from '../static-batch.ts';
import { Figure } from './figure.ts';
import { hash, patch } from './landscape.ts';
import { block, bone, egg, loft, plate, thorn, turned } from './sculpt.ts';

const SIZE = 2048, SPAN = CASTLE_HALF * 2, PLAZA = 8.6;
const LINE = 'rgba(58,38,44,', EARTH = '#c2ab84';
type Pen = CanvasRenderingContext2D;

/** A cut stone: slightly crooked, with one lit edge. */
function slab(g: Pen, x: number, y: number, w: number, h: number, id: number, tones: string[]): void {
  const j = (k: number): number => (hash(id, k) - 0.5) * 0.14;
  g.fillStyle = tones[Math.floor(hash(id, 1) * tones.length)];
  g.beginPath();
  g.moveTo(x + j(2), y + j(3)); g.lineTo(x + w + j(4), y + j(5)); g.lineTo(x + w + j(6), y + h + j(7)); g.lineTo(x + j(8), y + h + j(9));
  g.closePath();
  g.fill();
  g.strokeStyle = `${LINE}.5)`; g.lineWidth = 0.055; g.stroke();
  g.strokeStyle = 'rgba(255,246,224,.55)'; g.lineWidth = 0.07;
  g.beginPath(); g.moveTo(x + 0.12, y + h - 0.12); g.lineTo(x + 0.12, y + 0.12); g.lineTo(x + w - 0.16, y + 0.12); g.stroke();
}

const STONE = ['#d6cbb4', '#cabfa8', '#dfd5bf', '#c9bca2'], DRESSED = ['#e2dac8', '#d8cfbb', '#ebe4d3', '#d3c8b2'];

/** Rows of slabs in a rectangle; `gone` is the share still missing, thickest at the edges. */
function paving(g: Pen, x: number, y: number, w: number, h: number, gone: number, tones: string[], seed: number): void {
  const across = w > h, long = across ? w : h, wide = across ? h : w, rows = Math.max(1, Math.round(wide / 1.2)), deep = wide / rows;
  for (let row = 0; row < rows; row++) for (let at = -hash(row, seed) * 1.6, i = 0; at < long; i++) {
    const len = 1.2 + hash(i * 7 + row, seed + 1) * 0.9, from = Math.max(0, at), to = Math.min(long, at + len);
    at += len;
    const rim = rows > 1 ? Math.abs((row / (rows - 1)) * 2 - 1) : 0;
    if (to - from < 0.35 || hash(i + row * 31, seed + 2) < gone * (0.55 + rim * 0.9)) continue;
    const id = seed * 971 + row * 131 + i;
    if (across) slab(g, x + from + 0.05, y + row * deep + 0.05, to - from - 0.1, deep - 0.1, id, tones);
    else slab(g, x + row * deep + 0.05, y + from + 0.05, deep - 0.1, to - from - 0.1, id, tones);
  }
}

/** Stones laid in rings around the keep. */
function rings(g: Pen, from: number, to: number, gone: number, tones: string[]): void {
  for (let r = from, ring = 0; r < to - 0.2; r += 1.25, ring++) {
    const n = Math.round((r + 0.6) * Math.PI * 2 / 1.9), turn = hash(ring, 5);
    for (let i = 0; i < n; i++) {
      if (hash(i, ring + 40) < gone * (0.4 + ring * 0.2)) continue;
      const a = ((i + turn) / n) * Math.PI * 2, b = ((i + 1 + turn) / n) * Math.PI * 2 - 0.1 / r;
      g.beginPath(); g.arc(0, 0, r + 1.15, a, b); g.arc(0, 0, r, b, a, true); g.closePath();
      g.fillStyle = tones[Math.floor(hash(i, ring + 60) * tones.length)]; g.fill();
      g.strokeStyle = `${LINE}.5)`; g.lineWidth = 0.055; g.stroke();
      g.strokeStyle = 'rgba(255,246,224,.5)'; g.lineWidth = 0.07;
      g.beginPath(); g.arc(0, 0, r + 1.05, a + 0.05 / r, b - 0.05 / r); g.stroke();
    }
  }
}

const each = (g: Pen, draw: () => void): void => { for (let s = 0; s < 4; s++) { g.save(); g.rotate((s * Math.PI) / 2); draw(); g.restore(); } };

function paint(g: Pen, age: number): void {
  const yard = AGES[age].yard, H = CASTLE_HALF;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = EARTH;
  g.fillRect(0, 0, SIZE, SIZE);
  g.translate(SIZE / 2, SIZE / 2);
  g.scale(SIZE / SPAN, SIZE / SPAN);
  g.lineCap = g.lineJoin = 'round';

  // Rough ground first, everywhere; the cleared yard is then laid over it.
  g.fillStyle = '#9a8a62';
  g.fillRect(-H, -H, SPAN, SPAN);
  for (let i = 0; i < 170; i++) {
    g.fillStyle = ['#8b8f55', '#a39268', '#7f8a4c', '#94805a'][i % 4];
    patch(g, (hash(i, 171) * 2 - 1) * H, (hash(i, 172) * 2 - 1) * H, 0.8 + hash(i, 173) * 2.6, i + 300, 0.75);
  }
  // Its edge is lumpy, with an ink line where the earth was dug away.
  const edge = (grow: number): void => {
    const n = 26, r = Math.min(H - 1.2, yard + 0.6) + grow, pts: Array<[number, number]> = [];
    for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) {
      const t = (i / n) * 2 - 1, out = r - hash(i + s * 50, 181) * 0.9 - Math.max(0, Math.abs(t) - 0.86) * 9, along = t * r;
      pts.push(([[along, -out], [out, along], [-along, out], [-out, -along]] as Array<[number, number]>)[s]);
    }
    g.beginPath();
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if (i === 0) g.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); else g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); });
    const first = pts[0], second = pts[1];
    g.quadraticCurveTo(first[0], first[1], (first[0] + second[0]) / 2, (first[1] + second[1]) / 2);
    g.closePath();
  };
  edge(0.32); g.fillStyle = '#6f5a48'; g.fill();
  edge(0); g.fillStyle = EARTH; g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < 90; i++) {
    g.fillStyle = ['#b79f78', '#ccb68f', '#bda57d'][i % 3];
    patch(g, (hash(i, 71) * 2 - 1) * H, (hash(i, 72) * 2 - 1) * H, 1.2 + hash(i, 73) * 3.4, i + 50, 0.7);
  }
  // Short pen strokes for shade, a few together, all leaning the same way.
  g.strokeStyle = `${LINE}.2)`; g.lineWidth = 0.09;
  for (let i = 0; i < 80; i++) {
    const x = (hash(i, 191) * 2 - 1) * H, y = (hash(i, 192) * 2 - 1) * H;
    for (let k = 0; k < 3 + (i % 3); k++) { g.beginPath(); g.moveTo(x + k * 0.32, y); g.lineTo(x + k * 0.32 - 0.5, y + 0.75 - k * 0.08); g.stroke(); }
  }
  g.restore();

  // Trodden lanes from every gate, with the ruts of carts.
  each(g, () => {
    g.fillStyle = '#d0ba92';
    for (let i = 0; i < 12; i++) patch(g, (hash(i, 201) - 0.5) * 2.4, 8 + i * 2, 2.6 + hash(i, 202) * 1.2, i + 80, 0.8);
    g.strokeStyle = `${LINE}.22)`; g.lineWidth = 0.22;
    for (const s of [-1.1, 1.1]) { g.beginPath(); g.moveTo(s, 7); g.bezierCurveTo(s + 0.5, 14, s - 0.6, 21, s, H); g.stroke(); }
  });
  const W = ROAD_WIDTH;
  if (age === 0) each(g, () => {
    // Planks thrown over the mud.
    for (let i = 0; i < 15; i++) {
      if (hash(i, 211) < 0.25) continue;
      g.save(); g.translate((hash(i, 212) - 0.5) * 0.5, 9.4 + i * 1.32); g.rotate((hash(i, 213) - 0.5) * 0.16);
      g.fillStyle = ['#a77a4c', '#96683e', '#b5895a'][i % 3]; g.fillRect(-2, 0, 4, 0.92);
      g.strokeStyle = `${LINE}.7)`; g.lineWidth = 0.08; g.strokeRect(-2, 0, 4, 0.92);
      g.strokeStyle = `${LINE}.35)`; g.lineWidth = 0.05; g.beginPath(); g.moveTo(-1.7, 0.35); g.lineTo(0.9, 0.4); g.moveTo(-0.4, 0.65); g.lineTo(1.8, 0.62); g.stroke();
      g.restore();
    }
  });
  else {
    const gone = [0, 0.62, 0.12, 0, 0][age], tones = age >= 3 ? DRESSED : STONE;
    each(g, () => {
      if (gone < 0.3) { g.fillStyle = '#8f7f6c'; g.fillRect(-W / 2 - 0.1, PLAZA - 1, W + 0.2, H - PLAZA + 1); }
      paving(g, -W / 2, PLAZA - 0.6, W, H - PLAZA + 0.6, gone, tones, 11);
      if (age >= 2) for (const s of [-1, 1]) paving(g, s * (W / 2 + 0.35) - 0.3, PLAZA, 0.6, H - PLAZA, age === 2 ? 0.15 : 0, ['#a99c88', '#b5a893', '#9f927e'], 23 + s);
    });
  }
  if (age >= 3) {
    // The quarters are floored too, in stone close to the colour of the earth so that bodies stand out on it.
    each(g, () => { g.globalAlpha = 0.62; paving(g, W / 2 + 1.2, W / 2 + 1.2, yard - W / 2 - 2.2, yard - W / 2 - 2.2, age === 3 ? 0.55 : 0.06, ['#c9b58e', '#bfa981', '#d2bf99', '#c4af88'], 53); g.globalAlpha = 1; });
  }
  // The square before the keep.
  g.fillStyle = age === 0 ? '#ccb58c' : '#8f7f6c';
  if (age !== 1) { g.beginPath(); g.arc(0, 0, PLAZA, 0, Math.PI * 2); g.fill(); }
  if (age === 0) { g.strokeStyle = `${LINE}.3)`; g.lineWidth = 0.14; g.setLineDash([0.9, 0.7]); g.stroke(); g.setLineDash([]); }
  else rings(g, 3.6, PLAZA, [0, 0.4, 0.05, 0, 0][age], age >= 3 ? DRESSED : STONE);
  if (age >= 3) {
    // Side ways join the corners of the square to the corners of the yard.
    each(g, () => { g.rotate(Math.PI / 4); paving(g, -1.25, PLAZA + 0.1, 2.5, (yard - 4) * Math.SQRT2 - PLAZA, age === 3 ? 0.18 : 0, STONE, 37); });
    // A star of darker stone, its points toward the gates.
    g.lineWidth = 0.09;
    for (let i = 0; i < 16; i++) {
      const a = (i / 8) * Math.PI, tip = i % 4 === 0 ? PLAZA - 0.2 : i % 2 === 0 ? PLAZA - 1.3 : 5.6, b = a + Math.PI / 8, c = a - Math.PI / 8;
      if (i % 2) continue;
      for (const [side, tone] of [[b, age === 4 ? '#e8b84a' : '#8fa3bd'], [c, age === 4 ? '#c98f2e' : '#6f84a1']] as const) {
        g.beginPath(); g.moveTo(Math.sin(a) * 4, Math.cos(a) * 4); g.lineTo(Math.sin(a) * tip, Math.cos(a) * tip); g.lineTo(Math.sin(side) * 5.4, Math.cos(side) * 5.4); g.closePath();
        g.fillStyle = tone; g.fill(); g.strokeStyle = `${LINE}.6)`; g.stroke();
      }
    }
  }
  if (age === 4) {
    // Gold along the kerbs and around the square.
    g.strokeStyle = '#e0ab3e'; g.lineWidth = 0.2;
    each(g, () => { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * (W / 2 + 0.75), PLAZA + 0.4); g.lineTo(s * (W / 2 + 0.75), H); g.stroke(); } });
    g.beginPath(); g.arc(0, 0, PLAZA + 0.15, 0, Math.PI * 2); g.stroke();
  }
  g.strokeStyle = `${LINE}.65)`; g.lineWidth = 0.13;
  if (age > 0) { g.beginPath(); g.arc(0, 0, PLAZA + 0.3, 0, Math.PI * 2); g.stroke(); }

  // Pebbles, grass in the corners and a crack here and there, away from the ways.
  for (let i = 0; i < 260; i++) {
    const x = (hash(i, 221) * 2 - 1) * (H - 1), y = (hash(i, 222) * 2 - 1) * (H - 1), far = Math.max(Math.abs(x), Math.abs(y));
    if (Math.min(Math.abs(x), Math.abs(y)) < W / 2 + 1 || Math.hypot(x, y) < PLAZA + 1) continue;
    if (i % 3 === 0 || far > yard) {
      g.strokeStyle = far > yard ? '#5d7434' : '#8c8d50'; g.lineWidth = 0.1;
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x + k * 0.14, y); g.lineTo(x + k * 0.34, y - 0.5 - (k ? 0 : 0.18)); g.stroke(); }
    } else {
      const r = 0.12 + hash(i, 223) * 0.24;
      g.fillStyle = `${LINE}.28)`; g.beginPath(); g.ellipse(x + 0.08, y + 0.1, r * 1.25, r * 0.85, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = i % 2 ? '#a89c88' : '#d9cdb4'; g.beginPath(); g.ellipse(x, y, r * 1.2, r * 0.8, hash(i, 224) * 3, 0, Math.PI * 2); g.fill();
      g.strokeStyle = `${LINE}.6)`; g.lineWidth = 0.05; g.stroke();
    }
  }
  g.fillStyle = 'rgba(42,29,59,.23)';
  g.beginPath();
  g.ellipse(0, 0, KEEP_RADIUS + 2, KEEP_RADIUS + 1.65, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    for (const side of [-1, 1]) g.fillRect(side * GATE_HALF_WIDTH, H, side * (H - GATE_HALF_WIDTH), -2.35);
  }
}

// --- Litter on ground still to be cleared
const heap = (n: number): Figure => {
  const f = new Figure();
  for (let i = 0; i < 6; i++) {
    const k = 0.3 + hash(i, n) * 0.45, a = i * 2.4 + n;
    f.add(turned(block(k * 1.5, k, k * 1.1, 0.12), hash(i, n + 1) * 0.6, a, hash(i, n + 2) * 0.5).translate(Math.sin(a) * (0.3 + i * 0.2), k * 0.4, Math.cos(a) * (0.3 + i * 0.17)), i % 2 ? 0x9f968b : 0xb8ad9b);
  }
  return f.add(turned(block(2.1, 0.16, 0.24, 0.2), 0.1, n, 0.22).translate(0.2, 0.5, 0.1), 0x6b4630);
};
const beams = (n: number): Figure => {
  const f = new Figure();
  for (let i = 0; i < 4; i++) f.add(bone([-1.3 + i * 0.3, 0.12 + i * 0.12, -0.7 + i * 0.4], [1.2 - i * 0.2, 0.2 + (i % 2) * 0.35, 0.6 - i * 0.35], 0.13, 0.11, 5), i % 2 ? 0x7a5236 : 0x4a3a34);
  return f.add(egg(0.42, 0.3, 0.38, 6, 3).translate(0.9, 0.16, 0.8), 0x9f968b).add(egg(0.3, 0.24, 0.3, 6, 3).translate(-0.9, 0.12, 0.7 + n * 0.02), 0xb8ad9b);
};
const weeds = (n: number): Figure => {
  const f = new Figure();
  for (let i = 0; i < 6; i++) f.add(turned(plate([[-0.11, 0], [0.11, 0], [0.02, 0.8 + hash(i, n) * 0.4]], 0.06), 0.3, i * 1.05).translate(Math.sin(i * 1.05) * 0.22, 0, Math.cos(i * 1.05) * 0.22), i % 2 ? 0x6b8f3c : 0x86a848);
  return f.add(egg(0.36, 0.28, 0.32, 6, 3).translate(0.5, 0.1, 0.2), 0x9a958c);
};
const stake = (): Figure => new Figure().add(turned(block(0.2, 1.2, 0.2, 0.2), 0.06, 0.3, 0.08).translate(0, 0.6, 0), 0x8a5a34)
  .add(thorn(0.14, 0.24, 4).translate(0.05, 1.18, 0), 0x5e3c24).add(plate([[0, 0], [0.8, -0.14], [0, -0.42]], 0.05).translate(0.1, 1.08, 0), 0xc8452f);

const LITTER: ReadonlyArray<[string, (n: number) => Figure]> = [['heap', heap], ['weeds', weeds], ['beams', beams], ['weeds', weeds]];

/** Road markers stand just outside each gate and change with the castle's age. */
export function gatePost(age: number): Figure {
  const f = new Figure(), timber = age < 2, trim = age === 4 ? 0xecbd54 : 0x506076;
  const h = 1.25 + age * 0.46, r = timber ? 0.29 : 0.47;
  f.add(loft([[0, r * 1.4], [0.35, r * 1.35], [0.46, r], [h, r * 0.89]], timber ? 6 : 8), timber ? 0x845635 : 0x9ea5af);
  f.add(loft([[h - 0.23, r], [h - 0.13, r * 1.26], [h, r * 1.23]], 8), trim);
  if (timber) f.add(thorn(r, 0.6, 5).translate(0, h, 0), 0xc28650);
  if (age === 1) f.add(plate([[0, 0], [1.12, -0.17], [0, -0.58]], 0.064).translate(0, h - 0.17, 0), 0x345598);
  if (age === 2) f.add(block(0.69, 0.45, 0.69, 0.25).translate(0, h + 0.15, 0), 0xd2d4ce);
  if (age >= 3) {
    f.add(egg(0.36, 0.53, 0.36, 6, 3).translate(0, h + 0.39, 0), 0xffc352, undefined, 0.94);
    f.add(thorn(0.66, 0.71, 6).translate(0, h + 0.72, 0), trim);
    for (const s of [-1, 1]) f.add(bone([s * 0.37, h, 0], [s * 0.33, h + 0.82, 0], 0.066, 0.057), trim);
  }
  if (age === 4) for (const z of [-0.44, 0.44]) {
    f.add(plate([[0, 0.67], [0.31, 0], [0, -0.67], [-0.31, 0]], 0.064).translate(0, 1.58, z), trim);
    f.add(egg(0.145, 0.29, 0.11, 5, 3).translate(0, 1.58, z), 0x55c6ff, undefined, 0.91);
  }
  return f;
}

/** What lies on the ground this age has not cleared, and the stakes that mark where it begins. */
function litter(age: number): Placed[] {
  const yard = AGES[age].yard, list: Placed[] = [];
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    const across = s * (GATE_HALF_WIDTH + 2.6), out = k * (CASTLE_HALF + 5.8);
    const post = { key: 'gate-post:' + age, make: () => gatePost(age).parts, y: 0 };
    list.push({ ...post, x: across, z: out, turn: s < 0 ? Math.PI : 0 },
      { ...post, x: out, z: across, turn: -s * Math.PI / 2 });
  }
  if (yard >= CASTLE_HALF - 2.5) return list;
  for (let s = 0; s < 4; s++) {
    const put = (key: string, make: () => Figure, along: number, out: number, turn: number): void => {
      const [x, z] = [[along, -out], [out, along], [along, out], [-out, along]][s];
      list.push({ key, make: () => make().parts, x, y: 0, z, turn });
    };
    for (let i = 0; i < 18; i++) {
      // Fixed spots, so clearing takes things away and moves nothing. The gates stay free.
      const id = s * 40 + i, along = (hash(id, 231) * 2 - 1) * 25, out = 18.4 + hash(id, 232) * 7.6;
      if (out < yard + 1 || Math.abs(along) < 9 || Math.abs(along) > out) continue;
      const [name, make] = LITTER[i % 4], n = i % 3;
      put(`litter:${name}:${n}`, () => make(n), along, out, hash(id, 233) * 6);
    }
    for (const k of [-0.98, -0.6, 0.6, 0.98]) put('litter:stake', stake, k * yard, yard + 0.5, s);
  }
  return list;
}

export class Courtyard {
  readonly mesh: Mesh;
  private pen: Pen;
  private map: CanvasTexture;
  private age = -1;
  private things: Placed[] = [];

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    this.pen = canvas.getContext('2d')!;
    this.map = new CanvasTexture(canvas);
    this.map.colorSpace = SRGBColorSpace;
    this.map.anisotropy = 4;
    this.mesh = new Mesh(new PlaneGeometry(SPAN, SPAN).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map: this.map }));
    this.mesh.position.y = 0.02;
  }

  /** Repaints the ground when the castle enters another age; returns what lies about on it. */
  show(age: number): Placed[] {
    if (age === this.age) return this.things;
    this.age = age;
    const began = performance.now();
    paint(this.pen, age);
    this.map.needsUpdate = true;
    console.info('visual.courtyard_painted', { age, ms: Math.round(performance.now() - began) });
    return this.things = litter(age);
  }
}
