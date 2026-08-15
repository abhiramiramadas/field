import { Body } from "../core/Body";
import { Vector2 } from "../core/Vector2";

export interface SpatialIndex {
  rebuild(bodies: Body[]): void;
  query(position: Vector2, radius: number): Body[];
  /** Cells currently populated, for the diagnostics grid overlay. */
  activeCells(): { x: number; y: number; count: number }[];
  readonly cellSize: number;
}

/**
 * Uniform spatial hash: the world is divided into a grid of `cellSize`
 * buckets keyed by integer cell coordinate. Rebuilt once per step in
 * O(n), then each neighbor query only visits the handful of cells that
 * overlap the query radius instead of every other body — turning
 * local-neighborhood queries from O(n) into roughly O(k) where k is the
 * local density, which is what makes n-body gravity, boid flocking, and
 * collision broadphase tractable at thousands of bodies.
 *
 * A uniform grid was chosen over a quadtree because the body population
 * here is roughly homogeneous in density (particles, boids, orbiting
 * masses) rather than clustered at wildly different scales — a grid is
 * simpler, has no rebalancing cost, and its cell size can be tuned to
 * the typical interaction radius.
 */
export class UniformSpatialHash implements SpatialIndex {
  readonly cellSize: number;
  private cells: Map<string, Body[]> = new Map();

  constructor(cellSize = 64) {
    this.cellSize = cellSize;
  }

  private key(cx: number, cy: number): string {
    return `${cx},${cy}`;
  }

  private cellCoord(v: Vector2): [number, number] {
    return [Math.floor(v.x / this.cellSize), Math.floor(v.y / this.cellSize)];
  }

  rebuild(bodies: Body[]): void {
    this.cells.clear();
    for (const body of bodies) {
      const [cx, cy] = this.cellCoord(body.position);
      const k = this.key(cx, cy);
      let bucket = this.cells.get(k);
      if (!bucket) {
        bucket = [];
        this.cells.set(k, bucket);
      }
      bucket.push(body);
    }
  }

  query(position: Vector2, radius: number): Body[] {
    const result: Body[] = [];
    const [cx, cy] = this.cellCoord(position);
    const cellRadius = Math.ceil(radius / this.cellSize);
    const radiusSq = radius * radius;

    for (let dx = -cellRadius; dx <= cellRadius; dx++) {
      for (let dy = -cellRadius; dy <= cellRadius; dy++) {
        const bucket = this.cells.get(this.key(cx + dx, cy + dy));
        if (!bucket) continue;
        for (const body of bucket) {
          if (body.position.distanceToSq(position) <= radiusSq) {
            result.push(body);
          }
        }
      }
    }
    return result;
  }

  activeCells(): { x: number; y: number; count: number }[] {
    const out: { x: number; y: number; count: number }[] = [];
    for (const [key, bucket] of this.cells) {
      const [x, y] = key.split(",").map(Number);
      out.push({ x, y, count: bucket.length });
    }
    return out;
  }
}
