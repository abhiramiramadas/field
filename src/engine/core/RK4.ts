/**
 * Generic fixed-step RK4 integrator for a first-order ODE system
 * expressed as a state vector and a derivative function `dy/dt = f(y, t)`.
 * Fourth-order accuracy makes it the right choice for a chaotic system
 * like the double pendulum, where semi-implicit Euler's first-order
 * error compounds into visibly wrong trajectories within a few seconds.
 */
export type Derivative<S extends number[]> = (state: S, t: number) => S;

export function rk4Step<S extends number[]>(state: S, t: number, dt: number, derivative: Derivative<S>): S {
  const n = state.length;

  const k1 = derivative(state, t);
  const s2 = state.map((v, i) => v + (k1[i] * dt) / 2) as S;
  const k2 = derivative(s2, t + dt / 2);
  const s3 = state.map((v, i) => v + (k2[i] * dt) / 2) as S;
  const k3 = derivative(s3, t + dt / 2);
  const s4 = state.map((v, i) => v + k3[i] * dt) as S;
  const k4 = derivative(s4, t + dt);

  const out = new Array(n) as S;
  for (let i = 0; i < n; i++) {
    out[i] = state[i] + (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
  return out;
}
