import { Body } from "../core/Body";

export interface Constraint {
  readonly id: string;
  bodyA: Body;
  bodyB: Body;
  enabled: boolean;
  /** Apply one solver iteration. Called multiple times per step for stability (Gauss-Seidel style relaxation). */
  solve(): void;
}

let nextConstraintId = 1;

export type DistanceConstraintMode = "rod" | "spring";

/**
 * Connects two bodies at a target distance. In "rod" mode it behaves as
 * a stiff positional constraint solved iteratively (a handful of
 * relaxation passes per step converge close to the exact distance
 * without ever "teleporting" a body — each pass nudges both bodies a
 * fraction of the error, distributed by inverse mass). In "spring" mode
 * it instead applies a proportional restoring force, which is softer
 * and visibly oscillates — useful for demonstrating the difference
 * between a hard constraint and a compliant one.
 */
export class DistanceConstraint implements Constraint {
  readonly id: string;
  bodyA: Body;
  bodyB: Body;
  enabled = true;
  restLength: number;
  mode: DistanceConstraintMode;
  stiffness: number; // 0..1 for rod relaxation strength; spring constant (per unit mass) for spring mode
  damping: number; // spring mode only

  constructor(bodyA: Body, bodyB: Body, opts: { restLength?: number; mode?: DistanceConstraintMode; stiffness?: number; damping?: number } = {}) {
    this.id = `constraint-${nextConstraintId++}`;
    this.bodyA = bodyA;
    this.bodyB = bodyB;
    this.restLength = opts.restLength ?? bodyA.position.distanceTo(bodyB.position);
    this.mode = opts.mode ?? "rod";
    this.stiffness = opts.stiffness ?? (this.mode === "rod" ? 0.9 : 400);
    this.damping = opts.damping ?? 6;
  }

  solve(): void {
    const a = this.bodyA;
    const b = this.bodyB;
    const dx = b.position.x - a.position.x;
    const dy = b.position.y - a.position.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 1e-9) return;

    const nx = dx / dist;
    const ny = dy / dist;
    const diff = dist - this.restLength;

    if (this.mode === "spring") {
      // Hooke's law restoring force plus velocity damping, applied as forces
      // (integrated normally next step) rather than a positional snap.
      const springForce = diff * this.stiffness;
      const relVel = (b.velocity.x - a.velocity.x) * nx + (b.velocity.y - a.velocity.y) * ny;
      const dampingForce = relVel * this.damping;
      const totalForce = springForce + dampingForce;

      a.force.x += nx * totalForce;
      a.force.y += ny * totalForce;
      b.force.x -= nx * totalForce;
      b.force.y -= ny * totalForce;
      return;
    }

    // Rod mode: iterative positional relaxation distributed by inverse mass.
    const totalInvMass = a.invMass + b.invMass;
    if (totalInvMass <= 0) return;

    const correction = (diff / totalInvMass) * this.stiffness;
    a.position.x += nx * correction * a.invMass;
    a.position.y += ny * correction * a.invMass;
    b.position.x -= nx * correction * b.invMass;
    b.position.y -= ny * correction * b.invMass;
  }
}
