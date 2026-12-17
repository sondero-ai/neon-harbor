# City Life and Smart Traffic Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the reported street bugs and add the two-storey mall, sidewalk social life, and a smart lane/turn/overtake traffic system to Neon Harbor.

**Architecture:** Four phases on one branch. Phase 1 removes the two conflicting blade signs and rebuilds the Solano Fuel pads, paint and docking controller. Phase 2 adds universal pedestrian stuck recovery and a seeded social-life layer on the existing crowd. Phase 3 builds a real mall upper floor with scripted escalator rides and sight-only colliders. Phase 4 replaces the straight-lane car AI with a two-lane-per-direction lane model, route choices, Bezier turns, lane changes, recovery and view-aware spawn/despawn. Each phase has its own E2E group so a regression is caught before the next phase starts.

**Tech Stack:** Browser ES modules, Three.js (`game/vendor/three.module.js`), Node 22+ stdlib for tests and tools, no dependencies, no build step.

**Spec:** `docs/superpowers/specs/2026-11-27-city-life-smart-traffic-design.md`

**Status:** implemented, merged and deployed — 2026-12-17. Branch
`city-life-smart-traffic` (commits `9338246`..`7513e40`, including the final
review fix pass) fast-forwarded into `main` and pushed; published to
`gh-pages` (`79814cb`); live at https://sondero-ai.github.io/neon-harbor/.
Tasks 1–12 are complete.

**Evidence (2026-12-17):** 27/27 unit tests (3 fuel, 4 loot, 5 radio, 7 lanes,
8 routing); E2E 517 ok, 0 not ok, `PASS: all checks passed` on the merged main
tree (501 at Task 12 plus 16 checks from the final review fix pass);
`check PASS`. Draw calls / median frame: chase 404 / 10.30 ms (ceiling 430,
main 400 / 8.0–8.2 ms), blockade 407 / 10.30 ms, mall interior 225 / 12.60 ms
(ceiling 260), title 352 / 11.40 ms (ceiling 380), station 244 / 6.70 ms
(ceiling 290). Screenshots 1280×720 <= 182.9 KiB; GIF 800×450, 36 frames,
4.06 MiB.

**Deploy evidence (2026-12-17):** `main` pushed at `7513e40`; `gh-pages`
published at `79814cb` (mirror of `game/` plus `.nojekyll`); the live URL
serves the new build (`/src/traffic-routing.js` 200, `/src/social-life.js`
carries `walkLineClear`); the live `?shot=mall-interior` (224 draws, escalator
and upper floor visible) and `?shot=station` (244 draws) rendered in headless
Chrome with a clean console.

---

## Global Constraints

- Node 22 or newer; this machine has Node 24.14.1. No `package.json`, no install step, no new dependencies.
- All RNG is seeded. No `Math.random()` may affect a `?shot=` frame or a `neon.advance()` test. `Math.random()` remains allowed in existing combat/impact effects only.
- Keep every file under ~1,000 lines. New systems get purpose-named modules; no `utils.js`.
- Performance ceilings: chase <= 430 draw calls (currently ~400), mall interior <= 260 (currently 215), station <= 290 (currently ~251), title <= 380 (currently ~350). Chase median frame time <= 1.3x the current 60-frame median on the same headless harness.
- `MAX_PEDS` stays 168; social and mall peds share the existing budgets (64 sidewalk, 28 beach, 30 mall).
- No roadside/kerbside parking feature. No player access to the mall upper floor. No second pedestrian renderer.
- Code, comments, docs and commit messages in English; operator conversation in Bahasa Indonesia.
- Every task ends with `node tools/test-npc-loot.mjs` green for the phase it touched (use `--only` while iterating), plus `MAKEFUN_OUTPUT_DIR=out node main.ts --check` PASS before the wave is declared done.
- Existing baseline: 12 unit tests (3 fuel, 4 loot, 5 radio), 379 E2E checks, `check PASS`.

## Review Focus

These are the five failure modes the spec implies but no single feature visibly owns. Each line names the test that pins it.

1. **Player tries to use the mall upper floor.** Sitting under an upper bench, shooting at an upstairs shopper, or pointing the camera through the slab must not teleport, hit through the floor, or clip. Pinned by test 33 in Task 6.
2. **Panic or death while social or riding.** A seated social ped that panics, a shopper killed on the escalator, or a rider killed upstairs must release the seat, stop riding and clean up without a stale occupant or floating body. Pinned by test 34 in Task 7.
3. **The player blocks the station or stops on a pad.** A station car must wait or recover, never pop out in view; the player must still get a SERVICE prompt at the new pads. Pinned by tests 30 and 31 in Tasks 3 and 11.
4. **A pedestrian is in the crosswalk while a car turns.** The turning car must yield or stop and may not hit the crosser. Pinned by test 35 in Task 10.
5. **Spawn or despawn happens near the camera.** A car in the camera frustum may never be removed, and a new car may never appear inside it. Pinned by test 36 in Task 10.

---

## File Map

**Phase 1 — street and station**
- Modify `game/src/world/props.js` — skip the two landmark-block blade signs.
- Modify `game/src/gas-station.js` — pads, `PUMP_POINTS`, paint, docking, forecourt loop, jam recovery.
- Modify `game/src/geo.js` — transparent ground-decal texture helper.
- Modify `tools/e2e/groups/07-mall-station.mjs` — test 27 new pad positions.
- Create `tools/e2e/groups/08-street-station.mjs` — tests 29-30.

**Phase 2 — pedestrian life**
- Modify `game/src/traffic-peds.js` — blocked-time recovery, social mode, floorY hook, smoking flag.
- Modify `game/src/traffic.js` — `recoverPed`, `sidewalkCount`, `socialLife` wiring.
- Create `game/src/social-spots.js` — bench and social-spot data.
- Create `game/src/social-life.js` — social group lifecycle and per-ped update.
- Modify `game/src/traffic-crowd.js` — one instanced cigarette part.
- Modify `game/src/effects.js` — optional seeded RNG for `smokePuff`.
- Modify `game/src/world/props.js` — street benches, bins, colliders, seats.
- Modify `game/src/world.js` — `buildStreetBenches` call.
- Modify `game/src/main.js` — construct `SocialLife`.
- Create `tools/e2e/groups/09-social-life.mjs` — tests 31-32.

**Phase 3 — mall upper floor**
- Modify `game/src/world.js` — `sightColliders` list.
- Modify `game/src/world/query.js` — raycast and camera clip include sight colliders.
- Modify `game/src/mall.js` — taller shell, upper facade, call `buildMallUpper`.
- Create `game/src/mall-upper.js` — upper slab, shops, railing, escalators, gates, upper seats.
- Modify `game/src/interactions.js` — skip `playerSeat === false`.
- Modify `game/src/player.js` — `sitAt` uses `seat.y` when defined.
- Modify `game/src/mall-life.js` — upper routes, riding state, floorY, upper seats.
- Create `tools/e2e/groups/10-mall-upper.mjs` — tests 33-34.

**Phase 4 — smart traffic**
- Create `game/src/traffic-lanes.js` — lane constants and geometry helpers.
- Create `game/src/traffic-routing.js` — maneuver choice and turn polylines.
- Create `test/lanes.test.mjs`, `test/routing.test.mjs`.
- Modify `game/src/traffic-cars.js` — drive/turn/lanechange/recover state machine, view-aware spawn/despawn.
- Modify `game/src/traffic.js` — camera pass-through, lane-aware spawn wrappers.
- Modify `game/src/main.js` — pass camera to `traffic.update`.
- Modify `game/src/gas-station.js` — outer-lane divert and merge.
- Modify `game/src/shots.js` — staged drive/chase car into the inner lane.
- Modify `tools/e2e/groups/07-mall-station.mjs`, `tools/e2e/groups/08-street-station.mjs`.
- Create `tools/e2e/groups/11-smart-traffic.mjs` — tests 35-36.

**Docs and verification**
- Modify `README.md`, `docs/guide/city.md`, `docs/guide/driving.md`, `docs/guide/testing.md`, `docs/guide/source-map.md`.
- Modify `tools/capture.mjs` — optional `--perf` median frame time.
- Regenerate `screenshots/` and gallery stills.

---

### Task 1: Branch, baseline, and the two blade signs

**Files:**
- Modify: `game/src/world/props.js` (blade-sign section of `buildSigns`)
- Modify: `tools/test-npc-loot.mjs` (new group imports + `--only` filter)
- Create: `tools/e2e/groups/08-street-station.mjs`

**Interfaces:**
- Consumes: existing `buildSigns(world)` and the test harness `groups` arrays.
- Produces: `groups` in `08-street-station.mjs`; test names prefixed `test 29`.

- [x] **Step 1: Create the branch and tag the rollback point**

```bash
cd "D:/Proyek Penting/neon-harbor"
git switch main
git pull --ff-only
git tag pre-city-life-smart-traffic
git switch -c city-life-smart-traffic
git rev-parse --short HEAD
```

Expected: tag created at `bc66fb4` (or the current `main` if it has moved); branch checked out clean.

- [x] **Step 2: Run the baseline suites and record the evidence**

```bash
node --test test/fuel.test.mjs test/loot.test.mjs test/radio.test.mjs
node tools/test-npc-loot.mjs
MAKEFUN_OUTPUT_DIR=out node main.ts --check
```

Expected: 12 unit tests pass, `PASS: all checks passed` with 379 checks, `check PASS`. Record the numbers in the commit body. If any baseline fails, stop and report it before touching code.

- [x] **Step 3: Add a `--only` filter to the E2E harness**

In `tools/test-npc-loot.mjs`, rename the combined array to `ALL_TESTS` and filter it:

```js
const ALL_TESTS = [...g01, ...g02, ...g03, ...g04, ...g05, ...g06, ...g07, ...g08];
const onlyIndex = process.argv.indexOf('--only');
const only = onlyIndex === -1 ? null : process.argv[onlyIndex + 1];
const TESTS = ALL_TESTS.filter((test) => !only || test.name.includes(only));
```

Verify:

```bash
node tools/test-npc-loot.mjs --only "test 1"
```

Expected: only the test 1 group runs and prints its checks; no failures.

- [x] **Step 4: Write the failing blade-sign test**

Create `tools/e2e/groups/08-street-station.mjs`:

```js
// Phase 1 street and station checks: the two landmark-block blade signs are
// gone, and the Solano Fuel pads sit beside their islands.
export const groups = [
  {
    name: 'test 29: no blade sign hides a landmark sign',
    shot: 'street',
    body: function bladeSigns() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const scene = window.__neon?.scene;
      check('test 29: the scene is exposed', Boolean(scene));
      if (!scene) return results;
      const bladeAt = (x, z) => {
        let found = null;
        scene.traverse((object) => {
          if (!object.isMesh || object.geometry?.type !== 'PlaneGeometry') return;
          const width = object.geometry.parameters?.width;
          const height = object.geometry.parameters?.height;
          const p = object.position;
          if (width !== 2.7 || height !== 6.3) return;
          if (Math.abs(p.x - x) < 0.6 && Math.abs(p.z - z) < 0.6) found = object;
        });
        return found;
      };
      for (const [x, label] of [[-108, 'Solano Fuel'], [54, 'Solano Mall']]) {
        check(`test 29: no blade hangs at x ${x} on the south kerb`, bladeAt(x, 18.7) === null, `${label} sign is covered`);
        check(`test 29: no blade hangs at x ${x} on the north kerb`, bladeAt(x, 35.3) === null, `${label} sign is covered`);
      }
      for (const [x, z] of [[-54, 18.7], [108, 18.7], [-54, 35.3], [108, 35.3]]) {
        check(`test 29: the blade at ${x},${z} is still mounted`, Boolean(bladeAt(x, z)), 'blade disappeared');
      }
      return results;
    },
  },
];
```

Register it in `tools/test-npc-loot.mjs`:

```js
import { groups as g08 } from './e2e/groups/08-street-station.mjs';
```

- [x] **Step 5: Run the test to verify it fails**

```bash
node tools/test-npc-loot.mjs --only "test 29"
```

Expected: `not ok` for the four landmark-block blade checks; the four remaining-blade checks pass.

- [x] **Step 6: Skip the blade signs on the two landmark blocks**

In `buildSigns()` in `game/src/world/props.js`, filter the blade x list on both kerbs:

```js
// The gas-station and mall blocks carry their own lit fascia and facade
// sign. A blade on those blocks hangs in front of the landmark name, so the
// two landmark blocks are skipped on both kerbs.
const LANDMARK_BLOCKS = new Set([-108, 54]);
const bladeX = [-108, -54, 54, 108].filter((x) => !LANDMARK_BLOCKS.has(x));
```

Iterate `bladeX` in both loops. Keep the remaining four blades' titles and colours aligned to their original x values by selecting from the original title arrays with the kept indexes; no orphan titles or mismatched colours.

- [x] **Step 7: Run the test to verify it passes**

```bash
node tools/test-npc-loot.mjs --only "test 29"
```

Expected: every test 29 check is `ok`.

- [x] **Step 8: Run the full E2E suite**

```bash
node tools/test-npc-loot.mjs
```

Expected: `PASS: all checks passed` (existing 379 + new 8 checks).

- [x] **Step 9: Commit**

```bash
git add game/src/world/props.js tools/e2e/groups/08-street-station.mjs tools/test-npc-loot.mjs
git commit -m "fix: stop blade signs hiding the fuel and mall landmarks"
```

---

### Task 2: Station pads, SERVICE points, and painted entry/exit lanes

**Files:**
- Modify: `game/src/gas-station.js` (`PUMP_POINTS`, `PUMP_SLOTS`, paint section)
- Modify: `game/src/geo.js` (new ground-decal helper)
- Modify: `tools/e2e/groups/07-mall-station.mjs` (test 27 poses)
- Modify: `tools/e2e/groups/08-street-station.mjs` (test 30 pad checks)

**Interfaces:**
- Consumes: `canvasTexture` from `geo.js`; `PUMP_POINTS`/`PUMP_SLOTS` from `gas-station.js`; `atPump`.
- Produces: `PUMP_SLOTS = [{ x: -100, z: -10, yaw: -Math.PI / 2, pump: 0 }, { x: -100, z: 10, yaw: -Math.PI / 2, pump: 1 }]`, `PUMP_POINTS = [{ x: -100, z: -8 }, { x: -100, z: 8 }]`, named meshes `solano-enter-decal` and `solano-exit-decal`.

- [x] **Step 1: Write the failing pad and paint checks**

Append a test 30 to `08-street-station.mjs` (shot `'street'`):

```js
{
  name: 'test 30: the fuel pads sit beside the pumps with painted lanes',
  shot: 'street',
  body: function stationPads() {
    const results = [];
    const check = (name, ok, detail = '') => {
      results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
    };
    const neon = window.__neon;
    const station = neon?.gasStation;
    const world = neon?.debug?.world;
    const scene = neon?.scene;
    check('test 30: station hooks are exposed', Boolean(station && world && scene));
    if (!station || !world || !scene) return results;
    check(
      'test 30: pads are centred beside the islands',
      station.slots[0].x === -100 && station.slots[0].z === -10
        && station.slots[1].x === -100 && station.slots[1].z === 10,
      JSON.stringify(station.slots.map((slot) => ({ x: slot.x, z: slot.z }))),
    );
    check(
      'test 30: the nozzles point at the pads',
      station.pumps[0].x === -100 && station.pumps[0].z === -8
        && station.pumps[1].z === 8,
      JSON.stringify(station.pumps),
    );
    check(
      'test 30: both pads are clear for a car',
      world.collides(-100, -10, 0.9) === false && world.collides(-100, 10, 0.9) === false,
      'a pad overlaps a collider',
    );
    for (const name of ['solano-enter-decal', 'solano-exit-decal']) {
      const object = scene.getObjectByName(name);
      check(`test 30: the ${name} is painted`, Boolean(object) && object.material?.transparent === true,
        object ? 'material is not transparent' : 'missing');
    }
    return results;
  },
},
```

- [x] **Step 2: Run to verify it fails**

```bash
node tools/test-npc-loot.mjs --only "test 30"
```

Expected: pad, nozzle and decal checks fail; the hooks check passes.

- [x] **Step 3: Add the ground-decal helper to `game/src/geo.js`**

```js
/** A flat, transparent paint decal: cream text on transparent, no fill. */
export function makePaintDecal({ title, sub = '', width = 512, height = 256, color = '#f2ead7' } = {}) {
  return canvasTexture(width, height, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round(h * 0.42)}px "Arial Narrow", Arial, sans-serif`;
    ctx.fillText(title, w / 2, sub ? h * 0.38 : h / 2);
    if (sub) {
      ctx.font = `bold ${Math.round(h * 0.18)}px "Arial Narrow", Arial, sans-serif`;
      ctx.fillText(sub, w / 2, h * 0.76);
    }
  });
}
```

`canvasTexture` is already exported from `geo.js`; no repeat is needed.

- [x] **Step 4: Move the pads and nozzles**

In `game/src/gas-station.js`:

```js
export const PUMP_POINTS = [
  { x: -100, z: -8 },
  { x: -100, z: 8 },
];
export const PUMP_SLOTS = [
  { x: -100, z: -10, yaw: -Math.PI / 2, pump: 0 },
  { x: -100, z: 10, yaw: -Math.PI / 2, pump: 1 },
];
```

The pump-bay paint loops already read `PUMP_SLOTS`; update any literal comments that describe the old east-side pads. The player SERVICE reach (3.5 m) now measures 2.0 m from pad centre to nozzle.

- [x] **Step 5: Paint the entry and exit lanes and the two decals**

In the station constructor's paint section:

- Keep the service-lane edge lines at `x = -94.1` and `-89.9`.
- Add a dashed centre line down the service lane at `x = -92`, from `z = -16` to `z = 16`, in cream, broken every 2 m.
- Add three forward arrows in the entry run at `z = -16, -12, -8`, and three exit arrows at `z = 8, 12, 16`, all pointing north.
- Add the two decals:

```js
const enterDecal = new THREE.Mesh(
  new THREE.PlaneGeometry(3.2, 1.6),
  new THREE.MeshBasicMaterial({
    map: makePaintDecal({ title: 'ENTER' }),
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  }),
);
enterDecal.name = 'solano-enter-decal';
enterDecal.rotation.x = -Math.PI / 2;
enterDecal.rotation.z = Math.PI / 2;
enterDecal.position.set(-86.0, 0.03, -18);
group.add(enterDecal);
```

Mirror it for `solano-exit-decal` at `(-86.0, 0.03, 18)` with the rotation that reads from the road. Import `makePaintDecal` from `./geo.js`.

- [x] **Step 6: Update test 27 to the new pad poses**

In `tools/e2e/groups/07-mall-station.mjs` test 27:

- `atPump({ x: -96.5, z: -11 }, 3.5)` -> `atPump({ x: -100, z: -10 }, 3.5)`.
- `atPump({ x: -96.5, z: 11 }, 3.5)` -> `atPump({ x: -100, z: 10 }, 3.5)`.
- `world.collides(-96.5, -11, 0.9)` -> `world.collides(-100, -10, 0.9)`.
- `vehicles.spawn('sedan', { x: -96.5, z: -11, ... })` -> `{ x: -100, z: -10, ... }`.
- `vehicles.spawn('muscle', { x: -96.5, z: 11, ... })` -> `{ x: -100, z: 10, ... }`.
- The SERVICE quote stays `$123` because the car fuel/condition values are unchanged.

- [x] **Step 7: Run the focused tests**

```bash
node tools/test-npc-loot.mjs --only "test 27"
node tools/test-npc-loot.mjs --only "test 30"
```

Expected: both groups pass. If SERVICE fails, the pad is outside `atPump` reach; fix the points, not the reach.

- [x] **Step 8: Run the full suite and the entry check**

```bash
node tools/test-npc-loot.mjs
MAKEFUN_OUTPUT_DIR=out node main.ts --check
```

Expected: `PASS: all checks passed`; `check PASS`.

- [x] **Step 9: Commit**

```bash
git add game/src/geo.js game/src/gas-station.js tools/e2e/groups/07-mall-station.mjs tools/e2e/groups/08-street-station.mjs
git commit -m "fix: centre the fuel pads and paint the forecourt lanes"
```

---

### Task 3: Docking, the forecourt loop, and a jam that recovers

**Files:**
- Modify: `game/src/gas-station.js` (`approachFor`, `pulloutFor`, `updateCar`, removal fallback)
- Modify: `tools/e2e/groups/08-street-station.mjs` (docking and jam checks in test 30)

**Interfaces:**
- Consumes: `PUMP_SLOTS`, `station.slots`, `station.updateCar(car, dt)`, `car.setPose`, `car.pitch`, `car.roll`.
- Produces: `ai.mode` values `'pullin' | 'dock' | 'pump' | 'pullout' | 'drive'`; docked pose equals the slot pose.

- [x] **Step 1: Write the failing docking test**

Add to test 30 after the pad checks:

```js
const traffic = neon.debug.traffic;
const player = neon.debug.player;
traffic.carTarget = 0;
for (const car of [...traffic.cars]) traffic.removeCar(car);
for (const ped of [...traffic.peds]) traffic.despawnPed(ped);
player.teleport(-63, 27.3);
const flagged = traffic.spawnLaneCar('sedan', 'z', 1, -81, -30, 9, { fuel: 0.2 });
let pumpSlot = null;
for (let i = 0; i < 600 && !pumpSlot; i += 1) {
  neon.advance(0.1);
  pumpSlot = station.slots.find((entry) => entry.car === flagged && entry.phase === 'pump') ?? null;
}
const yawError = flagged && pumpSlot
  ? Math.abs(Math.atan2(Math.sin(flagged.yaw - pumpSlot.yaw), Math.cos(flagged.yaw - pumpSlot.yaw)))
  : 99;
check(
  'test 30: a docking car lands exactly on the pad line',
  Boolean(pumpSlot)
    && Math.hypot(flagged.position.x - pumpSlot.x, flagged.position.z - pumpSlot.z) < 0.08
    && yawError < 0.02
    && Math.abs(flagged.pitch) < 0.001
    && Math.abs(flagged.roll) < 0.001,
  JSON.stringify({
    x: flagged?.position.x, z: flagged?.position.z, yaw: flagged?.yaw,
    yawError, pitch: flagged?.pitch, roll: flagged?.roll,
  }),
);
```

- [x] **Step 2: Run to verify it fails**

```bash
node tools/test-npc-loot.mjs --only "test 30"
```

Expected: the docking check fails (the car stops within 1.5 m at an arbitrary heading).

- [x] **Step 3: Add the `dock` state**

In `gas-station.js` `updateCar`:

- After the last approach waypoint is reached, set `ai.mode = 'dock'` instead of `pump` when the car is within 4 m of the pad.
- In `dock`:
  - Target the pad line: a point on the pad's yaw direction, approached along `-x`.
  - `desired = Math.min(2.2, distance * 0.9)`.
  - Steer with `clamp(atan2(sin(error), cos(error)) * 3.2, -1, 1)`.
  - When `Math.hypot(car.position.x - slot.x, car.position.z - slot.z) < 0.06` and the heading error is < 0.04 rad: `car.setPose(slot.x, slot.z, slot.yaw)`, `car.pitch = 0`, `car.roll = 0`, throttle 0, brake 1, `ai.mode = 'pump'`, `slot.phase = 'pump'`, `slot.timer = 4 + rng() * 2`.
- During `pump`, force `car.pitch = 0; car.roll = 0;` and keep the exact pose.
- If `dock` exceeds 6 s: reverse at 1.2 m/s for 1.2 m, then re-enter `dock` once. A second failure sets the exact pose directly so the slot never jams.

- [x] **Step 4: Rebuild the approach and pull-out waypoints**

`approachFor(slot)`:

- Pad 0 (`z = -10`): `(-92, -18) -> (-92, -14) -> (-96, -10.6) -> (-100, -10)`.
- Pad 1 (`z = 10`): `(-92, -18) -> (-90.2, -4) -> (-90.2, 10.6) -> (-100, 10)`.

The pad-1 approach passes east of both east canopy columns at `x = -92.5` and turns west only at `z = 10.6`, clear of the north column at `z = 9`.

`pulloutFor(slot)`:

- Pad 0: `(-103, -10) -> (-109, -11.4) -> (-111, -6) -> (-111, 6) -> (-108, 12) -> (-96, 16.5) -> (-86.0, 18)`.
- Pad 1: `(-103, 10) -> (-109, 11.4) -> (-111, 14) -> (-106, 16.5) -> (-96, 16.5) -> (-86.0, 18)`.

The first exit leg moves 1.4 m outward so the body clears the west canopy columns at `z = +/-9`.

The exact merge x is the current outer lane; Task 11 finalises it. Every point must be clear of islands, columns and kiosk.

- [x] **Step 5: Replace the 12-second removal fallback**

In `updateCar`, replace the removal with a recovery loop:

```js
if (ai.stuckTime > 12) {
  // Never pop a car the player can see. Retry the manoeuvre; only recycle a
  // failure that is far away and outside the camera frustum.
  ai.stuckTime = 0;
  ai.mode = 'pullin';
  station.index = 0;
  station.waypoints = this.approachFor(slot);
  station.lastX = car.position.x;
  station.lastZ = car.position.z;
  if (this.traffic?.canRecycle?.(car) === true) {
    this.releaseCar(car);
    this.traffic.removeCar(car);
  }
}
```

`traffic.canRecycle(car)` is produced in Task 10. Until then, use a local guard `Math.hypot(car.position.x - player.x, car.position.z - player.z) > 80`; Task 10 replaces it with the shared view test.

- [x] **Step 6: Add the jam and path-clear tests**

In test 30:

```js
const pathClear = (points) => points.every((point) => world.collides(point.x, point.z, 0.9) === false);
check('test 30: the pad-0 approach is clear', pathClear([{ x: -92, z: -18 }, { x: -92, z: -14 }, { x: -96, z: -10.6 }, { x: -100, z: -10 }]));
check('test 30: the pad-1 approach is clear', pathClear([{ x: -92, z: -18 }, { x: -90.2, z: -4 }, { x: -90.2, z: 10.6 }, { x: -100, z: 10 }]));
check('test 30: the forecourt exit is clear', pathClear([{ x: -103, z: 10 }, { x: -109, z: 11.4 }, { x: -111, z: 14 }, { x: -106, z: 16.5 }, { x: -96, z: 16.5 }, { x: -86.0, z: 18 }]));
```

For the jam: place a station-owned car in `pullin` with a waypoint inside the kiosk, keep the player at the station, advance 15 s, assert `!car.removed`; then teleport the player to `(-300, 200)` and advance until removed, asserting the removal only happens outside the guard.

- [x] **Step 7: Run the focused test**

```bash
node tools/test-npc-loot.mjs --only "test 30"
```

Expected: all checks pass, including docking and path clear.

- [x] **Step 8: Run the full suite and commit**

```bash
node tools/test-npc-loot.mjs
git add game/src/gas-station.js tools/e2e/groups/08-street-station.mjs
git commit -m "fix: dock fuel cars squarely and recover a jammed forecourt"
```

---

### Task 4: Universal pedestrian stuck recovery

**Files:**
- Modify: `game/src/traffic-peds.js` (`spawnPed` initial fields, `updatePeds`, new `recoverPed`)
- Modify: `game/src/traffic.js` (wrapper `recoverPed`, `sidewalkCount`)
- Create: `tools/e2e/groups/09-social-life.mjs` (test 31)

**Interfaces:**
- Consumes: `traffic.walkToward`, `traffic.world.collides`, `traffic.despawnPed`, `traffic.setNextCorner`.
- Produces: `ped.blockedTime`; `traffic.recoverPed(ped)`; `traffic.sidewalkCount()` counting active non-beach, non-mall, non-guard peds.

- [x] **Step 1: Write the failing recovery test**

Create `tools/e2e/groups/09-social-life.mjs`:

```js
// Phase 2 pedestrian life: universal stuck recovery, then the social layer.
export const groups = [
  {
    name: 'test 31: a blocked pedestrian recovers',
    shot: 'street',
    body: function stuckRecovery() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const traffic = neon?.debug?.traffic;
      const world = neon?.debug?.world;
      check('test 31: traffic and world are exposed', Boolean(traffic && world));
      if (!traffic || !world) return results;
      const ped = traffic.spawnPed({
        x: -67, z: 18.1, yaw: 0, mode: 'idle',
        target: { x: -54, z: 0 },
      });
      check('test 31: the bait pedestrian spawned', Boolean(ped));
      if (!ped) return results;
      neon.advance(3);
      check(
        'test 31: the blocked pedestrian re-rolled its target',
        ped.active === true && (ped.target.x !== -54 || ped.target.z !== 0),
        JSON.stringify({ target: ped.target, blockedTime: ped.blockedTime }),
      );
      check(
        'test 31: the pedestrian is not inside a building',
        ped.active === false || world.collides(ped.x, ped.z, 0.3) === false,
        JSON.stringify({ x: ped.x, z: ped.z }),
      );
      if (ped.active) traffic.despawnPed(ped);
      return results;
    },
  },
];
```

Register `g09` in `tools/test-npc-loot.mjs`.

- [x] **Step 2: Run to verify it fails**

```bash
node tools/test-npc-loot.mjs --only "test 31"
```

Expected: the target check fails; the pedestrian keeps pushing at the same unreachable point.

- [x] **Step 3: Add `blockedTime` and recovery**

In `spawnPed`, initialize `blockedTime: 0`.

In `updatePeds`, after the mode branch and before the `moving` animation block:

```js
if (moving) {
  ped.blockedTime = 0;
} else if (!ped.sitting && ped.pause <= 0 && ped.mode !== 'social'
  && ped.mode !== 'guard' && ped.mode !== 'mall'
  && !(ped.armed && (ped.hostile || ped.hostileDraw > 0))) {
  ped.blockedTime += dt;
  if (ped.blockedTime > 1.2) {
    traffic.recoverPed(ped);
    ped.blockedTime = 0;
  }
} else {
  ped.blockedTime = 0;
}
```

`recoverPed` in `traffic-peds.js`:

```js
export function recoverPed(traffic, ped) {
  if (ped.mode === 'beach') {
    for (let i = 0; i < 8; i += 1) {
      traffic.pickBeachTarget(ped);
      if (!traffic.world.collides(ped.target.x, ped.target.z, 0.3)) return;
    }
    ped.target = { ...ped.anchor };
    return;
  }
  if (ped.mode === 'cross') {
    traffic.finishCrossing(ped);
    return;
  }
  if (ped.mode === 'mall') {
    ped.routeIndex = Math.min((ped.routeIndex ?? 0) + 1, (ped.route?.length ?? 1));
    if (ped.route && ped.routeIndex < ped.route.length) ped.target = { ...ped.route[ped.routeIndex] };
    return;
  }
  // loop and idle: aim at the nearest clear corner of the current block.
  const block = traffic.nearestBlock(ped.x, ped.z);
  const corners = [
    { x: block.x - 17.4, z: block.z - 17.4 },
    { x: block.x + 17.4, z: block.z - 17.4 },
    { x: block.x - 17.4, z: block.z + 17.4 },
    { x: block.x + 17.4, z: block.z + 17.4 },
  ];
  const clear = corners
    .filter((corner) => !traffic.world.collides(corner.x, corner.z, 0.36))
    .sort((a, b) => Math.hypot(a.x - ped.x, a.z - ped.z) - Math.hypot(b.x - ped.x, b.z - ped.z));
  if (clear.length > 0) {
    ped.target = { ...clear[0] };
    ped.pause = 0;
    if (ped.mode === 'loop') {
      ped.blockX = block.x;
      ped.blockZ = block.z;
      ped.cornerIndex = clear[0].x > block.x ? (clear[0].z > block.z ? 0 : 3) : (clear[0].z > block.z ? 1 : 2);
    }
    return;
  }
  if (Math.hypot(ped.x - traffic.player.position.x, ped.z - traffic.player.position.z) > 190) {
    traffic.despawnPed(ped);
  }
}
```

Add the wrapper in `Traffic` and `sidewalkCount()`.

- [x] **Step 4: Run the focused test**

```bash
node tools/test-npc-loot.mjs --only "test 31"
```

Expected: both checks pass.

- [x] **Step 5: Run the full suite and commit**

```bash
node tools/test-npc-loot.mjs
git add game/src/traffic-peds.js game/src/traffic.js tools/e2e/groups/09-social-life.mjs tools/test-npc-loot.mjs
git commit -m "fix: let a blocked pedestrian recover its route"
```

---

### Task 5: Street benches, chat groups, smokers, and seats

**Files:**
- Create: `game/src/social-spots.js`
- Create: `game/src/social-life.js`
- Modify: `game/src/traffic-peds.js` (social branch, smoking init)
- Modify: `game/src/traffic.js` (socialLife, sidewalkCount use)
- Modify: `game/src/traffic-crowd.js` (cigarette part)
- Modify: `game/src/effects.js` (`rng` option)
- Modify: `game/src/world/props.js` (`buildStreetBenches`)
- Modify: `game/src/world.js` (call the bench builder)
- Modify: `game/src/main.js` (construct `SocialLife`)
- Modify: `tools/e2e/groups/09-social-life.mjs` (test 32)

**Interfaces:**
- `social-spots.js`: `STREET_BENCHES: [{ x, z, yaw }]`, `SOCIAL_SPOTS: [{ id, kind: 'chat'|'smoke'|'bench', x, z, facing, size, benchIndex? }]`.
- `social-life.js`: `class SocialLife { constructor(traffic, world); reset(); settle(); update(dt, player); updatePed(ped, dt); get spots(); }`.
- Ped fields: `mode: 'social'`, `social: { spot, role }`, `smoking: boolean`.
- Crowd part: `traffic.crowd.meshes.cig` with capacity `MAX_PEDS`.
- `effects.smokePuff(x, y, z, { rng, ... })` uses `rng` for every random value when supplied.

- [x] **Step 1: Write the failing social test**

Append test 32 to `09-social-life.mjs` (shot `'street'`):

```js
{
  name: 'test 32: the sidewalk has chat groups, benches and smokers',
  shot: 'street',
  body: function socialLife() {
    const results = [];
    const check = (name, ok, detail = '') => {
      results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
    };
    const neon = window.__neon;
    const traffic = neon?.debug?.traffic;
    const social = neon?.debug?.socialLife;
    const world = neon?.debug?.world;
    check('test 32: social hooks are exposed', Boolean(traffic && social && world));
    if (!traffic || !social || !world) return results;
    social.reset();
    social.settle();
    const active = traffic.peds.filter((ped) => ped.active && ped.mode === 'social');
    check('test 32: at least twelve social pedestrians spawn', active.length >= 12, `active=${active.length}`);
    check('test 32: the crowd has a cigarette part', Boolean(traffic.crowd.meshes.cig)
      && traffic.crowd.meshes.cig.instanceMatrix.count === 168, 'cig mesh missing');
    check('test 32: at least one street bench is occupied',
      world.seats.some((seat) => seat.kind === 'street' && seat.occupant && seat.occupant.mode === 'social'));
    const smokers = active.filter((ped) => ped.smoking);
    check('test 32: at least one pedestrian is smoking', smokers.length >= 1, `smokers=${smokers.length}`);
    const chat = social.spots.find((spot) => spot.kind === 'chat' && spot.occupants.length >= 2);
    check('test 32: a chat group exists', Boolean(chat));
    if (chat) {
      const [a, b] = chat.occupants;
      const facing = (ped, other) => {
        const yaw = Math.atan2(other.x - ped.x, other.z - ped.z);
        return Math.cos(ped.yaw - yaw);
      };
      check('test 32: chat partners face each other', facing(a, b) > 0.4 && facing(b, a) > 0.4,
        JSON.stringify({ a: a.yaw, b: b.yaw }));
    }
    const seated = world.seats.find((seat) => seat.kind === 'street' && seat.occupant && seat.occupant.mode === 'social');
    if (seated) {
      traffic.panic(seated.x, seated.z, 8);
      check('test 32: panic frees the bench', seated.occupant === null, 'seat still occupied');
    }
    return results;
  },
},
```

- [x] **Step 2: Run to verify it fails**

```bash
node tools/test-npc-loot.mjs --only "test 32"
```

Expected: `socialLife` missing, no social peds, no cig mesh.

- [x] **Step 3: Add the data module**

Create `game/src/social-spots.js` with 8 benches and 12 spots. Example:

```js
export const STREET_BENCHES = [
  { x: -66.5, z: 36.9, yaw: Math.PI },
  { x: -80.5, z: 17.1, yaw: 0 },
  { x: -41.5, z: 36.9, yaw: Math.PI },
  { x: -15.5, z: 17.1, yaw: 0 },
  { x: 41.5, z: 36.9, yaw: Math.PI },
  { x: 66.5, z: 17.1, yaw: 0 },
  { x: -15.5, z: -36.9, yaw: 0 },
  { x: 41.5, z: -17.1, yaw: Math.PI },
];

export const SOCIAL_SPOTS = [
  { id: 'vega-west-chat', kind: 'chat', x: -66, z: 18.6, facing: Math.PI, size: 3 },
  { id: 'vega-west-smoke', kind: 'smoke', x: -74, z: 18.4, facing: Math.PI, size: 2 },
  { id: 'vega-spawn-bench', kind: 'bench', x: -66.5, z: 36.9, facing: Math.PI, size: 2, benchIndex: 0 },
  // add nine more chat/smoke/bench spots around Luna Plaza, the mall frontage,
  // Old Town and the Foundry.
];
```

Validate every coordinate with `world.collides(x, z, 0.45) === false` at construction; drop or move any that fail.

- [x] **Step 4: Build benches in `world/props.js`**

Add `export function buildStreetBenches(world)`:

- Merge a 1.9 x 0.14 x 0.58 seat, a backrest, two legs, and a small bin beside every second bench.
- Push two seats per bench into `world.seats` (`{ x, z, y: WORLD.sidewalkHeight, yaw, kind: 'street', occupant: null, playerSeat: true }`, offset +/-0.45 along the bench).
- Push a solid collider per bench (maxY 0.85) and per bin.
- Call `buildStreetBenches(this)` from `world.js` after `buildStreetlights(this)`.
- Import `STREET_BENCHES` from `../social-spots.js`.

- [x] **Step 5: Add the social mode and smoking flag**

In `spawnPed`, accept `smoking = false` and `social = null` options; set `ped.smoking` and `ped.social`.

In `updatePeds`:

```js
} else if (ped.mode === 'social') {
  moving = traffic.socialLife ? traffic.socialLife.updatePed(ped, dt) : false;
}
```

`SocialLife.updatePed` returns `false` while standing in a chat or smoking (intentional), and `true` while walking back to a spot after panic or shuffling. Task 4's guard already exempts `mode === 'social'`.

- [x] **Step 6: Implement `SocialLife`**

`game/src/social-life.js`:

- Constructor stores `traffic`, `world`, `makeRng(0x50c1a1)`, and a mutable copy of `SOCIAL_SPOTS` with `occupants: []`.
- `reset()` despawns occupants, clears seats, frees spots.
- `settle()` fills every spot whose anchor is clear and inside the sidewalk band. Spawn `size` peds at the anchor with `mode: 'social'`, `armed: false`, RNG `phase`, `smoking` for one ped in a smoke spot, `social: { spot, role }`. Chat peds face the spot centre; bench peds sit via `seatAt`.
- `update(dt, player)` every 0.5 s: free spots whose occupants are inactive, despawn social peds farther than 190 m, refill spots 30-140 m from the player while `traffic.sidewalkCount() < traffic.sidewalkTarget`.
- `updatePed(ped, dt)`:
  - Sitting: idle, return false.
  - Returning: walk to the spot anchor; on arrival face the group, return false.
  - Chat: face the first other occupant, small phase bob, return false.
  - Smoke: face outward, every 2-4 s call `traffic.player?.effects?.smokePuff(ped.x, ped.y + 1.25, ped.z, { scale: 0.35, life: 1.4, color: 0x9a9a9a, rise: 0.35, rng: this.rng })`, return false.
  - Bench: seat once, stay 20-60 in-game minutes, stand, wander one step, sit again.
- `seatAt(ped, seat)` mirrors `MallLife.seatPed`, sets `ped.y = seat.y`, `ped.motion = 0`.

- [x] **Step 7: Add the cigarette part**

In `traffic-crowd.js`:

- `const cigGeometry = new THREE.BoxGeometry(0.025, 0.025, 0.13); cigGeometry.translate(0, 0, 0.06);`
- Add `cig: [cigGeometry, new THREE.MeshBasicMaterial({ color: 0xffcf8a })]` to `parts`.
- Do not overwrite the cig colour in `setColors`.
- In `write`, show it at the right hand only when `ped.smoking`; otherwise set the zero matrix:

```js
if (ped.smoking) {
  this.writePart('cig', slot, -0.30, seated ? 1.02 : 1.24, 0.16, -0.35);
} else {
  this.meshes.cig.setMatrixAt(slot, this.zero);
}
```

Tune the offset so it reads at 300 px.

- [x] **Step 8: Make smoke deterministic**

In `effects.js`:

```js
smokePuff(x, y, z, { scale = 1.8, life = 1.8, color = 0x806e73, rise = 1.1, rng = Math.random } = {}) {
  ...
  const roll = () => rng();
  sprite.position.set(x + (roll() - 0.5) * 0.6, y, z + (roll() - 0.5) * 0.6);
  ...
  sprite.userData.drift.set((roll() - 0.5) * 0.7, rise, (roll() - 0.5) * 0.7);
  sprite.userData.spin = (roll() - 0.5) * 0.7;
  sprite.material.rotation = roll() * Math.PI;
}
```

Existing call sites keep `Math.random`.

- [x] **Step 9: Wire `SocialLife` in `main.js`**

```js
import { SocialLife } from './social-life.js';
...
this.socialLife = new SocialLife(this.traffic, this.world);
this.traffic.socialLife = this.socialLife;
```

Call `this.socialLife.reset()` in the city-reset path next to `mallLife.reset()`, `this.socialLife.update(dt, this.player)` next to `mallLife.update`, and expose it in `window.__neon.debug.socialLife`.

- [x] **Step 10: Run the focused test, then the full suite**

```bash
node tools/test-npc-loot.mjs --only "test 32"
node tools/test-npc-loot.mjs
```

Expected: all test 32 checks pass; no regression in tests 10 or 21-27.

- [x] **Step 11: Commit**

```bash
git add game/src/social-spots.js game/src/social-life.js game/src/traffic-peds.js game/src/traffic.js game/src/traffic-crowd.js game/src/effects.js game/src/world/props.js game/src/world.js game/src/main.js tools/e2e/groups/09-social-life.mjs tools/test-npc-loot.mjs
git commit -m "feat: add sidewalk chats, benches and smokers"
```

---

### Task 6: Two-storey mall shell, escalators, gates, and sight-only colliders

**Files:**
- Modify: `game/src/world.js` (`this.sightColliders = []`)
- Modify: `game/src/world/query.js` (`raycast`, `clipCamera`)
- Modify: `game/src/mall.js` (taller shell, upper band, call `buildMallUpper`, expose fields)
- Create: `game/src/mall-upper.js`
- Modify: `game/src/interactions.js` (`nearestSeat` skips `playerSeat === false`)
- Modify: `game/src/player.js` (`sitAt` seat.y)
- Create: `tools/e2e/groups/10-mall-upper.mjs` (test 33)

**Interfaces:**
- `mall-upper.js`: `export const UPPER_FLOOR_Y = 4.5;` and `export function buildMallUpper(world, group, bounds, { floorY, ceilingY })` returning `{ upperFloor: { y, bounds }, escalators, gates, seats, update(dt), sightColliders }`.
- `mall.escalators` entries: `{ id: 'up'|'down', x, entry: { x, z, y }, exit: { x, z, y }, yaw, length }`; `entry`/`exit` are travel-ordered per run, so `up.entry` is the ground landing and `down.entry` is the upper landing.
- `mall.gates`: `{ x, z, width, depth }`.
- `world.sightColliders`: AABB colliders used by raycast/clipCamera only.

- [x] **Step 1: Write the failing mall-structure test**

Create `tools/e2e/groups/10-mall-upper.mjs`:

```js
// Phase 3 mall checks: the real upper floor, its escalators, the player gate
// and the sight-only slab.
export const groups = [
  {
    name: 'test 33: the mall has a solid upper floor and two escalators',
    shot: 'mall-interior',
    body: function mallUpper() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const mall = neon?.debug?.world?.mall;
      const world = neon?.debug?.world;
      const player = neon?.debug?.player;
      const interactions = neon?.debug?.interactions;
      check('test 33: mall hooks are exposed', Boolean(mall && world && player && interactions));
      if (!mall || !world || !player || !interactions) return results;
      check('test 33: the upper floor is at 4.5 m', mall.upperFloor?.y === 4.5, String(mall.upperFloor?.y));
      check('test 33: two escalators exist', mall.escalators?.length === 2, `escalators=${mall.escalators?.length}`);
      check('test 33: both runs have opposite directions',
        mall.escalators?.some((run) => run.id === 'up') && mall.escalators?.some((run) => run.id === 'down'));
      check('test 33: the upper slab is sight-only',
        world.sightColliders.length > 0 && world.collides(44, 8, 0.4) === false,
        'the slab blocks ground movement');
      const ray = world.raycast({ x: 44, y: 1, z: 8 }, { x: 0, y: 1, z: 0 }, 20);
      check('test 33: a shot from the mall floor hits the slab',
        Boolean(ray) && ray.point.y > 4 && ray.point.y < 4.6, JSON.stringify(ray?.point ?? null));
      const gate = mall.gates?.[0];
      check('test 33: a gate stands at the escalator foot', Boolean(gate));
      if (gate) {
        player.teleport(gate.x, gate.z - 1.4, 0, 0);
        const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, {
          code, key: code.replace('Key', '').toLowerCase(), bubbles: true, cancelable: true,
        }));
        key('keydown', 'KeyW');
        neon.advance(2);
        key('keyup', 'KeyW');
        check('test 33: the player cannot walk up the escalator',
          player.position.y < 1 && Math.hypot(player.position.x - gate.x, player.position.z - gate.z) < 3.5,
          JSON.stringify({ x: player.position.x, y: player.position.y, z: player.position.z }));
      }
      const upperSeat = mall.seats.find((seat) => seat.level === 1);
      check('test 33: an upper seat exists', Boolean(upperSeat));
      if (upperSeat) {
        player.teleport(upperSeat.x, upperSeat.z, 0, 0);
        const seat = interactions.nearestSeat(upperSeat.x, upperSeat.z);
        check('test 33: the player is never offered an upper seat', !seat || seat.level !== 1,
          JSON.stringify(seat ? { level: seat.level, kind: seat.kind } : null));
      }
      return results;
    },
  },
];
```

- [x] **Step 2: Run to verify it fails**

```bash
node tools/test-npc-loot.mjs --only "test 33"
```

Expected: upper floor, escalator, gate and sight-collider checks fail.

- [x] **Step 3: Add sight colliders to the world queries**

`world.js` constructor: `this.sightColliders = [];`.

`world/query.js`:

```js
function* allRayBoxes(world) {
  yield* world.colliders;
  yield* world.sightColliders ?? [];
}
```

Use `allRayBoxes(world)` in `raycast` and in `clipCamera`'s box loop. Do not use it in `collides` or `resolveCircle`.

- [x] **Step 4: Build the upper floor in `mall-upper.js`**

`buildMallUpper` adds:

- A slab ring around the atrium hole `x 46-60, z 4-11.5`, top at `UPPER_FLOOR_Y`, thickness 0.28, from four merged boxes.
- Glass railings around the void and escalator edges, with neon handrails.
- Two escalator runs at `x = 53.1` (up) and `x = 55.5` (down), ground landing `z = 4.4`, upper landing `z = 11.4`; static balustrades, landing plates, one `InstancedMesh` of 60 step boxes, and `update(dt)` scrolling the steps by simulation time.
- Two shopfronts on the north upper band, a cafe corner on the south band, six upper benches (12 seats, `kind: 'mall'`, `level: 1`, `playerSeat: false`, `y: UPPER_FLOOR_Y`, yaw facing the void).
- Two gates at the lower landings: waist-high barrier mesh plus a `STAFF ONLY` plate; colliders `kind: 'staff'` at 2.2 m height in `world.colliders`, and the same boxes in `world.sightColliders`.
- Slab and railing boxes into `world.sightColliders` only.
- One upper point light or emissive trough, keeping the draw-call budget.

Return `{ upperFloor, escalators, gates, seats, update, sightColliders }`.

- [x] **Step 5: Raise the mall shell and integrate**

In `mall.js`:

- `MALL_CEILING = 8.3`; add `MALL_UPPER_FLOOR = 4.5`.
- Wall segments use the new height.
- Add an upper exterior window band between y 5.0 and 7.0; keep the ground facade bands and doors.
- Lower the ground shop signs to y = 3.55 and the food-court sign to y = 3.2 so they clear the slab.
- Move the mall sign to y = 5.4; update the parapet/neon crown.
- Call `buildMallUpper(world, group, MALL_BOUNDS, { floorY, ceilingY: MALL_CEILING })`; store `mall.upperFloor`, `mall.escalators`, `mall.gates`; push the returned seats into `world.seats` and `mall.seats`.
- Extend `mall.update(dt, player)` to call `upper.update(dt)`.

- [x] **Step 6: Filter player seats and use seat height**

`interactions.js` `nearestSeat`:

```js
if (seat.playerSeat === false) continue;
```

`player.js` `sitAt`:

```js
this.position.set(seat.x, Number.isFinite(seat.y) ? seat.y : this.world.groundHeightAt(seat.x, seat.z), seat.z);
```

- [x] **Step 7: Run the focused test**

```bash
node tools/test-npc-loot.mjs --only "test 33"
```

Expected: every check passes. If the player walks up, the gate collider is missing or too shallow; fix the collider, not the test.

- [x] **Step 8: Run the full suite and commit**

```bash
node tools/test-npc-loot.mjs
git add game/src/world.js game/src/world/query.js game/src/mall-upper.js game/src/mall.js game/src/interactions.js game/src/player.js tools/e2e/groups/10-mall-upper.mjs tools/test-npc-loot.mjs
git commit -m "feat: add the two-storey mall shell and escalators"
```

---

### Task 7: Mall shoppers ride the escalators

**Files:**
- Modify: `game/src/mall-life.js` (route types, riding, floorY, upper seats)
- Modify: `game/src/traffic-peds.js` (floorY, riding exemption)
- Modify: `tools/e2e/groups/10-mall-upper.mjs` (test 34)

**Interfaces:**
- `MallLife` produces `ped.mallLevel` (0 or 1), `ped.floorY`, `ped.riding = { run, t } | null`.
- Route waypoints: `{ type: 'walk', x, z, level }` and `{ type: 'escalator', id, entry, exit, level }`.
- `mall.escalators` from Task 6.

- [x] **Step 1: Write the failing ride test**

Append test 34 to `10-mall-upper.mjs`:

```js
{
  name: 'test 34: a shopper rides up, walks, and rides down',
  shot: 'mall-interior',
  body: function mallRide() {
    const results = [];
    const check = (name, ok, detail = '') => {
      results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
    };
    const neon = window.__neon;
    const life = neon?.debug?.mallLife;
    const traffic = neon?.debug?.traffic;
    const mall = neon?.debug?.world?.mall;
    check('test 34: mall-life hooks are exposed', Boolean(life && traffic && mall));
    if (!life || !traffic || !mall) return results;
    life.reset();
    const up = mall.escalators.find((run) => run.id === 'up');
    const down = mall.escalators.find((run) => run.id === 'down');
    check('test 34: both runs are exposed', Boolean(up && down));
    if (!up || !down) return results;
    const ped = life.spawnShopper(0);
    check('test 34: a shopper spawned', Boolean(ped));
    if (!ped) return results;
    ped.route = [
      { type: 'walk', x: up.entry.x, z: up.entry.z, level: 0 },
      { type: 'escalator', id: 'up', entry: up.entry, exit: up.exit, level: 1 },
      { type: 'walk', x: 54, z: 13, level: 1 },
      { type: 'escalator', id: 'down', entry: down.entry, exit: down.exit, level: 0 },
      { type: 'walk', x: 54, z: 2, level: 0 },
    ];
    ped.routeIndex = 0;
    ped.target = { x: up.entry.x, z: up.entry.z };
    let rode = false;
    for (let i = 0; i < 200 && !rode; i += 1) {
      neon.advance(0.1);
      rode = Boolean(ped.riding);
    }
    check('test 34: the shopper starts riding', rode, JSON.stringify({ routeIndex: ped.routeIndex }));
    for (let i = 0; i < 100 && ped.riding; i += 1) neon.advance(0.1);
    check('test 34: the shopper reaches the upper floor', ped.mallLevel === 1 && Math.abs(ped.y - 4.5) < 0.05,
      JSON.stringify({ level: ped.mallLevel, y: ped.y }));
    for (let i = 0; i < 300 && ped.mallLevel === 1; i += 1) neon.advance(0.1);
    check('test 34: the shopper comes back down', ped.mallLevel === 0 && ped.active === true,
      JSON.stringify({ level: ped.mallLevel, active: ped.active }));
    life.reset();
    life.settle(25);
    const seated = traffic.peds.find((entry) => entry.active && entry.mode === 'mall' && entry.sitting) ?? null;
    if (seated) {
      traffic.panic(seated.x, seated.z, 6);
      check('test 34: panic frees a mall chair', seated.seat === null || seated.seat.occupant !== seated);
    } else {
      check('test 34: a seated shopper exists for the panic check', false, 'none seated');
    }
    return results;
  },
},
```

- [x] **Step 2: Run to verify it fails**

```bash
node tools/test-npc-loot.mjs --only "test 34"
```

Expected: riding never starts; the upper-floor check fails.

- [x] **Step 3: Add `floorY` and riding to the pedestrian update**

In `traffic-peds.js`:

- Initialize `floorY: null`, `mallLevel: 0`, `riding: null` in `spawnPed`.
- Replace the final y damping with:

```js
if (!ped.riding) {
  const base = Number.isFinite(ped.floorY) ? ped.floorY : traffic.world.groundHeightAt(ped.x, ped.z);
  ped.y = damp(ped.y, base, 15, dt);
}
```

- `mode === 'mall'` remains exempt from stuck recovery.

- [x] **Step 4: Extend `MallLife` routes**

In `mall-life.js`:

- Keep the ground `WAYPOINTS`; add `UPPER_WAYPOINTS` (6 positions 1 m inside the upper railings).
- `makeRoute(fromDoor, toDoor)`:

```js
const route = [];
const groundPicks = pickN(WAYPOINTS, 2);
route.push(...groundPicks.map((p) => ({ type: 'walk', ...p, level: 0 })));
if (this.rng.chance(0.4)) {
  route.push({ type: 'walk', x: up.entry.x, z: up.entry.z, level: 0 });
  route.push({ type: 'escalator', id: 'up', entry: up.entry, exit: up.exit, level: 1 });
  route.push(...pickN(UPPER_WAYPOINTS, 2).map((p) => ({ type: 'walk', ...p, level: 1 })));
  route.push({ type: 'escalator', id: 'down', entry: down.entry, exit: down.exit, level: 0 });
}
route.push(...pickN(WAYPOINTS, 1).map((p) => ({ type: 'walk', ...p, level: 0 })));
route.push({ type: 'walk', ...DOOR_INSIDE[toDoor], level: 0 });
```

`up`/`down` come from `this.mall.escalators`.

- [x] **Step 5: Implement the ride**

In `MallLife.updatePed`:

```js
if (ped.riding) {
  const run = ped.riding.run;
  ped.riding.t = Math.min(1, ped.riding.t + (dt * 1.6) / run.length);
  const t = ped.riding.t;
  ped.x = run.entry.x + (run.exit.x - run.entry.x) * t;
  ped.z = run.entry.z + (run.exit.z - run.entry.z) * t;
  ped.y = run.entry.y + (run.exit.y - run.entry.y) * t;
  ped.yaw = run.yaw;
  ped.motion = 0;
  if (t >= 1) {
    ped.riding = null;
    ped.mallLevel = run.exit.y > run.entry.y ? 1 : 0;
    ped.floorY = ped.mallLevel === 1 ? 4.5 : 0.16;
    ped.x = run.exit.x;
    ped.z = run.exit.z;
    ped.y = ped.floorY;
    ped.routeIndex += 1;
    ped.target = ped.route[ped.routeIndex] ? { ...ped.route[ped.routeIndex] } : ped.target;
  }
  return false;
}
```

When a walking waypoint has `type === 'escalator'`, start `ped.riding = { run: this.mall.escalators.find((entry) => entry.id === waypoint.id), t: 0 }` and return false.

- [x] **Step 6: Seats upstairs**

- `seatPed` sets `ped.mallLevel = seat.level === 1 ? 1 : 0`, `ped.floorY = ped.mallLevel === 1 ? 4.5 : 0.16`, and `ped.y = seat.y ?? groundHeightAt(...)`.
- `freeSeatNear` only accepts seats on the ped's current level (`(seat.level ?? 0) === ped.mallLevel`).
- `standPed` sets `mallLevel` and `floorY` from the next waypoint's level.
- `reset` clears `mallLevel`, `floorY`, `riding` for every shopper.

- [x] **Step 7: Run the focused tests**

```bash
node tools/test-npc-loot.mjs --only "test 34"
node tools/test-npc-loot.mjs --only "test 25"
```

Expected: both pass; test 25's dusk/night shopper and seat checks still pass.

- [x] **Step 8: Run the full suite and commit**

```bash
node tools/test-npc-loot.mjs
git add game/src/mall-life.js game/src/traffic-peds.js tools/e2e/groups/10-mall-upper.mjs
git commit -m "feat: send mall shoppers up and down the escalators"
```

---

### Task 8: The lane model

**Files:**
- Create: `game/src/traffic-lanes.js`
- Create: `test/lanes.test.mjs`

**Interfaces:**
- `LANE_INNER = 1.8`, `LANE_OUTER = 5.0`, `LANE_OFFSETS = [1.8, 5.0]`.
- `lanePosition(axis, line, direction, offset, along) -> { x, z }`.
- `laneYaw(axis, direction) -> number`.
- `laneAt(axis, line, direction, offset) -> { axis, line, direction, offset }`.
- `adjacentOffset(offset) -> number`.
- `roadLines(axis)` -> `ROADS_Z` for axis x, `ROADS_X` for axis z.
- `crossLines(axis)` -> `ROADS_X` for axis x, `ROADS_Z` for axis z.
- `nextRoad(axis, line, direction, along, roads = crossLines(axis)) -> number|null`.

- [x] **Step 1: Write the failing unit test**

Create `test/lanes.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROADS_X, ROADS_Z } from '../game/src/config.js';
import {
  LANE_INNER, LANE_OUTER, adjacentOffset, laneAt, lanePosition, laneYaw, nextRoad,
} from '../game/src/traffic-lanes.js';

test('lane offsets are pinned', () => {
  assert.equal(LANE_INNER, 1.8);
  assert.equal(LANE_OUTER, 5.0);
});

test('left-hand lane positions match the current city', () => {
  assert.deepEqual(lanePosition('x', 27, 1, LANE_INNER, -60), { x: -60, z: 28.8 });
  assert.deepEqual(lanePosition('x', 27, 1, LANE_OUTER, -60), { x: -60, z: 32.0 });
  assert.deepEqual(lanePosition('x', 27, -1, LANE_OUTER, -60), { x: -60, z: 22.0 });
  assert.deepEqual(lanePosition('z', -81, 1, LANE_OUTER, -30), { x: -86.0, z: -30 });
  assert.deepEqual(lanePosition('z', -81, -1, LANE_INNER, -30), { x: -79.2, z: -30 });
});

test('lane yaw keeps the existing directions', () => {
  assert.equal(laneYaw('x', 1), Math.PI / 2);
  assert.equal(laneYaw('x', -1), -Math.PI / 2);
  assert.equal(laneYaw('z', 1), 0);
  assert.equal(laneYaw('z', -1), Math.PI);
});

test('adjacent lanes toggle between the two offsets', () => {
  assert.equal(adjacentOffset(LANE_INNER), LANE_OUTER);
  assert.equal(adjacentOffset(LANE_OUTER), LANE_INNER);
});

test('nextRoad finds the next intersection in the travel direction', () => {
  assert.equal(nextRoad('x', 27, 1, -60, ROADS_X), -27);
  assert.equal(nextRoad('x', 27, -1, -60, ROADS_X), -81);
  assert.equal(nextRoad('z', -81, 1, -30, ROADS_Z), -27);
  assert.equal(nextRoad('z', -81, -1, -30, ROADS_Z), -81);
});

test('laneAt builds the lane object', () => {
  assert.deepEqual(laneAt('x', 27, 1, LANE_OUTER), { axis: 'x', line: 27, direction: 1, offset: 5 });
});
```

- [x] **Step 2: Run to verify it fails**

```bash
node --test test/lanes.test.mjs
```

Expected: `ERR_MODULE_NOT_FOUND` for `traffic-lanes.js`.

- [x] **Step 3: Implement `game/src/traffic-lanes.js`**

```js
import { ROADS_X, ROADS_Z } from './config.js';

export const LANE_INNER = 1.8;
export const LANE_OUTER = 5.0;
export const LANE_OFFSETS = [LANE_INNER, LANE_OUTER];

export function lanePosition(axis, line, direction, offset, along) {
  return axis === 'x'
    ? { x: along, z: line + direction * offset }
    : { x: line - direction * offset, z: along };
}

export function laneYaw(axis, direction) {
  if (axis === 'x') return direction > 0 ? Math.PI / 2 : -Math.PI / 2;
  return direction > 0 ? 0 : Math.PI;
}

export function laneAt(axis, line, direction, offset) {
  return { axis, line, direction, offset };
}

export function adjacentOffset(offset) {
  return offset === LANE_INNER ? LANE_OUTER : LANE_INNER;
}

export function roadLines(axis) {
  return axis === 'x' ? ROADS_Z : ROADS_X;
}

export function crossLines(axis) {
  return axis === 'x' ? ROADS_X : ROADS_Z;
}

export function nextRoad(axis, line, direction, along, roads = crossLines(axis)) {
  if (direction > 0) {
    for (const road of roads) if (road > along + 2.5) return road;
    return null;
  }
  for (let i = roads.length - 1; i >= 0; i -= 1) if (roads[i] < along - 2.5) return roads[i];
  return null;
}
```

- [x] **Step 4: Run the unit test**

```bash
node --test test/lanes.test.mjs
```

Expected: 6 tests pass.

- [x] **Step 5: Commit**

```bash
git add game/src/traffic-lanes.js test/lanes.test.mjs
git commit -m "feat: add the two-lane road model"
```

---

### Task 9: Route choice and turn polylines

**Files:**
- Create: `game/src/traffic-routing.js`
- Create: `test/routing.test.mjs`

**Interfaces:**
- `chooseManeuver(rng, lane, along, crossLine) -> { kind: 'straight'|'near'|'far', target: lane }`.
  - `rng` is a function returning [0,1). `0.00-0.60` straight, `0.60-0.85` near turn, `0.85-1.00` far turn; a turn that would leave the grid falls back to straight.
  - Left-hand traffic: near = left turn (no oncoming conflict), far = right turn (crosses oncoming).
- `turnEntryPoint(fromLane, crossLine, entry = 12.4) -> { x, z }`.
- `turnExitPoint(fromLane, toLane, exit = 12.4) -> { x, z }`.
- `buildTurnPolyline(fromLane, toLane, crossLine, entry = 12.4, exit = 12.4) -> [{ x, z }]`, sampled about every 0.5 m.

- [x] **Step 1: Write the failing unit test**

Create `test/routing.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROADS_X, ROADS_Z } from '../game/src/config.js';
import { LANE_INNER, LANE_OUTER, laneAt } from '../game/src/traffic-lanes.js';
import {
  buildTurnPolyline, chooseManeuver, turnEntryPoint, turnExitPoint,
} from '../game/src/traffic-routing.js';

const straight = () => 0.1;
const near = () => 0.7;
const far = () => 0.95;

test('a low roll goes straight', () => {
  const lane = laneAt('x', 27, 1, LANE_OUTER);
  assert.equal(chooseManeuver(straight, lane, -60, -27).kind, 'straight');
});

test('a near turn changes to the left-hand cross lane', () => {
  const lane = laneAt('x', 27, 1, LANE_OUTER);
  const maneuver = chooseManeuver(near, lane, -60, -27);
  assert.equal(maneuver.kind, 'near');
  assert.equal(maneuver.target.axis, 'z');
  assert.equal(maneuver.target.direction, 1);
});

test('a far turn changes to the right-hand cross lane', () => {
  const lane = laneAt('x', 27, 1, LANE_OUTER);
  const maneuver = chooseManeuver(far, lane, -60, -27);
  assert.equal(maneuver.kind, 'far');
  assert.equal(maneuver.target.axis, 'z');
  assert.equal(maneuver.target.direction, -1);
});

test('no maneuver ever sends a car off the grid', () => {
  for (const axis of ['x', 'z']) {
    for (const line of axis === 'x' ? ROADS_Z : ROADS_X) {
      for (const direction of [-1, 1]) {
        for (const offset of [LANE_INNER, LANE_OUTER]) {
          for (const crossLine of axis === 'x' ? ROADS_X : ROADS_Z) {
            const lane = laneAt(axis, line, direction, offset);
            const maneuver = chooseManeuver(far, lane, crossLine - direction * 15, crossLine);
            if (maneuver.kind === 'straight') continue;
            const target = maneuver.target;
            assert.equal(target.axis, axis === 'x' ? 'z' : 'x');
            assert.ok((target.axis === 'x' ? ROADS_Z : ROADS_X).includes(target.line));
          }
        }
      }
    }
  }
});

test('a turn polyline starts and ends on the two lanes', () => {
  const from = laneAt('x', 27, 1, LANE_OUTER);
  const to = laneAt('z', -27, 1, LANE_OUTER);
  assert.deepEqual(turnEntryPoint(from, -27), { x: -39.4, z: 32 });
  assert.deepEqual(turnExitPoint(from, to), { x: -32, z: 39.4 });
  const path = buildTurnPolyline(from, to, -27);
  assert.ok(path.length > 10);
  assert.deepEqual(path[0], { x: -39.4, z: 32 });
  assert.deepEqual(path[path.length - 1], { x: -32, z: 39.4 });
});

test('the turn polyline stays in the intersection quadrant', () => {
  const from = laneAt('z', -81, 1, LANE_OUTER);
  const to = laneAt('x', -27, -1, LANE_OUTER);
  const path = buildTurnPolyline(from, to, -27);
  for (const point of path) {
    assert.ok(point.x >= -94.5 && point.x <= -84.5, `x ${point.x}`);
    assert.ok(point.z >= -40.5 && point.z <= -30.5, `z ${point.z}`);
  }
});
```

The numeric bounds are the actual entry/exit quadrant plus 1 m; widen them only if the builder's control points require it, never to hide an off-lane path.

- [x] **Step 2: Run to verify it fails**

```bash
node --test test/routing.test.mjs
```

Expected: module not found.

- [x] **Step 3: Implement `game/src/traffic-routing.js`**

- `chooseManeuver`: roll thresholds as above. Target lane:
  - axis `x`: target axis `z`; target direction = near ? `lane.direction` : `-lane.direction`; target line = `crossLine`; target offset = `lane.offset`.
  - axis `z`: target axis `x`; target direction = near ? `-lane.direction` : `lane.direction`; target line = `crossLine`; target offset = `lane.offset`.
  - Guard: `roadLines(target.axis)` must include `target.line`, and the target's next road in its direction must exist; otherwise return straight.
- `turnEntryPoint(fromLane, crossLine, entry = 12.4)`:
  - For axis `x`: `lanePosition('x', fromLane.line, fromLane.direction, fromLane.offset, crossLine - fromLane.direction * entry)`.
  - For axis `z`: `lanePosition('z', fromLane.line, fromLane.direction, fromLane.offset, crossLine - fromLane.direction * entry)`.
- `turnExitPoint(fromLane, toLane, exit = 12.4)`:
  - Intersection coordinate along the target axis is `fromLane.line`.
  - `lanePosition(toLane.axis, toLane.line, toLane.direction, toLane.offset, fromLane.line + toLane.direction * exit)`.
- `buildTurnPolyline`: cubic Bezier from `turnEntryPoint` to `turnExitPoint`; control points 5 m along each lane's forward direction; sample `Math.max(12, Math.ceil(chord / 0.5))` points; return `{ x, z }` objects. Handle the degenerate case (entry == exit) by returning the two endpoints.

- [x] **Step 4: Run the unit tests**

```bash
node --test test/routing.test.mjs
node --test test/lanes.test.mjs
```

Expected: all routing tests pass; lanes still pass.

- [x] **Step 5: Commit**

```bash
git add game/src/traffic-routing.js test/routing.test.mjs
git commit -m "feat: choose turns and build intersection paths"
```

---

### Task 10: Smart car state machine and view-aware recycling

**Files:**
- Modify: `game/src/traffic-cars.js` (the whole AI section)
- Modify: `game/src/traffic.js` (camera param, wrappers)
- Modify: `game/src/main.js` (pass camera to `traffic.update`)
- Create: `tools/e2e/groups/11-smart-traffic.mjs` (tests 35-36)

**Interfaces:**
- Consumes: `LANE_*`, `lanePosition`, `laneYaw`, `nextRoad`, `chooseManeuver`, `buildTurnPolyline`.
- Produces:
  - `car.ai = { axis, direction, line, offset, cruise, speedBias, mode, blockedTime, stuckTime, laneChange, turn, recover, station, stationCooldown }`.
  - `traffic.spawnLaneCar(type, axis, direction, line, along, cruise, options)` with `options.laneOffset`.
  - `traffic.canRecycle(car)` (uses the camera stored by the latest `traffic.update(dt, elapsed, camera)`) and `traffic.update(dt, elapsed, camera)`.
  - `ai.mode` values `'drive' | 'lanechange' | 'turn' | 'recover' | station modes`.

- [x] **Step 1: Write the failing turn and lane-change tests**

Create `tools/e2e/groups/11-smart-traffic.mjs`:

```js
// Phase 4 traffic checks: a car turns at an intersection, overtakes a stopped
// car, yields to a crosser, recovers, and never pops in the camera.
export const groups = [
  {
    name: 'test 35: cars turn, overtake and yield in the crosswalk',
    shot: 'street',
    body: function smartTraffic() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const traffic = neon?.debug?.traffic;
      const vehicles = neon?.debug?.vehicles;
      check('test 35: traffic and vehicles are exposed', Boolean(traffic && vehicles));
      if (!traffic || !vehicles) return results;
      traffic.carTarget = 0;
      for (const car of [...traffic.cars]) traffic.removeCar(car);
      for (const ped of [...traffic.peds]) traffic.despawnPed(ped);
      neon.debug.player.teleport(-63, 27.3);

      const turner = traffic.spawnLaneCar('sedan', 'x', 1, 27, -70, 9, { fuel: 1, laneOffset: 5 });
      let sawTurn = false;
      for (let i = 0; i < 900 && !sawTurn; i += 1) {
        neon.advance(0.1);
        sawTurn = turner.ai.mode === 'turn';
      }
      check('test 35: a car starts a turn at an intersection', sawTurn,
        JSON.stringify({ mode: turner.ai.mode, x: turner.position.x, z: turner.position.z }));
      for (let i = 0; i < 300 && turner.ai.mode === 'turn'; i += 1) neon.advance(0.1);
      check('test 35: the car finishes in a cross lane',
        turner.ai.axis !== 'x' || turner.ai.line !== 27,
        JSON.stringify({ axis: turner.ai.axis, line: turner.ai.line, offset: turner.ai.offset }));

      // A stopped story car blocks the outer lane; the follower changes lane.
      traffic.removeCar(turner);
      const blocker = vehicles.spawn('van', { x: -50, z: 32.0, yaw: Math.PI / 2 });
      blocker.setDriver(null);
      const follower = traffic.spawnLaneCar('sedan', 'x', 1, 27, -64, 9, { fuel: 1, laneOffset: 5 });
      let changed = false;
      for (let i = 0; i < 500 && !changed; i += 1) {
        neon.advance(0.1);
        changed = follower.ai.offset < 4.5;
      }
      check('test 35: a blocked car changes lane to pass', changed,
        JSON.stringify({ offset: follower.ai.offset, x: follower.position.x }));
      vehicles.remove(blocker);
      traffic.removeCar(follower);

      // A crosser in the path makes the car stop, not hit.
      const crosser = traffic.spawnPed({
        x: -30, z: 27, yaw: 0, mode: 'cross',
        target: { x: -30, z: 15 },
      });
      const approaching = traffic.spawnLaneCar('sedan', 'x', 1, 27, -38, 8, { fuel: 1, laneOffset: 1.8 });
      let stopped = false;
      for (let i = 0; i < 100; i += 1) {
        neon.advance(0.05);
        if (Math.abs(approaching.speed) < 0.6) stopped = true;
      }
      check('test 35: a turning or approaching car yields to a crosser', stopped,
        JSON.stringify({ speed: approaching.speed, x: approaching.position.x, z: approaching.position.z }));
      if (crosser) traffic.despawnPed(crosser);
      traffic.removeCar(approaching);
      return results;
    },
  },
  {
    name: 'test 36: cars never pop inside the camera',
    shot: 'street',
    body: function trafficView() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const traffic = neon?.debug?.traffic;
      const player = neon?.debug?.player;
      check('test 36: traffic hooks are exposed', Boolean(traffic && player));
      if (!traffic || !player) return results;
      traffic.carTarget = 0;
      for (const car of [...traffic.cars]) traffic.removeCar(car);
      const visible = traffic.spawnLaneCar('sedan', 'x', 1, 27, player.position.x + 20, 0, { fuel: 1, laneOffset: 1.8 });
      visible.ai.stuckTime = 999;
      visible.ai.blockedTime = 999;
      neon.advance(5);
      check('test 36: a stuck car in view is not removed', !visible.removed,
        JSON.stringify({ x: visible.position.x, z: visible.position.z }));
      player.teleport(-300, 200);
      neon.advance(5);
      check('test 36: the same car may be recycled far away', visible.removed === true,
        JSON.stringify({ removed: visible.removed }));
      return results;
    },
  },
];
```

Register `g11` in `tools/test-npc-loot.mjs`.

- [x] **Step 2: Run to verify it fails**

```bash
node tools/test-npc-loot.mjs --only "test 35"
node tools/test-npc-loot.mjs --only "test 36"
```

Expected: no turn, no lane change; the stuck car may be removed in view.

- [x] **Step 3: Rewrite `traffic-cars.js` around the lane model**

Keep `spawnLaneCar`, `spawnAmbientCar`, `removeCar`, `ejectDriver` signatures. Replace the AI section:

- `spawnLaneCar` stores `ai.offset = options.laneOffset ?? LANE_OUTER`; use `lanePosition` for the spawn pose.
- `updateCars(traffic, dt, elapsed, player, camera)`:
  - Build `view = camera ? makeView(camera) : null` once.
  - For each car: if `driver !== 'ai'`, release the station slot and continue.
  - If station-owned, `gasStation.updateCar(car, dt)` and continue.
  - If off-grid or in a blocked zone: `rehomeOrRecycle(car, traffic, view)` and continue.
  - `gasStation.maybeDivert(car, ai, dt)`.
  - Dispatch to `updateTurn`, `updateRecover`, or `updateDrive`.
  - `traffic.spawnTimer` fills to `carTarget` with `spawnAmbientCar`; the ambient spawn must use `canSpawnAt(traffic, view, x, z)`.
- `updateDrive` keeps the current signal, gap, player-yield and crosser-yield logic, but:
  - Uses `nextRoad(ai.axis, ai.line, ai.direction, along)`.
  - Steers toward `lanePosition(..., ai.offset, along + Math.max(3, Math.abs(car.speed) * 1.2))`.
  - When within 0.5 m of the stop line on green, calls `startManeuver`: choose straight (no state change), or build a turn from `chooseManeuver` and set `ai.mode='turn'`, `ai.turn={ to, path, index:0 }`.
  - Tracks `ai.leaderStoppedTime`; after 2 s and a clear adjacent lane, starts `lanechange` by setting `ai.laneChange={from,to,t:0,duration:1.2}`. While active, `ai.offset` blends; if the target lane becomes occupied, cancel.
  - Tracks `ai.blockedTime` only when the blocker is a vehicle, not a signal, crosser or the player; after 6 s call `startRecover`.
- `updateTurn`:
  - Follow `ai.turn.path` with a 4.5 m lookahead; speed target 4.5, 3 near the last point.
  - Keep the crosser and player yield checks using the car's current forward vector.
  - On reaching the last point within 1 m: `car.setPose(last.x, last.z, laneYaw(to.axis, to.direction))`, set `ai.axis/line/direction/offset`, `ai.mode='drive'`, clear `ai.turn`, reset timers.
  - If a far turn and an oncoming car is within 25 m of the intersection, wait at the stop line before starting (even on green).
- `startRecover`: `ai.mode='recover'`, `ai.recover={ timer: 1.6 }`.
- `updateRecover`: reverse with throttle -0.35 for 1.6 s, then reset `blockedTime=0`, `mode='drive'`. After three failed recoveries, keep waiting; never remove the car.
- `canRecycle(car)`:
  - Distance > 260 -> true.
  - No camera -> distance > 250.
  - Otherwise distance > 110 and outside the camera frustum with a 10 m sphere margin.
- `canSpawnAt(traffic, view, x, z)`:
  - Distance 60-170 from the player.
  - No camera -> true.
  - Otherwise the point must not be inside the camera frustum with a 12 m margin.
- `makeView(camera)`: build a `THREE.Frustum` from `camera.projectionMatrix * camera.matrixWorldInverse`, and return `{ contains(x, y, z, radius) { ... } }` using a sphere test. Update `camera.updateMatrixWorld()` once per call.

- [x] **Step 4: Pass the camera and export the view helpers**

`traffic.js`:

```js
update(dt, elapsed, camera = null) {
  this.camera = camera;
  this.updateCars(dt, elapsed, this.player, camera);
  this.updatePeds(dt, elapsed);
  this.flushCrowd();
}
```

`main.js` call: `this.traffic.update(dt, this.simTime, this.camera);`

Expose `canRecycle(car)` and `inViewAt(x, z)` on `Traffic`; both build a view from `this.camera` (or fall back to distance-only when it is null).

- [x] **Step 5: Update the station fallback to the shared test**

In `gas-station.js`, replace the local distance guard with `this.traffic?.canRecycle?.(car) === true`. Keep the 20 s failure timer from the spec.

- [x] **Step 6: Run the focused tests**

```bash
node tools/test-npc-loot.mjs --only "test 35"
node tools/test-npc-loot.mjs --only "test 36"
```

Expected: the turn, lane change, yield and view checks pass.

- [x] **Step 7: Run the full suite**

```bash
node tools/test-npc-loot.mjs
```

Expected: all groups pass. Fix any assumption that hard-codes the old lane offset in tests 10, 21-28.

- [x] **Step 8: Commit**

```bash
git add game/src/traffic-cars.js game/src/traffic.js game/src/main.js game/src/gas-station.js tools/e2e/groups/11-smart-traffic.mjs tools/test-npc-loot.mjs
git commit -m "feat: teach traffic to turn, change lanes and recover"
```

---

### Task 11: Station integration with the outer lane and final shot poses

**Files:**
- Modify: `game/src/gas-station.js` (`maybeDivert`, pull-out merge, lane objects)
- Modify: `game/src/shots.js` (`drive` and `chase` staged car z)
- Modify: `tools/e2e/groups/07-mall-station.mjs` (test 27 merge expectations)
- Modify: `tools/e2e/groups/08-street-station.mjs` (test 30 outer-lane check)

**Interfaces:**
- Consumes: `LANE_OUTER`, `laneAt`, `lanePosition` from `traffic-lanes.js`.
- Produces: station divert from the outer northbound lane `x = -86.0`; merge pose `(-86.0, 18, yaw 0)` with `ai = { axis:'z', line:-81, direction:1, offset:LANE_OUTER }`.

- [x] **Step 1: Write the failing station-lane test**

Add to test 30:

```js
const outer = traffic.spawnLaneCar('sedan', 'z', 1, -81, -30, 9, { fuel: 0.2, laneOffset: 5 });
let diverted = false;
for (let i = 0; i < 400 && !diverted; i += 1) {
  neon.advance(0.1);
  diverted = outer.ai.mode !== 'drive';
}
check('test 30: only an outer-lane car diverts', diverted && outer.ai.offset === 5,
  JSON.stringify({ mode: outer.ai.mode, offset: outer.ai.offset }));
for (let i = 0; i < 600 && outer.ai.mode !== 'drive'; i += 1) neon.advance(0.1);
check('test 30: the station car rejoins the outer lane',
  Math.abs(outer.position.x + 86.0) < 0.6 && outer.ai.axis === 'z' && outer.ai.offset === 5,
  JSON.stringify({ x: outer.position.x, z: outer.position.z, ai: outer.ai }));
```

- [x] **Step 2: Run to verify it fails**

```bash
node tools/test-npc-loot.mjs --only "test 30"
```

Expected: the merge x check fails against the old -84.2.

- [x] **Step 3: Update the divert and merge**

In `gas-station.js`:

- `maybeDivert` requires `ai.offset === LANE_OUTER` (the lane nearest the forecourt).
- `pulloutFor` last point stays `(-86.0, 18)`.
- On pull-out completion:

```js
car.setPose(-86.0, 18, 0);
ai.axis = 'z';
ai.line = -81;
ai.direction = 1;
ai.offset = LANE_OUTER;
ai.mode = 'drive';
ai.stuckTime = 0;
ai.blockedTime = 0;
this.releaseCar(car);
delete ai.station;
```

- Import `LANE_OUTER` from `./traffic-lanes.js`.

- [x] **Step 4: Update test 27 merge expectations**

Replace the old `-84.2` assertions with `-86.0` in test 27 (the flagged car rejoin and the unflagged pass). Keep the lane offset assertion at 5.

- [x] **Step 5: Put the staged drive car in a real lane**

In `shots.js`, change `drive.z` and `chase.drive.z` from `30.2` to `28.8` (inner eastbound lane). The parked story cars stay where they are; the smart traffic will pass them.

- [x] **Step 6: Run the focused tests**

```bash
node tools/test-npc-loot.mjs --only "test 27"
node tools/test-npc-loot.mjs --only "test 30"
node tools/test-npc-loot.mjs --only "test 35"
```

Expected: all pass.

- [x] **Step 7: Run the full suite and the entry check**

```bash
node tools/test-npc-loot.mjs
MAKEFUN_OUTPUT_DIR=out node main.ts --check
```

Expected: `PASS: all checks passed`; `check PASS`.

- [x] **Step 8: Commit**

```bash
git add game/src/gas-station.js game/src/shots.js tools/e2e/groups/07-mall-station.mjs tools/e2e/groups/08-street-station.mjs
git commit -m "feat: merge fuel cars into the outer lane"
```

---

### Task 12: Documentation, screenshots, performance evidence, merge

**Files:**
- Modify: `README.md`, `docs/guide/city.md`, `docs/guide/driving.md`, `docs/guide/testing.md`, `docs/guide/source-map.md`
- Modify: `tools/capture.mjs` (optional `--perf`)
- Regenerate `screenshots/1-cover.jpg`..`4-title.jpg` and the gallery stills

**Interfaces:**
- Consumes: all previous tasks; `window.__neon.measureFrames(60)` and `window.__neon.draws`.
- Produces: updated docs, fresh media, measured draw calls and median frame times.

- [x] **Step 1: Add the `--perf` measurement to `tools/capture.mjs`**

After the `const draws = await evaluate('window.__neon.draws');` line, when `process.argv.includes('--perf')`:

```js
const perf = await evaluate('window.__neon.measureFrames(60)');
const samples = [...perf.samples].sort((a, b) => a - b);
const median = samples[Math.floor(samples.length / 2)];
console.log(`  median ${median.toFixed(2)} ms over ${perf.frames} frames`);
```

- [x] **Step 2: Measure before documenting**

```bash
node tools/capture.mjs --perf
```

Expected: each of the four shots prints its draw calls and a median frame time. Compare to the ceilings in Global Constraints; record the numbers.

- [x] **Step 3: Update the README**

Add or update the feature bullets and sections:

- **A living city:** sidewalk chat groups, street benches with sitters, smokers, and no frozen walkers.
- **Solano Mall:** two storeys, two escalators, upper shops/cafe/benches; the player is refused at the escalator gate and only NPCs ride.
- **Traffic:** two lanes per direction, intersection turns, lane changes, recovery, and no car pops in view.
- **Solano Fuel:** pads beside the islands, painted ENTER/EXIT lanes, exact docking, and no jammed pump.

Update the screenshot table captions if the mall interior shot now shows the escalators.

- [x] **Step 4: Update the city guide**

`docs/guide/city.md`:

- Solano Mall section: 8.3 m shell, 4.5 m upper floor, atrium, two escalators, upper shops/cafe/benches, gate rule, sight-only slab.
- Solano Fuel section: new pad coordinates, PUMP_POINTS, ENTER/EXIT decals, docking, jam recovery, outer-lane merge.
- Living city section: social spots, benches, smokers, stuck recovery, no player upper access.
- Performance section: the measured numbers.

- [x] **Step 5: Update the driving guide**

`docs/guide/driving.md`:

- Traffic: two lanes per direction at offsets 1.8/5.0, left-hand traffic, signal queueing, near/far turns, far-turn yield, lane changes, recovery, view-aware recycling.
- Fuel: pads and SERVICE reach, painted lanes, docking, recovery.

- [x] **Step 6: Update the testing guide and source map**

`docs/guide/testing.md`:

- New E2E groups 29-36 and what each group proves.
- Updated draw-call/frame-time table.
- The new unit tests `node --test test/lanes.test.mjs test/routing.test.mjs`.

`docs/guide/source-map.md`:

- Add `traffic-lanes.js`, `traffic-routing.js`, `social-spots.js`, `social-life.js`, `mall-upper.js`.
- Note the new tests and groups.

- [x] **Step 7: Regenerate media and verify caps**

```bash
node tools/capture.mjs
node tools/capture-media.mjs
```

Verify:

```bash
ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 screenshots/1-cover.jpg
ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 screenshots/2-street.jpg
ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 screenshots/3-mission.jpg
ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 screenshots/4-title.jpg
```

Expected: four 1280x720 JPEGs, each <= 256 KiB, no clipped text, no overlaps. Inspect each at full resolution and at 300 px. The mall shot must show the escalators and upper floor.

- [x] **Step 8: Run the full gate**

```bash
node --test test/fuel.test.mjs test/loot.test.mjs test/radio.test.mjs test/lanes.test.mjs test/routing.test.mjs
node tools/test-npc-loot.mjs
MAKEFUN_OUTPUT_DIR=out node main.ts --check
```

Expected: 18 unit tests pass; every E2E check `ok`; `check PASS`. Record the exact counts and draw calls in the commit body.

- [x] **Step 9: Update the design/plan status and commit**

Set the spec and plan status to implemented with the measured evidence, then:

```bash
git add README.md docs/guide/city.md docs/guide/driving.md docs/guide/testing.md docs/guide/source-map.md docs/superpowers/specs/2026-11-27-city-life-smart-traffic-design.md docs/superpowers/plans/2026-11-27-city-life-smart-traffic.md screenshots docs/media tools/capture.mjs
git commit -m "docs: document the two-storey mall, social life and smart traffic"
```

- [x] **Step 10: Merge and verify the live page**

```bash
git switch main
git merge --ff-only city-life-smart-traffic
git push origin main
```

Deploy `gh-pages` only after the operator confirms the merge, then load the live URL, take one screenshot of the mall escalator and one of the station, and confirm `?shot=mall-interior` and `?shot=station` still render. If the operator has not asked for a deploy, stop after the merge and report that the deploy is pending.

---

## Self-Review

**Spec coverage:**

- Blade signs removed — Task 1.
- Station pads, SERVICE points, paint, docking, forecourt loop, jam recovery — Tasks 2, 3, 11.
- Universal stuck recovery — Task 4.
- Social chats, benches, smokers, cigarette, deterministic smoke — Task 5.
- Mall two storeys, escalators, player refusal, sight-only slab, upper seats — Tasks 6, 7.
- Smart traffic: two lanes, turns, lane changes, recovery, view-aware spawn/despawn, station merge — Tasks 8, 9, 10, 11.
- Documentation, screenshots, performance evidence — Task 12.
- Review Focus tests: upper floor (33), panic/death (34), station block (30/31), turn vs crosser (35), view spawn/despawn (36).

**Type consistency:** `lanePosition`, `laneAt`, `nextRoad`, `chooseManeuver`, `buildTurnPolyline`, `canRecycle`, `AI modes`, `PUMP_SLOTS`, `PUMP_POINTS`, `UPPER_FLOOR_Y`, `floorY`, `mallLevel`, `riding`, `playerSeat`, `sightColliders` are used with the same names and shapes across tasks.

**Proportion:** the plan names files, signatures, test assertions and the spec's exact values; it does not transcribe full implementations. Bodies appear only where the algorithm is not determined by the signature (recovery, docking, ride interpolation, lane math, turn math).
