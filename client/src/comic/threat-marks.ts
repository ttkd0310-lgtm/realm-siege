// Badges that name a danger before it arrives. By day one stands on the field for every strike, on
// the side it will come from. At night one floats over each pack of monsters whose harm is quick,
// never over single heads, so a crowd stays readable: strikes always, the horde's own kinds small and
// only while they are still outside. A house that fell tonight carries one too, since nothing will
// attack it again before dawn. All of them are one draw call.
import { CanvasTexture, Color, PlaneGeometry, Quaternion, ShaderMaterial, SRGBColorSpace, Vector3, type Scene } from 'three';
import { ACTORS } from '../../../shared/actor-catalog.ts';
import { isInsideCastle, sidePoint } from '../../../shared/castle-layout.ts';
import type { MatchView } from '../../../shared/protocol.ts';
import { strikeDef } from '../../../shared/strikes.ts';
import { HARMS, STRIKE_HARM, THREATS, type HarmId } from '../../../shared/threats.ts';
import { STATUS_LOOT } from '../../../shared/snapshot-codec.ts';
import type { EntityTrack, GameState } from '../game-state.ts';
import { icon } from '../ui/icon-set.ts';
import { GlowBatch } from './glow-batch.ts';
import { surfaceY } from './terrain.ts';

type Badge = HarmId | 'razed';
const KINDS: Badge[] = [...Object.keys(HARMS) as HarmId[], 'razed'];
const colorOf = (kind: Badge): number => (kind === 'razed' ? 0x8f86a0 : HARMS[kind].color);
const CELL = 128, COLUMNS = 4, ROWS = Math.ceil(KINDS.length / COLUMNS);
const MOST = 40, REGROUP_SECONDS = 0.35, PACK = 13;
/** The horde's own kinds: how wide a pack counts as one, how many badges at most, how far from any other. */
const HORDE_PACK = 22, HORDE_MOST = 8, CLEAR = 9, LOOT_PACK = 6;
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
      g.fillStyle = `#${colorOf(kind).toString(16).padStart(6, '0')}`;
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
  private packs: Array<{ lead: EntityTrack; kind: HarmId; count: number; tall: number; loot: boolean; strike: boolean }> = [];
  /** Highest level seen tonight of every house, and the houses that have fallen below it. */
  private levels = new Map<number, number>();
  private razed = new Set<number>();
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
    if (view) this.watchHouses(view);
    if (view?.phase === 'day') {
      const seen = [0, 0, 0, 0], total = [0, 0, 0, 0];
      for (const s of view.forecast.strikes) total[s.side]++;
      for (const { id, side } of view.forecast.strikes) {
        const [x, z] = sidePoint(side, (seen[side]++ - (total[side] - 1) / 2) * APART, FIELD_OUT[side]);
        this.put(STRIKE_HARM[id], x, surfaceY(x, z) + 3.4 + Math.sin(time * 2 + x) * 0.25, z, 3.2);
      }
    } else if (view?.phase === 'night') {
      if (Math.abs(time - this.grouped) > REGROUP_SECONDS) { this.grouped = time; this.regroup(state); }
      for (const { lead, kind, count, tall, loot, strike } of this.packs) this.put(kind, lead.x, lead.y + tall + Math.sin(time * 3 + lead.cur.id) * 0.15, lead.z, loot ? 3.2 + Math.sin(time * 9) * 0.5 : strike ? 2 + Math.min(1, count * 0.12) : 1.5);
      for (const b of view.buildings) if (this.razed.has(b.id)) this.put('razed', b.x, 6.2, b.z, 1.7);
    }
    this.batch.end();
  }

  private watchHouses(view: MatchView): void {
    if (view.phase !== 'night') { this.levels.clear(); this.razed.clear(); return; }
    for (const b of view.buildings) {
      const top = this.levels.get(b.id) ?? 0;
      if (b.level < top) this.razed.add(b.id);
      else if (b.level > top) { this.levels.set(b.id, b.level); this.razed.delete(b.id); }
    }
  }

  private put(kind: Badge, x: number, y: number, z: number, size: number): void {
    const i = this.batch.add(this.p.set(x, y, z), LEVEL, this.s.setScalar(size), WHITE, 1);
    this.batch.set('cell', i, KINDS.indexOf(kind));
  }

  /** One badge for all of the same harm that walk together; it rides on the first of them. */
  private regroup(state: GameState): void {
    const before = new Set(this.packs.map(p => p.lead.cur.id));
    this.packs = [];
    const dangers: Array<{ t: EntityTrack; kind: HarmId; tall: number; loot: boolean; strike: boolean }> = [];
    const inStrike = new Set(state.view!.forecast.strikes.flatMap(s => strikeDef(s.id).units.map(u => u[0])));
    for (const t of state.tracks.values()) {
      const def = ACTORS[t.cur.def], threat = def?.team === 1 ? THREATS[def.id] : undefined;
      if (!threat || !HARMS[threat.harm].urgent) continue;
      const strike = inStrike.has(def!.id);
      if (!strike && isInsideCastle(t.x, t.z)) continue;
      dangers.push({ t, kind: threat.harm, tall: 2.6 * def!.scale + (def!.flying ? 3 : 1.8), loot: (t.cur.status & STATUS_LOOT) > 0, strike });
    }
    // Strikes come first. Those who carried a badge keep it, so it does not hop from head to head.
    dangers.sort((a, b) => Number(b.strike) - Number(a.strike) || Number(before.has(b.t.cur.id)) - Number(before.has(a.t.cur.id)));
    let small = 0;
    for (const { t, kind, tall, loot, strike } of dangers) {
      const far = (p: { lead: EntityTrack }): number => Math.hypot(p.lead.x - t.x, p.lead.z - t.z);
      // Thieves on the run with gold are worth chasing, so only those side by side share a badge.
      const pack = this.packs.find(p => p.kind === kind && p.loot === loot && far(p) < (loot ? LOOT_PACK : strike ? PACK : HORDE_PACK));
      if (pack) { pack.count++; continue; }
      if (!strike && (small >= HORDE_MOST || this.packs.some(p => far(p) < CLEAR))) continue;
      if (!strike) small++;
      if (this.packs.length < MOST) this.packs.push({ lead: t, kind, count: 1, tall, loot, strike });
    }
  }
}
