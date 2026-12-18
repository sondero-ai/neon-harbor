# Character anatomy: complete faces, hands and feet for every human character

Status: implemented, merged and deployed — 2026-12-18. Base `main` at `f2fc215`; branch `character-anatomy` (commits `f2470c1`..`35face4`) fast-forwarded into `main` at `35face4` and published to `gh-pages` as `5f510e6`; live at https://sondero-ai.github.io/neon-harbor/. Final whole-branch review: spec compliant, quality approved — 0 Critical, 0 Important, 9 Minor carried. Evidence: `node tools/capture.mjs --perf` chase 409/430, blockade 412/430, mall 228/260, title 355/380, heist 419/430, station 247/290 draw calls (medians 7.60 / 7.70 / 9.30 / 6.60 / 6.90 / 6.30 ms, clean console); E2E 552/552 checks `PASS: all checks passed` on the merged main tree (44 groups, twelve modules), 27/27 unit tests and `main.ts --check` PASS; the title panel reads `Build 1.0.1`. Deploy evidence: the live URL serves `Build 1.0.1`; `/src/humanoid.js` carries `rae-skull`, `/src/traffic-crowd.js` carries `CROWD_PAIRED`, `/src/police-units.js` and `/src/missions-actor.js` carry `anatomy`; live `?shot=start` (355 draws, label `Build 1.0.1`, Rae face/skull/hands true, crowd face/hands/shoes 168/336/336), `?shot=blockade` (414 draws) and `?shot=mall-interior` (227 draws) rendered in headless Chrome with a clean console.

## Why

The city-life wave gave the city a two-storey mall, sidewalk life and smart
traffic; the characters are now the last place where the world still reads as a
placeholder. From the player camera, Rae's head is a dark visor bar over a bare
skull, with a single ear and sphere hands. Every pedestrian — all 168 crowd
slots, including shoppers, mall guards, valets and ejected drivers — is
instanced boxes: a blank sphere head, arm boxes that stop at the wrist and leg
boxes that end at the ground. Foot officers and mission enforcers are bare
sphere heads too. The player asked for characters that look like they have
complete organs and senses: eyes, ears, nose, mouth, hands with fingers,
feet/shoes and a neck.

Goal: every human character in the game visibly has the sense organs and limbs
of a complete person, at the low-poly fidelity the game already uses, without
crossing the draw-call ceilings. The "Build 1.0" title text is also bumped on
every published wave; this wave bumps it to **Build 1.0.1**.

## Scope

There are **four** human models in the game; all four are in scope:

1. **Rae, the player** — `game/src/humanoid.js`. One non-instanced mesh
   hierarchy, seen close-up by the third-person camera and in the screenshots.
2. **The crowd** — `game/src/traffic-crowd.js`. Ten `InstancedMesh` parts,
   `MAX_PEDS = 168` slots, written by `Crowd.write(ped)`. Used by every
   `traffic.spawnPed` pedestrian: loop/cross/idle walkers, beach wanderers,
   mall shoppers, social pedestrians, robbery guards, valets, ejected drivers
   and armed witnesses.
3. **Foot officers** — `game/src/police-units.js` (`Officer.build()`). A small
   number of non-instanced navy-uniform meshes; two are staged in the `chase`
   and `blockade` shots.
4. **Mission enforcers (Thug)** — `game/src/missions-actor.js` (`class Thug`),
   a separate non-instanced model (sphere head + hair cap, box arms with no
   hands, box legs that end in a shoe box, no face/ears/nose). The mission
   stages create 5 enforcers and the Pier 9 heist 8; they are never
   `spawnPed` peds, so the crowd work does not touch them. `missions.enemies`
   holds them; `neon.debug.missions.spawnStagedEnemy(x, z)` stages one for
   tests (as test 5 does).

Not affected: Air 1, vehicles, the simulation (traffic-peds.js), the HUD, the
minimap.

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
  `mergeGeometries` from `game/src/geo.js` (it already merges vertex-coloured
  parts, as the world props do).
- **Merge the anatomy; do not add one mesh per feature.** The draw-call
  ceilings leave only ~23–26 spare calls on `chase`/`blockade`; one named
  child mesh per eye/brow/finger would blow them (two officers in a shot ×
  ~18 meshes = +36). Every new feature is merged into as few meshes as
  possible (see the design and the budget table), with vertex colours where
  colours differ. Tests use exposed mesh references (`humanoid.face`,
  `officer.anatomy`, `thug.anatomy`) and geometry bounding boxes, not
  per-feature node names.
- **No rig/API break.** `humanoid.head`, `humanoid.torso`,
  `humanoid.arms.{left,right}.{shoulderPivot, elbowPivot}`,
  `humanoid.legs...`, `humanoid.group`, `crowd.meshes` (existing names) and
  `crowd.capacity` / `MAX_PEDS`, `Officer.muzzle`, `Thug.head/torso/arms/legs`
  keep their names and hierarchy; the melee, knockdown, seated, aim and walk
  checks depend on them.
- **Hair caps may be reshaped.** The current hair caps cover the upper face
  (Rae's cap reaches y ≈ 0.08 front and sits proud of the skull; the crowd's
  and Thug's caps likewise), so a face placed on the skull would be buried in
  hair. The hair caps on Rae, the crowd and the Thugs are raised/opened at the
  front (a hairline above the brows) so the forehead and eyes are visible;
  buns, ponytails and hats stay.
- **Draw-call ceilings stay** (`docs/guide/city.md`): 430 chase/blockade,
  260 mall, 380 title, 290 station; the heist still is 408 and has no listed
  ceiling but must stay at or below 430.
- **No anatomy on vehicles, aircraft or the HUD**; no cloth damage, blood or
  dismemberment.

## Constraints and current numbers

- Draw calls today (capture `--perf`, 60-frame median): chase 404 / 10.30 ms,
  blockade 407 / 10.30 ms, mall interior 225 / 12.60 ms, title 352 / 11.40 ms,
  heist 408 / 7.60 ms, station 244 / 6.70 ms.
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
- E2E harness: `node tools/test-npc-loot.mjs [--only "<text>"]`; groups live
  in `tools/e2e/groups/NN-name.mjs` and are registered in
  `tools/test-npc-loot.mjs` (`ALL_TESTS`). `window.__neon.debug` exposes
  `player`, `traffic`, `police` (`spawnOfficerAt` is used by test 6),
  `missions` (`spawnStagedEnemy` is used by test 5), `world`, `mallLife`,
  `socialLife`. `neon.advance(seconds)` ticks the game.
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

- **A — complete anatomy for all four human models (chosen).** Rae gets a full
  face (eyes, brows, nose, mouth, two ears) and hands with fingers; the crowd
  gets merged ears/nose/neck plus three instanced parts (`face`, `hands`,
  `shoes`, +3 draw calls); officers and Thugs get the same features in one
  merged anatomy mesh each (+1 draw call each). Every character reads as a
  complete person; the measured budget stays inside the ceilings.
- **B — only Rae detailed.** Zero draw calls and the most visible single
  change, but all 168 pedestrians, the officers and the enforcers keep blank
  sphere heads, so the city still looks faceless. Rejected: the request is
  about characters in general, and the merged approach fits the budget.
- **C — gameplay senses.** Vision cones, line-of-sight witnesses and hearing
  radii. Changes gameplay and several existing tests; a separate wave. Not
  part of this work.

## Design

### 1. Rae (`game/src/humanoid.js`)

All coordinates are head-group local, on top of the existing skull (sphere
r 0.175, scaled 0.94 × 1.06 × 0.92 at y 0.12).

- **Hair**: keep the cap, bun and ponytail, but raise/open the front of the
  cap (hairline above the brows) so the forehead and eyes are not covered.
- **Visor**: the dark bar at the eye line (y 0.135) and its teal shine hide
  the eye area. Re-seat the two existing boxes as a **pushed-up visor band on
  the forehead** (above the brows, ~y 0.24–0.26, on the front of the skull,
  slight tilt) so the neon courier accent stays and the eyes are visible.
- **Face** — **one new mesh** `face` (vertex colours, child of `this.head`;
  `MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })`), `+1 draw
  call`; expose it as `this.face`:
  - two eye whites (warm white 0xf1e9dc, ~0.05 × 0.038) at about (±0.062,
    0.16, 0.145);
  - two pupils (dark 0x1a1420, ~0.022) in front of the whites;
  - two brows (hair-toned dark 0x1d171f) above the eyes, slightly angled;
  - one mouth line (rose/dark 0x7c3a3f, ~0.085 × 0.016) at about (0, 0.07,
    0.15).
- **Skull geometry becomes merged**: one geometry (skin material) merging the
  existing skull sphere with **two ears** (mirrored, at ±0.165, 0.11, −0.01 —
  replacing the single right ear mesh, which is removed), a **nose** (small
  wedge/box at about (0, 0.125, 0.165)) and thin **eyelids** above the eyes.
  Replaces the skull mesh and the ear mesh → net −1 mesh; no new draw call.
- **Hands**: replace the single sphere hand in each arm's `elbowPivot` with a
  merged hand geometry (skin material, same position/origin): palm box
  (~0.075 × 0.085 × 0.045) + four finger boxes hanging from the palm's bottom
  edge (slightly curled) + a thumb box on the inner side, angled out. One mesh
  per hand, as today → no new draw call. The hand stays a child of
  `elbowPivot`, so every pose (walk, aim, stab, seated) follows.

Unchanged: torso, jacket, collar, bag, holster, belt, legs, shoes, animation
code and props.

### 2. The crowd (`game/src/traffic-crowd.js`)

Thirteen instanced parts: the existing ten keep their names; three are added,
and the head and hair geometries are rebuilt.

- **`head`** (existing mesh, skin instance colour): rebuild the geometry as
  one merged geometry — the current skull sphere **plus** two ears (small
  spheres/boxes at ±0.145, y ≈ 0.16), a nose (small box at (0, 0.135, 0.15))
  and a short neck cylinder below the skull reaching the torso top. Same
  origin convention as today (`translate(0, 0.16, 0)` etc.), so the existing
  `writePart('head', slot, 0, seated ? 1.08 : 1.36, 0, 0)` still places it.
  **No extra draw call.**
- **`hair`** (existing mesh): raise/open the cap at the front (hairline above
  the brows) so the face is not covered. Same colour/instance transform.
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

`Officer.build()` — merged per officer, **+1 draw call per officer**:

- **head**: rebuild as one merged geometry (the officer's skin material):
  the sphere (r 0.17 at y 1.74) + two ears + a nose. Keep `this.head` as a
  reference to the mesh.
- **`anatomy`**: **one** merged geometry mesh with vertex-baked colours, a
  child of `this.group`, exposed as `this.anatomy` — face features (eye
  whites, pupils, brows, mouth at the head front, z ≈ 0.15), hands (palm +
  thumb box at the lower end of each arm: the arms are static low-ready boxes
  tilted −0.72 rad at (±0.31, 1.32, 0.12), right hand near the gun, left hand
  at the side) and shoes (box shoe + sole at the bottom of each leg pivot,
  y ≈ 0.06).
- Colours are baked into vertex colours, so no new shared materials are
  needed (or at most a small palette if the builder prefers).
- `muzzle`, movement, health and death behaviour are unchanged.

### 4. Mission enforcers (`game/src/missions-actor.js`, `class Thug`)

Same approach as the officer — merged per Thug, **+1 draw call per Thug**
(5 staged in the mission scenes, 8 in the Pier 9 heist still):

- **head**: rebuild the skull geometry as one merged geometry (the Thug's
  skin material): skull sphere (r 0.165) + two ears + a nose. Keep
  `this.head` (the group) and expose `this.headMesh` (the merged mesh).
- **hair**: raise/open the cap (currently a 0.58π sphere cap that covers the
  upper face) into a hairline above the brows; the boss accent headband stays.
- **`anatomy`**: **one** merged geometry mesh with vertex-baked colours (the
  Thug's skin/cloth colours), child of `this.group`, exposed as
  `this.anatomy` — face features (eye whites, pupils, brows, mouth at the
  head front), hands (palm + thumb box at the end of each arm: the arms are
  shoulder/elbow boxes ending about 0.28 below the elbow pivot; the right
  hand is near the gun), and shoes (the existing dark shoe boxes already
  exist on the knees; keep them, add nothing there unless the builder merges
  them into `anatomy` for consistency).
- Bosses (`this.boss`, the accent headband) and the gun stay as they are.

### 5. Build version text

- `game/index.html`: `<strong>Build 1.0</strong>` → `<strong>Build 1.0.1</strong>`.
- `docs/guide/building.md`: in the publish steps, one line: bump the Build
  text in `game/index.html` (patch level +1 for each published wave).
- A check asserts the served `index.html` contains `Build 1.0.1` (e.g.
  `await fetch('index.html').then((r) => r.text())` in a page test, or the
  title DOM `.title-side strong`).

### 6. Draw-call budget (worst case)

| Shot | Today | Crowd | Rae `face` | Officers (`anatomy`) | Thugs (`anatomy`) | Total | Ceiling |
|---|---|---|---|---|---|---|---|
| chase | 404 | +3 | +1 | +2 (2 staged) | 0 | 410 | 430 |
| blockade | 407 | +3 | +1 | +2 (2 staged) | 0 | 413 | 430 |
| mall interior | 225 | +3 | +1 | 0 | 0 | 229 | 260 |
| title | 352 | +3 | +1 | 0 | 0 | 356 | 380 |
| station | 244 | +3 | +1 | 0 | 0 | 248 | 290 |
| heist | 408 | +3 | +1 | 0 | +8 | 420 | 430 |

The builder measures the real numbers with `capture --perf`; any shot that
crosses its ceiling means the merged meshes were not merged (or a shot stages
more characters than listed) and must be fixed, not waived.

### 7. Tests (E2E)

A new group file `tools/e2e/groups/12-character-anatomy.mjs` registered in
`tools/test-npc-loot.mjs`, shot `street` (the test body spawns an officer
through `neon.debug.police.spawnOfficerAt` as test 6 does, a Thug through
`neon.debug.missions.spawnStagedEnemy` as test 5 does, and a pedestrian
through `traffic.spawnPed`):

- **Rae**: `player.humanoid.face` is a mesh with vertex colours; its
  geometry bounding box sits on the front of the head at eye height; the
  head mesh's geometry bounding box is wider than the bare skull (ears) and
  deeper in +z (nose); each arm's `elbowPivot` holds a hand mesh whose
  geometry is no longer a sphere-sized blob (fingers: bounding box height and
  count of vertices/positions exceed the old sphere); the visor mesh sits
  above the eye line (`y` of the visor mesh > eye-white `y` in the face
  geometry); the single-ear asymmetry is gone.
- **Crowd**: `crowd.meshes` includes `face` (168), `hands` (336), `shoes`
  (336) (`CROWD_PAIRED`); after a pedestrian is spawned and written, the
  `hands`/`shoes`/`face` matrices for that slot (both paired indices) are
  non-zero and follow the arm/leg/head transforms; `crowd.hide(slot)` zeroes
  all of them; the head geometry's bounding box is wider than the skull alone
  (ears merged).
- **Seated pose**: a seated pedestrian (`ped.sitting`) still places face,
  hands and shoes (non-zero matrices) — seated uses its own offsets in
  `write()`.
- **Officer**: a spawned officer exposes `anatomy` (a child mesh of its
  group with vertex colours) whose bounding box reaches the face front, the
  arm ends and the feet; its head mesh geometry is wider than the bare sphere
  (ears).
- **Thug**: a staged enemy exposes `anatomy` (child mesh, vertex colours) and
  a merged head; same bounding-box checks.
- **Build text**: the page HTML contains `Build 1.0.1`.
- Update test 10's crowd-mesh check (and the comment in `03-crowd.mjs`) for
  the paired meshes and the new names; update test 32's cig check only if its
  wording needs it (count stays 168).

### 8. Evidence, media and docs

- `node tools/capture.mjs --perf`: regenerate the four screenshots and the
  gallery stills; record draw calls and median frame times against the
  ceilings.
- `node tools/capture-media.mjs`: re-record `overview.gif` and `combat.jpg`.
- Docs: `docs/guide/city.md` (the "ten instanced meshes" paragraph → thirteen,
  what the new parts are; a line on faces/hands/shoes in the crowd
  description), `docs/guide/source-map.md` (humanoid.js, traffic-crowd.js,
  police-units.js, missions-actor.js descriptions), `docs/guide/testing.md`
  (new group description and the new E2E count), `docs/guide/building.md`
  (publish note for the Build text; perf numbers), `README.md` (E2E count;
  optional one line about faces in "A living city").
- Full gates: unit tests (27), full E2E (`node tools/test-npc-loot.mjs`),
  `MAKEFUN_OUTPUT_DIR=out node main.ts --check`.

## What is left to the builder

- Exact vertex sizes, offsets, tilts, hair-cap angles and colours within the
  description (the numbers above are targets, not pinned values).
- How the merged geometries are composed (which `BoxGeometry` /
  `SphereGeometry` parts, which colours baked as vertex colours) and how the
  `Thug`'s existing shoe boxes are handled.
- Exact test names, check counts and doc wording; the final E2E count.
