// Streams cut through the meadow. The bed determines both the shoreline and the bands of colour.
import type { GameState } from '../game-state.ts';
import { Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RingGeometry } from 'three';
import { BODY, INK } from './comic-shading.ts';
import { Figure, fuse, STILL } from './figure.ts';
import { hash } from './landscape.ts';
import { block, bone, egg, loft, strand } from './sculpt.ts';
import { CROSSING, deckY, elevation, FORD, fordState, groundY, heightShader, PONDS, SPAN, STEP, stream, streamState, surfaceY, WATER, WIDTH } from './terrain.ts';

function water(clock: { value: number }): MeshLambertMaterial {
  const mat = new MeshLambertMaterial();
  mat.onBeforeCompile = shader => {
    shader.uniforms.uElevation = { value: elevation };
    shader.uniforms.uRiverTime = clock;
    shader.uniforms.uIce = fordState.ice;
    shader.uniforms.uDry = streamState.dry;
    shader.uniforms.uTaint = streamState.taint;
    shader.vertexShader = 'varying vec2 vRiver;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvRiver = (modelMatrix * vec4(position, 1.)).xz;');
    shader.fragmentShader = heightShader + `
      varying vec2 vRiver;
      uniform float uRiverTime, uIce, uDry, uTaint;
      float fleck(vec2 p) { return fract(sin(dot(p, vec2(37.2, 83.1))) * 4578.1); }
      ` + shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 p = vRiver;
      float t = uRiverTime, depth = ${WATER} - bed(p);
      float swell = sin(p.x * 1.4 + p.y * 2.3 - t * 1.8) + .48 * cos(p.x * 2.5 - p.y * 1.7 + t);
      depth += swell * .064;
      vec3 shallow = vec3(.12,.65,.65), deep = vec3(.026,.28,.48);
      vec3 col = mix(shallow, deep, .44 * step(.26,depth) + .56 * step(.83,depth));
      if (depth < .095) col = vec3(.64,.96,.81);
      // Short drifting brush strokes, broken up into separate rows.
      vec2 q = vec2(.31 * p.x, p.y - t * .39 + .06 * swell);
      q.x += fleck(vec2(floor(q.y), 3.));
      float seed = fleck(floor(q));
      vec2 uv = abs(fract(q) - .5);
      if (uv.x + uv.y * 3.6 < .44 && seed > .66)
        col += vec3(.39,.51,.48) * (.66 + .32 * sin(t * 1.9 + seed * 57.));
      vec2 deck = vec2(abs(p.x) - ${CROSSING}, p.y - sign(p.x) * ${STEP});
      if (abs(deck.x - .7) < ${SPAN} && abs(deck.y + .9) < ${WIDTH}) col *= vec3(.44,.58,.7);
      // The lich can freeze the near stream: pale plates with dark cracks between them.
      if (uIce > .5 && p.x > 45. && p.x < 70.) {
        vec2 g = p * .42 + .35 * sin(p.yx * .9), cell = floor(g), f = fract(g);
        float near = 9., next = 9.;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
          vec2 o = vec2(float(i), float(j)), c = o + vec2(fleck(cell + o), fleck(cell + o + 7.)) - f;
          float r = dot(c, c); if (r < near) { next = near; near = r; } else next = min(next, r);
        }
        col = mix(vec3(.24,.52,.7), mix(vec3(.62,.86,.96), vec3(.9,.98,1.), step(.5, fleck(cell))), smoothstep(.02, .06, sqrt(next) - sqrt(near)));
      }
      // A dam upstream leaves cracked mud with a trickle down the middle; what the hexers pour in turns it violet.
      if (p.x > 45. && p.x < 70.) {
        col = mix(col, mix(vec3(.36,.12,.55), vec3(.5,.85,.16), step(.62, fleck(floor(p * .55 + vec2(0., -t * .5))))), uTaint * .8);
        if (uDry > .02 && p.y > -20.) {
          vec2 c = abs(fract(p * .7 + .2 * sin(p.yx * 1.7)) - .5);
          vec3 mud = mix(vec3(.40,.27,.17), vec3(.27,.17,.11), step(.44, max(c.x, c.y)));
          col = mix(col, mud, smoothstep(1.02 - uDry, 1.12 - uDry, 1. - depth * .55));
        }
      }
      diffuseColor.rgb = col;`);
  };
  return mat;
}

/** Arched deck with a pair of stringers, pegged planks and rope rails. */
function bridge(f: Figure, side: number): void {
  const x = side * CROSSING, z = side * STEP;
  const oak = 0x704027, rope = 0xe2ad60;
  for (let i = -7; i <= 7; i++) {
    const y = deckY(i), angle = Math.atan(-2 * i / (SPAN * SPAN));
    f.add(block(1.01, 0.32, WIDTH * 2 + hash(i, 3) * 0.27, 0.09).rotateZ(angle).translate(x + i, y - 0.16, z),
      [0xba753c, 0xcd8749, 0xe2a85f, 0xb97842][(i + 7) % 4]);
    for (const k of [-1, 1]) {
      const offset = k * (1.2 + hash(i, k) * 1.6);
      f.add(block(0.045, 0.018, 0.65 + hash(i, k) * 1.2).rotateZ(angle).translate(x + i + k * 0.21, y + 0.21 * k * Math.sin(angle), z + offset), 0x985329);
      f.add(bone([x + i, y - 0.09, z + k * 3.42], [x + i, y + 0.055, z + k * 3.42], 0.105, 0.105, 5), 0x493538);
    }
  }
  for (const k of [-1, 1]) {
    const b = z + k * (WIDTH - 0.23);
    for (let i = -7; i <= 7; i += 3.5) {
      const y = deckY(i), u = x + i, end = Math.abs(i) === 7;
      f.add(bone([u, -2.4, b], [u, y + 1.26, b], 0.26, 0.2, 7), oak);
      f.add(bone([u, y + 1.2, b], [u, y + 1.32, b], 0.235, 0.22, 7), 0xffcc77);
      f.add(bone([u, y + 0.8, b], [u, y + 1.02, b], 0.24, 0.24, 7), rope);
      if (end) {
        f.add(loft([[0, 0.29], [0.48, 0.25]], 6).translate(u, y + 1.33, b), 0xffb733, STILL, 1.2);
        f.add(loft([[0, 0.42], [0.28, 0.11]], 6).translate(u, y + 1.8, b), 0x44384a);
      }
      if (i === 7) continue;
      const h = deckY(i + 3.5);
      f.add(strand([[u, y + 0.91, b], [u + 1.75, (h + y) / 2 + 0.6, b], [u + 3.5, h + 0.91, b]], 0.077, 0.077, 5, 5), rope);
      f.add(bone([u, y - 0.46, b], [u + 3.5, h - 0.46, b], 0.31, 0.31, 6), oak);
    }
  }
}

function bank(f: Figure, x: number, z: number, seed: number): void {
  const y = groundY(x, z);
  if (y < WATER - 0.44 || y > 0.4) return;
  if (seed % 3 === 0) {
    const size = 0.44 + hash(seed, 8) * 0.95;
    f.add(egg(size, size * 0.67, size * 0.78, 6, 2).rotateY(seed).translate(x, y, z), seed % 2 ? 0xa59c88 : 0x797680);
    f.add(egg(size * 0.52, size * 0.45, size * 0.41, 5, 2).translate(x + size, y - 0.11, z), 0xbfb293);
  } else {
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + seed, dx = Math.cos(a), dz = Math.sin(a), h = 0.55 + hash(j, seed) * 1.05;
      f.add(bone([x + dx * 0.26, y - 0.31, z + dz * 0.26], [x + dx * 0.68, y + h, z + dz * 0.58], 0.14, 0.012, 4),
        [0x56823c, 0x95ba43, 0xc7d25a][j % 3]);
    }
    f.add(bone([x, y - 0.2, z], [x, y + 1.6, z], 0.06, 0.044, 4), 0x7f9f3a);
    f.add(bone([x, y + 1.18, z], [x, y + 1.6, z], 0.11, 0.085, 5), 0x9f552b);
  }
}

export function makeRivers() {
  const clock = { value: 0 };
  const root = new Group(), timber = new Figure(), reeds = new Figure();
  const sheet = new PlaneGeometry(48, 204).rotateX(-Math.PI / 2), blue = water(clock);
  const near = new Mesh(new PlaneGeometry(16, 78).rotateX(-Math.PI / 2), blue);
  near.position.set(FORD, WATER - 0.05, 0);
  root.add(near);
  for (let i = -15; i <= 14; i++) if (Math.abs(i) > 3) bank(reeds, FORD + (i % 2 ? -3.9 : 3.9) + 0.7 * Math.sin(i * 0.48), i * 2, i + 90);
  for (const side of [-1, 1]) {
    const pool = new Mesh(sheet, blue);
    pool.position.set(side * CROSSING, WATER - 0.05, 0);
    root.add(pool);
    bridge(timber, side);
    for (let i = -32; i <= 32; i++) {
      const z = i * 2;
      if (Math.abs(z) < 9) continue;
      bank(reeds, stream(side, z) + (i % 2 ? -4 : 4), z, i);
    }
  }
  for (const [x, z, r] of PONDS) for (let i = 0; i < 38; i++) {
    const a = i * 2.4;
    bank(reeds, x + Math.cos(a) * r, z + Math.sin(a) * r * 0.78, i);
  }
  const wood = fuse(timber.parts, 'static');
  for (const mat of [BODY, INK]) root.add(new Mesh(wood, mat));
  const shore = new Mesh(fuse(reeds.parts, 'static'), BODY);
  const ripples = new InstancedMesh(new RingGeometry(0.88, 1, 16).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0xb0ffff, transparent: true, opacity: 0.53, depthWrite: false }), 96);
  const m = new Matrix4();
  ripples.frustumCulled = false;
  ripples.count = 0;
  root.add(shore, ripples);
  return {
    root,
    detail(on: boolean): void {
      shore.visible = ripples.visible = on;
    },
    update(dt: number, state?: GameState): void {
      clock.value += dt;
      ripples.count = 0;
      if (!state || !ripples.visible) return;
      // A pale wake marks the shallows as traversable even away from a bridge.
      for (const { x, y, z, cur } of state.tracks.values()) {
        if (y > WATER + 0.6 || surfaceY(x, z) !== WATER) continue;
        const size = 0.68 + (clock.value * 0.8 + cur.id * 0.33) % 1;
        ripples.setMatrixAt(ripples.count++, m.makeScale(size, 1, size).setPosition(x, WATER + 0.03, z));
        if (ripples.count >= ripples.instanceMatrix.count) break;
      }
      if (ripples.count) ripples.instanceMatrix.needsUpdate = true;
    },
  };
}
