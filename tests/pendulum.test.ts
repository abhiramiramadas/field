import { describe, it, expect } from "vitest";
import { DoublePendulum } from "../src/experiments/pendulum";

describe("DoublePendulum", () => {
  it("conserves energy closely with zero damping over a short RK4-integrated run", () => {
    const params = { length1: 100, length2: 100, mass1: 10, mass2: 10, gravity: 900, damping: 0 };
    // theta1/theta2 = pi/2 exactly happens to be a near-zero-total-energy
    // configuration (both bobs at pivot height), which makes *relative*
    // drift meaningless (dividing by ~0). Start from an asymmetric angle
    // instead so the energy baseline is a real, non-degenerate quantity.
    const pendulum = new DoublePendulum(params, [1.9, 0, 1.1, 0]);
    const initialEnergy = pendulum.energy();
    // Characteristic energy scale of the system, used to normalize drift
    // instead of the (potentially near-zero) initial energy itself.
    const characteristicEnergy = (params.mass1 + params.mass2) * params.gravity * (params.length1 + params.length2);

    for (let i = 0; i < 500; i++) pendulum.step(1 / 240);
    const finalEnergy = pendulum.energy();

    // RK4 is not perfectly symplectic, but energy drift should stay small
    // relative to the system's characteristic energy scale over a short
    // run — a large drift would indicate a bug in the derivative.
    const drift = Math.abs(finalEnergy - initialEnergy) / characteristicEnergy;
    expect(drift).toBeLessThan(0.01);
  });

  it("two runs from the same initial state produce identical trajectories (determinism)", () => {
    const params = { length1: 100, length2: 100, mass1: 10, mass2: 10, gravity: 900, damping: 0 } as const;
    const initial: [number, number, number, number] = [1.2, 0, 2.0, 0];

    const a = new DoublePendulum(params, [...initial]);
    const b = new DoublePendulum(params, [...initial]);
    for (let i = 0; i < 300; i++) {
      a.step(1 / 120);
      b.step(1 / 120);
    }

    expect(a.state).toEqual(b.state);
  });

  it("trail respects maxTrailLength", () => {
    const pendulum = new DoublePendulum(
      { length1: 100, length2: 100, mass1: 10, mass2: 10, gravity: 900, damping: 0 },
      [1, 0, 1, 0],
      50
    );
    for (let i = 0; i < 200; i++) pendulum.step(1 / 120);
    expect(pendulum.trail.length).toBeLessThanOrEqual(50);
  });
});
