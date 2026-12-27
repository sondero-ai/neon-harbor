# The city and the clock

[← README](../../README.md) · [Story](story.md) · [Driving](driving.md) · [Source map](source-map.md)

The whole harbor is built from one seed in `game/src/config.js`
(`SEED = 20261119`), so every tower, window layout and sign lands in the same
place on every load. There is no runtime random city and no downloaded map.

## The grid

Roads form a ten-line grid on each axis, giving **nine blocks each way — 81
blocks** and **100 intersections**. The original six-by-six core keeps its
exact towers, storefronts and signs; the extension grows two districts around
it. A road is 14 m wide, a block is 40 m, and the sidewalks are raised
0.15 m.

| Area | Direction | Character |
| --- | --- | --- |
| **Vega Strip and the core** | centre | the original six-by-six blocks: storefronts, downtown towers, the hotel and the plaza |
| **Old Town** | north | low brick, striped awnings, chimneys, an open market square with eight stalls, a bandstand and a pylon sign |
| **The Foundry** | east | wide shallow warehouses, steel rails and brick smokestacks with red aircraft lights |
| **The beach** | west | a wide sand slope from the city edge to the shoreline |
| **Pier 9** | west, at `z = 70` | a long deck with a ramp, lamps, warehouses and the lighthouse |

Buildings use eight facade palettes with punched, ribbon and glass window
patterns, floor bands, lit rooms with blinds and curtains, rooftop tanks and
antennas, emissive storefronts and neon boards. Landmarks include the Sunset
Hotel tower, Casa Luna on the beach, Motor Row, the Luna Plaza fountain, the
radio mast, the Vega Strip arch, **Solano Fuel**, Pier 9 and its working
lighthouse.

The beach and pier stay at the west edge of the map. The player bounds are
generous enough to include the pier; the city limits are
`x -142..358`, `z -250..250`, and the shoreline is at `x = -232`.

**The city limits are visible.** Three steel hoardings close the north, south
and east edges of the street grid — merged into one vertex-coloured mesh in
`world/edge.js`, standing on the world bounds at `northAt 246.6`,
`southAt -246.6` and `eastAt 354.6` — with yellow-and-black hazard stripes
across each road mouth and solid colliders behind them. A car driving at an
edge hits the visible wall and stops before the invisible clamp; it stays
drivable and backs away cleanly. The collider blocks traffic and the player
alike, so nothing can slip through a seam between wall panels.

## Solano Mall and the lot

Block `(54, 0)` is the mall district. The building is **32 × 16 m** at
`x 38–70, z 0–16` in a **two-storey 8.3 m shell**, with 0.5 m walls, a 3.2 m
main door on the Vega Strip side and a matching lot door on the parking side.
Both doors are open pedestrian gaps; every vehicle is refused the whole
footprint by `world.vehicleBlocked`, so cruisers and civilian cars stay
outside while officers and shoppers walk in. Inside, the ground floor keeps
the 4.2 m clearance under the upper slab, six shop bays (jewelry,
electronics, clothing, pharmacy, cafe, arcade), a vendor counter and six
food-court tables with **24 chairs**, all of them seats in the shared
registry. Three point lights and emissive troughs light the hall, and the
automatic glass doors part when the player is within 3 m.

The **upper floor** sits at `y = 4.5` (slab top, 0.28 m thick) as a ring
around an open atrium void at `x 46–60, z 4–11.5`, with glass railings and
neon handrails. Two escalator runs stand in the atrium: **up** at `x = 53.1`
and **down** at `x = 55.5`, from the ground landing at `z = 4.4` to the upper
landing at `z = 11.4` (4.34 m rise over 7 m). The 60 step boxes are two
instanced step bands scrolled by simulation time; the balustrades, landing
plates and handrails are merged static geometry. Upstairs are two shopfronts
on the north band (**HALO SPORTS** and **PAPER TIDE**), the **SKY CAFE**
corner on the south band, planters and six rail-side benches with **twelve
seats** (`kind: 'mall'`, `level: 1`, `playerSeat: false`, `y = 4.5`).

The player can never go upstairs. A waist-high **STAFF ONLY** gate stands at
each lower landing; its 2.2 m collider is `playerOnly` (it blocks the player
and vehicles, and `world.resolveCircle` skips it so scripted shoppers can
walk to the escalator foot, while `world.collides` still reports it). The
slab and railings live in `world.sightColliders` only: `raycast` and
`clipCamera` treat them as solid, so a shot from the hall floor stops at the
slab and the camera never clips through it, while `collides` and every
ground actor pass underneath.

The **26-stall parking lot** fills the back half of the block
(`z -16–0`), thirteen stalls in each of two rows around a 6 m aisle. Most
stalls hold static cars drawn as one instanced body per model plus a shared
wheel mesh; each occupied stall owns a solid collider. Occupancy follows the
clock: about 20% at night, 35% at dawn, 65% in the day and 90% at dusk, with
changes staggered over a few seconds. Five real cars wait near the entrance.
Press **E** beside a static car to steal it into a real drivable Vehicle; the
stall's instance and collider both go away until the next city reset. Stop a
car in the teal valet zone and press **E** to park it, then press **E** at the
podium to bring it back to the entrance. **F** still leaves the car
unconditionally.

Sittings extend past the mall: the Luna Plaza benches, the pier benches and
the beach loungers are all in the same `world.seats` registry, so **E** works
at any free chair, bench or lounger. Crowd shoppers reserve mall chairs for
20–60 in-game minutes and stand up when they panic, flee or die.

The mall is lit, busy and enterable at every hour. At night four shoppers and
one seated shopper remain; dusk brings thirty shoppers and seven occupied
chairs. About 40% of shopper routes ride up: the shopper walks the ring
corridor to the up escalator, rides to `y = 4.5`, walks the upper band, takes
the down run and leaves at ground level. A panic or death mid-ride clears the
ride, snaps the shopper to the nearer landing's floor and trims the route to
that floor, so a body never floats mid-shaft. A shopper that panics upstairs
runs the ring corridor to the down escalator's landing and rides it to the
ground floor before fleeing on, never cutting across the atrium void, and its
route resumes from the next ground-floor leg. The jewelry register on the
west counter starts the one robbery each city reset: three wanted stars, two
hostile guards, a panicking crowd and a $650–950 cash drop.

## Solano Fuel

Block `(-108, 0)` is the Solano Fuel station, on the north-west corner of the
x=-81 road. A **16 × 20 m canopy** on four 0.5 m columns covers two 6 m pump
islands at `z = -8` and `z = +8`; each island carries two pumps, for four
nozzles. The kiosk is **10 × 8 m** at `x = -120` with an east door, a north
service-bay roll-up door, a lit sign and a price board (`FUEL 1.89 · DIESEL
2.05 · AIR FREE`). An air/water stand sits at `(-116, 13)`. A **service lane**
runs at `x = -92` from the entry curb cut at `z -20..-16` to the exit at
`z +16..+20`, edged by cream lines at `x = -94.1` and `-89.9` with a dashed
centre line, three forward arrows on each run, and **ENTER** and **EXIT**
paint decals at `(-86.0, -18)` and `(-86.0, 18)`.

The two pads sit **centred beside the islands** at `(-100, -10)` and
`(-100, +10)`, yaw `-π/2`, with the nozzles at the island centres
`(-100, ∓8)` — 2.0 m from pad centre to nozzle, inside the 3.5 m SERVICE
reach. The canopy, kiosk, pump islands, columns and air stand are solid
normal colliders. The pads and both curb cuts are clear at a car's width, and
the forecourt stays drivable; the two east canopy columns stand just inside
the painted lane, so the NPC approaches thread east of them.

The station's two pads are real slots. About **22%** of ambient cars spawn
with a low tank; a flagged northbound car in the **outer lane** (`x = -86.0`)
of the x=-81 road pulls in, docks through a short proportional controller
until it settles within **6 cm and 0.02 rad** on the pad line (a natural
settle — the exact-pose fallback counter stays zero), waits **4–6 s** while
the body is held square on the mark, fills, then loops around the kiosk
following the paint and merges back into the outer lane at `(-86.0, 18)`.
Cars bound for pad 0 (south) peel off at `(-88.5, -18)`; pad-1 cars (north)
run up the entry lane to `z = 9` and swing in south of the south-east canopy
column at `(-98.3, 10.5)` before lining up on the pad, so no approach leg
crosses an island or column collider. The pull-in follower caps its steer
command at the angle that yields a **4.5 m turn radius** at the car's current
steering limit (it binds only for the sports car, whose tighter steering
overshoots the pad-1 swing), and the dock ends in a PD stage once the car is
within 0.4 m laterally, 0.2 rad of heading and 3.5 m ahead of the mark, which
closes the last centimetres pure pursuit cannot.
Only the sedan, taxi, sports and muscle divert; the van and pickup drive
past. Both pumps can be busy at once, a pad occupied by a parked player car
is skipped and never snapped onto, and a third flagged car keeps rolling
instead of queueing in the road. A jammed station car reverses and retries;
only after **20 s** of failure, and only when `traffic.canRecycle` says it is
outside the camera frustum and well away, may it be recycled — a visible jam
never pops. The station is also its own `?shot=station` scene with a car on
pad 0 and one on the approach.

## Harbor Works

The south beach carries the **Harbor Works** container terminal: a fenced
**78 × 42 m** concrete yard (`x -226..-148`, `z 196..238`, pad height 0.06)
with **35 stacked freight containers** in three rows, **two gantry cranes**
whose trolleys slide a hanging container along the bridge, a warehouse office,
three forklifts (one driving a painted yard loop), yard lights on the shared
glow field and an anchored **cargo ship** with deck freight and lit windows in
the water south-west of the yard. The east gate opens onto the road; the
fence, stacks, crane legs and shed are real colliders, and the pad is the
yard's ground height, so feet and tyres sit on the paint. The whole district
is eight draw calls (one merged static mesh, one per crane trolley and yard
forklift, two for the ship, two single-sided planes for the gate sign sharing
one canvas texture so it reads from both approaches), frustum-culled away from
the city shots, and it consumes no world RNG, so the seeded city is unchanged.

Driving any vehicle into the teal **dispatch ring** beside the office loads
one of four rotating freight contracts — Foundry steel, Motor Row parts, mall
freight, fuel drums — each with a clock scaled to the run, a base payout, a
capped speed bonus and a clean-run bonus for an undamaged vehicle. The
challenge card and a gold destination beacon carry the run; completed count,
best time and rotation persist in the save. See
[story and free roam](story.md#free-roam).

## The living clock

`environment.js` owns one clock and the palette it drives. A New Game starts
at **18:00 on day four**; the clock runs **five in-game minutes per two real
seconds** (`CLOCK_MINUTES_PER_SECOND = 2.5`), so a full day takes **9.6 real
minutes** and the HUD's `DAY n · HH:MM` line advances through it. Continue
restores the saved minute and day, and midnight rolls the day counter. The
traffic signals are separate: they keep their real-time 18 s cycle, and the
clock is a time-of-day indicator, not a signal clock.

| Period | Clock | What the palette does |
| --- | --- | --- |
| Dawn | 05:00–07:00 | rose fog, a low amber sun, windows and lamps half on |
| Day | 07:00–17:00 | pale blue sky, a high white sun, windows and neon dimmed, no lamp pools or headlight beams |
| Dusk | 17:00–19:00 | orange horizon, long shadows, windows and signs coming up |
| Night | 19:00–05:00 | the indigo-to-magenta sky, the moon and stars, full neon, lamp pools and headlights |

Each boundary gets a sixty-minute smoothstep blend. The palette is one blend
of fog colour and distance, hemisphere and ambient light, sun direction and
warmth, exposure, sky texture crossfade, star opacity, moon and sun sprites,
window emission, crown and pier neon, street-lamp colour and pools, car
headlight brightness, and water tint and sparkle. Night keeps the moon, the
magenta band of city light pollution on the horizon, cool moonlight plus warm
emissive windows, instanced pools under the streetlights and blade signs, the
scrolling water, the turning lighthouse beam and drifting clouds.

A `?shot=` capture pins the clock at **23:41** so the screenshots are
repeatable; `?time=HH:MM` overrides it for any shot or free-play load. The
daylight roadblock screenshot is the same blockade pose captured with
`?time=10:30`, so the four-image contact sheet shows both ends of the living
clock.

## The shoreline

The visible sand starts at the city edge and ends at `WORLD.shorelineX`
(`-232`). It falls 0.45 m from the city edge to the water with a ripple no
deeper than 1 cm, and the mesh is segmented finely enough that the slope
reads smooth. A darker wet-sand strip fades nine metres inland from the
waterline, and the foam line sits on the water edge itself. Every visible
sand metre east of the shoreline is walkable; `world.collides` blocks only
west of it (except on the pier deck and its ramp).

The earlier build let the sand mesh run about 16 m west of the walkable line,
so a visible sand shelf sat over water and the beach read uneven. Both are
fixed: the sand geometry stops at the shoreline and the profile is one
smooth slope.

Ambient traffic stays on the road grid. A car whose ai axis is `x` drives
along a z road line and a car whose axis is `z` drives along an x road line;
the old mapping spawned z-axis cars at `x = -189` and `x = -243` on the
beach, where they queued at phantom signals. An off-grid stray is recycled
when it is out of view, otherwise put back on the nearest clear lane with
`rehomeOrRecycle` — it never stays on the sand and never vanishes in front of
the player.

## Traffic and the crowd

`traffic.js` keeps up to **18 cars** in the grid lanes and fills the blocks
with up to **168 pedestrians**:

- a **64-walker** sidewalk crowd that loops the block edges;
- **28 people** on the beach and the pier;
- up to **30 mall shoppers** at dusk, four at night, with seven chairs taken;
- **two valets** at the mall lot podium and crosswalk pedestrians.

**Sidewalk life.** `social-spots.js` anchors eight street benches (two seats
each, `kind: 'street'`, built in `world/props.js` with a collider and a bin
beside every second bench) and twelve spots: five chat groups of two or three,
three smoking corners and four bench groups. Every bench sits in the
kerb-side strip of its block — 1.45 m in from the kerb and 1.15 m off the
walker loop line — so it never blocks the sidewalk loop, and its two seats
sit 0.95 m in front of the anchor, clear of the bench collider so a player
can stand up and walk away. `social-life.js` fills the spots on every city
reset (a live New Game or Continue, as well as the shot staging), refills
spots 30–140 m from the player every 0.5 s while the sidewalk count is under
64, and despawns social walkers farther than 190 m. Chat partners face the
group centre; smokers face outward and puff a small seeded smoke cloud
through `effects.smokePuff(..., { rng })` every 2–4 s; bench sitters walk to
their seat before sitting, stand up where they sat, wander one clear step and
walk back, and sit again after 20–60 in-game minutes. Social pedestrians are
ordinary crowd members (mode `social`), so they remain shootable, lootable
and panic-capable, and panic frees their seat. The crowd is drawn through
**thirteen** instanced meshes (eight body parts, a face, hands, shoes, a
shopping bag and a cigarette shown only while a smoker's hand is up). Every
pedestrian, foot officer and mission enforcer — like Rae — carries eyes, brows,
nose, mouth, ears, hands and shoes: the crowd's face, hands and shoes are three
of those instanced parts, while each officer and enforcer carries a
vertex-coloured anatomy mesh (an officer's holds the face and the hands at the
real arm ends, with the shoes merged into the leg pivots; an enforcer's is the
face on the head group, with the hands merged into the forearm meshes).

**Pedestrian recovery.** A walker whose step is wedged — a deflected step or
an unreachable target — accumulates `blockedTime`; after **1.2 s** `recoverPed`
re-aims it (the next clear corner on its block, a fresh beach target, the next
mall waypoint, or the spot anchor in a clear straight line for a social
walker — a social walker whose anchor or straight line is blocked is
despawned and its spot freed), so no pedestrian stays frozen against a wall
or a planter. Paused, seated, mall and guard pedestrians and armed hostiles
are exempt.

**Smart traffic.** Every road carries **two lanes per direction**, left-hand
traffic, at offsets **1.8 m** (inner) and **5.0 m** (outer) from the
centreline (`traffic-lanes.js`). A car follows its lane line, brakes for the
stop line on amber and red, keeps a lane-relative gap to the vehicle ahead,
yields to the player on foot and to any crosser in its forward cone, and
rolls its route at each intersection (`traffic-routing.js`): **60%** straight,
**25%** near-side (left) turn, **15%** far-side (right) turn, with a forced
turn at the last cross road and never a target lane off the map. Turns follow
a cubic Bezier polyline by pure pursuit; a far turn waits at the stop line —
even on green — while an oncoming vehicle is inside or within 25 m of the
intersection. A car blocked by a stopped leader for **2 s** changes to the
adjacent lane (drifting at most 1.2 m/s, cancelled if the target lane fills),
and a car blocked for **6 s** — or stationary with no reason for 8 s — backs
up for 1.6 s and retries, up to three times, before waiting. Ambient cars
spawn only 60–170 m from the player and outside the camera frustum (+12 m
margin), and are recycled only past 260 m, or past 110 m and outside the
frustum (+10 m margin); nothing pops in view. The opening and story cars stay
where they are, as stopped obstacles the traffic overtakes. About 22% of
ambient cars carry a low tank and divert into Solano Fuel from the outer lane
when a pump is free; the rest never stop at the kerb — there is no roadside
parking.

Every one of the **100 intersections** has a visible signal
(`traffic-signals.js`): a pole and two heads, one colour-and-axis instanced
lamp set each, and a small night pool. The lamps and the car rule call the
same `signalState()` — green for 7.5 s, amber for 1.5 s, red for the other
axis — so a driving light and a stopping car cannot disagree. The minimap
mirrors the traffic with vehicle blips, and the HUD reports the live car and
walker counts.

Pedestrians never walk through a building. `world.resolveCircle()` pushes the
walker out of the nearest collider and `walkToward()` tries the full step,
then x-only, then z-only, then stops and lets the block loop pick another
corner. Foot officers and mission enemies use the same resolve, so a chase
around a corner slides along the wall instead of clipping through it. The
1.2 s recovery above closes the last gap: a walker wedged against a building
or prop re-targets instead of standing there, and a 60 s sweep leaves no live
walker inside a collider.

## Performance

A typical 1280×720 frame in this build uses **409 draw calls** at the chase,
**412** at the daylight roadblock, **228** in the mall interior, **355** on
the title, **419** in the Pier 9 heist still and **247** at the Solano Fuel
station, all inside the wave ceilings (430 chase/blockade, 260 mall, 380
title, 290 station; the heist ceiling is 430). On the same headless-Chrome
harness the measured median frame time was 7.60 ms at the chase, 7.70 ms at
the roadblock, 9.30 ms in the mall interior, 6.60 ms on the title, 6.90 ms in
the heist and 6.30 ms at the station (`node tools/capture.mjs --perf`); the
base `main` before this wave measured 404/407/225/352/408/244 draws and a
10.30 ms chase median, so the three new crowd parts, Rae's face and the one
anatomy mesh per officer or enforcer kept every shot inside its ceiling and
the chase median inside the 1.3× budget. Static glows share one instanced
billboard field (`glow-field.js`), each car's four wheels are one instanced
mesh, the static parking bodies are six instanced meshes plus one shared wheel
mesh, the upper mall adds merged shell/shop/furniture meshes and one instanced
escalator step band, and the Air 1 airframe is merged per material. The four
screenshots currently report 228–412 draw calls each.

## Where this lives

- `game/src/config.js` — the seed, road lines, block centres, world bounds,
  beach and pier geometry, clock constants.
- `game/src/world.js` — the `World` class and construction order, with the
  builders in `game/src/world/` (`query`, `sky`, `ground`, `city`,
  `landmarks`, `pier`, `props`, `shared`).
- `game/src/world-kit.js` — the shared geometry/material helpers.
- `game/src/mall.js`, `game/src/mall-upper.js` — the two-storey mall shell,
shops, food court, doors, register and 24 ground seats; the upper slab, atrium
railings, two escalators, staff gates, upper shops, cafe and 12 upper seats.
- `game/src/parking.js` — the 26 stalls, instanced static cars, occupancy,
  theft and the player valet.
- `game/src/gas-station.js` — the Solano Fuel canopy, islands, kiosk, lanes,
  colliders, pump slots and the NPC pump flow.
- `game/src/world/harbor.js` — the Harbor Works terminal: merged yard,
  container stacks, gantry cranes, forklifts and the cargo ship.
- `game/src/harbor-jobs.js` — the pure freight contract table, clock and
  payout math.
- `game/src/fuel.js` — the tank constants, drain, percent and service quote.
- `game/src/mall-life.js`, `game/src/robbery.js` — the shopper schedule and
  escalator rides, and the jewelry robbery.
- `game/src/social-spots.js`, `game/src/social-life.js` — the bench and
  social-spot anchors and the chat/smoke/bench lifecycle.
- `game/src/interactions.js` — the contextual **E** layer.
- `game/src/environment.js` — the clock, palettes, boundary blend and
  `?time=` parsing.
- `game/src/traffic.js` plus `traffic-cars.js`, `traffic-lanes.js`,
  `traffic-routing.js`, `traffic-peds.js`, `traffic-crowd.js` and
  `traffic-signals.js` — lane geometry, turn routing, the car state machine,
  the crowd, signals and collision-aware walking.
- `game/src/glow-field.js`, `geo.js` — instanced glow billboards and the
  shared mesh/facade/sign factories.
