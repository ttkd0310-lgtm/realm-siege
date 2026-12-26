// RTS camera: fixed heading, pan with keys / middle-drag, wheel zoom. Far out it looks down like
// a map; closing in, it tilts toward the horizon. F drops to a low, cinematic angle.
import { surfaceY } from './comic/terrain.ts';
import { PerspectiveCamera, Vector3 } from 'three';
import { motion } from './motion.ts';

/** Radians below the horizon when closest, when farthest, and in the cinematic view. */
// Steep enough in the middle that the wall hides little of the ground behind it.
const PITCH_NEAR = 0.45, PITCH_FAR = 1.05, PITCH_LOW = 0.15;
const MIN_DIST = 22;
const MAX_DIST = 230;
const PAN_LIMIT = 95;
const FOV = 42;

export class CameraController {
  readonly camera = new PerspectiveCamera(FOV, 1, 1, 900);
  readonly target = new Vector3(0, 0, 6);
  private distance = 100;
  private wantDistance = 100;
  private pitch = 0.8;
  /** Point to stay with; while set, the pan keys and dragging do nothing. */
  follow: { x: number; z: number } | null = null;
  /** The letter keys pan too; off while they belong to the hero's skills. */
  letters = true;
  /** Low angle on or off. */
  cinematic = false;
  /** Behind the lobby the view drifts slowly along the wall by itself. */
  attract = false;
  private drift = 0;
  private keys = new Set<string>();
  private dragging = false;
  private shake = 0;
  private kick = 0;
  private clock = 0;

  constructor(dom: HTMLElement) {
    addEventListener('keydown', e => { if (!(e.target instanceof HTMLInputElement)) this.keys.add(e.code); });
    addEventListener('keydown', e => { if (e.code === 'KeyF' && !e.repeat && !(e.target instanceof HTMLInputElement)) this.cinematic = !this.cinematic; });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    dom.addEventListener('wheel', e => {
      e.preventDefault();
      this.wantDistance = Math.max(MIN_DIST, Math.min(MAX_DIST, this.wantDistance * (e.deltaY > 0 ? 1.12 : 0.89)));
    }, { passive: false });
    dom.addEventListener('pointerdown', e => { if (e.button === 1) { this.dragging = true; e.preventDefault(); } });
    addEventListener('pointerup', e => { if (e.button === 1) this.dragging = false; });
    addEventListener('pointermove', e => {
      if (!this.dragging || this.follow) return;
      const k = this.distance * 0.0016;
      this.target.x -= e.movementX * k;
      this.target.z -= e.movementY * k / Math.sin(this.pitch);
    });
  }

  /** Two fingers: how much further apart they are, and how far they moved together in pixels. */
  pinch(wider: number, dx: number, dy: number): void {
    this.wantDistance = Math.max(MIN_DIST, Math.min(MAX_DIST, this.wantDistance / wider));
    if (this.follow) return;
    const k = 2 * Math.tan(FOV * Math.PI / 360) * this.distance / innerHeight;
    this.target.x -= dx * k;
    this.target.z -= dy * k / Math.sin(this.pitch);
  }

  /** Adds screen shake; strength is roughly metres of displacement. */
  addShake(strength: number): void {
    this.shake = Math.min(1.6, Math.max(this.shake, strength));
  }

  /** Widens the view for a moment, in degrees, as a great blow lands. */
  punch(degrees: number): void {
    if (motion.on) this.kick = Math.max(this.kick, degrees);
  }

  focus(x: number, z: number): void {
    this.target.set(x, 0, z);
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number): void {
    if (this.attract) {
      this.drift += dt * 0.06;
      const turn = Math.sin(this.drift) * 0.55, far = 92;
      this.camera.position.set(Math.sin(turn) * far, 26, Math.cos(turn) * far);
      this.camera.lookAt(0, 3, 0);
      return;
    }
    const speed = this.distance * 0.9 * dt;
    const k = this.keys;
    if (this.follow) {
      const ease = 1 - Math.exp(-9 * dt);
      this.target.x += (this.follow.x - this.target.x) * ease;
      this.target.z += (this.follow.z - this.target.z) * ease;
    } else {
      this.pan(k, speed);
    }
    this.target.x = Math.max(-PAN_LIMIT, Math.min(PAN_LIMIT, this.target.x));
    this.target.z = Math.max(-PAN_LIMIT, Math.min(PAN_LIMIT, this.target.z));
    this.settle(dt);
  }

  private pan(k: ReadonlySet<string>, speed: number): void {
    if ((this.letters && k.has('KeyW')) || k.has('ArrowUp')) this.target.z -= speed;
    if ((this.letters && k.has('KeyS')) || k.has('ArrowDown')) this.target.z += speed;
    if ((this.letters && k.has('KeyA')) || k.has('ArrowLeft')) this.target.x -= speed;
    if ((this.letters && k.has('KeyD')) || k.has('ArrowRight')) this.target.x += speed;
  }

  /** Eases zoom and tilt, applies shake and places the camera. */
  private settle(dt: number): void {
    this.distance += (this.wantDistance - this.distance) * Math.min(1, dt * 10);
    const far = ((this.distance - MIN_DIST) / (MAX_DIST - MIN_DIST)) ** 0.55;
    const want = this.cinematic ? PITCH_LOW + far * 0.2 : PITCH_NEAR + (PITCH_FAR - PITCH_NEAR) * far;
    this.pitch += (want - this.pitch) * Math.min(1, dt * 5);
    // Two sine waves per axis read as a tremor; pure random numbers read as a glitch.
    this.clock += dt;
    const power = motion.on ? this.shake * this.shake * 0.42 : 0, c = this.clock;
    const sx = (Math.sin(c * 71) + Math.sin(c * 113 + 1)) * 0.5 * power, sy = (Math.sin(c * 83 + 2) + Math.sin(c * 131)) * 0.5 * power;
    if (this.kick > 0) {
      this.kick = this.kick < 0.05 ? 0 : this.kick * Math.exp(-7 * dt);
      this.camera.fov = FOV + this.kick;
      this.camera.updateProjectionMatrix();
    }
    this.shake = Math.max(0, this.shake - dt * 2.4);
    // Keep the focus on the ground and lift low views clear of the southern slopes.
    const y = surfaceY(this.target.x, this.target.z), reach = Math.cos(this.pitch) * this.distance;
    let rise = Math.sin(this.pitch) * this.distance;
    if (this.pitch < 0.65 || this.target.z > 55) {
      for (let d = reach; d > 4; d -= 2) {
        const terrain = surfaceY(this.target.x, this.target.z + d);
        rise = Math.max(rise, (terrain - y) * reach / d + 2);
      }
    }
    this.camera.position.set(
      this.target.x + sx,
      y + rise + sy,
      this.target.z + reach,
    );
    this.camera.lookAt(this.target.x + sx, y + sy, this.target.z);
  }
}
