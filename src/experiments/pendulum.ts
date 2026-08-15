import { rk4Step } from "../engine/core/RK4";

export interface PendulumParams {
  length1: number;
  length2: number;
  mass1: number;
  mass2: number;
  gravity: number;
  damping: number; // 0 = no energy loss, small positive = slowly settles
}

/** State vector: [theta1, omega1, theta2, omega2] — angle and angular velocity of each arm. */
export type PendulumState = [number, number, number, number];

/**
 * The full nonlinear double-pendulum equations of motion, derived from
 * the Lagrangian of two point masses on rigid, massless rods. This is
 * the standard textbook derivation (see e.g. Eric Weisstein's
 * "Double Pendulum" writeup) — not a spring-constraint approximation —
 * which is what actually produces the sensitive-dependence-on-initial-
 * conditions chaos this experiment exists to demonstrate.
 */
export function pendulumDerivative(params: PendulumParams): (state: PendulumState, t: number) => PendulumState {
  const { length1: l1, length2: l2, mass1: m1, mass2: m2, gravity: g, damping } = params;

  return (state: PendulumState): PendulumState => {
    const [t1, w1, t2, w2] = state;
    const delta = t1 - t2;
    const sinDelta = Math.sin(delta);
    const cosDelta = Math.cos(delta);
    const denom = 2 * m1 + m2 - m2 * Math.cos(2 * delta);

    const num1 = -g * (2 * m1 + m2) * Math.sin(t1) - m2 * g * Math.sin(t1 - 2 * t2) - 2 * sinDelta * m2 * (w2 * w2 * l2 + w1 * w1 * l1 * cosDelta);
    const alpha1 = num1 / (l1 * denom) - damping * w1;

    const num2 = 2 * sinDelta * (w1 * w1 * l1 * (m1 + m2) + g * (m1 + m2) * Math.cos(t1) + w2 * w2 * l2 * m2 * cosDelta);
    const alpha2 = num2 / (l2 * denom) - damping * w2;

    return [w1, alpha1, w2, alpha2];
  };
}

export interface PendulumBob {
  x: number;
  y: number;
}

export interface PendulumGeometry {
  pivot: PendulumBob;
  bob1: PendulumBob;
  bob2: PendulumBob;
}

/** Converts angle state into cartesian bob positions relative to a fixed pivot. */
export function pendulumGeometry(state: PendulumState, params: PendulumParams, pivot: PendulumBob): PendulumGeometry {
  const [t1, , t2] = state;
  const x1 = pivot.x + params.length1 * Math.sin(t1);
  const y1 = pivot.y + params.length1 * Math.cos(t1);
  const x2 = x1 + params.length2 * Math.sin(t2);
  const y2 = y1 + params.length2 * Math.cos(t2);
  return { pivot, bob1: { x: x1, y: y1 }, bob2: { x: x2, y: y2 } };
}

/**
 * Owns the state + trail history for one double pendulum. Kept as a
 * small plain class (not tied to World/Body) because the equations of
 * motion operate on generalized coordinates (angles), not cartesian
 * force accumulation — forcing it through the point-mass Body model
 * would hide the actual physics being demonstrated.
 */
export class DoublePendulum {
  params: PendulumParams;
  state: PendulumState;
  time = 0;
  trail: PendulumBob[] = [];
  maxTrailLength: number;

  constructor(params: PendulumParams, initial: PendulumState, maxTrailLength = 600) {
    this.params = params;
    this.state = initial;
    this.maxTrailLength = maxTrailLength;
  }

  step(dt: number): void {
    const derivative = pendulumDerivative(this.params);
    this.state = rk4Step(this.state, this.time, dt, derivative);
    this.time += dt;

    const geometry = pendulumGeometry(this.state, this.params, { x: 0, y: 0 });
    this.trail.push(geometry.bob2);
    if (this.trail.length > this.maxTrailLength) this.trail.shift();
  }

  reset(initial: PendulumState): void {
    this.state = initial;
    this.time = 0;
    this.trail = [];
  }

  /** Total mechanical energy — useful for a sanity-check readout, since without damping this should stay ~constant. */
  energy(): number {
    const { length1: l1, length2: l2, mass1: m1, mass2: m2, gravity: g } = this.params;
    const [t1, w1, t2, w2] = this.state;
    const y1 = -l1 * Math.cos(t1);
    const y2 = y1 - l2 * Math.cos(t2);
    const v1sq = l1 * l1 * w1 * w1;
    const v2sq = l1 * l1 * w1 * w1 + l2 * l2 * w2 * w2 + 2 * l1 * l2 * w1 * w2 * Math.cos(t1 - t2);
    const kinetic = 0.5 * m1 * v1sq + 0.5 * m2 * v2sq;
    const potential = m1 * g * y1 + m2 * g * y2;
    return kinetic + potential;
  }
}
