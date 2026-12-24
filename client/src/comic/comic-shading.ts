// The comic look: light falls in flat bands, bodies carry an ink line, and everything
// that stands on the ground throws a hard shadow. All three share one small walk and
// strike animation that runs in the vertex shader, so a crowd needs no skeletons.
import { elevation, heightShader } from './terrain.ts';
import {
  BackSide, Color, DoubleSide, EqualStencilFunc, IncrementStencilOp, MeshLambertMaterial, ShaderChunk, ShaderMaterial, UniformsLib, UniformsUtils, Vector3,
} from 'three';
import { CASTLE_HALF, WALL_HEIGHT } from '../../../shared/game-constants.ts';

/** Every Lambert surface in the scene takes its light in bands. Must run before the first shader is built. */
export function installComicBands(): void {
  const plain = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );';
  if (!ShaderChunk.lights_lambert_pars_fragment.includes(plain)) {
    console.warn('visual.comic_bands_unavailable');
    return;
  }
  ShaderChunk.lights_lambert_pars_fragment = ShaderChunk.lights_lambert_pars_fragment.replace(plain, `
	float lit = dot( geometryNormal, directLight.direction );
	float dotNL = smoothstep( 0.02, 0.07, lit ) * 0.62 + smoothstep( 0.55, 0.60, lit ) * 0.38;`);
}

/** Values the ink and shadow shaders share across the scene. */
export const comic = {
  time: { value: 0 },
  sun: { value: new Vector3(-60, 120, 70).normalize() },
  ink: { value: new Color(0x1d1226) },
  shadow: { value: new Color(0x1c1440) },
  shadowAlpha: { value: 0.42 },
  moon: { value: 0 },
  /** How strongly fighters are set off from the ground: a little by day, fully at night. */
  relief: { value: 0.4 },
};

/**
 * `rig` is (pivot height, pivot depth, walk swing, strike swing). A strike above 5 marks a
 * wing, whose third number is then its flap; one below -5 marks a wheel, which rolls as fast as the ground
 * goes by; a small negative one marks a cape, which streams behind a runner.
 * `act` is per body: (walk phase, moving, striking); `mood` is (strike phase, hurt, suppleness, unused).
 * A stiff body, suppleness 0, only moves its parts; a supple one also breathes, sways, twists and leans.
 */
const ACT_PARS = /* glsl */`
#ifdef CROWD
attribute vec4 rig; attribute vec3 act; attribute vec4 mood;
uniform float uClock;
void swing(inout vec2 p, inout vec2 n, float a) {
  float c = cos(a), s = sin(a);
  mat2 m = mat2(c, s, -s, c);
  p = m * p; n = m * n;
}
void enact(inout vec3 p, inout vec3 n) {
  float ph = act.x, go = act.y, soft = mood.z, beat = sin(ph);
  // Weapon highest at -1.9, at rest at 0, down at 0.4.
  float arm = (sin(mood.x * .8) * 1.15 - .75) * act.z;
  if (rig.w > 5.) {
    p.y -= rig.x;
    swing(p.xy, n.xy, beat * rig.z * (p.x > 0. ? 1. : -1.));
    p.y += rig.x;
  } else if (rig.w < -5.) {
    p.yz -= rig.xy;
    swing(p.yz, n.yz, ph * .267 / rig.x);
    p.yz += rig.xy;
  } else if (rig.z != 0. || rig.w != 0.) {
    float a = beat * rig.z * go + arm * rig.w;
    if (rig.w > .3) a -= mood.y * .6;
    if (rig.w < 0. && rig.w > -.2) a += (.34 + sin(ph * 2.) * .08) * go * soft;
    if (rig.w == 0. && abs(rig.z) >= .35 && rig.x > .4 && rig.x < 1.15) {
      // The foot that swings forward lifts; both stand wide while a blow lands.
      float deep = (rig.x - p.y) / rig.x, lift = max(0., -cos(ph) * sign(rig.z)) * go * soft;
      vec2 knee = vec2(rig.x * .5, rig.y);
      p.yz -= knee;
      swing(p.yz, n.yz, lift * smoothstep(.36, .6, deep));
      p.yz += knee;
      a += rig.z * .5 * min(1., act.z) * soft;
    }
    p.yz -= rig.xy;
    swing(p.yz, n.yz, a);
    p.yz += rig.xy;
  }
  if (soft > 0.) {
    float up = smoothstep(.5, 1.2, p.y), over = max(p.y - .5, 0.), still = 1. - go, breath = sin(uClock * 2.3 + ph);
    p.y += up * breath * .016 * still * soft;
    p.x += p.y * (beat * .035 * go + sin(uClock * .9 + ph * 1.7) * .014 * still) * soft;
    // Shoulders turn against the hips, and all the way round behind a blow.
    swing(p.xz, n.xz, up * soft * (beat * .15 * go + arm * .2 + max(arm, 0.) * .5 + mood.y * .3));
    float lean = .1 * go + max(arm, 0.) * .45 + min(arm, 0.) * .07 - mood.y * .34;
    p.z += lean * over * soft;
    p.y -= abs(lean) * over * .22 * soft + mood.y * .05 * p.y * soft;
  }
}
#endif
`;

/**
 * Vertex code that sets a fighter off from the ground; `foe` is 1 for the horde and 0 for our side.
 * Near-black cloth is lifted enough to show its folds; the rim tells the sides apart.
 */
export const RELIEF = /* glsl */`
  vColor.rgb += max(0., .13 - dot(vColor.rgb, vec3(.3, .55, .15))) * mix(vec3(.75, .95, 1.3), vec3(1.15, .92, 1.0), foe) * uRelief;
  vRim = mix(vec3(.30, .55, .95), vec3(1., .30, .12), foe) * .42 * uRelief;`;

/** Banded body colour with glow; `crowd` turns on the shared walk and strike, `rim` makes room for RELIEF: broad on small bodies, thin and faint on big ones. */
export function bodyMaterial(crowd: boolean, rim = crowd): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  if (crowd) material.defines = { CROWD: 1 };
  material.onBeforeCompile = shader => {
    if (crowd) shader.uniforms.uMoon = comic.moon;
    shader.uniforms.uRelief = comic.relief;
    shader.uniforms.uClock = comic.time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float glow;\nvarying float vGlow;${rim ? '\nuniform float uRelief; varying vec3 vRim;' : ''}${ACT_PARS}`)
      .replace('#include <color_vertex>', `#include <color_vertex>\n  vGlow = glow;${rim ? ' vRim = vec3(0.);' : ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  vec3 acted = position;
  #ifdef CROWD
  enact(acted, objectNormal);
  #endif`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed = acted;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;' + (rim ? '\nvarying vec3 vRim;' : '') + '\n#ifdef CROWD\nuniform float uMoon;\n#endif')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float edge = 1. - abs(dot(normal, normalize(vViewPosition)));
  totalEmissiveRadiance += vColor.rgb * (vGlow * .75 + smoothstep(.66, .72, edge) * .10);
  #ifdef CROWD
    // A narrow moonlit facet on upper edges. Preserve the colour of runes and eyes.
    float rim = smoothstep(.46, .53, edge) * smoothstep(-.2, .6, normal.y);
    totalEmissiveRadiance += uMoon * step(vGlow, .01) *
      (vec3(.093, .22, .38) * rim + vec3(.015, .033, .058) * smoothstep(.25, .38, normal.y));
  #endif${rim ? `\n  totalEmissiveRadiance += vRim * ${crowd ? 'smoothstep(.42, .5, edge)' : '.4 * smoothstep(.64, .72, edge)'};` : ''}`);

  };
  // Without its own key three would hand both variants the same compiled shader.
  material.customProgramCacheKey = () => `comic-body-${crowd}`;
  return material;
}

const PASS_VERTEX = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
attribute float glow;
${ACT_PARS}
${heightShader}
uniform vec3 uSun; uniform float uWidth;
void main() {
  vec3 objectNormal = normal, transformed = position;
  #ifdef CROWD
  enact(transformed, objectNormal);
  #endif
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
  M = M * instanceMatrix;
  #endif
  vec4 world = M * vec4(transformed, 1.);
  #ifdef INK
  // About the same line on screen at any zoom, but never thicker than a body can carry.
  float depth = -(viewMatrix * world).z;
  world.xyz += normalize(mat3(M) * objectNormal) * min(depth * .0017, uWidth) * step(glow, .5);
  #else
  // Only a body over the wall stands on it; one that hangs over the courtyard shades the ground.
  // Joined models have no place of their own, so there each corner speaks for itself.
  vec2 spot = abs(dot(M[3].xz, M[3].xz) < .01 ? world.xz : M[3].xz);
  float base = M[3].y, floorY = base > 1.2 && base < ${(WALL_HEIGHT + 1.2).toFixed(1)} && abs(max(spot.x, spot.y) - ${CASTLE_HALF.toFixed(1)}) < 3. ? ${WALL_HEIGHT.toFixed(1)} : 0.;
  bool outside = max(abs(world.x), abs(world.z)) > 40.;
  float localY = outside ? surface(world.xz) : floorY;
  world.xz -= uSun.xz / uSun.y * max(world.y - localY, 0.);
  world.y = (outside ? surface(world.xz) : floorY) + .14;
  #endif
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

function passMaterial(define: 'INK' | 'SHADE', crowd: boolean, width: number): ShaderMaterial {
  const ink = define === 'INK';
  const material = new ShaderMaterial({
    defines: { [define]: 1, ...(crowd ? { CROWD: 1 } : {}) },
    uniforms: UniformsUtils.merge([UniformsLib.fog]),
    fog: true,
    vertexShader: PASS_VERTEX,
    fragmentShader: `#include <common>\n#include <fog_pars_fragment>\nuniform vec3 uTint; uniform float uAlpha;
void main() { gl_FragColor = vec4(uTint, uAlpha);\n#include <colorspace_fragment>\n${ink ? '#include <fog_fragment>' : ''}\n}`,
    ...(ink ? { side: BackSide } : {
      // The stencil lets each spot of ground darken once, however many bodies overlap.
      side: DoubleSide, transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 0, stencilFunc: EqualStencilFunc, stencilZPass: IncrementStencilOp,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    }),
  });
  if (!ink) material.uniforms.uElevation = { value: elevation };
  material.uniforms.uSun = comic.sun;
  material.uniforms.uClock = comic.time;
  material.uniforms.uWidth = { value: width };
  material.uniforms.uTint = ink ? comic.ink : comic.shadow;
  material.uniforms.uAlpha = ink ? { value: 1 } : comic.shadowAlpha;
  return material;
}

export const inkMaterial = (crowd: boolean, width = 0.1): ShaderMaterial => passMaterial('INK', crowd, width);
export const shadeMaterial = (crowd: boolean): ShaderMaterial => passMaterial('SHADE', crowd, 0);

/** Shared by every model that is not part of an instanced crowd. */
export const BODY = bodyMaterial(false);
export const INK = inkMaterial(false, 0.13);
export const SHADE = shadeMaterial(false);
/** Crags stand far off, so their line has to be drawn with a much broader pen. */
export const CRAG_INK = inkMaterial(false, 0.55);

/** Crowd materials, shared by every instanced kind. */
export const CROWD_BODY = bodyMaterial(true);
export const CROWD_INK = inkMaterial(true);
export const CROWD_SHADE = shadeMaterial(true);

const passes: ShaderMaterial[] = [INK, SHADE, CRAG_INK, CROWD_INK, CROWD_SHADE];
/** The lowest quality skips the ink and shadow passes. */
export function setComicPasses(on: boolean): void {
  for (const material of passes) material.visible = on;
}
