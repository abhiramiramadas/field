import { describe, it, expect } from "vitest";
import { SemiImplicitEulerIntegrator } from "../src/engine/core/Integrator";
import { Body } from "../src/engine/core/Body";
import { Vector2 } from "../src/engine/core/Vector2";

describe("SemiImplicitEulerIntegrator", () => {
  it("accelerates a free body under constant force", () => {
    const body = new Body({ position: new Vector2(0, 0), mass: 2 });
    body.applyForce(new Vector2(4, 0)); // a = F/m = 2
    const integrator = new SemiImplicitEulerIntegrator();
    integrator.step(body, 1);

    expect(body.velocity.x).toBeCloseTo(2, 6);
    expect(body.position.x).toBeCloseTo(2, 6); // uses updated velocity (symplectic)
  });

  it("clears accumulated force after stepping", () => {
    const body = new Body({ position: new Vector2(0, 0) });
    body.applyForce(new Vector2(10, 10));
    new SemiImplicitEulerIntegrator().step(body, 0.1);
    expect(body.force.x).toBe(0);
    expect(body.force.y).toBe(0);
  });

  it("never moves a fixed body", () => {
    const body = new Body({ position: new Vector2(5, 5), fixed: true });
    body.applyForce(new Vector2(1000, 1000));
    new SemiImplicitEulerIntegrator().step(body, 1);
    expect(body.position.x).toBe(5);
    expect(body.position.y).toBe(5);
    expect(body.velocity.x).toBe(0);
  });

  it("conserves energy roughly for a small-timestep orbit-like oscillation", () => {
    // spring-like restoring force f = -k*x, check energy doesn't blow up over many steps
    const body = new Body({ position: new Vector2(1, 0), mass: 1 });
    const integrator = new SemiImplicitEulerIntegrator();
    const k = 10;
    const dt = 1 / 240;
    let maxEnergy = 0;
    for (let i = 0; i < 2000; i++) {
      body.applyForce(new Vector2(-k * body.position.x, 0));
      integrator.step(body, dt);
      const energy = 0.5 * body.velocity.lengthSq() + 0.5 * k * body.position.x * body.position.x;
      maxEnergy = Math.max(maxEnergy, energy);
    }
    // initial energy is 0.5*k*1^2 = 5; semi-implicit Euler should stay bounded near it, not diverge
    expect(maxEnergy).toBeLessThan(10);
  });
});
