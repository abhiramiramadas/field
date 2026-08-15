/**
 * Fixed-timestep accumulator clock. Decoupling the simulation step from
 * the render frame rate is what makes the simulation deterministic and
 * reproducible: the physics always advances in fixed `stepSize`
 * increments regardless of how fast or slow the browser is rendering,
 * so recordings replay identically and the pendulum's chaos is a
 * property of the equations, not of frame-rate jitter.
 */
export class SimulationClock {
  stepSize: number; // seconds per fixed simulation step
  speed: number; // playback speed multiplier
  paused: boolean;
  private accumulator = 0;
  private maxAccumulator: number;
  elapsedSteps = 0;
  elapsedTime = 0;

  constructor(opts: { stepSize?: number; speed?: number; maxSubSteps?: number } = {}) {
    this.stepSize = opts.stepSize ?? 1 / 120;
    this.speed = opts.speed ?? 1;
    this.paused = false;
    this.maxAccumulator = this.stepSize * (opts.maxSubSteps ?? 8);
  }

  /**
   * Feed a real wall-clock delta (seconds) and get back the number of
   * fixed steps that should run this frame. Clamped so a tabbed-away
   * browser resuming with a huge delta doesn't try to catch up with
   * hundreds of steps at once ("spiral of death").
   */
  tick(realDeltaSeconds: number): number {
    if (this.paused) return 0;
    this.accumulator = Math.min(this.accumulator + realDeltaSeconds * this.speed, this.maxAccumulator);
    let steps = 0;
    while (this.accumulator >= this.stepSize) {
      this.accumulator -= this.stepSize;
      steps++;
    }
    this.elapsedSteps += steps;
    this.elapsedTime += steps * this.stepSize;
    return steps;
  }

  /** Advance exactly one fixed step, ignoring pause state. Used by the "step forward" control. */
  forceStep(): void {
    this.elapsedSteps += 1;
    this.elapsedTime += this.stepSize;
  }

  reset(): void {
    this.accumulator = 0;
    this.elapsedSteps = 0;
    this.elapsedTime = 0;
  }
}
