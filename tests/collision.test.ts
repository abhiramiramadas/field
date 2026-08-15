import { describe, it, expect } from "vitest";
import { resolveCircleCollision, resolveBoundaryCollision } from "../src/engine/collision/Collision";
import { Body } from "../src/engine/core/Body";
import { Vector2 } from "../src/engine/core/Vector2";

describe("resolveCircleCollision", () => {
  it("separates two overlapping bodies", () => {
    const a = new Body({ position: new Vector2(0, 0), radius: 5, mass: 1 });
    const b = new Body({ position: new Vector2(6, 0), radius: 5, mass: 1 }); // overlap: need 10, have 6
    resolveCircleCollision(a, b);
    const dist = a.position.distanceTo(b.position);
    expect(dist).toBeCloseTo(10, 4);
  });

  it("reverses approach velocity along the normal for equal masses, full restitution", () => {
    const a = new Body({ position: new Vector2(0, 0), radius: 5, mass: 1, restitution: 1, friction: 0 });
    const b = new Body({ position: new Vector2(9, 0), radius: 5, mass: 1, restitution: 1, friction: 0 });
    a.velocity.set(5, 0);
    b.velocity.set(-5, 0);
    resolveCircleCollision(a, b);
    expect(a.velocity.x).toBeCloseTo(-5, 4);
    expect(b.velocity.x).toBeCloseTo(5, 4);
  });

  it("does not move two fixed bodies", () => {
    const a = new Body({ position: new Vector2(0, 0), radius: 5, fixed: true });
    const b = new Body({ position: new Vector2(6, 0), radius: 5, fixed: true });
    const collided = resolveCircleCollision(a, b);
    expect(collided).toBe(false);
    expect(a.position.x).toBe(0);
    expect(b.position.x).toBe(6);
  });

  it("returns false when circles do not overlap", () => {
    const a = new Body({ position: new Vector2(0, 0), radius: 5 });
    const b = new Body({ position: new Vector2(100, 0), radius: 5 });
    expect(resolveCircleCollision(a, b)).toBe(false);
  });
});

describe("resolveBoundaryCollision", () => {
  it("reflects a body off the right wall with restitution applied", () => {
    const body = new Body({ position: new Vector2(95, 50), radius: 10, restitution: 0.5 });
    body.velocity.set(20, 0);
    resolveBoundaryCollision(body, { minX: 0, minY: 0, maxX: 100, maxY: 100 });
    expect(body.position.x).toBeCloseTo(90, 6);
    expect(body.velocity.x).toBeCloseTo(-10, 6); // reflected and scaled by restitution
  });

  it("leaves fixed bodies untouched", () => {
    const body = new Body({ position: new Vector2(95, 50), radius: 10, fixed: true });
    resolveBoundaryCollision(body, { minX: 0, minY: 0, maxX: 100, maxY: 100 });
    expect(body.position.x).toBe(95);
  });
});
