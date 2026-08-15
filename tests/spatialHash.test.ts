import { describe, it, expect } from "vitest";
import { UniformSpatialHash } from "../src/engine/spatial/SpatialHash";
import { Body } from "../src/engine/core/Body";
import { Vector2 } from "../src/engine/core/Vector2";

function makeBody(x: number, y: number): Body {
  return new Body({ position: new Vector2(x, y), radius: 1 });
}

describe("UniformSpatialHash", () => {
  it("finds bodies within radius and excludes far ones", () => {
    const hash = new UniformSpatialHash(50);
    const near = makeBody(10, 10);
    const far = makeBody(1000, 1000);
    hash.rebuild([near, far]);

    const results = hash.query(new Vector2(0, 0), 100);
    expect(results).toContain(near);
    expect(results).not.toContain(far);
  });

  it("matches naive O(n^2) neighbor search results exactly", () => {
    const bodies = Array.from({ length: 60 }, (_, i) => makeBody((i * 37) % 400, (i * 53) % 400));
    const hash = new UniformSpatialHash(40);
    hash.rebuild(bodies);

    const origin = new Vector2(200, 200);
    const radius = 120;

    const indexed = new Set(hash.query(origin, radius).map((b) => b.id));
    const naive = new Set(bodies.filter((b) => b.position.distanceTo(origin) <= radius).map((b) => b.id));

    expect(indexed).toEqual(naive);
  });

  it("reports active cells matching populated buckets", () => {
    const hash = new UniformSpatialHash(50);
    hash.rebuild([makeBody(5, 5), makeBody(5, 5), makeBody(200, 200)]);
    const cells = hash.activeCells();
    const totalBodies = cells.reduce((sum, c) => sum + c.count, 0);
    expect(totalBodies).toBe(3);
    expect(cells.length).toBe(2);
  });
});
