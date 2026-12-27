# Testing and verification

[← README](../../README.md) · [Building](building.md) · [Source map](source-map.md)

All checks are dependency-free: Node's standard library for the unit tests
and the harness, and headless Chrome through the DevTools protocol for the
end-to-end suite. Run them from the repository root.

## The commands

```bash
node --test test/fuel.test.mjs     # 3 tests
node --test test/loot.test.mjs     # 4 tests
node --test test/radio.test.mjs    # 5 tests
node --test test/lanes.test.mjs    # 7 tests
node --test test/routing.test.mjs  # 8 tests
node --test test/harbor.test.mjs   # 7 tests
node tools/test-npc-loot.mjs       # 574 E2E checks
MAKEFUN_OUTPUT_DIR=out node main.ts --check
```

Set `CHROME` to a Chrome or Chromium executable if the default lookup misses.
`ffmpeg` is only needed for `tools/capture-media.mjs`, not for these checks.

### Fuel (`test/fuel.test.mjs`, 3 tests)

Pins the distance drain rate (`0.00007` per metre) and the 0..1 clamp, the
service quote (missing fuel at $8 per 10%, bodywork at $150 scaled by damage,
both rounded once and summed), and the HUD percent plus the 20% low-fuel
threshold. No browser.

### Loot (`test/loot.test.mjs`, 4 tests)

Pins the death-drop weights, the $5 cash steps and bounds, and the SMG gate
without a browser. The four tests are the pistol-only table, the SMG crate
after the unlock, the cash steps and bounds, and the pinned amounts.

### Radio (`test/radio.test.mjs`, 5 tests)

Checks the six-station order, the three unique tracks each, every file path
against the prompt pack, the OGG headers and the 36 MB audio budget, and that
`MUSIC.md` credits every track and the 2026-11-26 generation date. No browser.

### Lanes (`test/lanes.test.mjs`, 7 tests)

Pins the two-lane road model: the **1.8 m / 5.0 m** offsets, the left-hand
lane positions for both axes and directions, the lane yaw per axis, the
adjacent-lane toggle, `nextRoad` in each travel direction, the `laneAt`
descriptor, and which edge lanes overhang the world bounds and are off the map
(`laneOnMap`). No browser.

### Turns and routing (`test/routing.test.mjs`, 8 tests)

Pins the intersection routing: the 60/25/15 straight/near/far roll
thresholds, near = left-hand cross lane and far = right-hand cross lane, the
grid guard that never sends a car off the map, the forced turn at the last
cross road, that no maneuver ever targets an off-map lane, the Bezier entry
and exit points on the two lane lines, the polyline sample count, and the
quadrant the arc stays inside. No browser.

### Harbor (`test/harbor.test.mjs`, 7 tests)

Pins the freight contract rotation and its wrap, every contract clock inside
60–240 s and drivable at a city average, the payout (base, $6/second speed
bonus capped at $600, $250 clean-run bonus), the destination arrival ring,
and the adaptive-resolution policy: step down only under sustained long
frames, recover on fast frames, ignore absurd samples, reset clean. No
browser.

### End to end (`tools/test-npc-loot.mjs`, 574 checks)

The harness serves `game/`, launches headless Chrome, drives the frozen
`?shot=` scenes (`street`, `blockade`, `pier`, `mall-interior` and `station`)
through `window.__neon`, and prints one `ok`/`not ok` line per check. The
forty-seven groups live in `tools/e2e/groups/` (thirteen modules); the runner in
`tools/test-npc-loot.mjs` only serves the pages, evaluates each group and
reports; `--only "<text>"` runs the groups whose name contains the text. The
last run printed `PASS: all checks passed` with 574 `ok` lines. The
forty-seven groups are:

1. **pedestrians** — chest hitbox, damage and death, the fall state, corpse
   cleanup, the 14 m panic radius and 6 s flee/recovery, loot pickup and the
   30-second expiry, reset, and the real `player.fireWeapon` path.
2. **pickups** — spawn rings, walk-over payout, toast, one-shot drops and
   respawn rules.
3. **player fire path** — the live weapon path, ammo, reload and hit marker.
4. **officer fire path** — officer hitboxes, damage, death and loot.
5. **mission enemy drops** — mission crew and boss deaths, the flat boss cash
   drop and the usual pedestrian/officer table.
6. **nearest-target precedence** — the nearest target wins across
   pedestrians, officers, mission crew, cars and walls.
7. **murder heat** — the 911 delay, the police-witness shortcut, officer
   deaths, mission enemies, and a silent kill with no witnesses.
8. **street knife** — slot-3 selection, 1.5 m lethal reach, the silent
   gunfire-free kill and the blade whoosh.
9. **armed witness** — the 15% armed crowd, the draw, the first shot, damage,
   the 45 m give-up and the return-fire toast.
10. **crowd density** — the 168/64/28/18 targets, all 28 beach walkers seeded,
    no two pedestrians sharing a slot, the 64-walker sidewalk fill, and a
    free slot after the fill.
11. **traffic signals** — a signal at every one of the 100 intersections, the
    green/amber/red rule at seven times, and the visible lamp sets matching
    the state at green, amber and the switch.
12. **pedestrian wall collision** — a target straight through a known
    building, the stop at the wall face, a reachable target still reached,
    forward progress along a wall, and 60 simulated seconds with no live
    walker inside a collider.
13. **living clock** — the 81 blocks, the pinned 23:41 night, all four
    periods and their sky textures, the day/night palette levels, a
    seventy-five-minute advance over thirty real seconds at 2.5 minutes per
    second, the saved minute restored by Continue and the day rollover at
    midnight.
14. **radio** — the Vega 105.1 default, six stations with three tracks each,
    the HUD reading the same state, every key and track/station wrap, `M`
    mute, the hold-Tab wheel with arrow selection and per-track clicks, the
    saved station and track restored by Continue, an old save falling back to
    Vega track 0, the procedural SYNTH fallback for a missing file, `OFF AIR`
    for a station with no fallback, auto-advance at track end, and all
    eighteen OGG files served as `audio/ogg`.
15. **vehicle hit response** — a staged moving car overlaps Rae, pushes her
    out, lands one health hit, sets `knockdown`, clears after about a second,
    and a second hit after the cooldown still lands.
16. **knife arm** — the right shoulder before, during and after a swing shows
    a forward thrust, the pose returns to idle and the stab still kills.
17. **beach** — the sand mesh min X is the shoreline, the shoreline +0.5 m is
    walkable, the shoreline −0.5 m is blocked, the slope is finite, and all
    28 beach walkers stand on visible sand.
18. **carjacking** — entering an AI car spawns a pedestrian at the driver
    door with a flee timer, leaves `car.driver === 'player'` and the ejected
    driver is a normal lootable target.
19. **volume settings** — the slider changes `audio.volume`, persists in the
    saved settings, syncs with the keyboard and mute toggle, and clamps 0–100.
20. **ambient cars stay on the road grid** — a z-axis car spawns on an x road,
    an x-axis car on a z road, and an off-grid beach car is recycled or
    rehomed onto a clear lane by `updateCars` instead of staying on the
    sand.
21. **pier is pedestrian-only** — the shack, five benches, four barrels,
    twelve crates and the railings are solid; the deck and ramp refuse every
    vehicle; sand refuses AI cars but not the player; a sedan cannot reach the
    deck; a blocked cruiser force-dismounts its officers; the heist positions
    and shot cruisers stay clear; 50 pier wander targets land on open planks.
22. **seats and the contextual E layer** — plaza, pier and beach seats; E sits
    and stands, a movement key stands the player (the stand-up frame steps
    the player clear of the bench collider instead of sliding) and then
    walks, the prompt reads SIT, and a car squeezed against a building wall
    never leaves the player inside either body.
23. **the Solano Mall shell and interior** — bounds, floor, walkable hall,
    wall push-out, both doors walkable, the mall wall squeeze, vehicle blocking,
    24 mall seats registered, and the minimap label/footprint.
24. **the parking lot, theft and valet** — 26 stalls in bounds, 20/90/65%
    occupancy at night/dusk/day within one stall, the stall in front of the
    lot door stays clear and the door stays walkable at 90%, a static car
    steals into a real Vehicle and loses its collider, and the valet parks and
    returns a car while F still exits.
25. **mall life follows the clock** — 30 shoppers at dusk, 4 at 02:00, at
    least four seated with no shared chair, all chairs inside the mall, and no
    stale occupant after the shrink.
26. **the mall robbery** — the ROB prompt, one robbery per reset, three wanted
    stars, two armed hostile guards inside, the $650–950 counter drop, a
    fleeing crowd, no cruiser inside the mall, a second E doing nothing and a
    guard death dropping loot.
27. **the gas station forecourt and service lane** — two pumps and two slots,
    nozzle reach, the kiosk/island/column colliders, clear pads and curb cuts,
    the player SERVICE quote and cash debit, the refusal and LOW FUEL toasts,
    an empty tank refusing throttle, a flagged NPC pull-in/pump/pull-out and
    rejoin into the outer lane (`x = -86.0`, offset 5), an unflagged pass,
    both pumps busy, a third flagged car skipping, both pumps settling
    naturally without the pose fallback, 60 simulated seconds with no lane
    deadlock, removing a pump car freeing its slot and a player carjack
    releasing the pad it was on.
28. **the station shot** — the registered `?shot=station` playing scene, a
    low-tank car staged on pad 0, a low-fuel car staged on the approach and
    live draw calls.
29. **no blade sign hides a landmark sign** — the two blades on the Solano
    Fuel (-108) and Solano Mall (54) blocks are gone on both kerbs, and the
    four remaining blades are still mounted.
30. **the fuel pads sit beside the pumps with painted lanes** — pad centres
    `(-100, ±10)`, nozzles at `(-100, ±8)`, clear pads, the ENTER/EXIT
    decals, a docking car landing on the pad line within 6 cm and 0.02 rad
    with zero pitch/roll and no pose fallback, clear approach/exit paths and
    legs for every divertible type (the pad-1 approach merges onto the entry
    lane south of the south-east column, runs north to `z = 9`, turns at the
    switch marker `(-98.3, 10.5)` and hands over to a cross-track PD dock),
    a jammed car held past the 20 s station failure timer that retries its
    approach instead of popping in view and recycles once the player is far,
    an outer-lane car diverting and rejoining at `x = -86.0`, and an
    inner-lane car driving past.
30a. **every divertible type settles on both pads** — the sedan, taxi, sports
    and muscle each dock naturally on pad 0 and pad 1; the van and pickup
    never divert.
30b. **an occupied pad is never snapped onto** — an NPC skips a pad holding
    the player car, and a player car that arrives after the NPC claimed the
    pad is never overlapped or snapped onto; the NPC backs off.
31. **a blocked pedestrian recovers** — a pedestrian aimed through a building
    re-rolls its target within 3 s, stays out of colliders and is never
    frozen.
31a. **a paused pedestrian does not accumulate a stale block** — a walker
    resting at a deliberate pause keeps its target, keeps `blockedTime` at
    zero and stays paused.
32. **the sidewalk has chat groups, benches and smokers** — at least twelve
    social pedestrians stage, the QA state reports the social counts, the
    crowd has a cigarette instanced part, a street bench is occupied through
    `world.seats`, a smoker puffs, chat partners face each other, panic frees
    the bench, a restored budget refills a chat spot without overshooting the
    64-walker cap, every player seat is clear to stand on and a street bench
    seat can be stood up from and walked away, no bench sits on a walker loop
    line and a walker walks the loop line straight past one, a bench sitter
    stands up, steps off the bench without a pop and walks off freeing the
    seat, a wedged social pedestrian
    returns to a clear anchor or despawns and frees its spot when the anchor
    is blocked, and a live New Game fills the spots around the spawn.
33. **the mall has a solid upper floor and two escalators** — the 4.5 m upper
    floor, both runs and their opposite directions, the sight-only slab
    (ground movement clear, a hall shot hitting the slab, the slab clipping
    the camera underneath it, the atrium void staying open), a shot from below
    hitting the slab rather than an upstairs shopper, a staff gate at each
    lower landing that stops the walking player, and an upper seat the player
    is never offered.
34. **a shopper rides up, walks, and rides down** — a staged shopper boards
    the up run, reaches `y = 4.5` (and the QA state counts the upstairs
    shoppers), walks the ring, rides down and returns to ground level; a
    seated shopper exists; panic frees a mall chair, stops a ride at the
    nearer landing, never resumes the frozen ride, drops a killed rider to a
    floor, and an upstairs panic runs the ring corridor to the down escalator
    and rides it to the floor without ever crossing the atrium void.
35. **cars turn, overtake and yield in the crosswalk** — a car starts and
    finishes a turn at an intersection into a cross lane, a turning car
    brakes to a stop short of a crosser 10 m ahead in its path, a car blocked
    by a stopped van changes lane to pass, and an approaching car stops for a
    crosser in its lane instead of hitting it.
36. **cars never pop inside the camera** — a stuck car 20 m from the player
    stays in view, is recycled once the player is far away, and ambient cars
    spawn outside the camera frustum.
37. **Rae has a complete face and hands** — a vertex-coloured `face` mesh on
    her head with eyes, brows and mouth at eye height, a merged skull with two
    ears and a nose, a hairline raised above the face, a visor pushed to the
    forehead above the eye line, and fingered hands on both elbow pivots.
38. **the crowd has faces, hands and shoes** — `face` (168), `hands` (336) and
    `shoes` (336) instanced parts with `hands`/`shoes` paired; a spawned
    pedestrian gets face, hands and shoes that follow the head, arms and legs,
    keep them while seated, fallen or hatted, and hide them all with
    `hide(slot)`; the merged head carries ears and a nose and the raised
    hairline sits above the face band and below a hat.
39. **foot officers have complete faces and hands** — a merged vertex-coloured
    `anatomy` mesh spanning the face and the real arm ends (both hands at the
    arm ends, not floating), a head mesh with two ears, a cap above the face,
    and shoes that ride on both leg pivots.
40. **mission enforcers have complete faces and hands** — a vertex-coloured
    `anatomy` face mesh on the head group, both forearm meshes carrying hands
    at the elbow pivots, a head mesh with two ears, and a hairline raised
    above the face.
41. **the title shows the release build** — the title panel label and the
    served page both read `Build 1.0.16`.
42. **the Harbor Works terminal stands on the south beach** — containers,
    two cranes, forklifts and the ship are exposed; the pad is the yard
    ground height; stacks and fence collide while the east gate is open; the
    static yard is one merged vertex-coloured mesh; the title reads
    `Build 1.0.16`.
43. **a Harbor Works freight contract pays and persists** — driving into the
    dispatch ring loads the Foundry contract, the challenge card names the
    run, delivery pays base plus bonuses, records the time, rotates the
    contract, and Continue restores the record from the save.
44. **the harbor shot stays inside the draw-call budget** — main-pass draws
    at or below the 430 ceiling, adaptive resolution exposed and idle on a
    frozen shot, and the HUD names the Harbor Works district and freight
    yard.
45. **the city limits are visible walls and the gate sign reads from both
    sides** — the three hoardings merge into one vertex-coloured mesh and sit
    on the world bounds (`northAt 246.6`, `southAt -246.6`, `eastAt 354.6`),
    every road mouth meets a solid barrier, a car driving east stops at the
    visible wall rather than the invisible clamp and is still drivable after
    the stop, and the Harbor Works gate sign is two single-sided planes that
    read from both approaches.

Audio output itself cannot be heard headless; the radio and volume checks
assert the player state, the file responses, the sequencer bus and the saved
settings.

### Entry check (`main.ts --check`)

The last run printed:

```text
check PASS: game 107/993 entries, 34.02 MiB/48.00 MiB; screenshots 4/4, largest 185.2 KiB/256.0 KiB; dossier 1.03 MiB/1.50 MiB, text 159.9 KiB/160.0 KiB
```

The caps are 993 game entries, 48 MiB of game files, 3–4 screenshots at
256 KiB each, and a 1.5 MiB dossier with its text cut at 160 KiB. See
[building](building.md#entry-build) for what the check reads.

## Media verification

After `node tools/capture.mjs` and `node tools/capture-media.mjs`, verify the
assets independently:

```bash
ffprobe -v error -select_streams v:0 -show_entries stream=width,height \
  -of csv=p=0 screenshots/1-cover.jpg
ffprobe -v error -select_streams v:0 \
  -show_entries stream=width,height,nb_frames,duration \
  -of default=nw=1 docs/media/overview.gif
```

The current files:

- `screenshots/1-cover.jpg` — 1280×720, 185.1 KiB
- `screenshots/2-street.jpg` — 1280×720, 179.2 KiB
- `screenshots/3-mission.jpg` — 1280×720, 155.0 KiB
- `screenshots/4-title.jpg` — 1280×720, 146.4 KiB
- `docs/media/overview.gif` — 800×450, 36 frames, 3.25 s, 4.10 MiB
- `docs/media/combat.jpg` — 1280×720, 162.4 KiB
- `docs/media/heist.jpg` — 1280×720, 144.6 KiB
- `docs/media/station.jpg` — 1280×720, 142.7 KiB
- `docs/media/harbor.jpg` — 1280×720, 125.0 KiB

All four screenshots are under the 256 KiB cap; the GIF is 4.10 MiB, under
4.5 MiB. The mall interior screenshot shows the escalator, the upper floor
and the SKY CAFE/PAPER TIDE frontage with shoppers who have faces, hands and
shoes; the harbor still shows the Harbor Works yard — crane legs over the
stacks, the yard forklift, the dispatch ring and the cargo ship beyond the west
fence; the title screenshot shows the Audio row and `Build 1.0.16`. Inspect
each screenshot at full resolution and at 300 px; check for clipped text,
overlaps and legibility.

`node tools/capture.mjs --perf` reported on the last run:

| Shot | Draw calls | Ceiling | Median frame |
| --- | --- | --- | --- |
| chase (1-cover.jpg) | 415 | 430 | 6.80 ms |
| blockade, 10:30 (2-street.jpg) | 418 | 430 | 6.80 ms |
| mall interior, 18:00 (3-mission.jpg) | 234 | 260 | 8.00 ms |
| title (4-title.jpg) | 377 | 380 | 6.00 ms |
| heist (docs/media/heist.jpg) | 425 | 430 | 5.70 ms |
| station (docs/media/station.jpg) | 269 | 290 | 6.00 ms |
| harbor (docs/media/harbor.jpg) | 128 | 430 | 5.90 ms |

Every shot stays under its draw-call ceiling; medians run 5.70–8.00 ms on this
machine. The numbers are the real `?shot=` pages, not targets set in advance,
and come from the build machine's headless Chrome: they vary by a few tenths
of a millisecond between runs.

## What is not verified

- Audio output is not audible in headless Chrome; state and file delivery are
  tested, not the mix.
- The frame timing and draw-call numbers are from the build machine's
  headless Chrome, not a phone or a low-end GPU.
- The GIF records the opening walk only; it does not drive, fight or cross
  the day/night range. The screenshots and the combat still cover those.
- The station NPCs are tested on the `?shot=street` page with ambient traffic
  and pedestrians removed, so group 27 proves the forecourt flow itself, not
  every possible crowd interaction on the road.
- The `?shot=station` camera stands on the south crosswalk looking north-west,
  so the pump-0 car and the approaching pickup are both in frame; the south
  canopy fascia carries the lit name for that approach. The approach car's
  rear is partly behind the left HUD column, and the hall is never entered.
