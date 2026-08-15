import { describe, it, expect } from "vitest";
import { DistanceConstraint } from "../src/engine/constraints/Constraint";
import { Body } from "../src/engine/core/Body";
import { Vector2 } from "../src/engine/core/Vector2";

describe("DistanceConstraint (rod mode)", () => {
  it("pulls two bodies toward the rest length over several iterations", () => {
    const a = new Body({ position: new Vector2(0, 0), mass: 1 });
    const b = new Body({ position: new Vector2(20, 0), mass: 1 });
    const constraint = new DistanceConstraint(a, b, { restLength: 10, mode: "rod", stiffness: 1 });

    for (let i = 0; i < 10; i++) constraint.solve();

    expect(a.position.distanceTo(b.position)).toBeCloseTo(10, 3);
  });

  it("does not move a rod anchored to a fixed body's partner past the fixed body", () => {
    const anchor = new Body({ position: new Vector2(0, 0), fixed: true });
    const bob = new Body({ position: new Vector2(50, 0), mass: 1 });
    const constraint = new DistanceConstraint(anchor, bob, { restLength: 30, mode: "rod", stiffness: 1 });

    for (let i = 0; i < 10; i++) constraint.solve();

    expect(anchor.position.x).toBe(0); // fixed body never moves
    expect(bob.position.distanceTo(anchor.position)).toBeCloseTo(30, 3);
  });
});

describe("DistanceConstraint (spring mode)", () => {
  it("applies proportional restoring force rather than positional snap", () => {
    const a = new Body({ position: new Vector2(0, 0), mass: 1, fixed: true });
    const b = new Body({ position: new Vector2(20, 0), mass: 1 });
    const constraint = new DistanceConstraint(a, b, { restLength: 10, mode: "spring", stiffness: 100, damping: 0 });
    constraint.solve();

    // spring mode applies force, not a position change
    expect(b.position.x).toBe(20);
    expect(b.force.x).not.toBe(0);
    expect(b.force.x).toBeLessThan(0); // pulled back toward rest length
  });
});
