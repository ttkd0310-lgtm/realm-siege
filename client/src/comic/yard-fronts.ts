// While a troop house is in the hand: the courtyard shared out among the four sides, just as frontOf
// shares it. Ground of a side under attack tonight is red, the corners that serve two sides are
// striped, and the ground the house would stand in lights up together with the walls it faces.
import { AdditiveBlending, BoxGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector4, type Scene } from 'three';
import { sidePoint } from '../../../shared/castle-layout.ts';
import { CASTLE_HALF, KEEP_RADIUS, WALL_HEIGHT, type Side } from '../../../shared/game-constants.ts';
import { CORNER_SLANT, frontOf } from '../../../shared/house-place.ts';

const vertexShader = `
varying vec2 at;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  at = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// Sides are counted as everywhere else: north, east, south, west.
const fragmentShader = `
uniform vec4 hot, chosen;
uniform float corner;
uniform bool unknown;
varying vec2 at;
void main() {
  vec2 a = abs(at);
  float slant = min(a.x, a.y) / max(max(a.x, a.y), 0.001);
  vec4 mine = vec4(at.y > 0.0 ? 0.0 : 1.0, at.x > 0.0 ? 1.0 : 0.0, at.y > 0.0 ? 1.0 : 0.0, at.x > 0.0 ? 0.0 : 1.0);
  bool both = slant >= corner;
  if (!both) mine *= a.x > a.y ? vec4(0.0, 1.0, 0.0, 1.0) : vec4(1.0, 0.0, 1.0, 0.0);
  float danger = max(max(mine.x * hot.x, mine.y * hot.y), max(mine.z * hot.z, mine.w * hot.w));
  // The house's own ground holds exactly the sides the house faces.
  float same = all(equal(mine, chosen)) ? 1.0 : 0.0;
  float stripe = both ? smoothstep(0.42, 0.5, abs(fract((at.x + at.y) / 3.0) - 0.5) * 2.0) : 1.0;
  vec3 color = mix(vec3(0.85, 0.9, 1.0), vec3(1.0, 0.09, 0.05), danger);
  float alpha = mix(0.07, 0.3, danger) * mix(0.35, 1.0, stripe);
  // Before scouting, every sector is uncertain. Keep the gold house sector visible.
  if (unknown) {
    color = vec3(0.37, 0.30, 0.75);
    alpha = 0.15 * mix(0.45, 1.0, stripe);
  }
  color = mix(color, vec3(1.0, 0.72, 0.12), same * 0.75);
  alpha += same * 0.3;
  float edge = abs(slant - corner) * max(a.x, a.y);
  float line = 1.0 - smoothstep(0.1, 0.22, edge);
  color = mix(color, vec3(0.05, 0.03, 0.08), line);
  alpha = max(alpha, line * 0.55);
  alpha *= smoothstep(${(KEEP_RADIUS + 1).toFixed(1)}, ${(KEEP_RADIUS + 3).toFixed(1)}, length(at));
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
}`;

export class YardFronts {
  private ground: Mesh;
  private walls: Mesh[] = [];
  private unknown = { value: false };
  private hot = new Vector4();
  private chosen = new Vector4();

  constructor(scene: Scene) {
    const size = CASTLE_HALF * 2 - 2;
    this.ground = new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false,
      uniforms: { unknown: this.unknown, hot: { value: this.hot }, chosen: { value: this.chosen }, corner: { value: CORNER_SLANT } },
    }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = 0.12;
    this.ground.visible = false;
    scene.add(this.ground);
    const light = new MeshBasicMaterial({ color: 0xffb52e, transparent: true, opacity: 0.4, blending: AdditiveBlending, depthWrite: false });
    for (const side of [0, 1, 2, 3] as Side[]) {
      const m = new Mesh(new BoxGeometry(side % 2 ? 2.8 : CASTLE_HALF * 2, WALL_HEIGHT + 1, side % 2 ? CASTLE_HALF * 2 : 2.8), light), [x, z] = sidePoint(side, 0);
      m.position.set(x, (WALL_HEIGHT + 1) / 2, z);
      m.visible = false;
      this.walls.push(m);
      scene.add(m);
    }
  }

  show(x: number, z: number, tonight: ReadonlyArray<number>): void {
    const { sides } = frontOf(x, z), has = (list: ReadonlyArray<number>, s: number): number => Number(list.includes(s));
    this.unknown.value = tonight.length === 0;
    this.hot.set(has(tonight, 0), has(tonight, 1), has(tonight, 2), has(tonight, 3));
    this.chosen.set(has(sides, 0), has(sides, 1), has(sides, 2), has(sides, 3));
    this.ground.visible = true;
    this.walls.forEach((m, s) => { m.visible = sides.includes(s as Side); });
  }

  hide(): void {
    this.ground.visible = false;
    for (const m of this.walls) m.visible = false;
  }
}
