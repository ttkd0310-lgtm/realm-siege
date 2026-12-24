// Badges that name a danger before it arrives. By day one stands on the field for every strike, on
// the side it will come from. At night one floats over each pack of monsters whose harm is quick,
// never over single heads, so a crowd stays readable. All of them are one draw call.
import { CanvasTexture, Color, PlaneGeometry, Quaternion, ShaderMaterial, SRGBColorSpace, Vector3, type Scene } from 'three';
import { ACTORS } from '../../../shared/actor-catalog.ts';
import { sidePoint } from '../../../shared/castle-layout.ts';
import { HARMS, STRIKE_HARM, THREATS, type HarmId } from '../../../shared/threats.ts';
import { STATUS_LOOT } from '../../../shared/snapshot-codec.ts';
import type { EntityTrack, GameState } from '../game-state.ts';
import { icon } from '../ui/icon-set.ts';
import { GlowBatch } from './glow-batch.ts';
import { surfaceY } from './terrain.ts';

const KINDS = Object.keys(HARMS) as HarmId[];
const CELL = 128, COLUMNS = 4, ROWS = Math.ceil(KINDS.length / COLUMNS);
const MOST = 40, REGROUP_SECONDS = 0.35, PACK = 13;
/** Where a strike's badge stands by day. */
// North and west lie under panels of the interface, so their badges stand closer.
const FIELD_OUT = [4, 17, 14, 0], APART = 12;
const LEVEL = new Quaternion(), WHITE = new Color(0xffffff);

/** Every harm's picture on a disc of its own colour, drawn once the browser has read the shapes. */
function atlas(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * CELL;
  canvas.height = ROWS * CELL;
  const g = canvas.getContext('2d')!, texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  KINDS.forEach((kind, i) => {
    const x = (i % COLUMNS) * CELL, y = Math.floor(i / COLUMNS) * CELL, mid = CELL / 2;
    const picture = new Image();
    picture.onload = () => {
      g.fillStyle = '#150e1c';
      g.beginPath(); g.arc(x + mid, y + mid, 60, 0, 7); g.fill();
      g.fillStyle = `#${HARMS[kind].color.toString(16).padStart(6, '0')}`;
      g.beginPath(); g.arc(x + mid, y + mid, 54, 0, 7); g.fill();
      g.fillStyle = '#2c2439';
      g.beginPath(); g.arc(x + mid, y + mid, 45, 0, 7); g.fill();
      g.drawImage(picture, x + 27, y + 27, CELL - 54, CELL - 54);
      texture.needsUpdate = true;
    };
    picture.src = `data:image/svg+xml,${encodeURIComponent(icon(`harm-${kind}`).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" '))}`;
  });
  return texture;
}

export class ThreatMarks {
  private batch: GlowBatch;
  private packs: Array<{ lead: EntityTrack; kind: HarmId; count: number; tall: number; loot: boolean }> = [];
  private grouped = -1;
  private p = new Vector3();
  private s = new Vector3();

  constructor(scene: Scene) {
    const material = new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { uAtlas: { value: atlas() } },
      vertexShader: `attribute float cell; varying vec2 vUv;
void main() {
  float col = mod(cell, ${COLUMNS}.), row = floor(cell / ${COLUMNS}.);
  vUv = vec2((col + uv.x) / ${COLUMNS}., 1. - (row + 1. - uv.y) / ${ROWS}.);
  vec4 mv = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.);
  // Grows with distance, so it is as easy to read from the castle as from close by.
  mv.xy += position.xy * length(instanceMatrix[0].xyz) * max(1., -mv.z / 38.);
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: `uniform sampler2D uAtlas; varying vec2 vUv;
void main() {
  vec4 c = texture2D(uAtlas, vUv);
  if (c.a < .02) discard;
  gl_FragColor = c;\n#include <colorspace_fragment>\n}`,
    });
    this.batch = new GlowBatch(scene, new PlaneGeometry(1, 1), material, MOST, { cell: 1 }, 8);
  }

  update(state: GameState, time: number): void {
    const view = state.view;
    this.batch.begin();
    if (view?.phase === 'day') {
      const seen = [0, 0, 0, 0], total = [0, 0, 0, 0];
      for (const s of view.forecast.strikes) total[s.side]++;
      for (const { id, side } of view.forecast.strikes) {
        const [x, z] = sidePoint(side, (seen[side]++ - (total[side] - 1) / 2) * APART, FIELD_OUT[side]);
        this.put(STRIKE_HARM[id], x, surfaceY(x, z) + 3.4 + Math.sin(time * 2 + x) * 0.25, z, 3.2);
      }
    } else if (view?.phase === 'night') {
      if (Math.abs(time - this.grouped) > REGROUP_SECONDS) { this.grouped = time; this.regroup(state); }
      for (const { lead, kind, count, tall, loot } of this.packs) this.put(kind, lead.x, lead.y + tall + Math.sin(time * 3 + lead.cur.id) * 0.15, lead.z, loot ? 3.2 + Math.sin(time * 9) * 0.5 : 2 + Math.min(1, count * 0.12));
    }
    this.batch.end();
  }

  private put(kind: HarmId, x: number, y: number, z: number, size: number): void {
    const i = this.batch.add(this.p.set(x, y, z), LEVEL, this.s.setScalar(size), WHITE, 1);
    this.batch.set('cell', i, KINDS.indexOf(kind));
  }

  /** One badge for all of the same harm that walk together; it rides on the first of them. */
  private regroup(state: GameState): void {
    const before = new Set(this.packs.map(p => p.lead.cur.id));
    this.packs = [];
    const dangers: Array<{ t: EntityTrack; kind: HarmId; tall: number; loot: boolean }> = [];
    for (const t of state.tracks.values()) {
      const def = ACTORS[t.cur.def], threat = def?.team === 1 ? THREATS[def.id] : undefined;
      if (threat && HARMS[threat.harm].urgent) dangers.push({ t, kind: threat.harm, tall: 2.6 * def!.scale + (def!.flying ? 3 : 1.8), loot: (t.cur.status & STATUS_LOOT) > 0 });
    }
    // Those who carried a badge keep it, so it does not hop from head to head.
    dangers.sort((a, b) => Number(before.has(b.t.cur.id)) - Number(before.has(a.t.cur.id)));
    for (const { t, kind, tall, loot } of dangers) {
      // A thief on the run with gold is worth chasing, so each has a badge of its own.
      const pack = loot ? undefined : this.packs.find(p => p.kind === kind && Math.hypot(p.lead.x - t.x, p.lead.z - t.z) < PACK);
      if (pack) pack.count++;
      else if (this.packs.length < MOST) this.packs.push({ lead: t, kind, count: 1, tall, loot });
    }
  }
}
