// Building blocks for the articulated low-poly creatures (mythical beasts and bosses).
// Conventions match the instanced unit shapes: a creature stands on y = 0, faces +Z,
// spreads its wings along X and is roughly 1.8 m tall at scale 1.
import { Color, Group, Object3D } from 'three';
import type { BufferGeometry } from 'three';
import { block, bone, egg, loft, plate, strand, thorn } from '../comic/sculpt.ts';
import type { ModelPart } from '../model-bake.ts';

export interface Pose {
  /** Seconds, already offset per creature so two of a kind do not move in step. */
  time: number;
  moving: boolean;
  attacking: boolean;
  airborne: boolean;
  /** Distance walked, in units of the model; without it the legs keep time by the clock. */
  stride?: number;
  /** 0 standing to 1 walking. */
  gait?: number;
  /** The blow in progress: -1 weapon raised, 1 weapon down; without it the strike just repeats. */
  beat?: number;
  /** How far the body has gone from idle into the blow, 0 to 1. */
  weight?: number;
}
/** Goes from the idle value to the striking one as far as the blow has come. `strike` gets the beat, -1 to 1. */
export function blow(p: Pose, idle: number, strike: (beat: number) => number): number {
  const w = p.weight ?? (p.attacking ? 1 : 0);
  return w <= 0 ? idle : idle + (strike(p.beat ?? Math.sin(p.time * 8)) - idle) * w;
}
/** Phase of the walk for legs of a given length, so that feet stay where they are put down. */
export const pace = (p: Pose, reach: number, speed: number): number => p.stride === undefined ? p.time * speed : p.stride * 3 / reach;
export const gaitOf = (p: Pose): number => p.gait ?? (p.moving ? 1 : 0);
export type Animator = (pose: Pose) => void;
export type V3 = [x: number, y: number, z: number];

export interface CreatureRig {
  root: Group;
  animators: Animator[];
  /** Everything to draw, and the joints that carry it; the renderer bakes them into one mesh. */
  parts: ModelPart[];
  joints: Object3D[];
  /** Model height at scale 1, used to place the health bar. */
  height: number;
}

const HALF_PI = Math.PI / 2;

export const box = (w: number, h: number, d: number): BufferGeometry => block(w, h, d, 0.25);
export const ball = (r: number, detail = 0): BufferGeometry => egg(r, r, r, detail > 0 ? 10 : 8, detail > 0 ? 5 : 4);
export const rock = (r: number): BufferGeometry => egg(r, r, r, 9, 5);
/** A tapered limb lying along +Z, starting at the origin. */
export function limb(r0: number, r1: number, length: number, sides = 6): BufferGeometry {
  return bone([0, 0, 0], [0, 0, length], r0, r1, Math.max(6, sides));
}
/** A spike pointing along +Y with its base at the origin. */
export function spike(r: number, length: number, sides = 5): BufferGeometry {
  return thorn(r, length, Math.max(5, sides));
}
/** A horn or claw bending through the given points. */
export const horn = (points: ReadonlyArray<V3>, r: number): BufferGeometry => strand(points, r, r * 0.12, 6, 6);
/** A torso lying along Z: rings of [z, half-width, half-height, rise]. */
export function hull(rings: ReadonlyArray<[z: number, w: number, h: number, up?: number]>, sides = 10): BufferGeometry {
  return loft(rings.map(([z, w, h, up = 0]) => [z, w, h, 0, -up]), sides).rotateX(HALF_PI);
}
/** A feather pointing along -Z from the origin. */
export const feather = (w: number, length: number): BufferGeometry =>
  plate([[-w * 0.5, 0], [w * 0.5, 0], [w * 0.62, -length * 0.68], [w * 0.1, -length], [-w * 0.5, -length * 0.72]], 0.07).rotateX(HALF_PI);
/** A flat fan in the XZ plane: the first point is the hub, the rest is the outline. */
export function fan(points: ReadonlyArray<[x: number, z: number]>): BufferGeometry {
  return plate(points.map(([x, z]) => [x, -z]), 0.05).rotateX(-HALF_PI);
}

export function shade(color: number, factor: number): number {
  const c = new Color(color);
  if (factor >= 1) c.lerp(new Color(0xffffff), factor - 1); else c.multiplyScalar(factor);
  return c.getHex();
}

/** Collects the parts, joints and animators of one creature. */
export class Kit {
  readonly root = new Group();
  readonly animators: Animator[] = [];
  private parts: ModelPart[] = [];
  private joints: Object3D[] = [];

  /** Adds a part fixed to `parent`. `glow` above 0 makes it emissive: eyes, flames, holy light. */
  add(parent: Object3D, geometry: BufferGeometry, color: number, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], glow = 0): void {
    let bone = this.joints.indexOf(parent);
    if (bone < 0) bone = this.joints.push(parent) - 1;
    const pose = new Object3D();
    pose.position.set(at[0], at[1], at[2]);
    pose.rotation.set(rot[0], rot[1], rot[2]);
    pose.updateMatrix();
    this.parts.push({ geometry, matrix: pose.matrix, color: new Color(color), glow, bone });
  }

  /** Adds a part that an animator moves on its own; returns the joint to animate. */
  addMoving(parent: Object3D, geometry: BufferGeometry, color: number, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], glow = 0): Group {
    const joint = this.joint(parent, at, rot);
    this.add(joint, geometry, color, [0, 0, 0], [0, 0, 0], glow);
    return joint;
  }

  joint(parent: Object3D, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]): Group {
    const g = new Group();
    g.position.set(at[0], at[1], at[2]);
    g.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(g);
    return g;
  }

  animate(fn: Animator): void {
    this.animators.push(fn);
  }

  finish(height: number): CreatureRig {
    return { root: this.root, animators: this.animators, parts: this.parts, joints: this.joints, height };
  }
}

export interface ChainOptions {
  at: V3;
  /** Direction of the first segment as [pitch, yaw]; pitch above 0 points up. */
  aim: [pitch: number, yaw: number];
  segments: number;
  length: number;
  r0: number;
  r1: number;
  color: number;
  /** Extra pitch added at every joint: positive curls upward. */
  curl?: number;
  sway?: number;
  speed?: number;
  phase?: number;
  /** Colour of a row of spikes along the top, if any. */
  spikes?: number;
  /** Colour of the overlapping plates on the underside, if any. */
  belly?: number;
  /** Colour of the scales down both sides, if any. */
  scales?: number;
}

/** A neck or tail: nested joints along +Z that sway from side to side. Returns the joints and the free end. */
export function chain(kit: Kit, parent: Object3D, o: ChainOptions): { joints: Group[]; tip: Group } {
  const seg = o.length / o.segments;
  const joints: Group[] = [];
  let at: Object3D = kit.joint(parent, o.at, [-o.aim[0], o.aim[1], 0]);
  joints.push(at as Group);
  for (let i = 0; i < o.segments; i++) {
    const a = o.r0 + (o.r1 - o.r0) * (i / o.segments);
    const b = o.r0 + (o.r1 - o.r0) * ((i + 1) / o.segments);
    kit.add(at, limb(a, b, seg * 1.08), o.color);
    if (o.spikes !== undefined) kit.add(at, spike(a * 0.5, a * 1.7, 5), o.spikes, [0, a * 0.7, seg * 0.6], [-0.5, 0, 0]);
    if (o.belly !== undefined) kit.add(at, egg(a * 0.78, a * 0.34, seg * 0.52, 7, 3), i % 2 ? o.belly : shade(o.belly, 1.12), [0, -a * 0.78, seg * 0.5]);
    if (o.scales !== undefined) for (const s of [-1, 1]) for (const [turn, along] of [[0.62, 0.35], [1.35, 0.8]] as const) {
      kit.add(at, plate([[-a * 0.42, 0], [0, -seg * 0.42], [a * 0.42, 0], [0, seg * 0.42]], a * 0.16).rotateX(HALF_PI), shade(o.scales, turn < 1 ? 1.12 : 1), [s * Math.sin(turn) * a * 0.96, Math.cos(turn) * a * 0.96, seg * along], [0, 0, -s * turn]);
    }
    at = kit.joint(at, [0, 0, seg], [-(o.curl ?? 0), 0, 0]);
    joints.push(at as Group);
  }
  const sway = o.sway ?? 0.12, speed = o.speed ?? 2, phase = o.phase ?? 0, yaw = o.aim[1];
  kit.animate(p => {
    for (let i = 0; i < joints.length - 1; i++) {
      joints[i].rotation.y = (i === 0 ? yaw : 0) + Math.sin(p.time * speed + phase - i * 0.7) * sway * (p.moving || p.airborne ? 1.5 : 1);
    }
  });
  return { joints, tip: at as Group };
}

export interface WingOptions {
  at: V3;
  side: 1 | -1;
  span: number;
  chord: number;
  bone: number;
  membrane: number;
  /** Feathered wings are built from overlapping blades instead of a skin membrane. */
  feathers?: boolean;
  glow?: number;
  /** Resting angle above the horizontal, in radians. */
  rest?: number;
  speed?: number;
  phase?: number;
}

/** A two-part wing hinged at the shoulder and the wrist; flaps hard in the air, gently on the ground. */
export function wing(kit: Kit, parent: Object3D, o: WingOptions): Group {
  const s = o.side, inner = o.span * 0.45, outer = o.span * 0.55, glow = o.glow ?? 0;
  const shoulder = kit.joint(parent, o.at);
  const wrist = kit.joint(shoulder, [s * inner, 0, 0]);
  kit.add(shoulder, limb(o.chord * 0.13, o.chord * 0.1, inner, 6), o.bone, [0, 0, 0], [0, s * HALF_PI, 0]);
  kit.add(wrist, limb(o.chord * 0.1, o.chord * 0.03, outer, 6), o.bone, [0, 0, 0], [0, s * HALF_PI, 0]);
  if (o.feathers) {
    const blade = (host: Group, x: number, len: number, yaw: number, tone: number): void => {
      kit.add(host, feather(o.chord * 0.4, len), shade(o.membrane, tone), [s * x, -0.02, 0], [0, -s * yaw, 0], glow);
    };
    for (let i = 0; i < 4; i++) blade(shoulder, inner * (0.12 + i * 0.27), o.chord * (0.85 + i * 0.08), 0.05 + i * 0.05, 0.8 + i * 0.07);
    for (let i = 0; i < 5; i++) blade(wrist, outer * (i * 0.22), o.chord * (1.2 - i * 0.05), 0.25 + i * 0.3, 1 + i * 0.07);
    // Short coverts lie over the roots of the long feathers.
    const covert = (host: Group, x: number, yaw: number, tone: number): void => kit.add(host, feather(o.chord * 0.27, o.chord * 0.46), shade(o.membrane, tone), [s * x, o.chord * 0.075, o.chord * 0.03], [0.1, -s * yaw, 0], glow);
    for (let i = 0; i < 5; i++) covert(shoulder, inner * (0.1 + i * 0.21), 0.05 + i * 0.04, i % 2 ? 1.3 : 1.18);
    for (let i = 0; i < 5; i++) covert(wrist, outer * (0.02 + i * 0.18), 0.2 + i * 0.22, i % 2 ? 1.18 : 1.3);
  } else {
    kit.add(shoulder, fan([[0, 0], [s * inner, 0], [s * inner, -o.chord], [s * inner * 0.72, -o.chord * 0.72], [s * inner * 0.4, -o.chord * 0.92], [s * inner * 0.18, -o.chord * 0.62], [0, -o.chord * 0.6]]), o.membrane, [0, 0, 0], [0, 0, 0], glow);
    kit.add(wrist, fan([[0, 0], [s * outer * 1.08, 0.08], [s * outer * 0.8, -o.chord * 0.36], [s * outer * 0.78, -o.chord * 0.82], [s * outer * 0.5, -o.chord * 0.6], [s * outer * 0.34, -o.chord * 0.98], [s * outer * 0.16, -o.chord * 0.72], [0, -o.chord]]), o.membrane, [0, 0, 0], [0, 0, 0], glow);
    for (const f of [0.4, 0.8]) kit.add(wrist, limb(o.chord * 0.05, o.chord * 0.02, o.chord * 0.95, 5), o.bone, [0, 0, 0], [0, s * (HALF_PI + 0.5 + f), 0]);
    // Struts under the inner skin, knuckles where they meet and a hooked thumb.
    for (const [x, reach] of [[0.4, 0.88], [0.98, 0.97]] as const) kit.add(shoulder, limb(o.chord * 0.045, o.chord * 0.015, o.chord * reach, 5), o.bone, [s * inner * x, 0.01, 0], [0, Math.PI, 0]);
    kit.add(wrist, egg(o.chord * 0.12, o.chord * 0.12, o.chord * 0.12, 7, 4), o.bone);
    kit.add(wrist, strand([[0, 0, 0.04], [s * o.chord * 0.02, o.chord * 0.12, o.chord * 0.2], [s * o.chord * 0.05, o.chord * 0.02, o.chord * 0.32]], o.chord * 0.05, 0.008, 5, 4), 0xf0e6cc);
  }
  const rest = o.rest ?? 0.25, speed = o.speed ?? 5, phase = o.phase ?? 0;
  kit.animate(p => {
    const flying = p.airborne;
    const beat = Math.sin(p.time * (flying ? speed : speed * 0.3) + phase);
    const amp = flying ? 0.55 : p.attacking ? 0.4 : 0.08;
    shoulder.rotation.z = s * (rest + beat * amp + (p.attacking && !flying ? 0.35 : 0));
    // The outer wing lags the inner one, which is what makes a flap read as a flap.
    wrist.rotation.z = s * (Math.sin(p.time * (flying ? speed : speed * 0.3) + phase - 0.9) * amp * 0.8 - (flying ? 0.1 : 0.5));
    shoulder.rotation.y = flying ? 0 : s * -0.35;
  });
  return shoulder;
}

export interface LegOptions {
  at: V3;
  length: number;
  thick: number;
  color: number;
  foot?: number;
  /** Colour of the claws, if the foot has any. */
  claw?: number;
  phase: number;
  speed?: number;
}

const KNEE = 0.95;
/** A two-segment leg that steps while walking and tucks up in flight. */
export function leg(kit: Kit, parent: Object3D, o: LegOptions): Group {
  const upper = o.length * 0.55, lower = o.length * 0.5;
  const hip = kit.joint(parent, o.at);
  const knee = kit.joint(hip, [0, -upper, 0]);
  const down: V3 = [HALF_PI, 0, 0];
  // A heavy haunch that narrows to the ankle, then a wide clawed foot.
  kit.add(hip, egg(o.thick * 1.45, o.thick * 1.9, o.thick * 1.7, 8, 4), o.color, [0, -o.thick * 0.5, 0]);
  kit.add(hip, limb(o.thick * 1.25, o.thick * 0.85, upper), o.color, [0, 0, 0], down);
  kit.add(knee, limb(o.thick * 0.85, o.thick * 0.7, lower), o.color, [0, 0, 0], down);
  const foot = o.foot ?? shade(o.color, 0.6);
  // Knee, calf and spread toes.
  kit.add(knee, egg(o.thick * 0.98, o.thick * 0.85, o.thick * 0.98, 7, 3), shade(o.color, 1.12), [0, 0, o.thick * 0.12]);
  kit.add(knee, egg(o.thick * 0.8, o.thick * 1.3, o.thick * 0.7, 6, 3), o.color, [0, -lower * 0.32, -o.thick * 0.35]);
  for (const x of [-0.7, 0, 0.7]) kit.add(knee, egg(o.thick * 0.42, o.thick * 0.42, o.thick * 0.7, 6, 3), shade(foot, 1.1), [x * o.thick, -lower - o.thick * 0.12, o.thick * (1.55 - Math.abs(x) * 0.3)]);
  kit.add(knee, egg(o.thick * 1.15, o.thick * 0.6, o.thick * 1.7, 8, 3), foot, [0, -lower, o.thick * 0.6]);
  if (o.claw !== undefined) for (const x of [-0.7, 0, 0.7]) kit.add(knee, spike(o.thick * 0.32, o.thick * 1.3, 5), o.claw, [x * o.thick, -lower - o.thick * 0.1, o.thick * 1.7], [HALF_PI + 0.25, 0, 0]);
  const speed = o.speed ?? 7;
  kit.animate(p => {
    if (p.airborne) { hip.rotation.x = 0.7; knee.rotation.x = -1.1; return; }
    const gait = gaitOf(p), step = pace(p, o.length, speed) + o.phase;
    hip.rotation.x = Math.sin(step) * 0.55 * gait - blow(p, 0, () => Math.sin(o.phase + 1.57) * 0.16);
    // The knee gives while the foot is on its way forward.
    knee.rotation.x = Math.max(0, -Math.cos(step)) * KNEE * gait;
  });
  return hip;
}

/** Slow breathing for the whole body, plus a forward lunge while attacking. */
export function breathe(kit: Kit, body: Object3D, baseY: number, lunge = 0.25): void {
  kit.animate(p => {
    // The weight goes over one leg, then the other; before a blow the body draws back and sinks.
    const gait = p.airborne ? 0 : gaitOf(p), step = pace(p, Math.max(0.5, baseY * 0.92), 7);
    body.position.y = baseY + Math.sin(p.time * 1.8) * 0.03 + Math.abs(Math.cos(step)) * 0.07 * gait - blow(p, 0, b => 0.05 + b * 0.05);
    body.position.z = blow(p, 0, b => lunge * (0.3 + b));
    body.position.x = Math.sin(step) * 0.04 * gait;
    body.rotation.z = Math.sin(step) * 0.055 * gait;
    body.rotation.x = blow(p, 0, b => 0.02 + b * 0.13);
  });
}
