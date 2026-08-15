export interface InputEvent {
  step: number;
  type: string;
  payload: unknown;
}

export interface Recording<TConfig> {
  initialConfig: TConfig;
  events: InputEvent[];
  totalSteps: number;
}

/**
 * Records the minimum needed to reproduce a run: the initial
 * configuration (seed, parameters, starting bodies) plus a log of
 * discrete input events (pointer field moved, body spawned, parameter
 * changed) tagged with the simulation step they occurred on. Replaying
 * means re-running the same deterministic step() calls and re-firing
 * the same events at the same step numbers — not storing a video of
 * rendered frames, which would be both wasteful and not analyzable.
 */
export class Recorder<TConfig> {
  private events: InputEvent[] = [];
  private recording = false;
  private initialConfig: TConfig | null = null;
  private currentStep = 0;

  start(initialConfig: TConfig): void {
    this.initialConfig = initialConfig;
    this.events = [];
    this.currentStep = 0;
    this.recording = true;
  }

  stop(): Recording<TConfig> | null {
    this.recording = false;
    if (!this.initialConfig) return null;
    return { initialConfig: this.initialConfig, events: this.events, totalSteps: this.currentStep };
  }

  isRecording(): boolean {
    return this.recording;
  }

  tickStep(): void {
    if (this.recording) this.currentStep++;
  }

  logEvent(type: string, payload: unknown): void {
    if (!this.recording) return;
    this.events.push({ step: this.currentStep, type, payload });
  }
}

export class Player {
  private events: InputEvent[] = [];
  private cursor = 0;

  load(events: InputEvent[]): void {
    this.events = events;
    this.cursor = 0;
  }

  /** Returns any events scheduled for exactly this step, advancing the internal cursor. */
  eventsForStep(step: number): InputEvent[] {
    const out: InputEvent[] = [];
    while (this.cursor < this.events.length && this.events[this.cursor].step === step) {
      out.push(this.events[this.cursor]);
      this.cursor++;
    }
    return out;
  }

  reset(): void {
    this.cursor = 0;
  }
}
