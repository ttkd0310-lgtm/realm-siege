// Keeps heroes findable: a compass ring on the ground and a crest above the head, both drawn over
// walls and roofs, and a sunburst standing behind the body so its outline lifts off the crowd.
// Each of the three is one draw call for all heroes together. The player's rewards still to be chosen stand in the
// same kind of light, for the same reason.
import {
  AdditiveBlending, BufferAttribute, Color, CylinderGeometry, MeshBasicMaterial, PlaneGeometry, Quaternion, RingGeometry, ShaderMaterial, Vector3,
  type BufferGeometry, type Scene,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ACTORS } from '../../../shared/actor-catalog.ts';
import { MAX_PLAYERS } from '../../../shared/game-constants.ts';
import type { GameState } from '../game-state.ts';
import { CHEST_SPOT, ChestPile } from './chest-pile.ts';
import { GlowBatch } from './glow-batch.ts';
import { HordeLight } from './horde-light.ts';
import { plate } from './sculpt.ts';
import { ThreatMarks } from './threat-marks.ts';

const MINE = new Color(0xffd23a), FRIEND = new Color(0x7fc4ff);
const UP = new Vector3(0, 1, 0), LEVEL = new Quaternion();

/** Keeps only the place of each corner and gives them all one shade. */
function shaded(geo: BufferGeometry, tone: number): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
  g.setAttribute('color', new BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(tone), 3));
  return g;
}

/** Two thin rings with four darts pointing outward. */
function compass(): BufferGeometry {
  const parts: BufferGeometry[] = [new RingGeometry(1.42, 1.7, 36).rotateX(-Math.PI / 2), new RingGeometry(1.18, 1.25, 36).rotateX(-Math.PI / 2)];
  for (let i = 0; i < 4; i++) parts.push(new CylinderGeometry(0, 0.26, 0.5, 3).rotateX(Math.PI / 2).scale(1, 0.02, 1).translate(0, 0, 2.02).rotateY((i * Math.PI) / 2 + Math.PI / 4));
  return mergeGeometries(parts.map(p => shaded(p, 1)))!;
}

/** A dark edge and, in front of it, the coloured face. */
const crest = (): BufferGeometry => mergeGeometries([
  shaded(plate([[-0.84, 1.2], [0, 0.8], [0.84, 1.2], [0, -0.36]], 0.05), 0.012), shaded(plate([[-0.62, 0.95], [0, 0.5], [0.62, 0.95], [0, -0.1]], 0.12), 1),
])!;

/** Stands upright facing the viewer, a step behind the body, so the body itself covers its middle. */
const burstMaterial = (): ShaderMaterial => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `attribute vec3 tint; varying vec2 vAt; varying vec3 vTint;
void main() {
  vAt = position.xy * 2.; vTint = tint;
  vec4 mv = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.);
  mv.xyz += normalize(mv.xyz) * 1.1;
  mv.xy += position.xy * length(instanceMatrix[0].xyz);
  gl_Position = projectionMatrix * mv;
}`,
  fragmentShader: `varying vec2 vAt; varying vec3 vTint; uniform float uTime;
void main() {
  float r = length(vAt), a = atan(vAt.y, vAt.x);
  // Flat rays with hard sides, like the ink around them, over a soft middle.
  float ray = smoothstep(.0, .06, sin(a * 11. + uTime * .5)) * (1. - smoothstep(.4, .9, r + .1 * sin(a * 5. - uTime)));
  // Gone before it meets the ground, where it would end in a straight cut.
  float light = (ray * .17 + (1. - smoothstep(.1, .8, r)) * .2) * smoothstep(-.5, -.1, vAt.y);
  gl_FragColor = vec4(vTint * light, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
});

export class HeroMarkers {
  private rings: GlowBatch;
  private crests: GlowBatch;
  private bursts: GlowBatch;
  private light = burstMaterial();
  private chests: ChestPile;
  private horde: HordeLight;
  private threats: ThreatMarks;
  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();

  constructor(scene: Scene) {
    const over = { depthTest: false, depthWrite: false, transparent: true, fog: false, vertexColors: true } as const;
    this.bursts = new GlowBatch(scene, new PlaneGeometry(1, 1), this.light, MAX_PLAYERS + 1, {}, 1);
    this.chests = new ChestPile(scene);
    this.horde = new HordeLight(scene);
    this.threats = new ThreatMarks(scene);
    this.rings = new GlowBatch(scene, compass(), new MeshBasicMaterial({ ...over, blending: AdditiveBlending }), MAX_PLAYERS, {}, 7);
    this.crests = new GlowBatch(scene, crest(), new MeshBasicMaterial(over), MAX_PLAYERS, {}, 9);
  }

  update(state: GameState, time: number): void {
    this.light.uniforms.uTime.value = time;
    this.horde.update(state, time);
    this.threats.update(state, time);
    for (const batch of [this.rings, this.crests, this.bursts]) batch.begin();
    for (const t of state.tracks.values()) {
      const def = ACTORS[t.cur.def];
      if (def?.cls !== 'hero') continue;
      const mine = t.cur.owner === state.myId, color = mine ? MINE : FRIEND, beat = Math.sin(time * 3);
      this.rings.add(this.p.set(t.x, t.y, t.z), this.q.setFromAxisAngle(UP, time * 0.5), this.s.setScalar((mine ? 1.2 : 0.95) + beat * 0.04), color, 0.6);
      this.bursts.add(this.p.set(t.x, t.y + 1.5 * def.scale, t.z), LEVEL, this.s.setScalar((mine ? 7.4 : 6) * def.scale), color, mine ? 0.75 : 0.55);
      this.crests.add(this.p.set(t.x, t.y + 4 * def.scale + Math.sin(time * 3.4) * 0.25, t.z), LEVEL, this.s.setScalar(mine ? 1.35 : 0.85), color, 1);
    }
    const shine = this.chests.update(state.me?.rewards ?? 0, time);
    if (shine > 0) this.bursts.add(this.p.set(CHEST_SPOT.x + 0.5, 1, CHEST_SPOT.z), LEVEL, this.s.setScalar(6.5), MINE, shine);
    for (const batch of [this.rings, this.crests, this.bursts]) batch.end();
  }
}
