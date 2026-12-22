# Harbor Works: container terminal, freight contracts and adaptive resolution

Status: implemented on branch `harbor-works` — 2026-12-22. Build text bumped
to **Build 1.0.2**. Verification numbers are recorded in
[testing](../../guide/testing.md) and [city](../../guide/city.md#performance)
once the full suite has run.

## Why

The character-anatomy wave (Build 1.0.1) finished the people; the south beach
was still empty sand and the free-roam economy had no job that used the
harbor itself. The player asked for the project to continue deeply, with 3D
models if needed, while the game stays light in the browser. Harbor Works is
that wave: a new district, a new repeatable job chain that drives across the
whole map, and a resolution scaler that protects frame time on weaker GPUs.

## Scope

1. **The terminal** (`game/src/world/harbor.js`) — a fenced 78 × 42 m
   concrete yard on the south beach (`x -226..-148`, `z 196..238`, pad height
   0.06): 30+ stacked freight containers in three rows, two gantry cranes
   whose trolleys slide a hanging container along the bridge, a warehouse
   office with a canvas-drawn sign, three forklifts (one driving a painted
   yard loop), barrels, crates, bollards, yard lights on the shared glow
   field, and an anchored cargo ship with deck freight and lit windows in the
   water west of the yard. The east gate opens onto the road; the fence,
   stacks, crane legs and shed are real colliders.
2. **Freight contracts** (`game/src/harbor-jobs.js` pure math,
   `game/src/activities.js` state machine) — drive any vehicle into the
   dispatch ring to load one of four rotating contracts (Foundry Gate, Motor
   Row Bay, Solano Mall Lot, Solano Fuel), deliver inside the clock for the
   base pay plus a capped speed bonus and a clean-run bonus. The challenge
   card, a destination beacon, toasts and the reward card reuse the existing
   free-roam surfaces. Completed count, best time and rotation persist in the
   save (`harborDone`, `harborBest`, `harborCycle`).
3. **Adaptive resolution** (`game/src/adaptive-quality.js` pure policy) —
   during live play only, sustained frame times past 22 ms step the pixel
   ratio down through 0.85 / 0.7 / 0.55 of the quality preset's ceiling, and
   fast frames step it back up, with hysteresis and a cooldown so it never
   oscillates. Frozen `?shot=` pages never sample, so captures and draw-call
   budgets stay deterministic.
4. **Surfaces** — `?shot=harbor` staging, a labelled Harbor Works footprint on
   the minimap, `__neon.harbor` / `__neon.performance` readouts, district and
   street names for the yard.

## Performance contract

- No new dependencies, textures or build step. Container, forklift and ship
  geometry is procedural boxes/cylinders with vertex colours.
- The static yard is **one merged mesh**; each crane trolley and the yard
  forklift is one merged mesh; the ship is two; the sign is one. Eight draw
  calls for the district, frustum-culled away from the city shots, so the
  existing ceilings (430 chase/blockade, 260 mall, 380 title, 290 station)
  are untouched and the harbor shot gets the same 430 ceiling.
- No world RNG is consumed (fixed colour/stack tables), so the seeded city,
  crowd specs and every existing E2E expectation build exactly as before.
- The pure contract math and the adaptive policy are unit-tested in Node
  (`test/harbor.test.mjs`); the district, the contract flow, save persistence
  and the draw budget are E2E tests 42–44
  (`tools/e2e/groups/13-harbor-works.mjs`).

## Non-goals

- No push or deploy in this wave; the branch is delivered to the working
  folder for review first.
- No new vehicle class, no trailer physics, no NPC dock workers: the freight
  loop rides the existing vehicle, police and mission systems, and a story
  mission starting mid-contract fails the contract quietly.
