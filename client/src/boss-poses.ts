// What makes one boss move unlike another: its walk, the pose of every blow, its entrance and its end.
// Only numbers and curves here; boss-moves.ts plays them.

export interface BossBody {
  /** Metres off its usual height, at scale 1. */
  lift: number;
  /** Forward tilt, tilt to its left, and turn, in radians. */
  pitch: number; roll: number; yaw: number;
  tall: number; wide: number;
  /** Weapon from -1 raised to 1 down, and how far the joints follow it. */
  beat: number; weight: number;
  /** Walking phase in radians, tied to the ground covered so that no foot slides. */
  stride: number;
}
export type Pose = Partial<Omit<BossBody, 'stride'>>;
export const REST: Required<Pose> = { lift: 0, pitch: 0, roll: 0, yaw: 0, tall: 1, wide: 1, beat: 0, weight: 0 };

/** Gathered, landed, and what the body does while the blow lasts (`share` runs from 0 to 1). */
export interface Move {
  up: Pose; down: Pose;
  during?: (share: number, seconds: number, b: BossBody) => void;
  /** Laid over the gathering, for the blows that take long to prepare. */
  hold?: (seconds: number, b: BossBody) => void;
  /** Shown on the boss itself when it strikes. What the blow does where it lands comes from the server. */
  fx?: string;
  /** Seconds the arm is ahead of the blow, because something has to fly there first. */
  early?: number;
}
const arm = (beat: number): Pose => ({ beat, weight: 1 });

export const MOVES: Record<string, Record<string, Move>> = {
  m_bonedragon: {
    circle: { up: { roll: 0.2 }, down: { roll: 0.5, lift: 2 }, during: (_k, t, b) => { b.lift += Math.sin(t * 1.4) * 0.5; } },
    dive: { up: { lift: 3, pitch: -0.55, ...arm(-1) }, down: { lift: -2.1, pitch: 0.3, ...arm(1) }, during: (k, _t, b) => { b.pitch += 0.5 * (1 - k) - 0.6 * k * k; b.lift += 2.6 * k * k; } },
    breath: { up: { pitch: -0.45, lift: 1, ...arm(-1) }, down: { pitch: 0.36, ...arm(1) }, during: (k, _t, b) => { b.yaw += Math.sin(k * Math.PI * 2) * 0.4; } },
    swat: { up: { yaw: 1.5, pitch: -0.1 }, down: { yaw: -1.6, pitch: 0.12, ...arm(0.5) } },
    broken: { up: {}, down: { roll: 1.05, pitch: 0.15, tall: 0.86 }, during: (_k, t, b) => { b.roll += Math.sin(t * 9) * 0.05; }, fx: 'groundSlam' },
  },
  m_giantking: {
    uproot: { up: { pitch: 0.62, tall: 0.88, ...arm(1) }, down: { pitch: -0.3, tall: 1.06, ...arm(-1) }, hold: (t, b) => { b.roll += Math.sin(t * 22) * 0.04; }, early: 0.8 },
    swat: { up: { yaw: -1.25, pitch: 0.1, ...arm(-0.7) }, down: { yaw: 1.35, pitch: 0.24, ...arm(0.5) } },
    hurl: { up: { pitch: -0.42, yaw: -0.3, tall: 1.05, ...arm(-1) }, down: { pitch: 0.5, yaw: 0.2, ...arm(1) }, early: 0.8 },
    toss: { up: { pitch: 0.6, tall: 0.86, ...arm(1) }, down: { pitch: -0.36, tall: 1.08, ...arm(-1) }, early: 0.8 },
    broken: { up: {}, down: { pitch: 1.32, lift: 0.25 }, during: (_k, t, b) => { b.lift += Math.sin(t * 2.2) * 0.04; }, fx: 'groundSlam' },
  },
  m_lichking: {
    blink: { up: { wide: 0.04, tall: 1.6, lift: 0.8 }, down: { wide: 1.15 } },
    // Hangs in the air with its staff raised for as long as it calls.
    raise: { up: { lift: 1.5, pitch: -0.32, ...arm(-1) }, down: { pitch: 0.3, tall: 0.9, ...arm(1) }, hold: (t, b) => { b.lift += Math.sin(t * 3) * 0.2; b.yaw += Math.sin(t * 1.7) * 0.25; } },
    freeze: { up: { tall: 1.14, lift: 0.8, ...arm(-1) }, down: { tall: 0.8, pitch: 0.5, ...arm(1) }, fx: 'frostNova' },
    lance: { up: { pitch: -0.24, yaw: -0.5, ...arm(-1) }, down: { pitch: 0.3, yaw: 0.1, ...arm(1) } },
    nova: { up: { tall: 0.7, wide: 1.12, ...arm(0.6) }, down: { lift: 1.5, tall: 1.18, ...arm(-1) } },
  },
  m_broodqueen: {
    burrow: { up: { pitch: 0.5, tall: 0.9, ...arm(-1) }, down: { lift: -4.4, pitch: 0.9 }, fx: 'boulder' },
    erupt: { up: { lift: -4.4, pitch: -0.9 }, down: { lift: 0.9, pitch: -0.55, ...arm(-1) }, early: -0.1 },
    // Flipped on her back, legs in the air.
    broken: { up: {}, down: { roll: Math.PI, lift: 1.7 }, during: (_k, t, b) => { b.roll += Math.sin(t * 13) * 0.08; b.stride = t * 24; }, fx: 'groundSlam' },
    lay: { up: { pitch: -0.42, tall: 1.12, ...arm(-1) }, down: { pitch: 0.12, tall: 0.8, wide: 1.18 }, during: (_k, t, b) => { b.wide += Math.sin(t * 14) * 0.04; } },
  },
  m_hellwyrm: {
    charge: { up: { pitch: -0.3, tall: 0.92, ...arm(-1) }, down: { pitch: 0.2, wide: 1.06, tall: 0.94, ...arm(0.6) }, during: (_k, t, b) => { b.lift += Math.abs(Math.sin(t * 9)) * 0.3; } },
    breath: { up: { pitch: -0.42, tall: 1.08, ...arm(-1) }, down: { pitch: 0.2, ...arm(1) }, during: (k, _t, b) => { b.yaw += Math.sin(k * Math.PI * 2) * 0.55; } },
    torch: { up: { pitch: -0.5, lift: 1.2, ...arm(-1) }, down: { pitch: 0.55, ...arm(1) }, hold: (t, b) => { b.wide += Math.sin(t * 16) * 0.025 * Math.min(1, t); } },
    // Horns in the wall: it braces its feet and jerks its head.
    open: { up: {}, down: { pitch: 0.36, tall: 0.94 }, during: (_k, t, b) => { const tug = Math.max(0, Math.sin(t * 5)) ** 3; b.pitch -= tug * 0.2; b.yaw += Math.sin(t * 11) * 0.14 * tug; } },
  },
  m_pitlord: {
    leap: { up: {}, down: { pitch: 0.42, tall: 0.78, wide: 1.14, ...arm(1) } },
    quake: { up: { pitch: -0.42, tall: 1.12, ...arm(-1) }, down: { pitch: 0.55, tall: 0.84, wide: 1.08, ...arm(1) } },
    rift: { up: { pitch: -0.2, yaw: -0.7, ...arm(-1) }, down: { pitch: 0.7, tall: 0.9, ...arm(1) } },
  },
  m_abyssking: {
    reap: { up: { yaw: -1.7, pitch: -0.1, tall: 0.95, ...arm(-0.8) }, down: { yaw: 1.9, pitch: 0.26, wide: 1.1, ...arm(0.9) } },
    pull: { up: { pitch: -0.38, tall: 1.14, wide: 1.1, ...arm(-1) }, down: { pitch: 0.28, tall: 0.86, ...arm(0.4) }, fx: 'implosion' },
    shade: { up: { wide: 0.03, tall: 0.4 }, down: { pitch: 0.2, ...arm(-1) }, fx: 'curse' },
  },
  m_sporeking: {
    rain: { up: { tall: 0.68, wide: 1.28 }, down: { tall: 1.28, wide: 0.88, lift: 0.7, ...arm(-1) }, early: 0.9 },
    snare: { up: { pitch: -0.32, ...arm(-1) }, down: { pitch: 0.6, tall: 0.86, ...arm(1) } },
    broken: { up: {}, down: { roll: 1.25, lift: 0.5, tall: 0.94 }, during: (_k, t, b) => { b.roll += Math.sin(t * 6) * 0.14; }, fx: 'groundSlam' },
    bloom: { up: { tall: 0.8, wide: 1.14 }, down: { tall: 0.78, wide: 1.26, lift: -0.3 }, during: (_k, t, b) => { const p = Math.sin(t * 5) * 0.07; b.tall += p; b.wide -= p; }, fx: 'heal' },
  },
};
/** Cut short in the middle of a blow: thrown back and reeling. */
export const BROKEN: Move = { up: {}, down: { pitch: -0.34, roll: 0.22, tall: 0.92 }, during: (_k, t, b) => { b.roll += Math.sin(t * 7) * 0.12; }, fx: 'boneDust' };
/** Spent and open to blows: bent double, heaving for breath. */
export const OPEN: Move = { up: {}, down: { pitch: 0.42, tall: 0.84, ...arm(0.9) }, during: (_k, t, b) => { const p = Math.sin(t * 6); b.tall += p * 0.035; b.pitch += p * 0.05; } };

/** Metres covered by one full step of both feet, and the sway that goes with it. */
export interface Gait { step: number; heavy?: boolean; walk: (s: number, t: number, flying: boolean, b: BossBody) => void }
export const GAITS: Record<string, Gait> = {
  // Banks from wing to wing; once down it limps, dragging one side.
  m_bonedragon: { step: 4.6, walk: (s, t, flying, b) => {
    if (flying) { b.roll += Math.sin(t * 0.9) * 0.24; b.pitch += Math.sin(t * 0.55) * 0.09; return; }
    b.roll += 0.1 + Math.sin(s) * 0.13; b.pitch += 0.08 + Math.max(0, Math.sin(s)) * 0.1;
  } },
  // Every step is an event: the whole trunk rocks over the standing leg.
  m_giantking: { step: 7.2, heavy: true, walk: (s, _t, _f, b) => { b.roll += Math.sin(s) * 0.1; b.lift += Math.abs(Math.cos(s)) * 0.12; b.pitch += 0.05 + Math.abs(Math.sin(s)) * 0.04; b.yaw += Math.sin(s) * 0.08; } },
  // Leans into a wind of its own and never touches the ground.
  m_lichking: { step: 6, walk: (_s, t, _f, b) => { b.lift += 0.35 + Math.sin(t * 1.3) * 0.22; b.pitch += 0.16; b.roll += Math.sin(t * 0.8) * 0.08; } },
  // Scuttles in quick small steps, the body level and twitching.
  m_broodqueen: { step: 2.3, walk: (s, t, _f, b) => { b.yaw += Math.sin(t * 2.6) * 0.16 + Math.sin(s * 2) * 0.03; b.lift += Math.abs(Math.sin(s * 2)) * 0.06; b.roll += Math.sin(s) * 0.035; b.tall += Math.sin(t * 5) * 0.02; } },
  // Prowls like a big cat, the back swinging from side to side.
  m_hellwyrm: { step: 5, walk: (s, t, flying, b) => {
    if (flying) { b.roll += Math.sin(t * 1.5) * 0.18; b.pitch += 0.1; return; }
    b.yaw += Math.sin(s) * 0.2; b.pitch += 0.07 + Math.sin(s * 2) * 0.04; b.lift += Math.abs(Math.sin(s)) * 0.1;
  } },
  // Struts, chest out, the shoulders rolling.
  m_pitlord: { step: 5.6, heavy: true, walk: (s, _t, _f, b) => { b.pitch -= 0.07; b.yaw += Math.sin(s) * 0.17; b.roll += Math.sin(s) * 0.05; b.lift += Math.abs(Math.cos(s)) * 0.1; } },
  // Stalks bent forward: a long glide, then a dead stop on every step.
  m_abyssking: { step: 4.8, walk: (s, _t, _f, b) => { const hush = Math.sin(s) ** 3; b.pitch += 0.17 + Math.abs(hush) * 0.08; b.yaw += hush * 0.14; b.tall -= Math.abs(hush) * 0.04; } },
  // Waddles in soft hops, squashed flat on every landing.
  m_sporeking: { step: 5.2, walk: (s, _t, _f, b) => { const up = Math.abs(Math.sin(s)); b.lift += up * 0.42; b.tall += up * 0.12 - 0.08; b.wide += 0.07 - up * 0.1; b.roll += Math.sin(s) * 0.12; } },
};

/** How a plain blow moves the trunk, times the beat of the weapon. */
export const BLOWS: Record<string, Pose> = {
  m_bonedragon: { pitch: 0.22 }, m_giantking: { pitch: 0.24, yaw: 0.12 }, m_lichking: { pitch: 0.1 }, m_broodqueen: { pitch: 0.2, yaw: 0.24 },
  m_hellwyrm: { pitch: 0.26 }, m_pitlord: { pitch: 0.16, yaw: 0.36 }, m_abyssking: { pitch: 0.08, yaw: 0.95 }, m_sporeking: { pitch: 0.3, tall: -0.12, wide: 0.08 },
};

export const ease = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/** 0 before `from`, 1 after `to`. */
const over = (t: number, from: number, to: number): number => ease((t - from) / (to - from));
/** Points the weapon as far as `share`, never less than the body already does. */
const lead = (b: BossBody, beat: number, share: number): void => { if (share > b.weight) { b.beat = beat; b.weight = share; } };
const roar = (t: number, from: number, b: BossBody): void => { const k = over(t, from, from + 0.3) * (1 - over(t, from + 0.7, from + 1.1)); b.pitch -= 0.36 * k; b.tall += 0.07 * k; lead(b, -1, k); };

export const ARRIVE_SECONDS = 2.5, EXIT_SECONDS = 3.4;
/** `at` is when the body lands or breaks through, and the rest is what is seen then. */
export interface Arrival { at: number; fx: string; radius: number; color: number; pose: (t: number, b: BossBody) => void }
export const ARRIVALS: Record<string, Arrival> = {
  // Drops out of the clouds with folded wings and pulls up at the last moment.
  m_bonedragon: { at: 1.05, fx: 'frostNova', radius: 9, color: 0x8affd8, pose: (t, b) => { const k = over(t, 0, 1.15); b.lift += (1 - k) * 15; b.pitch += Math.sin(k * Math.PI) * 0.9; roar(t, 1.2, b); } },
  // Two steps out of the dark, then the mace on the ground.
  m_giantking: { at: 1.15, fx: 'groundSlam', radius: 9, color: 0xe3b77a, pose: (t, b) => {
    const up = over(t, 0.4, 0.95), down = over(t, 1.02, 1.16), back = over(t, 1.6, 2.2);
    b.pitch += -0.4 * up * (1 - down) + 0.5 * down * (1 - back);
    lead(b, -1 + 2 * down, up * (1 - back));
  } },
  // Grows out of the frozen ground from a thread of light.
  m_lichking: { at: 0.9, fx: 'frostNova', radius: 8, color: 0x8fdcff, pose: (t, b) => {
    const k = over(t, 0.1, 1);
    b.wide *= 0.04 + 0.96 * k; b.tall *= 1.7 - 0.7 * k; b.lift += Math.sin(over(t, 0.7, 2.2) * Math.PI) * 1.2;
    lead(b, -1, over(t, 0.9, 1.2) * (1 - over(t, 1.7, 2.1)));
  } },
  // Bursts out of the soil.
  m_broodqueen: { at: 0.75, fx: 'boulder', radius: 8, color: 0x8a6a4a, pose: (t, b) => {
    b.lift += -4.6 * (1 - over(t, 0.6, 0.95)) + Math.sin(over(t, 0.7, 1.3) * Math.PI) * 1.1;
    b.pitch -= 0.8 * (1 - over(t, 0.9, 1.5));
    lead(b, -1, 1 - over(t, 1.7, 2.2));
  } },
  // Slinks in low, then rears up with a gout of fire.
  m_hellwyrm: { at: 1.1, fx: 'fireExplosion', radius: 8, color: 0xff7a2b, pose: (t, b) => { const low = 1 - over(t, 0.7, 1.1); b.pitch += 0.2 * low; b.tall *= 1 - 0.14 * low; roar(t, 1, b); } },
  // Falls from the sky like a burning stone and rises from one knee.
  m_pitlord: { at: 0.7, fx: 'meteor', radius: 9, color: 0xff5a1f, pose: (t, b) => {
    const k = Math.min(1, t / 0.7), up = over(t, 1.1, 1.8);
    b.lift += 20 * (1 - k * k);
    if (k < 1) { b.pitch += 0.5; return; }
    b.tall *= 0.72 + 0.28 * up; b.wide *= 1.14 - 0.14 * up; b.pitch += 0.4 * (1 - up);
    lead(b, 1, 1 - up);
  } },
  // Unfolds out of a slit of shadow, edge first, and tries the scythe.
  m_abyssking: { at: 0.5, fx: 'curse', radius: 8, color: 0xa86bff, pose: (t, b) => {
    const k = over(t, 0.4, 1.25), swing = over(t, 1.3, 1.6) * (1 - over(t, 1.9, 2.3));
    b.wide *= 0.03 + 0.97 * k; b.yaw += (1 - k) * 2.6 + swing * 0.9;
    lead(b, 1, swing);
  } },
  // Sprouts from a button to its full size, overshooting.
  m_sporeking: { at: 0.35, fx: 'poisonCloud', radius: 8, color: 0x9be33a, pose: (t, b) => {
    const k = over(t, 0.2, 1), late = Math.max(0, t - 0.9), spring = Math.sin(late * 9) * Math.exp(-late * 2.6) * 0.2;
    b.tall *= 0.08 + 0.92 * k + spring; b.wide *= 0.12 + 0.88 * k - spring * 0.7;
  } },
};

export interface Beat { at: number; fx: string; radius: number; color: number; chips: number }
export interface Going { beats: Beat[]; pose: (t: number, b: BossBody) => void }
export const EXITS: Record<string, Going> = {
  // Folds in the air and shatters on the ground, bone from bone.
  m_bonedragon: {
    beats: [{ at: 0.75, fx: 'boneDust', radius: 8, color: 0xe8e0c8, chips: 60 }, { at: 1.5, fx: 'frostNova', radius: 6, color: 0x8affd8, chips: 30 }],
    pose: (t, b) => { const fall = over(t, 0, 0.75); b.roll += fall * 1.1 * (1 - over(t, 0.8, 1.3)); b.pitch += fall * 0.4; b.tall *= 1 - over(t, 0.75, 1.9) * 0.93; b.wide *= (1 + over(t, 0.75, 1.5) * 0.3) * (1 - over(t, 2.4, 3.3) * 0.99); },
  },
  // Sways, drops to its knees and falls flat on its face.
  m_giantking: {
    beats: [{ at: 0.9, fx: 'groundSlam', radius: 5, color: 0xa9a29a, chips: 16 }, { at: 1.75, fx: 'groundSlam', radius: 11, color: 0xa9a29a, chips: 60 }],
    pose: (t, b) => {
      const fall = Math.min(1, Math.max(0, (t - 1.2) / 0.55));
      b.roll += Math.sin(t * 5) * 0.12 * (1 - over(t, 0.7, 0.9));
      b.lift += fall * 0.75 - over(t, 0.6, 0.9) * 0.55 - over(t, 2.5, 3.4) * 2.4;
      b.pitch += -0.16 * over(t, 0.6, 1.1) * (1 - fall) + 1.5 * fall * fall;
    },
  },
  // Sucked upward into a thread of light.
  m_lichking: {
    beats: [{ at: 0.1, fx: 'implosion', radius: 8, color: 0x8fdcff, chips: 0 }, { at: 1.6, fx: 'frostNova', radius: 10, color: 0x9fe6ff, chips: 40 }],
    pose: (t, b) => { const k = over(t, 0.3, 1.6); b.yaw += t * t * 7; b.lift += k * 2.6; b.wide *= 1 - 0.98 * k; b.tall *= (1 + k * 0.9) * (1 - over(t, 1.5, 1.7) * 0.999); lead(b, -1, 1); },
  },
  // Rolls on its back, legs kicking, and dries up.
  m_broodqueen: {
    beats: [{ at: 0.6, fx: 'groundSlam', radius: 5, color: 0x8a6a4a, chips: 14 }, { at: 2.1, fx: 'poisonCloud', radius: 9, color: 0xf4ff8a, chips: 50 }],
    pose: (t, b) => {
      const k = over(t, 0.1, 0.6);
      b.roll += Math.PI * k + Math.sin(t * 15) * 0.07 * (1 - over(t, 1.6, 2.1));
      b.lift += Math.sin(k * Math.PI) * 0.6 + k * 1.7 - over(t, 2, 2.6) * 0.9;
      b.tall *= 1 - over(t, 2, 2.6) * 0.6; b.wide *= 1 - over(t, 2.4, 3.3) * 0.98;
      b.stride = t * 26 * (1 - over(t, 1.4, 2.1) * 0.5);
    },
  },
  // The fire gets out: it rears, bursts from within and sinks as a husk.
  m_hellwyrm: {
    beats: [{ at: 0.5, fx: 'fireImpact', radius: 5, color: 0xff7a2b, chips: 12 }, { at: 0.95, fx: 'fireImpact', radius: 6, color: 0xffb02e, chips: 14 }, { at: 1.5, fx: 'fireExplosion', radius: 11, color: 0xff7a2b, chips: 50 }],
    pose: (t, b) => {
      const up = over(t, 0, 0.8) * (1 - over(t, 1.45, 1.8)), gone = over(t, 2.3, 3.3);
      b.pitch += -0.75 * up + over(t, 1.5, 1.9) * 0.35;
      b.wide *= (1 + up * 0.14 + Math.sin(t * 34) * 0.03 * up) * (1 - gone * 0.95); b.tall *= (1 - over(t, 1.5, 1.9) * 0.45) * (1 - gone * 0.95);
      lead(b, -1, up);
    },
  },
  // The pit takes back its lord.
  m_pitlord: {
    beats: [{ at: 0.4, fx: 'fireImpact', radius: 6, color: 0xff3450, chips: 14 }, { at: 1.2, fx: 'implosion', radius: 9, color: 0xff5a1f, chips: 0 }, { at: 2.5, fx: 'fireExplosion', radius: 11, color: 0xff5a1f, chips: 44 }],
    pose: (t, b) => { b.pitch += 0.3 * over(t, 0, 0.4) - 0.7 * over(t, 0.9, 1.5); b.lift -= over(t, 1, 2.6) * 4.6; b.yaw += Math.sin(t * 11) * 0.09; lead(b, -1, over(t, 0.9, 1.4)); if (t > 2.7) b.wide = 0.001; },
  },
  // Folds shut like a page and runs into the ground.
  m_abyssking: {
    beats: [{ at: 0.5, fx: 'curse', radius: 7, color: 0xa86bff, chips: 0 }, { at: 1.7, fx: 'curse', radius: 10, color: 0x7a3ad8, chips: 34 }],
    pose: (t, b) => { const k = over(t, 0.4, 1.4); b.wide *= 1 - 0.97 * k; b.yaw += k * 3; b.pitch += 0.2 * over(t, 0, 0.5); b.tall *= (1 + 0.3 * k) * (1 - over(t, 1.3, 1.8) * 0.999); },
  },
  // Swells up and pops.
  m_sporeking: {
    beats: [{ at: 1.5, fx: 'poisonCloud', radius: 12, color: 0x9be33a, chips: 60 }],
    pose: (t, b) => { const k = over(t, 0, 1.4), shiver = Math.sin(t * t * 16) * 0.05; b.wide *= 1 + k * 0.5 + shiver; b.tall *= 1 + k * 0.22 - shiver; if (t > 1.5) b.wide = b.tall = 0.001; },
  },
};
/** For a boss nobody has written an end for yet. */
export const PLAIN_EXIT: Going = { beats: [{ at: 0.5, fx: 'fireExplosion', radius: 7, color: 0xd9cdb4, chips: 26 }], pose: (t, b) => { b.pitch += over(t, 0, 0.7) * 1.4; b.lift -= over(t, 1.6, 2.6) * 2.5; } };
