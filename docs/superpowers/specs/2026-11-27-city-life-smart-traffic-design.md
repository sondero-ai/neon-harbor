# City life and smart traffic

Status: implemented, merged and deployed — 2026-12-17. Base `main` at
`bc66fb4` (post-refactor); rollback tag `pre-city-life-smart-traffic`.
Merged to `main` as `7513e40` and published to `gh-pages` as `79814cb`;
live at https://sondero-ai.github.io/neon-harbor/.

Implementation evidence (2026-12-17, same machine and headless harness):
27/27 unit tests (3 fuel, 4 loot, 5 radio, 7 lanes, 8 routing); E2E
517 ok, 0 not ok, `PASS: all checks passed` on the merged main tree (501 at
Task 12 plus 16 checks from the final review fix pass); `MAKEFUN_OUTPUT_DIR=out node
main.ts --check` PASS. Live checks: the published URL serves the new modules,
and the live `?shot=mall-interior` and `?shot=station` render with a clean
console. Draw calls / median 60-frame time: chase 404 /
10.30 ms (ceiling 430; main baseline 400 / 8.0–8.2 ms, within 1.3×),
blockade 407 / 10.30 ms (ceiling 430), mall interior 225 / 12.60 ms
(ceiling 260), title 352 / 11.40 ms (ceiling 380), heist 408 / 7.60 ms,
station 244 / 6.70 ms (ceiling 290). Media: four 1280×720 screenshots
(<= 182.9 KiB each, the mall interior shows the escalator and upper
floor), gallery stills 1280×720, overview GIF 800×450, 36 frames,
4.06 MiB.

## Why

The operator played the live build and reported eight findings. Four are
visual bugs, two are missing street life, one is a mall expansion, and one is
the traffic system itself:

1. NPCs walk to a building and end up standing there. Some should chat at the
   kerb, sit on a bench, or smoke; no NPC should ever look frozen.
2. Cars that want to leave their lane stop, sit there, then disappear.
3. Too many cars look parked at the roadside. (Clarified: this is a
   complaint, not a request for more parking. The stopped cars are stuck
   traffic; the city must have **no** roadside parking feature.)
4. A blade sign covers the "SOLANO FUEL" fascia, and a "MOTEL" blade hangs
   in front of the Solano Mall sign.
5. The mall should be two storeys with escalators up and down. The player
   must not be able to go upstairs; only NPCs move through the upper floor.
6. NPCs must not walk into buildings.
7. The car at the fuel pump parks askew; it should sit neatly beside the
   pump, follow the painted entry/exit lanes, and the forecourt should have
   proper ENTER/EXIT markings.
8. Make the car AI as smart as possible.

The theme: the city should read as inhabited and deliberate. Nothing may
freeze in place without a reason, nothing may pop out of existence inside
the camera, and the player must never be able to tell where the simulation
budget ends.

## Goals

- Two-storey Solano Mall with two animated escalators (one up, one down),
  upper-floor shops, railing, seats and lights. Player blocked at the
  escalator gate; mall NPCs ride up, walk the upper floor and ride down.
- Sidewalk social life: chat groups of two or three, benches with seated
  people, and smokers with a visible cigarette and occasional smoke.
- Every pedestrian, in every mode, recovers from a blocked path: no
  long-lived standing target, no walking into a building.
- Smart car AI: two lanes per direction, intersection turns, lane changes
  and overtaking, signal queueing, crosswalk and player yielding, stuck
  recovery, and spawn/despawn only outside the player's view.
- Solano Fuel: pads centred beside each island, a docking phase that lands
  the car exactly parallel to the island, painted entry and exit lanes with
  ENTER/EXIT text, and a forecourt loop that follows the paint.
- The two conflicting blade signs are gone; the remaining street signage is
  unchanged.

## Non-goals

- No roadside or kerbside parked-car feature. (Explicit operator decision.)
- No player access to the mall upper floor, by stairs, jump, or exploit.
- No new missions, weapons, vehicles, police behaviour, robbery rules or
  save-format changes.
- No change to the combat, loot, panic, heat or wanted semantics.
- No second pedestrian renderer or "fake crowd": social NPCs are normal
  crowd pedestrians so they remain killable, lootable and panic-capable.
- No change to the day/night clock, radio, HUD layout or audio.

## Anti-goals

- A car that is removed while the player can see it.
- A pedestrian that stands still for more than a few seconds unless it is
  sitting, chatting, smoking, in combat, or the player is deliberately
  blocking it.
- Traffic that treats the kerb as a parking space.
- A mall upper floor that exists only as a texture or a static diorama.
- Visual fixes that hide a bug instead of removing it (e.g. lowering a sign
  under a plank).

## Constraints

- No dependencies, no build step, no package install. Browser ES modules and
  Node stdlib only, as the repo already works.
- Determinism: every `?shot=` scene and every `window.__neon.advance()` test
  must produce the same frame and state on every run. Seeded RNG only.
- Module size gate: files under ~1,000 lines; new systems get purpose-named
  modules (`traffic-routing.js`, `traffic-lanes.js`, `social-life.js`), not
  catch-alls. Extracted functions take the owning instance.
- Performance: the mall interior must stay at or below **260 draw calls**
  (currently 215) and the chase shot at or below **430** (currently ~400).
  Median frame time at the chase must stay within **1.3x** the current
  measurement on the same headless harness.
- Pedestrian pool stays at `MAX_PEDS = 168`; social and mall NPCs share the
  existing 64-sidewalk / 28-beach / 30-mall budgets.
- All existing documentation and screenshot conventions hold: English code,
  docs and commits; operator conversation in Bahasa Indonesia.

## Builder-check decisions (2026-11-27)

A reviewer traced the systems this spec touches and raised five points. All
are settled here as builder calls; none change the player-facing outcome.

1. **Mall levels are scripted, not physical for movement.** World movement
   queries stay 2D (`collides`/`resolveCircle` ignore Y today). The upper
   slab, railings and upper benches are added to a new
   `world.sightColliders` list that `raycast` and `clipCamera` consult but
   movement does not. Ground pedestrians and cars therefore never see an
   invisible wall, bullets stop at the slab instead of hitting shoppers from
   below, and the camera treats the slab as solid. Upper seats carry
   `level: 1` and `playerSeat: false`; `interactions.nearestSeat` skips them,
   so the player is never offered a seat upstairs. `MallLife.seatPed` uses
   `seat.y` so upstairs shoppers sit at upper height. No caller of
   `world.collides` changes, and the 379-check baseline stays intact.
2. **The opening and mission cars stay.** `Game.spawnOpeningCars()`, the
   chase/cover staging and mission vehicles are gameplay props. The operator's
   complaint was stuck ambient traffic, not the player's own parked car. No
   ambient or kerbside parking system is added. The few story cars may
   occupy the outer lane where they stand; smart traffic treats them as
   stopped obstacles and changes lane around them.
3. **Social smoke is deterministic.** `Effects.smokePuff` gains an optional
   `rng` option; social smokers pass a seeded function. Existing combat and
   impact puffs keep `Math.random()` unchanged. A frozen shot that contains
   a smoker is therefore reproducible.
4. **A jammed station car never pops in view.** The old 12-second removal
   fallback in `GasStation.updateCar` is replaced: the car reverses and
   re-docks, and is only removed after 20 s of failure when it is outside
   the camera frustum and more than 80 m away. A visible jam keeps trying.
5. **Player SERVICE moves with the pads.** `PUMP_POINTS` becomes the two
   island centres `(-100, -8)` and `(-100, +8)`; the new pad centres are
   2.0 m away, comfortably inside the 3.5 m `atPump` reach. E2E test 27 is
   updated to service from the new pad pose so the regression cannot hide.

## Approaches considered

### Delivery

- **A — one wave, four phases (chosen).** One branch, one design, one plan,
  four implementation phases, E2E grows with each phase, one merge and one
  deploy. The smart traffic model changes how a car enters and leaves the
  station, so doing the station twice would be waste.
- **B — two waves.** Faster first feedback, but the fuel forecourt and the
  lane model would be built twice and two documentation passes would be
  needed. Rejected by the operator.

### Pedestrian social life

- **A — extend the existing crowd (chosen).** New modes and social state on
  the same `ped` objects. Panic, witnesses, loot, combat and the instanced
  renderer keep working; no extra draw calls for bodies.
- **B — a separate ambient-actor layer.** Cheaper to write, but actors would
  be illusions: not shootable, not lootable, and visibly different under
  panic. Rejected.

### Mall upper floor

- **A — real traversable geometry + scripted NPC escalator rides (chosen).**
  A raised slab ring, void, railings, two escalator runs and upper rooms.
  Mall NPCs switch to a scripted path on the escalator, so no new pathfinding
  system is needed.
- **B — visual mezzanine only.** The building already has a fake band; it
  would not satisfy "NPCs walk around upstairs". Rejected.

### Smart traffic

- **A — road graph with two lanes per direction, turns and lane changes
  (chosen).** A small lane model on the existing regular grid; route choices
  at each intersection; Bezier turn paths; lane-change overtaking; recovery;
  view-aware spawn/despawn.
- **B — keep one lane per direction and only fix stalls.** Cheaper, but no
  overtaking and no intersection turns, so the "smart" request would only be
  half met. Rejected by the operator's choice.
- **C — a full pathfinding graph with per-car destinations.** More than the
  grid needs; every car would still make the same left/right/straight
  decisions. Rejected as over-engineering.

### Fuel forecourt

- **A — new pad poses + docking state + painted lanes (chosen).** The car is
  driven to a point beside the island, then a short docking controller
  settles its pose exactly.
- **B — snap the car to the pad when it arrives.** Fixes the askew pose but
  leaves the car teleporting and the forecourt unreadable. Rejected.

## Design

### 1. Street fixes (phase 1)

**Blade signs.** `buildSigns()` currently places blade signs at
`x = -108, -54, 54, 108` on both sides of Vega Strip, at `z = 18.7` and
`35.3`. The x = -108 blade ("TIDE") stands in front of the Solano Fuel
canopy fascia, and the x = 54 blade ("MOTEL") stands in front of the Solano
Mall facade sign. Both hang at y = 7.0 with a 2.7 x 6.3 m plane. The fix is
to skip blade signs whose x falls on a landmark block: the gas-station block
(-108, 0) and the mall block (54, 0). The remaining four blades stay, and a
short comment records why those two blocks are excluded. No other sign
moves.

**Pads.** New pad poses, centred beside each island rather than east of it:

| Pad | x | z | yaw | Island |
| --- | --- | --- | --- | --- |
| 0 | -100 | -10.0 | -PI/2 | south island (-100, -8) |
| 1 | -100 | +10.0 | -PI/2 | north island (-100, +8) |

At z = +/-10 the car's right flank sits about 0.8 m from the nozzle side of
the island and the body clears the island by about 0.5 m. The east canopy
columns stay at x = -92.5; the approach points pass east of them.
`PUMP_POINTS` moves to the two island centres `(-100, -8)` and
`(-100, +8)` so the player's SERVICE prompt still works from the new pads
(pad-to-nozzle distance 2.0 m, well inside the 3.5 m reach).

**Docking.** The station state machine gains a `dock` state between the last
approach waypoint and `pump`:

- The last approach waypoint is 4 m east of the pad on the pad's centreline.
- In `dock`, the car eases forward at <= 2.2 m/s with a proportional steer
  toward the pad line.
- When position error < 0.06 m and heading error < 0.04 rad, call
  `setPose(pad.x, pad.z, pad.yaw)`, zero `pitch`/`roll`, set speed 0 and
  enter `pump`.
- If the car is not settled within 6 s, reverse 1.2 m and retry once; the
  second failure falls back to the exact pose so a pump slot can never jam.
- During `pump`, force the pose each frame so a passing car or the player
  cannot knock the body askew while the hose is out.
- The old "12 s then remove" fallback becomes a recovery loop: reverse,
  re-approach and re-dock. Only after 20 s of failure, and only when the car
  is outside the camera frustum and more than 80 m away, may the station
  release and recycle it. A visible jam never pops out.

**Forecourt paint.** Keep the existing slab, canopy, kiosk and islands. Add:

- A painted entry lane from the road at `(-86.0, -18)` through the curb cut
  at `x = -88.2` to the service lane at `x = -92`, with a forward arrow.
- A painted exit lane from the service lane at `z = +17` through the north
  curb cut to the road at `(-86.0, 18)`, with an arrow.
- Ground decals spelling **ENTER** at the south cut and **EXIT** at the north
  cut, cream paint on transparent, laid 0.02 m above the asphalt with
  `depthWrite: false` and polygon offset to avoid z-fighting.
- Bay outlines moved to the new pad poses and a stop bar on each pad.
- Lane-edge lines along the service lane, kept clear of the islands and
  columns.

**Forecourt loop.** New approach and pull-out waypoint lists in
`gas-station.js` follow the paint:

- Entry: road merge point -> curb cut -> service lane -> pad approach ->
  pad.
- Exit: pad -> west of the island -> around the kiosk -> north service lane
  -> exit cut -> road merge point.
- The merge point is the **outer** northbound lane of the x = -81 road. Its
  exact offset is owned by the lane model in phase 4; phase 1 uses the
  current lane offset and leaves a single constant to update.

The two pads, curb cuts, service lane and forecourt stay drivable and clear
of colliders; E2E samples the full entry and exit polylines against
`world.collides` and `world.vehicleBlocked`.

### 2. Pedestrian life and stuck recovery (phase 2)

**Stuck recovery is universal.** Add `walkToward`-level progress tracking to
the pedestrian update:

- Each ped accumulates `blockedTime` while `walkToward` returns false and the
  ped is not sitting, not socialising, not in combat, and not waiting out a
  deliberate `pause`.
- After 1.2 s blocked, call `recoverPed`:
  - `loop` and `cross`: snap the block route to the nearest corner on the
    same block, clear the crossing, and re-target; if no corner is reachable,
    walk to the nearest sidewalk point that is clear of colliders.
  - `beach`: re-roll a target with the existing collision check; if 8 rolls
    fail, walk back toward the anchor.
  - `mall`: skip to the next route waypoint; if the route is exhausted,
    leave through the nearest door.
  - `social`: return to the spot anchor by a clear straight line; if the
    anchor itself is blocked, despawn and free the spot.
- A ped that has not moved for 6 s and is not in an allowed stationary state
  is despawned if it is more than 190 m from the player, otherwise
  re-targeted. It is never teleported while visible.

**Social spots.** New `game/src/social-life.js` owns a deterministic table of
social spots on sidewalks, chosen from clear pavement near the spawn, the
mall frontage, Luna Plaza, Old Town and the Foundry. Each spot is one of:

- `chat`: 2-3 pedestrians standing in a small circle, facing the group
  centre, with a slow head/arm idle and occasional laughter bob.
- `smoke`: 1-2 pedestrians, one visibly smoking: a tiny emissive cigarette
  in the right hand and a smoke puff every 2-4 s through
  `player.effects.smokePuff` at hand height. `smokePuff` gains an optional
  `rng` option; social smoke passes a seeded function so shots and `advance`
  tests stay deterministic. Combat and impact puffs keep `Math.random()`.
- `bench`: a street bench with 2 seats in the `world.seats` registry; one or
  two pedestrians sit, occasionally stand and sit back down.

Social pedestrians are normal `traffic.spawnPed` objects with mode `social`
and a `social` state. They count toward the existing 64-sidewalk budget;
`spawnAmbientPed` chooses a free social spot when one is within the ambient
spawn ring, otherwise a block-loop walker. On despawn/reset the spot is
freed. Panic, death, witnesses and loot work unchanged because they are
ordinary peds. `releasePedSeat` already frees benches.

**Street benches.** `world/props.js` gains 6-8 merged benches along Vega
Strip and the mall frontage, each with two seats (kind `street`) and a solid
collider. A small bin/ashtray prop sits beside each smoking spot. The bench
mesh is merged into the existing street furniture batch, so draw calls stay
flat; seats use the existing registry.

**Cigarette rendering.** The crowd gains one more instanced part: a 0.03 x
0.12 m emissive cigarette at the right hand, shown only when
`ped.smoking && !ped.sitting`, hidden in the same zero-matrix way as the bag
and hat. This is one extra instanced draw call for the whole crowd.

**No pedestrian may enter a building.** Every spawn anchor, social spot,
bench, recovery target and mall waypoint is validated against
`world.collides` at build time and again before use. Add an E2E sweep that
runs the crowd for 60 simulated seconds and asserts no active, non-mall ped
centre lies inside any building AABB.

### 3. Two-storey Solano Mall (phase 3)

**Massing.** Raise the shell from 6.2 m to **8.3 m** and add a real upper
floor at **y = 4.5** (slab top), leaving 4.2 m under it and 3.8 m above it.
The ground floor, doors, shop bays, food court, 24 chairs, register and
robbery stay where they are, with the ground shop signs lowered to y = 3.55
so they clear the slab. The exterior gains an upper window band and the mall
sign moves to y = 5.4; the skyline reads as two storeys from Vega Strip.

**Plan (looking down, x 38-70, z 0-16):**

```
        z=16  +--------------------------------------+
              |        north upper band (shops)      |
        z=11.5+-------[ up ][down ]------------------+
              |  W  |        ATRIUM VOID        | E  |
              |  S  |   (open to ground floor)   | A  |
              |  T  |                             | S  |
        z=4.0 +-----+-----------------------------+----+
              |        south upper band (cafe)       |
        z=0   +--------------------------------------+
                    ground doors at z=0 and z=16
```

- The upper slab is a ring around a central atrium hole; the hole is
  `x 46-60, z 4-11.5`, open to the ground floor. Glass railings with neon
  handrails run around it and down both escalator sides.
- Two escalator runs sit in the atrium at `x = 53.1` (up) and `x = 55.5`
  (down), from ground landing `z = 4.4` to upper landing `z = 11.4`, rising
  4.34 m over 7.0 m (about 32 degrees). Each run is 1.1 m wide with a static
  balustrade, a moving step band and a landing plate.
- The escalator steps are one InstancedMesh (about 60 step boxes); the step
  positions scroll with simulation time. Handrails are merged static
  geometry; the step band is the only animated draw call.
- Ground-side gates stand 0.6 m in front of each lower landing: a waist-high
  barrier with a `STAFF ONLY` plate, solid to the player (`kind: 'staff'`,
  2.2 m tall). Mall NPCs are scripted past the gate, so only the player is
  refused.
- Upper floor: two small shopfronts on the north band, a cafe seating area
  on the south band, six rail-side benches (12 seats, kind `mall`, level 1),
  planters, ceiling troughs and a skylight over the void. Upper waypoints
  stay 1 m inside the railings.
- The slab, railings and upper benches are registered in
  `world.sightColliders`, not `world.colliders`: `raycast` and `clipCamera`
  see them (bullets and the camera stop at the floor), while
  `collides`/`resolveCircle` and every ground actor do not. Upper seats carry
  `level: 1` and `playerSeat: false`; the player's seat search skips them.

**Mall life.** `MallLife` gains a floor and ride model:

- A route is a list of typed waypoints: `{type:'walk', x, z, level}`,
  `{type:'escalator', id:'up'|'down', entry:{x,z}, exit:{x,z}, level}`.
- About 40% of generated routes go up: ground picks, `up`, upper picks,
  `down`, ground picks, door. Routes stay deterministic per the NPC RNG.
- Walking peds carry `ped.floorY` (0.16 or 4.5); `updatePeds` damps `ped.y`
  toward `ped.floorY ?? world.groundHeightAt(...)`, so furniture-height
  ground logic is unchanged and upper-floor peds do not sink.
- On an escalator waypoint the ped enters `ped.riding = {run, t}`.
  `MallLife.updatePed` advances `t`, sets x on the run centreline, z along
  the incline, y from the ramp, yaw facing the travel direction, and
  `motion = 0`. At the end it sets `level`, `floorY`, positions the ped on
  the landing and increments the route index. No collision solve runs while
  riding; the gate does not trap them.
- Seated upper-floor shoppers use `seat.y` for their body height (already
  the pattern for plaza/pier seats after this change).
- Shoppers that panic or flee while upstairs run to the nearest landing,
  then ride down before leaving; if the player starts the robbery, upstairs
  shoppers still panic visibly from above.

**Player refusal.** The gate colliders block `resolveCircle`, and the upper
floor has no player-reachable connection. A jump cannot clear 2.2 m. QA test:
teleport the player to each gate, walk into it for 2 s, assert the player
stays on the ground floor and `world.collides` reports the gate.

### 4. Smart traffic (phase 4)

**Lane model.** New `game/src/traffic-lanes.js` owns lane geometry:

- Two lanes per direction on every grid road: inner offset **1.8 m** and
  outer offset **5.0 m** from the road centreline. Left-hand traffic is
  preserved exactly as today (the current 3.2 m offset is a left-side lane),
  so the city's feel and every existing sign/crosswalk stay valid.
- A lane is `{axis, direction, line, offset}`. `lanePoint(lane, along)`
  returns position and yaw; `laneAt(axis, line, direction, offset)` and
  `adjacentLane(lane)` complete the helpers.
- `LANE_OFFSET = 3.2` and `lanePoint(axis, line, direction, along)` remain as
  compatibility wrappers for shots and tests while phase 4 lands; the new
  code uses the lane object.

**Route choice.** New `game/src/traffic-routing.js` owns intersection
decisions and turn paths:

- At each intersection a car chooses straight (60%), a near-side turn (25%)
  or a far-side turn (15%), never leaving the grid: at the outermost line
  only turns that stay inside are allowed.
- A turn is a cubic Bezier from the approach lane at the stop line to the
  target lane 12 m past the centre, sampled into a 0.5 m polyline. Near-side
  turns use control points on the near kerb; far-side turns use the
  intersection centre and require a yield check.
- Far-side turns yield to oncoming same-axis traffic inside the box or
  within 18 m of it; the car waits at the stop line until clear even on
  green.
- Signals apply per axis exactly as today (`signalState`). A car committed
  to a turn never stops inside the intersection box.

**Car state machine.** `traffic-cars.js` becomes a thin orchestrator over
`drive`, `lanechange`, `turn`, `dock/pump/pullout` (station), and
`recover`:

- `drive`: follow the current lane, keep the signal stop line, keep a
  forward gap, yield to crossing pedestrians and to the player on foot.
- `lanechange`: when a leader is stopped (speed < 1.0) for > 2 s and the
  adjacent lane is clear within +/-8 m longitudinally, drift the lane offset
  toward the adjacent lane at <= 1.2 m/s. A change is cancelled if the
  target lane becomes occupied.
- `turn`: follow the turn polyline with pure pursuit at 4-6 m/s; on
  completion set the new lane, offset, position and yaw exactly.
- `recover`: reverse at 1.2 m/s for 1.5 s, then re-enter `drive` with the
  adjacent lane or the next intersection's turn; retry up to three times.
  A car blocked by the player is allowed to wait indefinitely, but it never
  vanishes.

**Spawning and despawning.**

- Spawn only in a lane 60-170 m from the player and outside the camera
  frustum (view-cone test with margin). If no point qualifies after 24
  tries, skip the spawn.
- Despawn only when > 260 m away, or > 110 m away and outside the camera
  frustum with a 10 m margin. Never remove a car inside the frustum, and
  never inside 80 m in front of the player.
- Cars at the grid edge are routed to turn before the last intersection;
  a car that somehow leaves the grid enters `recover` and joins the nearest
  lane rather than being deleted in view.
- A removed car frees its station slot immediately (existing
  `releaseCar`).

**Story cars.** The player's opening car, the chase/cover staging and
mission vehicles stay where they are: they are gameplay props, not ambient
traffic. Where one sits in an outer lane, a passing car treats it exactly
like a stopped obstacle and changes lane around it. No ambient car ever
stops at the kerb except at a signal, a crosswalk, the station or behind a
blocked lane.

**Smart behaviours that must be visible:**

- cars turn at intersections instead of only driving straight;
- two lanes per direction and occasional clean overtakes;
- queueing that closes up but never overlaps;
- yielding to crossers and to the player;
- no frozen car at the kerb, and no pop when a car is recycled.

**Station integration.** With the new lane model:

- The station diverts from the **outer northbound lane** of the x = -81
  road, off the forecourt's side. The merge constants are updated in phase 4
  to the outer-lane offset.
- Station cars rejoin the outer northbound lane at `(-86.0, 18)` with yaw 0.
- The forecourt loop, docking and pump states from phase 1 are unchanged.

### 5. QA surface and tests

`window.__neon.debug` gains `socialLife` and the mall exposes
`upperFloor`, `escalators` and `gates`. `window.__neon.state` gains
`social` counts and `mall.upperShoppers`. All additions are read-only.

New E2E groups (one per phase) run on frozen shots plus `neon.advance`:

- **Phase 1:** no blade sign at x = -108 or x = 54 on Vega Strip; station
  pads at the new poses; a docked car has exact yaw and zero pitch/roll;
  entry/exit decals exist; every forecourt path sample is clear; the player
  SERVICE prompt works from each new pad (updated test 27); a jammed station
  car recovers instead of vanishing in view.
- **Phase 2:** social spots exist, chat groups face inward, a bench is
  occupied through `world.seats`, a smoker has `smoking` and a cigarette
  part, and a jammed walker recovers within 2 s; 60 simulated seconds leave
  no ground ped inside a building AABB.
- **Phase 3:** the upper slab and both escalator runs exist at y = 4.5; the
  step instanced mesh animates; the player is blocked at both lower gates;
  a staged shopper rides up and reaches y = 4.5, then rides down; the
  existing mall clock tests still pass.
- **Phase 4:** a staged car turns at an intersection and ends in the target
  lane; a car blocked by a stopped obstacle changes lane; a car stuck
  without an obstacle recovers and moves; no ambient car is removed inside
  the camera frustum over 60 simulated seconds; an outer-lane station car
  diverts and docks.

Existing 379 E2E checks, 3 fuel tests, 4 loot tests and 5 radio tests must
stay green. `MAKEFUN_OUTPUT_DIR=out node main.ts --check` must PASS.

## Performance budget

| Shot | Current | Target |
| --- | --- | --- |
| chase | ~400 | <= 430 |
| daylight blockade | ~395 | <= 430 |
| mall interior | 215 | <= 260 |
| station | ~251 | <= 290 |
| title | ~350 | <= 380 |

The upper floor adds merged shell/trim/furniture meshes, one escalator step
InstancedMesh and at most two point lights. Social life adds one instanced
cigarette mesh, merged benches and two ground decals. Smart traffic adds no
draw calls. Measure with the existing capture harness before and after each
phase; a phase that exceeds its target is corrected before the next starts.

## Rollout

1. Tag `pre-city-life-smart-traffic` at `bc66fb4`, branch
   `city-life-smart-traffic`.
2. Implement phases 1-4 in order, one or more focused commits each, with the
   E2E group for the phase passing before moving on.
3. Update `README.md`, `docs/guide/city.md`, `docs/guide/driving.md`,
   `docs/guide/testing.md`, `docs/guide/source-map.md` and the four
   screenshots in the same wave. The mall screenshot must show the upper
   floor/escalators; the cover stays the night chase.
4. Full gate: 12 unit tests, all E2E checks, `main.ts --check`, draw-call and
   frame-time measurement, screenshot dimensions and byte caps.
5. Merge fast-forward to `main` only after review and a green suite; deploy
   `gh-pages` once and verify the live page.

## Open questions

None for the operator. The remaining calls are the builder's: exact
escalator trim colours, upper-floor shop names, bench counts per block, the
social-spot table coordinates, and the turn-probability weights. These are
visual/balance details that cannot change the systems above.

## What is left to the builder

- Choose the concrete social-spot and bench coordinates, validated against
  colliders.
- Choose upper-floor shop names and the escalator/railing palette.
- Tune the lane-change gap, turn speeds and recovery timings against the
  deterministic tests.
- Keep each module under the size gate; split if a file crosses ~1,000 lines.
- Record measured draw calls and frame times in the plan/README, not
  estimates.
