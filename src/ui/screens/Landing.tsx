import { useEffect, useRef } from "react";
import { World } from "../../engine/core/World";
import { Body } from "../../engine/core/Body";
import { NBodyGravityForce } from "../../engine/core/Force";
import { Vector2 } from "../../engine/core/Vector2";
import { CanvasRenderer } from "../../render/CanvasRenderer";
import { mulberry32 } from "../../experiments/emergence";
import { useAppStore } from "../../state/store";
import type { ExperimentId } from "../../state/store";

const EXPERIMENTS: { id: ExperimentId; name: string; description: string }[] = [
  { id: "gravity", name: "Gravity", description: "N-body gravitation. Spawn masses, watch orbits form and decay." },
  { id: "pendulum", name: "Double Pendulum", description: "Exact chaotic equations of motion, RK4-integrated, with trail history." },
  { id: "emergence", name: "Emergence", description: "Flocking agents — separation, alignment, cohesion, and predator flight." },
  { id: "freelab", name: "Free Lab", description: "Empty world. Place bodies, connect constraints, add fields, build your own system." },
];

export function Landing() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const goToLab = useAppStore((s) => s.goToLab);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new CanvasRenderer(canvas);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => renderer.resize(window.innerWidth, window.innerHeight, dpr);
    resize();
    window.addEventListener("resize", resize);

    const bounds = { minX: 0, minY: 0, maxX: window.innerWidth, maxY: window.innerHeight };
    const world = new World({ bounds, useSpatialIndex: true, cellSize: 96 });
    const gravity = new NBodyGravityForce({ strength: 1800, softening: 20 });
    world.addForce(gravity);

    const rand = mulberry32(7);
    for (let i = 0; i < 90; i++) {
      const mass = 1 + rand() * 6;
      world.addBody(
        new Body({
          position: new Vector2(rand() * bounds.maxX, rand() * bounds.maxY),
          velocity: new Vector2((rand() - 0.5) * 20, (rand() - 0.5) * 20),
          mass,
          radius: 1.5 + Math.cbrt(mass),
          color: "rgba(232,230,223,0.7)",
          restitution: 0.6,
        })
      );
    }

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      world.step(dt);
      renderer.clear();
      renderer.drawBodies(world.bodies);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div className="landing">
      <canvas ref={canvasRef} className="landing-canvas" />
      <div className="landing-scrim" />
      <div className="landing-content">
        <div className="landing-eyebrow">an interactive laboratory for emergent physical systems</div>
        <h1 className="landing-title">FIELD</h1>
        <p className="landing-sub">
          Create forces, bodies, and constraints directly in the browser, then watch what emerges. A real simulation
          engine — spatial indexing, numerical integration, deterministic replay — underneath a quiet, dark canvas.
        </p>
        <button className="landing-cta" onClick={() => goToLab("gravity")}>
          ENTER LAB
        </button>

        <div className="landing-gallery">
          {EXPERIMENTS.map((exp) => (
            <button key={exp.id} className="gallery-card" onClick={() => goToLab(exp.id)}>
              <div className="gallery-name">{exp.name}</div>
              <div className="gallery-desc">{exp.description}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
