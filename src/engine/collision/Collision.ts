import { Body } from "../core/Body";
import type { World } from "../core/World";

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Resolves a circle-circle overlap: positional correction to remove the
 * overlap (so bodies don't sink into each other under sustained force),
 * plus an impulse along the collision normal using the pair's combined
 * restitution and friction. This is a velocity-impulse resolver, not a
 * teleport — energy is removed/preserved according to material
 * properties, not just snapped.
 */
export function resolveCircleCollision(a: Body, b: Body): boolean {
  if (a.fixed && b.fixed) return false;

  const dx = b.position.x - a.position.x;
  const dy = b.position.y - a.position.y;
  const distSq = dx * dx + dy * dy;
  const minDist = a.radius + b.radius;

  if (distSq >= minDist * minDist || distSq < 1e-12) return false;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;

  const totalInvMass = a.invMass + b.invMass;
  if (totalInvMass <= 0) return false;

  // Positional correction, distributed by inverse mass so heavier bodies move less.
  const correctionX = (nx * overlap) / totalInvMass;
  const correctionY = (ny * overlap) / totalInvMass;
  a.position.x -= correctionX * a.invMass;
  a.position.y -= correctionY * a.invMass;
  b.position.x += correctionX * b.invMass;
  b.position.y += correctionY * b.invMass;

  // Relative velocity along the normal.
  const rvx = b.velocity.x - a.velocity.x;
  const rvy = b.velocity.y - a.velocity.y;
  const velAlongNormal = rvx * nx + rvy * ny;
  if (velAlongNormal > 0) return true; // already separating

  const restitution = Math.min(a.restitution, b.restitution);
  let impulseMag = -(1 + restitution) * velAlongNormal;
  impulseMag /= totalInvMass;

  const impulseX = impulseMag * nx;
  const impulseY = impulseMag * ny;
  a.velocity.x -= impulseX * a.invMass;
  a.velocity.y -= impulseY * a.invMass;
  b.velocity.x += impulseX * b.invMass;
  b.velocity.y += impulseY * b.invMass;

  // Tangential (friction) impulse.
  const tx = -ny;
  const ty = nx;
  const relTangent = rvx * tx + rvy * ty;
  const friction = Math.sqrt(a.friction * b.friction);
  let frictionImpulse = -relTangent * friction;
  frictionImpulse /= totalInvMass;

  a.velocity.x -= frictionImpulse * tx * a.invMass;
  a.velocity.y -= frictionImpulse * ty * a.invMass;
  b.velocity.x += frictionImpulse * tx * b.invMass;
  b.velocity.y += frictionImpulse * ty * b.invMass;

  return true;
}

/** Reflects a body off an axis-aligned world boundary, applying restitution. */
export function resolveBoundaryCollision(body: Body, bounds: Bounds): void {
  if (body.fixed) return;
  const r = body.radius;

  if (body.position.x - r < bounds.minX) {
    body.position.x = bounds.minX + r;
    body.velocity.x = Math.abs(body.velocity.x) * body.restitution;
  } else if (body.position.x + r > bounds.maxX) {
    body.position.x = bounds.maxX - r;
    body.velocity.x = -Math.abs(body.velocity.x) * body.restitution;
  }

  if (body.position.y - r < bounds.minY) {
    body.position.y = bounds.minY + r;
    body.velocity.y = Math.abs(body.velocity.y) * body.restitution;
  } else if (body.position.y + r > bounds.maxY) {
    body.position.y = bounds.maxY - r;
    body.velocity.y = -Math.abs(body.velocity.y) * body.restitution;
  }
}

/**
 * Broadphase + narrowphase collision pass for the whole world. Uses the
 * spatial index when available so collision cost scales with local
 * density rather than n^2.
 */
export function runCollisionPass(world: World): void {
  const { bodies, spatialIndex } = world;
  if (!world.collisionsEnabled) return;

  if (spatialIndex) {
    const seen = new Set<number>();
    for (const body of bodies) {
      const candidates = spatialIndex.query(body.position, body.radius * 4);
      world.diagnostics.neighborQueries++;
      for (const other of candidates) {
        if (other.id === body.id) continue;
        const pairKey = body.id < other.id ? body.id * 1_000_000 + other.id : other.id * 1_000_000 + body.id;
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        world.diagnostics.pairChecks++;
        resolveCircleCollision(body, other);
      }
    }
  } else {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        world.diagnostics.pairChecks++;
        resolveCircleCollision(bodies[i], bodies[j]);
      }
    }
  }

  if (world.bounds) {
    for (const body of bodies) {
      resolveBoundaryCollision(body, world.bounds);
    }
  }
}
