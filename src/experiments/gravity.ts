import { World } from "../engine/core/World";
import { Body } from "../engine/core/Body";
import { NBodyGravityForce } from "../engine/core/Force";
import { Vector2 } from "../engine/core/Vector2";
import { mulberry32 } from "./emergence";

const PALETTE = ["#e8b4bc", "#8fd3c7", "#f4d58d", "#c9b8ff", "#f2a65a"];

export interface GravitySeedOptions {
  bodyCount: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  seed?: number;
  centralMass?: boolean;
}

export function createGravityWorld(gravityForce: NBodyGravityForce, opts: GravitySeedOptions): World {
  const world = new World({ bounds: opts.bounds, useSpatialIndex: true, cellSize: 96 });
  world.addForce(gravityForce);
  seedGravityBodies(world, opts);
  return world;
}

export function seedGravityBodies(world: World, opts: GravitySeedOptions): void {
  world.clear();
  world.addForce(world.forces[0]); // no-op guard, forces are re-added by caller if cleared externally
  const rand = mulberry32(opts.seed ?? 42);
  const cx = (opts.bounds.minX + opts.bounds.maxX) / 2;
  const cy = (opts.bounds.minY + opts.bounds.maxY) / 2;

  if (opts.centralMass) {
    world.addBody(
      new Body({
        position: new Vector2(cx, cy),
        mass: 400,
        radius: 18,
        color: "#f4d58d",
        fixed: false,
        restitution: 0.4,
        label: "core",
      })
    );
  }

  const n = opts.centralMass ? opts.bodyCount - 1 : opts.bodyCount;
  for (let i = 0; i < n; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 60 + rand() * (Math.min(opts.bounds.maxX - opts.bounds.minX, opts.bounds.maxY - opts.bounds.minY) / 2 - 80);
    const pos = new Vector2(cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist);
    const mass = 2 + rand() * 10;

    // Rough circular-orbit velocity estimate around the central mass so
    // bodies start in loose orbits instead of immediately falling in —
    // purely an initial-condition convenience, not a physics shortcut.
    let vx = (rand() - 0.5) * 30;
    let vy = (rand() - 0.5) * 30;
    if (opts.centralMass) {
      const tangent = new Vector2(-Math.sin(angle), Math.cos(angle));
      const speed = Math.sqrt((4000 * 400) / dist) * 0.9;
      vx = tangent.x * speed;
      vy = tangent.y * speed;
    }

    world.addBody(
      new Body({
        position: pos,
        velocity: new Vector2(vx, vy),
        mass,
        radius: 3 + Math.cbrt(mass),
        color: PALETTE[i % PALETTE.length],
        restitution: 0.5,
        friction: 0.01,
      })
    );
  }
}
