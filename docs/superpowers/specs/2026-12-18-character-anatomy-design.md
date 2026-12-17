# Character anatomy: complete faces, hands and feet for Rae, the crowd and foot officers

Status: proposed — 2026-12-18. Base `main` at `f2fc215`. Branch `character-anatomy`.

## Why

The city-life wave gave the city a two-storey mall, sidewalk life and smart
traffic; the characters are now the last place where the world still reads as a
placeholder. From the player camera, Rae's head is a dark visor bar over a bare
skull, with a single ear and sphere hands. Every pedestrian — all 168 crowd
slots, including shoppers, mall guards, valets, mission crew and ejected
drivers — is instanced boxes: a blank sphere head, arm boxes that stop at the
wrist and leg boxes that end at the ground. Foot officers are a bare sphere
head too. The player asked for characters that look like they have complete
organs and senses: eyes, ears, nose, mouth, hands with fingers, feet/shoes and
a neck.

Goal: every human character in the game visibly has the sense organs and limbs
of a complete person, at the low-poly fidelity the game already uses, without
crossing the draw-call ceilings. The "Build 1.0" title text is also bumped on
every published wave; this wave bumps it to **Build 1.0.1**.

## Scope

Affected models (all three human models in the game):

1. **Rae, the player** — `game/src/humanoid.js`. One non-instanced mesh
   hierarchy, seen close-up by the third-person camera and in every
   screenshot.
2. **The crowd** — `game/src/traffic-crowd.js`. Ten `InstancedMesh` parts,
   `MAX_PEDS = 168` slots, written by `Crowd.write(ped)`. Used by every
   `traffic.spawnPed` pedestrian: loop/cross/idle walkers, beach wanderers,
   mall shoppers, social pedestrians, robbery guards, valets, mission crew,
   ejected drivers and armed witnesses.
3. **Foot officers** — `game/src/police-units.js` (`Officer.build()`). A small
   number of non-instanced navy-uniform meshes.

Not affected: Air 1, vehicles, the crowd's simulation (traffic-peds.js), the
HUD, the minimap.

Non-goals and anti-goals:

- **No gameplay senses change.** Vision cones, hearing, line-of-sight
  witnesses are a separate future wave (they would change panic/witness rules
  and their tests). This wave is purely what the characters look like.
- **No new RNG draws.** The seed stream must not move: `spawnPed` draws its
  spec (cloth, pants, skin, hair, hatColor, bagColor) in a fixed order that
  the 517 E2E checks rely on. New colours derive only from those existing
  spec fields; no new `traffic.rng` calls, no new ped fields.
- **No new textures, no new dependencies, no build step.** Geometry only
  (boxes, spheres, cylinders, small cones), merged with the existing
  `mergeGeometries` from `game/src/geo.js`.
- **No rig/API break.** `humanoid.head`, `humanoid.torso`,
  `humanoid.arms.{left,right}.{shoulderPivot, elbowPivot}`,
  `humanoid.legs...`, `humanoid.group`, `crowd.meshes` (existing names) and
  `crowd.capacity` / `MAX_PEDS` keep their names and hierarchy; the melee,
  knockdown, seated, aim and walk checks depend on them. `Officer.muzzle`
  and the officer's behaviour stay unchanged.
- **Draw-call ceilings stay** (`docs/guide/city.md`): 430 chase/blockade,
  260 mall, 380 title, 290 station. Budget for the crowd: **+3 draw calls**
  (10 → 13).
- **No anatomy on vehicles, aircraft or the HUD**; no cloth-damage, blood or
  dismemberment.

## Constraints and current numbers

- Draw calls today (capture `--perf`, 60-frame median): chase 404 / 10.30 ms,
  blockade 407 / 10.30 ms, mall interior 225 / 12.60 ms, title 352 / 11.40 ms,
  station 244 / 6.70 ms, heist 408. Adding 3 crowd parts takes every shot to
  at most +3 (407/430, 410/430, 228/260, 355/380, 247/290) — all under their
  ceilings with ≥ 20 to spare.
- Crowd parts today: `torso`, `head`, `hair`, `armLeft`, `armRight`, `legLeft`,
  `legRight`, `hat`, `bag`, `cig` — each an `InstancedMesh` with
  `instanceMatrix.count === 168`. `writePart(name, slot, x, y, z, rotationX)`
  composes `base * local` (base carries position, yaw, fall tilt, bob and
  per-ped scale); `hide(slot)` zeroes every mesh's `slot`; `setColors(slot,
  spec)` sets per-instance colours.
- Tests that pin the crowd: test 10 (`tools/e2e/groups/03-crowd.mjs`, around
  line 177) asserts `crowd.capacity === 168` and that **every** mesh's
  `instanceMatrix.count === 168`; test 32 (`09-social-life.mjs`) asserts
  `crowd.meshes.cig.instanceMatrix.count === 168`. Both must be updated for
  the paired meshes (see below).
- Geometry helpers: `mergeGeometries(parts)` in `game/src/geo.js` (re-exported
  by `world-kit.js`) merges an array of geometries into one; it is used by
  the world props and the gas station.
- E2E harness: `node tools/test-npc-loot.mjs [--only "<text>"]`; groups live
  in `tools/e2e/groups/NN-name.mjs` and are registered in
  `tools/test-npc-loot.mjs` (`ALL_TESTS`). `window.__neon.debug` exposes
  `player`, `traffic`, `police` (`spawnOfficerAt` is used by test 6),
  `world`, `mallLife`, `socialLife`. `neon.advance(seconds)` ticks the game.
- Media: `node tools/capture.mjs [--perf]` writes the four screenshots
  (`screenshots/1..4`) and the gallery stills (`docs/media/heist.jpg`,
  `docs/media/station.jpg`), JPEG 1280×720 ≤ 256 KiB. `node
  tools/capture-media.mjs` re-records `docs/media/overview.gif` and
  `docs/media/combat.jpg`. All show characters and must be regenerated.
- Build text: `game/index.html` title side panel,
  `<span><strong>Build 1.0</strong> · The Solano story</span>` — the only
  place the build number lives. `main.ts --check` caps dossier text at
  160 KiB (currently 159.9/160.0 and truncated by the dossier builder), so
  added source text does not break the check.

## Approaches considered

- **A — complete anatomy for all three models (chosen).** Rae gets a full
  face (eyes, brows, nose, mouth, two ears) and hands with fingers; the crowd
  gets merged ears/nose/neck plus three instanced parts (`face`, `hands`,
  `shoes`, +3 draw calls); officers get the same features as child meshes.
  Every character reads as a complete person; cost stays inside the draw-call
  budget.
- **B — only Rae detailed.** Zero draw calls and the most visible single
  change, but all 168 pedestrians and the officers keep blank sphere heads,
  so the city still looks faceless. Rejected: the request is about characters
  in general, and the instanced approach fits the budget.
- **C — gameplay senses.** Vision cones, line-of-sight witnesses and hearing
  radii. Changes gameplay and several existing tests; a separate wave. Not
  part of this work.

## Design

### 1. Rae (`game/src/humanoid.js`)

All coordinates are head-group local, on top of the existing skull (sphere
r 0.175, scaled 0.94 × 1.06 × 0.92 at y 0.12; hair cap, bun, ponytail
unchanged).

- **Visor**: the dark bar currently at the eye line (y 0.135) and its teal
  shine hide the eye area. Re-seat the same two boxes as a **pushed-up visor
  band on the forehead** (above the brows, e.g. y ≈ 0.24–0.26, wrapped on the
  front of the skull, slight tilt) so the neon courier accent stays and the
  eyes are fully visible.
- **Eyes** (per side ±1): a warm-white eye white (flattened sphere or box,
  ~0.05 wide × 0.038 tall), a dark pupil/iris in front of it (~0.022), an
  upper lid line in skin/darker skin above each eye, and a brow bar in hair
  colour above it (slightly angled, outer end higher). Eyes sit on the front
  of the skull (z ≈ 0.14–0.16) at about y 0.16, spaced ±0.062.
- **Nose**: a small skin-coloured wedge (box tilted or 4-sided cone) at the
  centre (0, ~0.125, ~0.165), protruding in +z.
- **Mouth**: a thin rose/dark line (~0.085 × 0.016) at (0, ~0.07, ~0.15);
  optional tiny lower-lip highlight.
- **Ears**: replace the single right ear with a mirrored pair (loop side −1
  and 1) at the existing ear position (±0.165, 0.11, −0.01).
- **Hands**: replace the single sphere hand in each arm's `elbowPivot` with a
  hand group (child of `elbowPivot`, at the existing hand position ~ (0,
  −0.365, 0.015)):
  - palm box (skin, ~0.075 × 0.085 × 0.045);
  - four finger boxes hanging from the palm's bottom edge, slightly curled;
  - a thumb box on the inner side, angled out.
  The hand follows the elbow in every pose (walk, aim, stab, seated).
- Name every new mesh (`eye-white-left`, `pupil-left`, `brow-left`, `lid-left`,
  `nose`, `mouth`, `ear-left`, `ear-right`, `hand-left`, `hand-right`, fingers
  `finger-1..4`, `thumb`) so E2E checks can find them without indices.

Unchanged: torso, jacket, collar, bag, holster, belt, legs, shoes, all
animation code and props.

### 2. The crowd (`game/src/traffic-crowd.js`)

Thirteen instanced parts: the existing ten keep their names; three are added,
and the head geometry absorbs the skin-coloured features.

- **`head`** (existing mesh, skin instance colour): rebuild the geometry as
  one merged geometry — the current skull sphere **plus** two ears (small
  spheres or boxes at ±0.145, y ≈ 0.16), a nose (small box at (0, 0.135,
  0.15)), and a short neck cylinder below the skull reaching the torso top.
  Same origin convention as today (`translate(0, 0.16, 0)` etc.), so the
  existing `writePart('head', slot, 0, seated ? 1.08 : 1.36, 0, 0)` still
  places it. **No extra draw call.**
- **`face`** (new, capacity 168, **+1 draw call**): one geometry with vertex
  colours, material
  `MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })`, instance
  colour white. Contents at head-local positions on the front of the skull:
  two eye whites, two pupils, two brows (dark), one mouth line. Written with
  the head's transform: `writePart('face', slot, 0, seated ? 1.08 : 1.36, 0,
  0)`. Colours are fixed vertex colours (warm white 0xf1e9dc, dark 0x1a1420,
  brow 0x1d171f, mouth 0x7c3a3f).
- **`hands`** (new, capacity `2 * MAX_PEDS = 336`, **+1 draw call**): one
  hand geometry (mitten box/sphere ~0.06 with a thumb bump) translated to the
  arm tip in the arm's own local frame (arm geometry hangs from y −0.245 to
  −0.49 below the shoulder pivot; the hand sits at about (0, −0.50, 0.015)).
  Instance colour = `spec.skin`. Written with the arm's transform:
  index `slot * 2` = left hand (`writePart('hands', slot * 2, 0.262,
  seated ? 1.04 : 1.3, 0, seated ? -0.52 : -arms)`), index `slot * 2 + 1` =
  right hand (`-0.262`, `arms`).
- **`shoes`** (new, capacity 336, **+1 draw call**): one shoe geometry (box
  with the toe forward in +z and a thin sole, ~0.155 × 0.1 × 0.28) at the
  foot in the leg's local frame (leg geometry hangs from y −0.39 to −0.78
  below the hip pivot; the shoe sits at about (0, −0.81, 0.055)). Instance
  colour = a dark variant of `spec.pants` (e.g. `pants × 0.45`), so no new
  ped field or RNG draw. Written with the leg transforms: index `slot * 2` =
  left foot (same x/y/rotation as `legLeft`), `slot * 2 + 1` = right foot.
- **`setColors(slot, spec)`**: hands (both instances) = `spec.skin`, shoes
  (both) = darkened `spec.pants`, face = white.
- **`hide(slot)`** and the `write()` zeroing branches must zero **both**
  instances of paired meshes.
- Export `CROWD_PAIRED = ['hands', 'shoes']` (or an equivalent documented
  constant) so the tests can derive `capacity * 2` without hard-coding.
- Update the module header comment (ten → thirteen instanced meshes).

### 3. Foot officers (`game/src/police-units.js`)

`Officer.build()` adds, as plain child meshes of `this.group` (officers are
few; no instancing):

- **ears** (two small skin meshes at the head sides) and a **nose** (small
  box at the head front), next to the head sphere at y 1.74;
- a **face**: eye whites, pupils, brows, mouth — same style and colours as the
  crowd face, at the head's front (z ≈ 0.15), named meshes;
- **hands**: a palm + thumb box at the end of each arm (arms are static
  low-ready boxes tilted −0.72 rad at (±0.31, 1.32, 0.12); place hands just
  past the lower end, right hand near the gun, left hand at the side);
- **shoes**: a box shoe + sole on each leg pivot at the bottom.
- New materials go into the shared `officerMaterials` cache (`eyeWhite`,
  `faceDark`, `mouth`, `shoe`).

`muzzle`, movement, health and death behaviour are unchanged.

### 4. Build version text

- `game/index.html`: `<strong>Build 1.0</strong>` → `<strong>Build 1.0.1</strong>`.
- `docs/guide/building.md`: in the publish steps, one line: bump the Build
  text in `game/index.html` (patch level +1 for each published wave).
- A check asserts the served `index.html` contains `Build 1.0.1` (e.g.
  `await fetch('index.html').then((r) => r.text())` in a page test, or the
  title DOM `.title-side strong`).

### 5. Tests (E2E)

A new group file `tools/e2e/groups/12-character-anatomy.mjs` registered in
`tools/test-npc-loot.mjs`, shot `street` (the test body can spawn an officer
through `neon.debug.police.spawnOfficerAt` as test 6 does, and a pedestrian
through `traffic.spawnPed`):

- **Rae**: the head has both eye whites, both pupils, both brows, the nose,
  the mouth and both ears, on the front/sides of the head; each hand group
  has a palm, four fingers and a thumb, as children of the arm's `elbowPivot`;
  the visor sits above the eye line (no dark bar in front of the pupils).
- **Crowd**: `crowd.meshes` includes `face` (168), `hands` (336), `shoes`
  (336); after a pedestrian is spawned and written, the `hands`/`shoes`/
  `face` matrices for that slot (both paired indices) are non-zero and follow
  the arm/leg/head transforms; `crowd.hide(slot)` zeroes all of them; the
  head geometry's bounding box is wider than the skull alone (ears merged).
- **Officer**: a spawned officer has the named eye/pupil/brow/nose/mouth/ear
  meshes, two hands and two shoes.
- **Seated pose**: a seated pedestrian (`ped.sitting`) still places face,
  hands and shoes (nonzero matrices) — seated uses its own offsets in
  `write()`.
- **Build text**: the page HTML contains `Build 1.0.1`.
- Update test 10's crowd-mesh check (and the comment in `03-crowd.mjs`) for
  the paired meshes and the new names; update test 32's cig check only if its
  wording needs it (count stays 168).

### 6. Evidence, media and docs

- `node tools/capture.mjs --perf`: regenerate the four screenshots and the
  gallery stills; record draw calls and median frame times against the
  ceilings.
- `node tools/capture-media.mjs`: re-record `overview.gif` and `combat.jpg`.
- Docs: `docs/guide/city.md` (the "ten instanced meshes" paragraph → thirteen,
  what the new parts are; a line on faces/hands/shoes in the crowd
  description), `docs/guide/source-map.md` (humanoid.js, traffic-crowd.js,
  police-units.js descriptions), `docs/guide/testing.md` (new group
  description and the new E2E count), `docs/guide/building.md` (publish note
  for the Build text; perf numbers), `README.md` (E2E count; optional one
  line about faces in "A living city").
- Full gates: unit tests (27), full E2E (`node tools/test-npc-loot.mjs`),
  `MAKEFUN_OUTPUT_DIR=out node main.ts --check`.

## What is left to the builder

- Exact vertex sizes, offsets, tilts and colours within the description (the
  numbers above are targets, not pinned values).
- Whether the officer's head merges geometry or uses child meshes (children
  are fine).
- Exact test names, check counts and doc wording; the final E2E count.
- The `face` geometry detail on the crowd (how many boxes per eye etc.) as
  long as it is one instanced mesh with vertex colours.
