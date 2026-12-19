# FIELD

> a chaotic little physics playground where the equations are real, the numbers are honest, and the vibes are extremely unserious

FIELD is a browser-based simulation sandbox for emergent systems: gravity, chaos, flocking, and a free-form lab where you can poke the system until it starts doing weird stuff. It is built like a real engine, not a pile of one-off `requestAnimationFrame` hacks.

Think: physics demo energy, but with actual math, diagnostics, and a tiny bit of chaos wizardry.

## Why this exists

Most browser physics projects are basically:
- click a preset
- watch a loop do magic
- pretend the numbers are "science"

FIELD is different.

It has a reusable simulation core (`World`, `Body`, `Force`, `Constraint`, `Integrator`, `SpatialIndex`) that powers all the experiments. Gravity, the double pendulum, and flocking all share the same underlying logic instead of each inventing their own weird little universe.

And unlike the "look at this cool particle effect" crowd, FIELD is built to be explainable:
- metrics come from the actual simulation
- behaviors are based on real equations
- the engine is independent from React/DOM
- the diagnostics panel shows what the system is really doing

## The vibe

This project is for people who think:
- "I want to watch a pendulum become a tiny chaotic poet"
- "I want to see boids bicker like a groupchat"
- "I want to tweak fields and watch trajectories turn into abstract art"
- "I want this to be scientific without being boring as hell"

It is equal parts simulation engine, toy lab, and spicy visualizer.

## Experiments

### Gravity
A classic n-body system with Newtonian attraction, broadphase optimization, and enough tuning space to make your orbital drama feel cinematic.

### Double Pendulum
This one is chaos in motion: two linked masses, nonlinear equations, and a bunch of "why is this so unstable" energy. It is implemented with the real system equations and RK4 integration.

### Emergence (Boids)
Flocking behavior with separation, alignment, cohesion, and predator/target dynamics. The boids are not just moving dots; they are acting like a mini ecosystem with social rules.

### Free Lab
Your sandbox. Drop bodies, create forces, turn weird inputs into motion, and see a physical system start behaving like an actual dynamic thing instead of a static demo.

## Architecture, but not in cringe academic mode

```text
src/
  engine/
    core/         Vector2, Body, Force, Integrator, SimulationClock, World, RK4
    spatial/      UniformSpatialHash (broadphase)
    collision/    circle-circle & circle-boundary detection + response
    constraints/  DistanceConstraint (rod / spring modes)
  experiments/   gravity.ts, pendulum.ts, emergence.ts
  render/        CanvasRenderer
  state/         zustand store for app/UI state
  ui/            screens + panels + controls
  persistence/   save/load, import/export, deterministic recording
  tests/         vitest checks for correctness and behavior
```

The engine is intentionally not React-bound. `World.step(dt)` is a pure simulation step and can be tested outside the app layer. That is a nice little flex and also makes a worker-based version possible later without a rewrite.

## What makes it cool

- deterministic fixed timestep
- spatial hashing for faster local queries
- impulse-based collision handling
- iterative constraint solving
- real diagnostics instead of fake-looking FPS numbers
- seeded random behavior for reproducible systems
- shareable configs and recording flow

This is one of those projects where the "engineering decisions" are visible in the motion itself. The simulation is not just pretty — it is built to be understandable.

## Local run

```bash
npm install
npm run dev
```

Then open:

```text
http://localhost:5173
```

Production build:

```bash
npm run build
```

Tests:

```bash
npm run test
```

## Testing situation

The repo includes unit tests for:
- vector math
- spatial hash behavior
- integrators
- collision resolution
- constraint logic
- pendulum dynamics
- benchmark comparisons against naive approaches

So this is not one of those "looks cool but only works on my laptop" repos.

## The honest side

This project is not trying to be a full-blown scientific platform or a simulation engine empire. It is a highly opinionated, very fun little lab for exploring physical systems and emergent behavior.

It is already doing the good part:
- real math
- real logic
- real diagnostics
- real chaos

And yes, it is absolutely a good conversation starter at a hack night.

## License

MIT — see `LICENSE`.

---

Built with TypeScript, Vite, React, and a suspicious amount of interest in how systems get weird.

If you want the chaos to feel more "cybernetic art museum" or more "serious scientific sandbox," I can tune the README to either direction.

## What I learned

**Keep the engine separate from the screen.** The simulation core (`World`, `Body`, `Force`, `Integrator`) knows nothing about React or the page, so every experiment shares it. I also learned why the double pendulum uses RK4 integration: simple step-by-step updates drift and gain fake energy, RK4 stays accurate much longer.

More on [View Source](https://abhiramiramadas.github.io/view-source/projects/field.html), where I explain the tech behind my projects in plain words.
