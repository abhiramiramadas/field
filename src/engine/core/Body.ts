import { Vector2 } from "./Vector2";

export interface BodyOptions {
  position: Vector2;
  velocity?: Vector2;
  mass?: number;
  radius?: number;
  restitution?: number; // 0 = fully inelastic, 1 = fully elastic
  friction?: number; // 0..1, applied tangentially on collision
  fixed?: boolean; // fixed bodies never move (anchors)
  color?: string;
  label?: string;
}

let nextId = 1;

/**
 * A point mass. Bodies are deliberately dumb data containers — all
 * behavior (forces, collisions, constraints) is applied to them by the
 * World, not by the Body itself. This keeps the physics rules composable
 * instead of hard-coded into a class hierarchy.
 */
export class Body {
  readonly id: number;
  position: Vector2;
  velocity: Vector2;
  /** Accumulated force for the current step; zeroed after integration. */
  force: Vector2;
  mass: number;
  invMass: number; // cached 1/mass, 0 for fixed bodies — avoids div-by-zero checks everywhere
  radius: number;
  restitution: number;
  friction: number;
  fixed: boolean;
  color: string;
  label?: string;

  constructor(options: BodyOptions) {
    this.id = nextId++;
    this.position = options.position.clone();
    this.velocity = options.velocity ? options.velocity.clone() : Vector2.zero();
    this.force = Vector2.zero();
    this.mass = Math.max(options.mass ?? 1, 1e-6);
    this.fixed = options.fixed ?? false;
    this.invMass = this.fixed ? 0 : 1 / this.mass;
    this.radius = options.radius ?? 6;
    this.restitution = options.restitution ?? 0.7;
    this.friction = options.friction ?? 0.02;
    this.color = options.color ?? "#e8e6df";
    this.label = options.label;
  }

  applyForce(f: Vector2): void {
    this.force.add(f);
  }

  clearForces(): void {
    this.force.set(0, 0);
  }

  kineticEnergy(): number {
    return 0.5 * this.mass * this.velocity.lengthSq();
  }
}

/** Resets the module-level id counter — used only by tests to get deterministic ids. */
export function resetBodyIdCounter(): void {
  nextId = 1;
}
