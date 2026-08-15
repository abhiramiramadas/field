import { describe, it, expect } from "vitest";
import { Vector2 } from "../src/engine/core/Vector2";

describe("Vector2", () => {
  it("adds and subtracts in place", () => {
    const a = new Vector2(1, 2);
    a.add(new Vector2(3, 4));
    expect(a.x).toBe(4);
    expect(a.y).toBe(6);
    a.sub(new Vector2(1, 1));
    expect(a.x).toBe(3);
    expect(a.y).toBe(5);
  });

  it("computes length and normalizes", () => {
    const v = new Vector2(3, 4);
    expect(v.length()).toBe(5);
    v.normalize();
    expect(v.length()).toBeCloseTo(1, 6);
  });

  it("normalize of zero vector stays zero (no NaN)", () => {
    const v = new Vector2(0, 0);
    v.normalize();
    expect(v.x).toBe(0);
    expect(v.y).toBe(0);
    expect(Number.isNaN(v.x)).toBe(false);
  });

  it("clampLength caps magnitude but preserves direction", () => {
    const v = new Vector2(10, 0);
    v.clampLength(4);
    expect(v.length()).toBeCloseTo(4, 6);
    expect(v.y).toBe(0);
  });

  it("dot and cross products", () => {
    const a = new Vector2(1, 0);
    const b = new Vector2(0, 1);
    expect(a.dot(b)).toBe(0);
    expect(a.cross(b)).toBe(1);
  });

  it("isFinite detects NaN/Infinity", () => {
    const v = new Vector2(NaN, 0);
    expect(v.isFinite()).toBe(false);
    expect(new Vector2(1, 2).isFinite()).toBe(true);
  });
});
