// At night dark monsters walk on dark ground. A patch of moonlight goes with them, wide enough for
// neighbours to share, so a pack reads as black shapes on one lit piece of ground, even from far off.
// One draw call for all of them.
import { elevation, heightShader, surfaceY } from './terrain.ts';
import { Color, MaxEquation, CustomBlending, OneFactor, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type Scene } from 'three';
import { ACTORS } from '../../../shared/actor-catalog.ts';
import type { GameState } from '../game-state.ts';
import { GlowBatch } from './glow-batch.ts';

const MOST = 320, LEVEL = new Quaternion(), MOON = new Color(0x93a9bd), FADE_SECONDS = 2.5;

export class HordeLight {
  private pools: GlowBatch;
  private strength = 0;
  private last = 0;
  private p = new Vector3();
  private s = new Vector3();

  constructor(scene: Scene) {
    const material = new ShaderMaterial({
      // The brighter of ground and pool wins, so a dense crowd never adds up to a glare.
      transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor,
      uniforms: { uElevation: { value: elevation } },
      vertexShader: `${heightShader}
        attribute vec3 tint; varying vec2 vAt; varying vec3 vTint;
        void main() {
          vAt = position.xz; vTint = tint;
          vec4 p = instanceMatrix * vec4(position, 1.);
          p.y += surface(p.xz);
          gl_Position = projectionMatrix * modelViewMatrix * p;
        }`,
      // Flat with a narrow edge and a faint rim, like the painted patches of the field.
      fragmentShader: `varying vec2 vAt; varying vec3 vTint;
void main() {
  float r = length(vAt), light = (1. - smoothstep(.72, .8, r)) * .3 + (1. - smoothstep(.94, 1., r)) * .7;
  gl_FragColor = vec4(vTint * light, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
    });
    this.pools = new GlowBatch(scene, new PlaneGeometry(2, 2, 5, 5).rotateX(-Math.PI / 2), material, MOST, {}, -1);
  }

  update(state: GameState, time: number): void {
    const step = Math.min(0.1, Math.max(0, time - this.last)) / FADE_SECONDS;
    this.last = time;
    this.strength = Math.max(0, Math.min(1, this.strength + (state.view?.phase === 'night' ? step : -step)));
    this.pools.begin();
    if (this.strength > 0) for (const t of state.tracks.values()) {
      const def = ACTORS[t.cur.def];
      // Those on the wall or in the air have no ground of their own to light.
      if (def?.cls !== 'monster' || t.y - surfaceY(t.x, t.z) > 0.8) continue;
      this.pools.add(this.p.set(t.x, 0.15, t.z), LEVEL, this.s.setScalar(2.4 + def.scale * 1.2), MOON, this.strength * 0.44);
    }
    this.pools.end();
  }
}
