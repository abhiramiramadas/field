import { Vector2 } from "../engine/core/Vector2";
import { UniformSpatialHash } from "../engine/spatial/SpatialHash";
import { Body } from "../engine/core/Body";

export interface BoidsParams {
  separationWeight: number;
  alignmentWeight: number;
  cohesionWeight: number;
  seekWeight: number;
  fleeWeight: number;
  perceptionRadius: number;
  separationRadius: number;
  maxSpeed: number;
  maxForce: number;
  boundaryMargin: number;
  boundaryForce: number;
}

export const DEFAULT_BOIDS_PARAMS: BoidsParams = {
  separationWeight: 1.6,
  alignmentWeight: 1.0,
  cohesionWeight: 0.9,
  seekWeight: 0.6,
  fleeWeight: 2.2,
  perceptionRadius: 70,
  separationRadius: 26,
  maxSpeed: 220,
  maxForce: 420,
  boundaryMargin: 60,
  boundaryForce: 600,
};

export interface Boid {
  id: number;
  position: Vector2;
  velocity: Vector2;
  species: number;
  color: string;
}

export interface BoidsWorldOptions {
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  seekTarget?: Vector2 | null;
  predator?: Vector2 | null;
}

/**
 * A small deterministic PRNG (mulberry32) so boid spawn positions are
 * reproducible from a seed — required for the recording/replay system
 * to actually reproduce a run rather than reseeding from Math.random.
 */
export function mulberry32(seed: number): () => number {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SPECIES_COLORS = ["#8fd3c7", "#e8b4bc", "#c9b8ff", "#f4d58d"];

export function spawnBoids(count: number, bounds: BoidsWorldOptions["bounds"], speciesCount: number, seed = 1): Boid[] {
  const rand = mulberry32(seed);
  const boids: Boid[] = [];
  for (let i = 0; i < count; i++) {
    const species = i % speciesCount;
    boids.push({
      id: i,
      position: new Vector2(bounds.minX + rand() * (bounds.maxX - bounds.minX), bounds.minY + rand() * (bounds.maxY - bounds.minY)),
      velocity: Vector2.fromAngle(rand() * Math.PI * 2, 40 + rand() * 60),
      species,
      color: SPECIES_COLORS[species % SPECIES_COLORS.length],
    });
  }
  return boids;
}

/**
 * Advances the flock one fixed step. Uses a UniformSpatialHash rebuilt
 * from a synthetic Body view of the boids so neighbor queries reuse the
 * exact same broadphase structure the physics experiments use, instead
 * of a second bespoke implementation.
 */
export class BoidsSystem {
  boids: Boid[];
  params: BoidsParams;
  bounds: BoidsWorldOptions["bounds"];
  seekTarget: Vector2 | null = null;
  predator: Vector2 | null = null;
  private index = new UniformSpatialHash(80);
  diagnostics = { neighborQueries: 0, pairChecks: 0, stepTimeMs: 0 };

  constructor(boids: Boid[], params: BoidsParams, bounds: BoidsWorldOptions["bounds"]) {
    this.boids = boids;
    this.params = params;
    this.bounds = bounds;
  }

  step(dt: number): void {
    const t0 = performance.now();
    this.diagnostics.neighborQueries = 0;
    this.diagnostics.pairChecks = 0;

    // Reuse Body as a lightweight positional proxy so the spatial hash
    // implementation is shared with the physics engine rather than duplicated.
    const proxies = this.boids.map((b) => {
      const body = new Body({ position: b.position, radius: 1 });
      (body as any).__boidId = b.id;
      return body;
    });
    this.index.rebuild(proxies);
    const proxyById = new Map(proxies.map((p) => [(p as any).__boidId as number, p]));

    const p = this.params;

    for (const boid of this.boids) {
      const proxy = proxyById.get(boid.id)!;
      const neighbors = this.index.query(boid.position, p.perceptionRadius).filter((n) => (n as any).__boidId !== boid.id);
      this.diagnostics.neighborQueries++;
      this.diagnostics.pairChecks += neighbors.length;

      const separation = new Vector2();
      const alignment = new Vector2();
      const cohesion = new Vector2();
      let alignCount = 0;
      let cohesionCount = 0;

      for (const n of neighbors) {
        const other = this.boids.find((b) => b.id === (n as any).__boidId)!;
        const dist = boid.position.distanceTo(other.position);

        if (dist < p.separationRadius && dist > 1e-6) {
          const push = Vector2.sub(boid.position, other.position).normalize().scale(1 / dist);
          separation.add(push);
        }
        if (other.species === boid.species) {
          alignment.add(other.velocity);
          alignCount++;
          cohesion.add(other.position);
          cohesionCount++;
        }
      }

      const steer = new Vector2();

      if (alignCount > 0) {
        alignment.scale(1 / alignCount).normalize().scale(p.maxSpeed);
        steer.addScaled(Vector2.sub(alignment, boid.velocity).clampLength(p.maxForce), p.alignmentWeight);
      }
      if (cohesionCount > 0) {
        cohesion.scale(1 / cohesionCount);
        const desired = Vector2.sub(cohesion, boid.position).normalize().scale(p.maxSpeed);
        steer.addScaled(Vector2.sub(desired, boid.velocity).clampLength(p.maxForce), p.cohesionWeight);
      }
      if (separation.lengthSq() > 0) {
        separation.normalize().scale(p.maxSpeed);
        steer.addScaled(Vector2.sub(separation, boid.velocity).clampLength(p.maxForce), p.separationWeight);
      }
      if (this.seekTarget) {
        const desired = Vector2.sub(this.seekTarget, boid.position).normalize().scale(p.maxSpeed);
        steer.addScaled(Vector2.sub(desired, boid.velocity).clampLength(p.maxForce), p.seekWeight);
      }
      if (this.predator) {
        const dist = boid.position.distanceTo(this.predator);
        if (dist < p.perceptionRadius * 1.4 && dist > 1e-6) {
          const flee = Vector2.sub(boid.position, this.predator).normalize().scale(p.maxSpeed);
          steer.addScaled(Vector2.sub(flee, boid.velocity).clampLength(p.maxForce), p.fleeWeight);
        }
      }

      // Soft boundary: steer back inward within `boundaryMargin` of an edge.
      const { minX, minY, maxX, maxY, } = this.bounds;
      if (boid.position.x < minX + p.boundaryMargin) steer.x += p.boundaryForce;
      if (boid.position.x > maxX - p.boundaryMargin) steer.x -= p.boundaryForce;
      if (boid.position.y < minY + p.boundaryMargin) steer.y += p.boundaryForce;
      if (boid.position.y > maxY - p.boundaryMargin) steer.y -= p.boundaryForce;

      boid.velocity.addScaled(steer, dt);
      boid.velocity.clampLength(p.maxSpeed);
      proxy.position.copy(boid.position);
    }

    for (const boid of this.boids) {
      boid.position.addScaled(boid.velocity, dt);
    }

    this.diagnostics.stepTimeMs = performance.now() - t0;
  }
}
