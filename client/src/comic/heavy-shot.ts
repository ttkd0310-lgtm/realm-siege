// One great arrow or spear striking home: a bright lance slants into the target, sticks and fades.
// All lances in the air are one draw call.
import { AdditiveBlending, BufferAttribute, Color, Quaternion, ShaderMaterial, Vector3, type Scene } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GlowBatch } from './glow-batch.ts';
import { bone, egg, plate, thorn } from './sculpt.ts';

const LIFE = 0.75, FLIGHT = 0.09, LENGTH = 9, MOST = 8;
const AHEAD = new Vector3(0, 0, 1), WHITE = new Color(1, 1, 1);

interface Shot { age: number; x: number; y: number; z: number; lean: number; size: number }

/** The streak and the flare fade at once, the lance itself stays; `core` tells them apart. */
function lance(): ReturnType<typeof mergeGeometries> {
  const parts = [
    [bone([0, 0.6, 0], [0, LENGTH * 1.7, 0], 0.34, 0.02, 7), 0], [egg(0.9, 0.35, 0.9, 8, 4), 0],
    [bone([0, 0.4, 0], [0, LENGTH, 0], 0.1, 0.07, 6), 1], [thorn(0.42, 1.5, 6).rotateX(Math.PI).translate(0, 1.2, 0), 1],
    [plate([[-0.6, LENGTH - 0.2], [0, LENGTH - 1.6], [0.6, LENGTH - 0.2]], 0.08), 1],
  ] as const;
  return mergeGeometries(parts.map(([geo, core]) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
    g.setAttribute('core', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(core), 1));
    return g;
  }));
}

export class HeavyShots {
  private busy: Shot[] = [];
  private glow: GlowBatch;
  private p = new Vector3();
  private q = new Quaternion();
  private s = new Vector3();

  constructor(scene: Scene) {
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTail: { value: new Color(0xffb03a) }, uCore: { value: new Color(0xfff3c8) } },
      vertexShader: 'attribute float core; attribute vec2 fade; uniform vec3 uTail, uCore; varying vec3 vLight; void main() { vLight = core > .5 ? uCore * fade.y : uTail * fade.x; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec3 vLight; void main() { gl_FragColor = vec4(vLight, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    });
    this.glow = new GlowBatch(scene, lance()!, material, MOST, { fade: 2 });
  }

  strike(x: number, y: number, z: number, radius: number): void {
    if (this.busy.length >= MOST) return;
    this.busy.push({ age: 0, x, y, z, lean: Math.random() < 0.5 ? 0.75 : -0.75, size: 0.55 + Math.min(4, radius) * 0.16 });
  }

  update(dt: number): void {
    this.busy = this.busy.filter(s => (s.age += dt) < LIFE);
    this.glow.begin();
    for (const s of this.busy) {
      // The lance slides down its own axis, then stays where it struck.
      const away = Math.max(0, 1 - s.age / FLIGHT) * 9;
      const i = this.glow.add(this.p.set(s.x - Math.sin(s.lean) * away, s.y + 0.2 + Math.cos(s.lean) * away, s.z), this.q.setFromAxisAngle(AHEAD, s.lean), this.s.setScalar(s.size), WHITE, 1);
      this.glow.set('fade', i, Math.max(0, 1 - s.age / 0.32), Math.max(0, Math.min(1, (LIFE - s.age) / 0.35)));
    }
    this.glow.end();
  }

  clear(): void { this.busy.length = 0; }
}
