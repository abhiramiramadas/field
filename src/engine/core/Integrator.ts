import { Body } from "./Body";

/**
 * An Integrator advances a body's position/velocity given the current
 * accumulated force and a timestep. Swappable so the World isn't locked
 * to one numerical scheme.
 */
export interface Integrator {
  readonly name: string;
  step(body: Body, dt: number): void;
}

/**
 * Semi-implicit (symplectic) Euler: update velocity from acceleration
 * first, then update position from the *new* velocity. It is only
 * first-order accurate, but unlike explicit Euler it is symplectic —
 * it conserves energy on average for oscillatory systems instead of
 * gaining energy every step, which is why orbits and pendulums stay
 * bounded instead of spiraling outward. This is the default integrator
 * for every experiment in FIELD.
 */
export class SemiImplicitEulerIntegrator implements Integrator {
  readonly name = "semi-implicit-euler";

  step(body: Body, dt: number): void {
    if (body.fixed) {
      body.clearForces();
      return;
    }
    const ax = body.force.x * body.invMass;
    const ay = body.force.y * body.invMass;
    body.velocity.x += ax * dt;
    body.velocity.y += ay * dt;
    body.position.x += body.velocity.x * dt;
    body.position.y += body.velocity.y * dt;
    body.clearForces();
  }
}

/**
 * Velocity Verlet — better energy behavior for stiff constraint systems
 * than semi-implicit Euler, at the cost of needing the previous
 * acceleration. Provided as the extensibility example the architecture
 * calls for; not wired into an experiment yet (tracked in the roadmap).
 */
export class VelocityVerletIntegrator implements Integrator {
  readonly name = "velocity-verlet";
  private prevAccel = new Map<number, { x: number; y: number }>();

  step(body: Body, dt: number): void {
    if (body.fixed) {
      body.clearForces();
      return;
    }
    const prev = this.prevAccel.get(body.id) ?? { x: 0, y: 0 };
    const ax = body.force.x * body.invMass;
    const ay = body.force.y * body.invMass;

    body.position.x += body.velocity.x * dt + 0.5 * prev.x * dt * dt;
    body.position.y += body.velocity.y * dt + 0.5 * prev.y * dt * dt;
    body.velocity.x += 0.5 * (prev.x + ax) * dt;
    body.velocity.y += 0.5 * (prev.y + ay) * dt;

    this.prevAccel.set(body.id, { x: ax, y: ay });
    body.clearForces();
  }
}

export const INTEGRATORS = {
  "semi-implicit-euler": () => new SemiImplicitEulerIntegrator(),
  "velocity-verlet": () => new VelocityVerletIntegrator(),
} as const;

export type IntegratorId = keyof typeof INTEGRATORS;
