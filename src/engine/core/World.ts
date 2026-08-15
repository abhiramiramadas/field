import { Body } from "./Body";
import type { Force } from "./Force";
import type { Constraint } from "../constraints/Constraint";
import type { Integrator } from "./Integrator";
import { SemiImplicitEulerIntegrator } from "./Integrator";
import type { SpatialIndex } from "../spatial/SpatialHash";
import { UniformSpatialHash } from "../spatial/SpatialHash";
import { runCollisionPass } from "../collision/Collision";
import type { Bounds } from "../collision/Collision";

export interface WorldDiagnostics {
  bodyCount: number;
  constraintCount: number;
  fieldCount: number;
  /** Pairwise interaction checks performed this step (gravity + collision combined). */
  pairChecks: number;
  /** Spatial index queries performed this step. */
  neighborQueries: number;
  /** Wall-clock time (ms) the last World.step() call took. */
  stepTimeMs: number;
  /** Number of fixed steps run in the last clock.tick() call. */
  stepsThisFrame: number;
}

export interface WorldOptions {
  bounds?: Bounds;
  useSpatialIndex?: boolean;
  cellSize?: number;
  constraintIterations?: number;
  integrator?: Integrator;
}

/**
 * World owns all simulation state and the authoritative step() function.
 * It is a plain TypeScript class with no React dependency — the engine
 * can be driven from a React effect, a Web Worker, or a test file
 * identically.
 */
export class World {
  bodies: Body[] = [];
  forces: Force[] = [];
  constraints: Constraint[] = [];
  bounds: Bounds | null;
  collisionsEnabled = true;
  constraintIterations: number;
  integrator: Integrator;
  spatialIndex: SpatialIndex | null;
  private spatialIndexEnabled: boolean;

  diagnostics: WorldDiagnostics = {
    bodyCount: 0,
    constraintCount: 0,
    fieldCount: 0,
    pairChecks: 0,
    neighborQueries: 0,
    stepTimeMs: 0,
    stepsThisFrame: 0,
  };

  constructor(options: WorldOptions = {}) {
    this.bounds = options.bounds ?? null;
    this.spatialIndexEnabled = options.useSpatialIndex ?? true;
    this.spatialIndex = this.spatialIndexEnabled ? new UniformSpatialHash(options.cellSize ?? 64) : null;
    this.constraintIterations = options.constraintIterations ?? 4;
    this.integrator = options.integrator ?? new SemiImplicitEulerIntegrator();
  }

  addBody(body: Body): Body {
    this.bodies.push(body);
    return body;
  }

  removeBody(id: number): void {
    this.bodies = this.bodies.filter((b) => b.id !== id);
    this.constraints = this.constraints.filter((c) => c.bodyA.id !== id && c.bodyB.id !== id);
  }

  addForce(force: Force): Force {
    this.forces.push(force);
    return force;
  }

  removeForce(id: string): void {
    this.forces = this.forces.filter((f) => f.id !== id);
  }

  addConstraint(constraint: Constraint): Constraint {
    this.constraints.push(constraint);
    return constraint;
  }

  removeConstraint(id: string): void {
    this.constraints = this.constraints.filter((c) => c.id !== id);
  }

  setSpatialIndexEnabled(enabled: boolean): void {
    this.spatialIndexEnabled = enabled;
    this.spatialIndex = enabled ? this.spatialIndex ?? new UniformSpatialHash(64) : null;
  }

  clear(): void {
    this.bodies = [];
    this.forces = [];
    this.constraints = [];
  }

  /** Advance the simulation exactly one fixed step. Pure function of current state — no wall-clock reads inside. */
  step(dt: number): void {
    const t0 = performance.now();
    this.diagnostics.pairChecks = 0;
    this.diagnostics.neighborQueries = 0;

    if (this.spatialIndex) {
      this.spatialIndex.rebuild(this.bodies);
    }

    for (const force of this.forces) {
      if (force.enabled) force.apply(this, dt);
    }

    for (const body of this.bodies) {
      this.integrator.step(body, dt);
      // NaN/instability guard: if a body's state has gone non-finite
      // (can happen if a user cranks a parameter to an extreme value),
      // freeze it rather than letting NaN propagate through every
      // subsequent pairwise interaction in the world.
      if (!body.position.isFinite() || !body.velocity.isFinite()) {
        body.velocity.set(0, 0);
        if (this.bounds) {
          body.position.x = Math.min(Math.max(body.position.x, this.bounds.minX), this.bounds.maxX);
          body.position.y = Math.min(Math.max(body.position.y, this.bounds.minY), this.bounds.maxY);
        } else {
          body.position.set(0, 0);
        }
      }
    }

    for (let i = 0; i < this.constraintIterations; i++) {
      for (const constraint of this.constraints) {
        if (constraint.enabled) constraint.solve();
      }
    }

    runCollisionPass(this);

    this.diagnostics.bodyCount = this.bodies.length;
    this.diagnostics.constraintCount = this.constraints.length;
    this.diagnostics.fieldCount = this.forces.filter((f) => f.kind === "point-field").length;
    this.diagnostics.stepTimeMs = performance.now() - t0;
  }
}
