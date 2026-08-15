import { useEffect, useRef } from "react";
import { World } from "../../engine/core/World";
import { Body } from "../../engine/core/Body";
import { PointField, NBodyGravityForce } from "../../engine/core/Force";
import type { FieldType } from "../../engine/core/Force";
import { Vector2 } from "../../engine/core/Vector2";
import { SimulationClock } from "../../engine/core/SimulationClock";
import { CanvasRenderer } from "../../render/CanvasRenderer";
import { createGravityWorld, seedGravityBodies } from "../../experiments/gravity";
import { BoidsSystem, spawnBoids, DEFAULT_BOIDS_PARAMS } from "../../experiments/emergence";
import { DoublePendulum, pendulumGeometry } from "../../experiments/pendulum";
import { useAppStore } from "../../state/store";
import { TopBar } from "../components/TopBar";
import { DiagnosticsPanel } from "../components/DiagnosticsPanel";

export function Lab() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasElRef = useRef<HTMLCanvasElement>(null);
  const experiment = useAppStore((s) => s.experiment);
  const paused = useAppStore((s) => s.paused);
  const speed = useAppStore((s) => s.speed);
  const showGrid = useAppStore((s) => s.showGrid);
  const fieldMode = useAppStore((s) => s.fieldMode);
  const setDiagnostics = useAppStore((s) => s.setDiagnostics);
  const togglePaused = useAppStore((s) => s.togglePaused);
  const toggleFieldMode = useAppStore((s) => s.toggleFieldMode);

  // Refs so the render loop always sees current UI state without re-subscribing every frame.
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const showGridRef = useRef(showGrid);
  showGridRef.current = showGrid;
  const fieldModeRef = useRef(fieldMode);
  fieldModeRef.current = fieldMode;

  useEffect(() => {
    const container = canvasRef.current;
    const canvas = canvasElRef.current;
    if (!container || !canvas) return;

    const renderer = new CanvasRenderer(canvas);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => renderer.resize(container.clientWidth, container.clientHeight, dpr);
    resize();

    const bounds = { minX: 0, minY: 0, maxX: container.clientWidth, maxY: container.clientHeight };
    const clock = new SimulationClock({ stepSize: 1 / 120 });

    // --- Per-experiment setup -------------------------------------------------
    let world: World | null = null;
    let gravityForce: NBodyGravityForce | null = null;
    let boids: BoidsSystem | null = null;
    let pendulum: DoublePendulum | null = null;
    let activeField: PointField | null = null;

    if (experiment === "gravity") {
      gravityForce = new NBodyGravityForce({ strength: 4000, softening: 14 });
      world = createGravityWorld(gravityForce, { bodyCount: 60, bounds, seed: 3, centralMass: true });
    } else if (experiment === "freelab") {
      world = new World({ bounds, useSpatialIndex: true, cellSize: 80 });
    } else if (experiment === "emergence") {
      const flock = spawnBoids(180, bounds, 3, 11);
      boids = new BoidsSystem(flock, DEFAULT_BOIDS_PARAMS, bounds);
    } else if (experiment === "pendulum") {
      pendulum = new DoublePendulum(
        { length1: 120, length2: 120, mass1: 12, mass2: 12, gravity: 900, damping: 0 },
        [Math.PI / 2 + 0.3, 0, Math.PI / 2, 0]
      );
    }

    // --- Pointer field interaction (gravity / freelab use World fields) -------
    let dragging = false;
    const fieldTypeCycle: FieldType[] = ["attractor", "repulsor", "vortex", "wind"];
    let fieldTypeIndex = 0;

    const pointerPos = (e: PointerEvent): Vector2 => {
      const rect = canvas.getBoundingClientRect();
      return new Vector2(e.clientX - rect.left, e.clientY - rect.top);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (!fieldModeRef.current || !world) return;
      dragging = true;
      const pos = pointerPos(e);
      activeField = new PointField({ type: fieldTypeCycle[fieldTypeIndex], position: pos, strength: 9000, radius: 200 });
      world.addForce(activeField);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging || !activeField) return;
      const pos = pointerPos(e);
      activeField.position.copy(pos);
      if (experiment === "emergence" && boids) {
        boids.seekTarget = activeField.type === "attractor" ? pos.clone() : null;
        boids.predator = activeField.type === "repulsor" ? pos.clone() : null;
      }
    };
    const onPointerUp = () => {
      if (activeField && world) world.removeForce(activeField.id);
      activeField = null;
      dragging = false;
      if (boids) {
        boids.seekTarget = null;
        boids.predator = null;
      }
    };

    // Also allow field interaction for boids directly (no World forces there).
    const onPointerDownBoids = (e: PointerEvent) => {
      if (!fieldModeRef.current || !boids) return;
      dragging = true;
      const pos = pointerPos(e);
      const type = fieldTypeCycle[fieldTypeIndex];
      boids.seekTarget = type === "repulsor" ? null : pos.clone();
      boids.predator = type === "repulsor" ? pos.clone() : null;
    };

    const onClickFreeLab = (e: MouseEvent) => {
      if (experiment !== "freelab" || fieldModeRef.current || !world) return;
      const rect = canvas.getBoundingClientRect();
      const pos = new Vector2(e.clientX - rect.left, e.clientY - rect.top);
      const palette = ["#8fd3c7", "#e8b4bc", "#f4d58d", "#c9b8ff"];
      world.addBody(
        new Body({ position: pos, mass: 4, radius: 8, color: palette[world.bodies.length % palette.length], restitution: 0.6 })
      );
    };

    canvas.addEventListener("pointerdown", (e) => {
      onPointerDown(e);
      onPointerDownBoids(e);
    });
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("click", onClickFreeLab);
    window.addEventListener("pointerup", onPointerUp);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        togglePaused();
      } else if (e.key.toLowerCase() === "r") {
        if (experiment === "gravity" && world && gravityForce) {
          createGravityWorldReset();
        } else if (experiment === "pendulum" && pendulum) {
          pendulum.reset([Math.PI / 2 + 0.3, 0, Math.PI / 2, 0]);
        } else if (experiment === "emergence" && boids) {
          boids.boids = spawnBoids(boids.boids.length, bounds, 3, 11);
        }
      } else if (e.key.toLowerCase() === "n") {
        stepOnce();
      } else if (e.key.toLowerCase() === "f") {
        toggleFieldMode();
        fieldTypeIndex = (fieldTypeIndex + 1) % fieldTypeCycle.length;
      }
    };
    window.addEventListener("keydown", onKeyDown);

    function createGravityWorldReset() {
      if (!world) return;
      world.clear();
      if (gravityForce) world.addForce(gravityForce);
      seedGravityBodies(world, { bodyCount: 60, bounds, seed: Math.floor(Math.random() * 10000), centralMass: true });
    }

    // --- Loop -------------------------------------------------------------
    let raf = 0;
    let last = performance.now();
    let lastDiagPush = performance.now();

    function stepOnce() {
      if (world) world.step(clock.stepSize);
      if (boids) boids.step(clock.stepSize);
      if (pendulum) pendulum.step(clock.stepSize);
    }

    const loop = (now: number) => {
      const rawDelta = Math.min((now - last) / 1000, 1 / 15);
      last = now;

      const steps = pausedRef.current ? 0 : clock.tick(rawDelta * speedRef.current);
      for (let i = 0; i < steps; i++) {
        if (world) world.step(clock.stepSize);
        if (boids) boids.step(clock.stepSize);
        if (pendulum) pendulum.step(clock.stepSize);
      }

      renderer.clear();

      if (world) {
        if (showGridRef.current && world.spatialIndex) {
          renderer.drawGrid(world.spatialIndex.cellSize, world.spatialIndex.activeCells());
        }
        const fields = world.forces.filter((f): f is PointField => f.kind === "point-field");
        renderer.drawFields(fields);
        renderer.drawBodies(world.bodies);
      }
      if (boids) {
        renderer.drawBoids(boids.boids);
      }
      if (pendulum) {
        const geom = pendulumGeometry(pendulum.state, pendulum.params, { x: 0, y: -100 });
        renderer.drawPendulum(geom.pivot, geom.bob1, geom.bob2, pendulum.trail);
      }

      if (now - lastDiagPush > 200) {
        const frameTimeMs = rawDelta * 1000;
        const fps = frameTimeMs > 0 ? 1000 / frameTimeMs : 0;
        setDiagnostics({
          bodyCount: world?.bodies.length ?? boids?.boids.length ?? 2,
          constraintCount: world?.constraints.length ?? 0,
          fieldCount: world ? world.forces.filter((f) => f.kind === "point-field").length : 0,
          pairChecks: world?.diagnostics.pairChecks ?? boids?.diagnostics.pairChecks ?? 0,
          neighborQueries: world?.diagnostics.neighborQueries ?? boids?.diagnostics.neighborQueries ?? 0,
          stepTimeMs: world?.diagnostics.stepTimeMs ?? boids?.diagnostics.stepTimeMs ?? 0,
          fps,
          frameTimeMs,
          broadphase: true,
        });
        lastDiagPush = now;
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onResize = () => {
      renderer.resize(container.clientWidth, container.clientHeight, dpr);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("click", onClickFreeLab);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [experiment]);

  return (
    <div className="lab">
      <TopBar />
      <div className="lab-canvas-wrap" ref={canvasRef}>
        <canvas ref={canvasElRef} className="lab-canvas" />
      </div>
      <DiagnosticsPanel />
      {experiment === "freelab" && (
        <div className="hint-banner">Click to place a body · hold F then drag for a force field · R to reset</div>
      )}
    </div>
  );
}

