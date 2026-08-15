import { Body } from "./Body";
import { Vector2 } from "./Vector2";
import type { World } from "./World";

/** A Force inspects the world and applies `body.applyForce(...)` to some subset of bodies. */
export interface Force {
  readonly id: string;
  readonly kind: string;
  enabled: boolean;
  apply(world: World, dt: number): void;
}

let nextForceId = 1;
export function generateForceId(kind: string): string {
  return `${kind}-${nextForceId++}`;
}

/**
 * Pairwise Newtonian gravitation between every enabled body, computed
 * through the world's spatial index when `useBroadphase` is true (the
 * Diagnostics mode toggles this to demonstrate the O(n²) vs indexed
 * cost difference directly). `softening` prevents the classic
 * near-singularity blowup as two bodies approach zero separation.
 */
export class NBodyGravityForce implements Force {
  readonly id: string;
  readonly kind = "n-body-gravity";
  enabled = true;
  strength: number;
  softening: number;
  maxForce: number;
  useBroadphase: boolean;
  /** Radius (world units) within which neighbor bodies are considered — only meaningful with broadphase on. */
  interactionRadius: number;

  constructor(opts: { strength?: number; softening?: number; maxForce?: number; useBroadphase?: boolean; interactionRadius?: number } = {}) {
    this.id = generateForceId(this.kind);
    this.strength = opts.strength ?? 4000;
    this.softening = opts.softening ?? 12;
    this.maxForce = opts.maxForce ?? 50000;
    this.useBroadphase = opts.useBroadphase ?? true;
    this.interactionRadius = opts.interactionRadius ?? 600;
  }

  apply(world: World): void {
    const bodies = world.bodies;
    const n = bodies.length;

    if (!this.useBroadphase || !world.spatialIndex) {
      // Naive O(n^2) pairwise pass — kept as the honest baseline the
      // Diagnostics panel compares spatially-indexed queries against.
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          this.applyPair(bodies[i], bodies[j]);
          world.diagnostics.pairChecks++;
        }
      }
      return;
    }

    // Indexed pass: only test bodies whose neighborhood cells overlap.
    const seen = new Set<number>();
    for (const body of bodies) {
      const neighbors = world.spatialIndex.query(body.position, this.interactionRadius);
      world.diagnostics.neighborQueries++;
      for (const other of neighbors) {
        if (other.id === body.id) continue;
        const pairKey = body.id < other.id ? body.id * 1_000_000 + other.id : other.id * 1_000_000 + body.id;
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        this.applyPair(body, other);
        world.diagnostics.pairChecks++;
      }
    }
  }

  private applyPair(a: Body, b: Body): void {
    const dx = b.position.x - a.position.x;
    const dy = b.position.y - a.position.y;
    const distSq = dx * dx + dy * dy + this.softening * this.softening;
    const dist = Math.sqrt(distSq);
    if (dist < 1e-6) return;

    const forceMag = Math.min((this.strength * a.mass * b.mass) / distSq, this.maxForce);
    const fx = (dx / dist) * forceMag;
    const fy = (dy / dist) * forceMag;

    a.force.x += fx;
    a.force.y += fy;
    b.force.x -= fx;
    b.force.y -= fy;
  }
}

/** Constant downward (or directional) acceleration — the "wind" / uniform gravity case. */
export class UniformForce implements Force {
  readonly id: string;
  readonly kind = "uniform";
  enabled = true;
  acceleration: Vector2;

  constructor(acceleration: Vector2) {
    this.id = generateForceId(this.kind);
    this.acceleration = acceleration;
  }

  apply(world: World): void {
    for (const body of world.bodies) {
      if (body.fixed) continue;
      body.force.addScaled(this.acceleration, body.mass);
    }
  }
}

export type FieldType = "attractor" | "repulsor" | "vortex" | "wind";

/**
 * An interactive point field — the mouse/pointer-driven force. Strength
 * falls off smoothly with distance out to `radius` so the effect has a
 * soft edge instead of a hard cutoff circle.
 */
export class PointField implements Force {
  readonly id: string;
  readonly kind = "point-field";
  enabled = true;
  type: FieldType;
  position: Vector2;
  strength: number;
  radius: number;
  /** Falloff exponent: 0 = constant within radius, 1 = linear, 2 = inverse-square-like. */
  falloff: number;
  direction: Vector2; // used by "wind" type

  constructor(opts: { type: FieldType; position: Vector2; strength?: number; radius?: number; falloff?: number; direction?: Vector2 }) {
    this.id = generateForceId("field");
    this.type = opts.type;
    this.position = opts.position;
    this.strength = opts.strength ?? 8000;
    this.radius = opts.radius ?? 220;
    this.falloff = opts.falloff ?? 1.5;
    this.direction = opts.direction ?? new Vector2(1, 0);
  }

  apply(world: World): void {
    for (const body of world.bodies) {
      if (body.fixed) continue;
      const dx = body.position.x - this.position.x;
      const dy = body.position.y - this.position.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > this.radius || dist < 1e-6) continue;

      const t = 1 - dist / this.radius; // 1 at center, 0 at edge
      const magnitude = this.strength * Math.pow(t, this.falloff);
      const nx = dx / dist;
      const ny = dy / dist;

      switch (this.type) {
        case "attractor":
          body.force.x -= nx * magnitude;
          body.force.y -= ny * magnitude;
          break;
        case "repulsor":
          body.force.x += nx * magnitude;
          body.force.y += ny * magnitude;
          break;
        case "vortex": {
          // tangential (perpendicular) push produces rotation
          body.force.x += -ny * magnitude;
          body.force.y += nx * magnitude;
          break;
        }
        case "wind":
          body.force.x += this.direction.x * magnitude;
          body.force.y += this.direction.y * magnitude;
          break;
      }
    }
  }
}
