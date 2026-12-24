// When each fighter last struck, and the pose that goes with it: a wind-up just before the
// blow is due, a fast strike on the beat, then a slower return.
interface Swing { def: number; at: number; gap: number; seen: number; up: boolean }

export interface StrikePose {
  /** Phase for the strike swing in the crowd shader. */ swing: number;
  /** -1 leaning back to 1 thrown forward. */ lunge: number;
  /** Clock for jointed beasts: -1 weapon raised, 1 weapon down. */ beat: number;
  /** How far the body has left its idle pose, 0 to 1. */ weight: number;
}

const HIT = 0.09, RETURN = 0.36, WIND = 0.24, LATE = 0.12;
/** Points on the shader's strike curve, in the order a blow passes them: rest, weapon highest, weapon lowest, rest again. */
export const REST = Math.PI - 0.711, RAISED = Math.PI * 1.5, DOWN = Math.PI * 2.5;
const HOME = Math.PI * 2 + REST;
const swings = new Map<number, Swing>();
const pose: StrikePose = { swing: 0, lunge: 0, beat: 0, weight: 0 };
const smooth = (t: number): number => t * t * (3 - 2 * t);
let clock = 0, swept = 0;

/** Moves the clock; called once per frame with the time shown on screen. */
export function tickStrikes(dt: number): void {
  clock += dt;
  if (clock - swept < 4) return;
  swept = clock;
  for (const [id, s] of swings) if (clock - s.seen > 4) swings.delete(id);
}

/** Tells whether a new blow starts now, from the attacking flag of the latest snapshot. */
export function watchStrike(id: number, def: number, attacking: boolean, interval: number): boolean {
  let s = swings.get(id);
  if (!s || s.def !== def) {
    if (!attacking) return false;
    swings.set(id, s = { def, at: -99, gap: interval, seen: clock, up: false });
  }
  s.seen = clock;
  const since = clock - s.at;
  // A fast fighter can strike again before the flag has gone down.
  const fresh = attacking && (!s.up || since > Math.max(0.45, s.gap * 1.02));
  s.up = attacking;
  if (!fresh) return false;
  s.gap = since < interval * 1.3 ? Math.max(0.3, since) : interval;
  s.at = clock;
  return true;
}

/** The pose right now, or null when the body is at rest. The object is reused between calls. */
export function strikePose(id: number): StrikePose | null {
  const s = swings.get(id);
  if (!s) return null;
  const t = clock - s.at;
  if (t < HIT) {
    const k = smooth(t / HIT);
    pose.swing = RAISED + (DOWN - RAISED) * k; pose.lunge = k; pose.beat = -1 + 2 * k; pose.weight = 1;
  } else if (t < RETURN) {
    const k = smooth((t - HIT) / (RETURN - HIT));
    pose.swing = DOWN + (HOME - DOWN) * k; pose.lunge = 1 - k; pose.beat = 1 - k; pose.weight = 1 - k;
  } else {
    const wind = Math.min(WIND, (s.gap - RETURN) * 0.8), before = s.gap - t;
    if (wind <= 0.03 || before > wind || before < -LATE - 0.15) return null;
    // Overdue: the target is gone, so the weapon comes back down quietly.
    const k = before > -LATE ? smooth(Math.min(1, 1 - before / wind)) : smooth(Math.max(0, 1 + (before + LATE) / 0.15));
    pose.swing = REST + (RAISED - REST) * k; pose.lunge = -0.45 * k; pose.beat = -k; pose.weight = k;
  }
  pose.swing /= 0.8;
  return pose;
}
