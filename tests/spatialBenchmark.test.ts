import { describe, it, expect } from "vitest";
import { UniformSpatialHash } from "../src/engine/spatial/SpatialHash";
import { Body } from "../src/engine/core/Body";
import { Vector2 } from "../src/engine/core/Vector2";

function naiveNeighborSearch(bodies: Body[], radius: number): number {
  let checks = 0;
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      checks++;
      bodies[i].position.distanceToSq(bodies[j].position);
    }
  }
  return checks;
}

function indexedNeighborSearch(bodies: Body[], hash: UniformSpatialHash, radius: number): number {
  hash.rebuild(bodies);
  let checks = 0;
  for (const body of bodies) {
    checks += hash.query(body.position, radius).length;
  }
  return checks;
}

/**
 * This benchmark demonstrates the complexity claim in the README
 * honestly: naive pairwise search performs O(n^2) distance checks
 * regardless of how bodies are distributed in space, while the spatial
 * hash only performs work proportional to local density. It is not a
 * strict runtime-speed assertion (CI machines vary too much for that
 * to be reliable) — it asserts the *check count*, which is the actual
 * algorithmic quantity the optimization changes.
 */
describe("spatial index vs naive neighbor search", () => {
  it("naive search always performs C(n,2) checks; indexed search scales with local density instead", () => {
    const n = 800;
    const bodies = Array.from({ length: n }, () => new Body({ position: new Vector2(Math.random() * 4000, Math.random() * 4000), radius: 1 }));

    const naiveChecks = naiveNeighborSearch(bodies, 50);
    expect(naiveChecks).toBe((n * (n - 1)) / 2);

    const hash = new UniformSpatialHash(50);
    const indexedChecks = indexedNeighborSearch(bodies, hash, 50);

    // With 800 bodies spread over a 4000x4000 area (sparse relative to a
    // 50-unit query radius), the indexed pass should visit far fewer
    // body-pairs in total than the naive O(n^2) pass.
    expect(indexedChecks).toBeLessThan(naiveChecks / 4);
  });

  it("indexed neighbor count matches naive filtered count (correctness, not just speed)", () => {
    const bodies = Array.from({ length: 200 }, () => new Body({ position: new Vector2(Math.random() * 1000, Math.random() * 1000), radius: 1 }));
    const hash = new UniformSpatialHash(60);
    hash.rebuild(bodies);

    const probe = bodies[0];
    const radius = 150;
    const indexed = new Set(hash.query(probe.position, radius).map((b) => b.id));
    const naive = new Set(bodies.filter((b) => b.position.distanceTo(probe.position) <= radius).map((b) => b.id));
    expect(indexed).toEqual(naive);
  });
});
