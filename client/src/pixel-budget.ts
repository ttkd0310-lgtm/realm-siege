// Keeps a crowded battle smooth by drawing the 3D scene with a little fewer pixels while the
// graphics card cannot keep up, and with all of them again once it can. Menus and text are
// ordinary page elements, so they stay sharp throughout.

/** Share of the full resolution along each side, sharpest first. */
const STEPS = [1, 0.88, 0.77, 0.68];
/** Average frame time, in ms, above which the scene has to shrink, and below which it may grow. */
const TOO_SLOW = 19.5, EASY = 17.6;
/** Seconds of easy running before a sharper picture is tried, and the most this may grow to. */
const PATIENCE = 8, MOST_PATIENCE = 64;
/** A sharper picture that turns slow within this many seconds was a mistake, so the next try waits twice as long. */
const TRIAL = 20;
/** Seconds after the start of the page in which models and shaders are still being built. */
const SETTLING = 15;

export class PixelBudget {
  private full = 1;
  private floor = 1;
  private step = 0;
  private last = 0;
  private elapsed = 0;
  private frames = 0;
  private easy = 0;
  /** Seconds the latest sharper picture has lasted; null when none is on trial. */
  private trial: number | null = null;
  private patience = PATIENCE;

  /** Starts over at `full` pixels per page pixel; the scene never goes below `floor`. */
  reset(full: number, floor: number): number {
    this.full = full;
    this.floor = Math.min(full, floor);
    this.step = 0;
    this.patience = PATIENCE;
    this.trial = null;
    this.clear();
    return this.ratio;
  }

  get ratio(): number {
    return Math.max(this.floor, this.full * STEPS[this.step]);
  }

  /** Call once per frame with the time in ms. Returns the new pixel ratio when it should change, else null. */
  frame(now: number): number | null {
    const ms = now - this.last;
    this.last = now;
    // A long gap means a hidden tab or a loading pause, not a slow graphics card.
    if (ms > 250 || now < SETTLING * 1000) { this.clear(); return null; }
    this.elapsed += ms;
    this.frames++;
    if (this.elapsed < 1000) return null;
    const average = this.elapsed / this.frames, seconds = this.elapsed / 1000;
    this.elapsed = this.frames = 0;
    if (this.trial !== null && (this.trial += seconds) > TRIAL) {
      this.trial = null;
      this.patience = PATIENCE;
    }
    this.easy = average < EASY ? this.easy + seconds : 0;
    if (average > TOO_SLOW && this.step < STEPS.length - 1 && this.ratio > this.floor) {
      if (this.trial !== null) this.patience = Math.min(MOST_PATIENCE, this.patience * 2);
      this.trial = null;
      return this.move(1);
    }
    if (this.easy >= this.patience && this.step > 0) {
      this.trial = 0;
      return this.move(-1);
    }
    return null;
  }

  private move(by: number): number {
    this.step += by;
    this.clear();
    return this.ratio;
  }

  private clear(): void {
    this.elapsed = this.frames = this.easy = 0;
  }
}
