# FIELD

**An interactive laboratory for emergent physical systems.**

FIELD is a browser-based physics and artificial-systems sandbox: a reusable
2D simulation engine (vector math, force accumulation, numerical
integration, spatial indexing, collision response, and iterative
constraint solving) driving a small set of experiments — gravitational
n-body systems, a chaotic double pendulum, and Boids-style flocking —
plus a Free Lab mode for building your own system from scratch.

It is built to be *explainable*: every metric on screen comes from the
running simulation, every experiment is implemented on the real
equations of motion (or the real algorithm), and the engine layer has
no dependency on React or the DOM.

---

## Concept

Most "physics demo" projects are a dropdown over a pile of one-off
`requestAnimationFrame` loops, each with its own bespoke math. FIELD
instead has one engine (`World`, `Body`, `Force`, `Constraint`,
`Integrator`, `SpatialIndex`) that every experiment is built on top of.
Gravity, Free Lab, and the diagnostics tooling all share the exact same
broadphase and integrator code; only Emergence (Boids) and the Double
Pendulum sit outside `World`, because their governing equations
(steering behaviors, and Lagrangian generalized coordinates,
respectively) don't naturally fit the point-mass force-accumulation
model — and forcing them to would have obscured the actual physics
being demonstrated.

## Architecture

```
src/
  engine/
    core/         Vector2, Body, Force, Integrator, SimulationClock, World, RK4
    spatial/       UniformSpatialHash (broadphase)
    collision/     circle-circle & circle-boundary detection + response
    constraints/   DistanceConstraint (rod / spring modes)
  experiments/     gravity.ts, pendulum.ts, emergence.ts — per-experiment setup & state
  render/          CanvasRenderer — the only file that touches a <canvas>
  state/           zustand store — UI-level state only (screen, selected experiment, diagnostics snapshot)
  ui/
    screens/       Landing, Lab
    components/    TopBar, DiagnosticsPanel
  persistence/     localStorage save/load, JSON import/export, URL share encoding, deterministic recorder/player
tests/             vitest unit tests + the spatial-index-vs-naive benchmark
```

The engine has zero React imports. `World.step(dt)` is a pure function
of the world's own state — it can run in a test file, and the
architecture is intentionally worker-ready (nothing in `engine/` or
`experiments/` touches `window`, `document`, or React state) even
though the current build still runs the step loop on the main thread —
see **Roadmap**.

## The simulation core

- **Vector2** — mutable 2D vector math. Mutable-by-default is a
  deliberate performance choice: at hundreds of bodies with a fixed
  120 Hz step, allocating a fresh vector per operation is enough
  garbage-collector pressure to visibly stutter frame time.
- **Body** — a plain data container (position, velocity, mass, radius,
  restitution, friction). Bodies don't know about forces or collisions;
  behavior is applied *to* them by the World, which keeps the physics
  rules composable instead of baked into a class hierarchy.
- **Integrator** — swappable numerical scheme. The default is
  **semi-implicit (symplectic) Euler**: velocity is updated from
  acceleration first, then position from the *new* velocity. It's only
  first-order accurate, but it doesn't gain energy every step the way
  explicit Euler does, which is why orbits in the Gravity experiment
  stay bounded instead of spiraling outward. A **Velocity Verlet**
  integrator is also implemented (`Integrator.ts`) as the extensibility
  example the architecture calls for, though it isn't wired into an
  experiment yet.
- **SimulationClock** — a fixed-timestep accumulator. The simulation
  always advances in fixed `1/120s` increments regardless of the
  browser's actual frame rate, which is what makes the simulation
  deterministic (a recorded run replays identically) and keeps
  the double pendulum's chaos a property of the equations, not of
  frame-rate jitter. Clamped so a backgrounded tab resuming with a huge
  wall-clock delta doesn't try to catch up with hundreds of steps at
  once.

## Spatial indexing

`UniformSpatialHash` buckets bodies into a grid keyed by integer cell
coordinate, rebuilt once per step in O(n). A neighbor query then only
visits the handful of cells overlapping the query radius instead of
every other body in the world — turning local-neighborhood queries
(gravity's interaction radius, collision broadphase, boid perception)
from O(n) into roughly O(k), where k is local density.

A uniform grid was chosen over a quadtree because the body populations
here are roughly homogeneous in density rather than clustered at wildly
different scales; a grid needs no rebalancing and its cell size can be
tuned directly to the interaction radius in play.

`tests/spatialBenchmark.test.ts` demonstrates this honestly: it asserts
the *number of pairwise checks performed*, not a wall-clock speed claim
(too noisy across machines to be a reliable test) — naive search always
performs exactly `n(n-1)/2` checks; the indexed pass, with 800 bodies
spread sparsely relative to the query radius, performs under a quarter
of that. The Diagnostics panel's "Broadphase" toggle exposes the same
switch live: `NBodyGravityForce.useBroadphase = false` reverts to the
naive O(n²) pass so the cost difference is visible, not just asserted
in a test.

## Collision

Circle-circle collisions are resolved with a positional correction
(distributed by inverse mass, so heavier bodies move less) to remove
overlap, followed by a velocity impulse along the collision normal
using the pair's combined restitution, plus a tangential impulse for
friction. This is an impulse resolver, not a teleport-into-place hack —
energy is added or removed according to material properties.
Circle-boundary collisions reflect velocity off the axis-aligned world
edges with the body's own restitution.

## Constraints

`DistanceConstraint` connects two bodies at a target distance in one of
two modes:

- **rod** — an iterative positional solver (Gauss–Seidel style
  relaxation, 4 iterations/step by default). Each pass nudges both
  bodies a fraction of the distance error, distributed by inverse mass,
  which converges close to the exact rest length over a few iterations
  without ever snapping a body into place in one frame.
- **spring** — a proportional (Hooke's law) restoring force plus
  velocity damping, applied as a force and integrated normally. Visibly
  softer and oscillatory, by design — it's meant to make the rod/spring
  distinction legible, not just a parameter tweak.

## Forces

- **NBodyGravityForce** — pairwise Newtonian gravitation
  (`F = G·m1·m2/d²`) between every enabled body, with a softening term
  to prevent the classic near-singularity blowup as separation
  approaches zero, and a hard force cap as a second safeguard.
- **UniformForce** — constant directional acceleration (wind / uniform
  gravity).
- **PointField** — the interactive pointer-driven field: attractor,
  repulsor, vortex (tangential push, producing rotation), or wind,
  with adjustable strength, radius, and a falloff exponent so the
  effect has a soft edge rather than a hard-cutoff circle. Multiple
  fields can coexist.

## The Double Pendulum

Implemented on the actual nonlinear Lagrangian equations of motion for
two point masses on rigid, massless rods (the standard textbook
derivation), integrated with a generic **RK4** solver
(`engine/core/RK4.ts`) rather than the point-mass force model — RK4's
fourth-order accuracy is what keeps a chaotic system's trajectory
faithful to the real equations instead of drifting from first-order
integration error within a few seconds. `tests/pendulum.test.ts`
checks energy conservation (bounded drift relative to the system's
characteristic energy scale, since raw relative drift is meaningless
near energy-neutral starting angles) and confirms two runs from
identical initial conditions produce bit-identical trajectories.

## Emergence (Boids)

Separation, alignment, and cohesion steering behaviors, plus target
seeking and predator-avoidance (the pointer, in field mode, acts as
either a seek target or a predator depending on field type). Neighbor
queries reuse the same `UniformSpatialHash` the physics engine uses
(via a lightweight `Body` proxy), rather than a second bespoke
broadphase — one algorithm, two experiments. Multiple species are
supported via a per-boid `species` tag; alignment and cohesion only
consider same-species neighbors, so distinct flocks visibly separate.

## Diagnostics

The Diagnostics panel is fed exclusively from `World.diagnostics` /
`BoidsSystem.diagnostics`, populated inside `step()` itself — body
count, constraint count, field count, pair-checks and neighbor-queries
performed *this step*, and step time measured with `performance.now()`
around the actual `step()` call. Nothing in the panel is a placeholder
or a synthetic "pretend FPS."

## Determinism, recording & sharing

Boid spawn positions use a seeded PRNG (`mulberry32`) rather than
`Math.random`, so a given seed reproduces the same initial flock. The
fixed-timestep clock means a given sequence of steps and input events
always produces the same result. `persistence/recording.ts` implements
a `Recorder`/`Player` pair that logs the initial configuration plus a
timestamped event log (pointer field moved, body spawned, parameter
changed) keyed by simulation step — not a per-frame video capture,
which would be both wasteful and non-analyzable. `persistence/storage.ts`
adds named local saves (localStorage), JSON import/export, and a
base64 URL-encoding of an experiment's config for the "share a link"
flow.

## Rendering

A plain Canvas2D renderer (`render/CanvasRenderer.ts`) — deliberately
the *only* file in the project that touches a `<canvas>` element, so
the simulation itself stays headless. WebGL/WebGPU were evaluated for
the initial build and intentionally deferred (see Roadmap): at the
current experiment scale (tens to low hundreds of bodies), Canvas2D
is not the bottleneck, and introducing a second rendering backend
before the engine's worker-offload story existed would have added
real fragility for no visible benefit yet.

## Known limitations & honest scope

This is a working core, not the finished feature list from the
original brief. Explicitly **not yet built**:

- Web Worker offload for the simulation step (the architecture avoids
  DOM/React dependencies in `engine/`/`experiments/` specifically so
  this can be added without a rewrite, but the step loop currently
  runs on the main thread via `requestAnimationFrame`)
- WebGL / WebGPU renderer backend
- A `QuadTree` as an alternative `SpatialIndex` implementation
- A full contextual Inspector panel for editing a selected body/field's
  properties in Free Lab (bodies can currently be placed and are
  simulated with default properties; per-object property editing is
  not wired into the UI yet)
- Wiring the Recorder/Player classes into the Lab UI (Record/Replay
  buttons) — the classes exist and are unit-tested at the module level,
  but the UI toggle isn't connected yet
- Dynamic performance scaling (auto-reducing body count / step
  frequency on slower devices)

## Running locally

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build to dist/
npm run test      # vitest — 27 tests across the engine layer
```

## Testing

`tests/` covers `Vector2` (including NaN-safety of `normalize()` on a
zero vector), the spatial hash (correctness against a naive filtered
search, not just existence), the integrator (energy boundedness under
a spring force, fixed-body immobility, force-clearing), collision
resolution (separation, restitution, fixed-body handling), the
distance constraint in both modes, the pendulum (energy conservation
and determinism), and the spatial-index-vs-naive benchmark described
above.

## What I learned

Writing the double pendulum's equations of motion directly (rather
than approximating it as two chained spring constraints, which was the
first instinct) turned out to matter for more than academic
correctness — a spring-constraint approximation converges to *a*
stable double-pendulum-*like* motion, but the actual
sensitive-dependence-on-initial-conditions chaos the experiment exists
to show only comes out of the real nonlinear coupled ODEs. It was also
the place a real bug surfaced during testing: an early version of the
energy-conservation test asserted *relative* energy drift, which blew
up to a meaningless number near an initial angle pair where total
energy happens to be ~0 — not because the physics was wrong, but
because dividing by ~0 is never a good test metric. Normalizing drift
against the system's characteristic energy scale instead was the fix,
and it's a good reminder that a failing test is sometimes a bug in the
test's assumptions, not the code under test.

The spatial hash vs. quadtree decision was the other real tradeoff: a
quadtree adapts better to highly non-uniform density, but costs
rebalancing and pointer-chasing that a flat hash map doesn't pay. For
this project's actual body distributions (particles spread across a
bounded canvas, not clustered at wildly different scales), the grid
was the right call — but it's the kind of decision that's specific to
the data, not a universal "grids are better" or "trees are better."

## Roadmap

1. Wire the Recorder/Player into the Lab UI (Record / Replay buttons,
   scrubber).
2. Move `World.step()` into a Web Worker, transferring body state via
   a typed-array view so the main thread stays free for input handling
   and rendering even at thousands of bodies.
3. Add a `QuadTree` implementation of the `SpatialIndex` interface and
   an in-app toggle to compare it against the uniform hash directly.
4. A `Renderer` interface with a WebGL (and eventually WebGPU) backend
   for the highest-body-count experiments, keeping Canvas2D as the
   default/fallback.
5. Full contextual Inspector: click a body or field in Free Lab to
   edit its mass, restitution, friction, or field parameters live.
6. Dynamic performance scaling: detect sustained frame time above
   budget and reduce body count or step frequency automatically,
   surfaced in the Diagnostics panel as a "performance mode" state.

## Technical decisions worth defending in an interview

- **Semi-implicit Euler over explicit Euler**: symplectic behavior for
  oscillatory systems (orbits, springs) at first-order cost — explicit
  Euler visibly gains energy and spirals outward on the same gravity
  setup.
- **RK4 for the pendulum specifically**: the pendulum is the one
  system where the *shape* of the trajectory (not just boundedness) is
  the point; fourth-order accuracy keeps that shape faithful.
- **Uniform grid over quadtree** for this project's density profile —
  see "What I learned" above.
- **Impulse-based collision resolution over positional-only** so
  restitution and friction are actual material properties, not visual
  suggestions.
- **Iterative (Gauss-Seidel) constraint relaxation over a direct
  solve**: a few cheap iterations per step converge acceptably for
  single constraints and small chains, and generalizes to larger
  constraint graphs without a linear-system solve.
- **Fixed-timestep accumulator over frame-delta integration**: the
  entire determinism/recording/replay story depends on this.

## License

MIT — see `LICENSE`.
