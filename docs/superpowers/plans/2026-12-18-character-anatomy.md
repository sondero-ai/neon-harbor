# Character Anatomy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every human character in Neon Harbor — Rae, the instanced crowd, foot officers and the mission enforcers — visible sense organs and limbs (eyes, brows, nose, mouth, two ears, neck, hands with fingers/thumbs, shoes), bump the title build text to `Build 1.0.1`, and keep every draw-call ceiling.

**Architecture:** Geometry-only, merged anatomy. Rae (`humanoid.js`) gets one new vertex-coloured `face` mesh, a merged skull (ears + nose + lids), merged hand geometries (palm + fingers + thumb) and a raised hairline. The instanced crowd (`traffic-crowd.js`) gets a merged head (ears + nose + neck), a raised hair cap and three new instanced parts (`face`, `hands`, `shoes`, the last two paired at two instances per ped). Officers (`police-units.js`) and Thugs (`missions-actor.js`) each get a merged head geometry and one merged vertex-coloured `anatomy` mesh. A new E2E group file (`12-character-anatomy.mjs`, tests 37–41) pins every model and the build text.

**Tech Stack:** Browser ES modules, Three.js (`game/vendor/three.module.js`), `mergeGeometries` from `game/src/geo.js`, Node 22 stdlib E2E harness (`tools/test-npc-loot.mjs`), no dependencies, no build step.

**Spec:** `docs/superpowers/specs/2026-12-18-character-anatomy-design.md`

**Status:** implemented, merged and deployed — 2026-12-18. Branch
`character-anatomy` (commits `f2470c1`..`35face4`) fast-forwarded into `main`
and pushed; published to `gh-pages` (`5f510e6`); live at
https://sondero-ai.github.io/neon-harbor/. Tasks 1–5 are complete; the final
whole-branch review returned 0 Critical, 0 Important and 9 Minor (all carried).

**Evidence (2026-12-18):** 27/27 unit tests (3 fuel, 4 loot, 5 radio, 7 lanes,
8 routing); E2E 552 ok, 0 not ok, `PASS: all checks passed` on the merged main
tree (44 groups, twelve modules); `check PASS`. Draw calls / median frame:
chase 409 / 7.60 ms (ceiling 430), blockade 412 / 7.70 ms (ceiling 430), mall
interior 228 / 9.30 ms (ceiling 260), title 355 / 6.60 ms (ceiling 380), heist
419 / 6.90 ms (ceiling 430), station 247 / 6.30 ms (ceiling 290). The title
panel reads `Build 1.0.1`.

**Deploy evidence (2026-12-18):** `main` pushed at `35face4`; `gh-pages`
published at `5f510e6` (mirror of `game/` plus `.nojekyll`); the live URL
serves `Build 1.0.1` and the new modules; the live `?shot=start` (355 draws,
label `Build 1.0.1`, Rae face/skull/hands hooks true, crowd face/hands/shoes
168/336/336), `?shot=blockade` (414 draws) and `?shot=mall-interior` (227
draws) rendered in headless Chrome with a clean console.

## Global Constraints

- No new RNG draws anywhere in `spawnPed` / the crowd write path; new colours derive only from existing spec fields (`skin`, `pants`, `cloth`, `hair`).
- No new ped fields, no new textures, no new dependencies, no build step.
- Geometry only, merged with `mergeGeometries` (`game/src/geo.js`: `parts` of `{ geometry, color?, matrix? }`, returns a non-indexed geometry with a `color` attribute when any part has `color`, and does NOT compute `boundingBox` — call `computeBoundingBox()` when needed).
- Keep every existing name and hierarchy: `humanoid.head/torso/arms.{left,right}.{shoulderPivot,elbowPivot}/legs/group`; `crowd.meshes` existing names, `crowd.capacity === 168`, `MAX_PEDS === 168`; `Officer.muzzle`, officer behaviour; `Thug.head/torso/arms/legs`, `Thug.chestY/headY`.
- Draw-call ceilings: 430 chase/blockade, 260 mall, 380 title, 290 station; heist stays ≤ 430. Budget: crowd +3 (10 → 13 parts), Rae +1, officer +1 each, Thug +1 each.
- Build text: `game/index.html` `<strong>Build 1.0</strong>` → `<strong>Build 1.0.1</strong>`; every published wave bumps the patch level.
- Colour palette for faces: eye white `0xf1e9dc`, pupil `0x1a1420`, brow `0x1d171f`, mouth `0x7c3a3f`.
- No gameplay senses change (vision cones / hearing / line-of-sight): out of scope for this wave.
- E2E checks in the new file use the existing `check(name, ok, detail)` pattern and the `shot: 'street'` page; new groups are named `test 37` … `test 41`.
- Commands: focused `node tools/test-npc-loot.mjs --only "test 37"` (substring match — always confirm the printed names are the intended test); full `node tools/test-npc-loot.mjs`; unit `node --test test/fuel.test.mjs test/loot.test.mjs test/radio.test.mjs test/lanes.test.mjs test/routing.test.mjs`; entry check `MAKEFUN_OUTPUT_DIR=out node main.ts --check`.

## Review Focus

Inputs / failure modes the spec implies but no main-path test exercises, most likely first. Each has its test in the owning task:

1. **Seated pedestrians** (mall chairs, bench sitters) — the new face/hands/shoes must follow the seated offsets in `Crowd.write` and not vanish under the chair (Task 2, test 38).
2. **Hats and caps** — a hatted pedestrian's hat must sit above the face and a hatted ped still gets face/hands/shoes; an officer's cap must stay above the face (Task 2, test 38; Task 3, test 39).
3. **Fallen/corpse pedestrians and scaled peds** (`ped.fall > 0`, `ped.scale != 1`) — the paired hand/shoe instances and the face inherit the base tilt/scale (Task 2, test 38).
4. **Hairline vs face** — the raised hair caps on Rae, the crowd and the Thugs must not cover the face band, and the visor must sit above the eyes (Task 1 test 37, Task 2 test 38, Task 4 test 40).
5. **Draw-call ceilings after adding parts** — chase/blockade/mall/title/station/heist stay under their ceilings after merging (Task 5, `capture --perf` evidence step).

---

### Task 1: E2E group skeleton + Rae's complete head and hands (`humanoid.js`)

**Files:**
- Create: `tools/e2e/groups/12-character-anatomy.mjs`
- Modify: `tools/test-npc-loot.mjs`
- Modify: `game/src/humanoid.js`

**Interfaces:**
- Consumes: `mergeGeometries` from `game/src/geo.js`; `window.__neon.debug.player.humanoid`.
- Produces:
  - `humanoid.face` — a `THREE.Mesh` child of `humanoid.head`, `MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })`, geometry in head-local coordinates (mesh position 0), eye whites + pupils + brows + mouth.
  - `humanoid.hands = { left, right }` — one merged hand `THREE.Mesh` per arm, child of `humanoid.arms[side].elbowPivot`, positioned at `(0, -0.375, 0.015)` (was the sphere hand at `(0, -0.365, 0.015)`), geometry built around the origin (palm at 0, fingers hanging below, thumb to the side).
  - Named head meshes: `rae-skull` (merged skull + ears + nose + lids, geometry in head-local coordinates, mesh position 0 and scale 1), `rae-hair` (hair cap with raised hairline), `rae-visor` (dark band moved to the forehead).
  - `tools/e2e/groups/12-character-anatomy.mjs` exporting `groups` (first group `test 37`) registered as `g12` in `tools/test-npc-loot.mjs`.

- [x] **Step 1: Write the failing test group (test 37) and the registration**

Create `tools/e2e/groups/12-character-anatomy.mjs`:

```js
// Character anatomy: complete faces, hands and feet for Rae, the crowd, the
// foot officers and the mission enforcers, plus the build text.
export const groups = [
  {
    name: 'test 37: Rae has a complete face and hands',
    shot: 'street',
    body: function raeAnatomy() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const bounds = (geometry) => {
        const pos = geometry.attributes.position;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < pos.count; i += 1) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
        return { minX, maxX, minY, maxY, minZ, maxZ, width: maxX - minX, height: maxY - minY, depth: maxZ - minZ };
      };
      const neon = window.__neon;
      const humanoid = neon?.debug?.player?.humanoid;
      check('test 37: Rae anatomy hooks are exposed',
        Boolean(humanoid && humanoid.head && humanoid.arms?.left?.elbowPivot && humanoid.arms?.right?.elbowPivot));
      if (!humanoid || !humanoid.head) return results;

      const face = humanoid.face;
      const faceBox = face?.geometry ? bounds(face.geometry) : null;
      check('test 37: Rae has a vertex-coloured face mesh on her head',
        face?.isMesh === true && face.parent === humanoid.head && face.material?.vertexColors === true
          && face.geometry.attributes.color != null,
        JSON.stringify({ mesh: Boolean(face?.isMesh), parent: face?.parent === humanoid.head, vertexColors: face?.material?.vertexColors }));
      check('test 37: the face sits on the front of the head at eye height',
        Boolean(faceBox) && faceBox.maxZ > 0.13 && faceBox.minY > 0.04 && faceBox.maxY < 0.23 && faceBox.width > 0.14,
        JSON.stringify(faceBox));

      const skull = humanoid.head.getObjectByName('rae-skull');
      const skullBox = skull?.geometry ? bounds(skull.geometry) : null;
      check('test 37: the merged skull carries two ears and a nose',
        Boolean(skullBox) && skullBox.width > 0.36 && skullBox.maxZ > 0.17
          && Math.abs(skullBox.maxX + skullBox.minX) < 0.02,
        JSON.stringify(skullBox));

      const hair = humanoid.head.getObjectByName('rae-hair');
      const hairBox = hair?.geometry ? bounds(hair.geometry) : null;
      const hairLow = hairBox ? hairBox.minY * hair.scale.y + hair.position.y : 0;
      check('test 37: the hairline is raised above the face',
        Boolean(hairBox) && hairLow > 0.2 && (!faceBox || hairLow > faceBox.maxY),
        JSON.stringify({ hairLow, faceTop: faceBox?.maxY }));

      const visor = humanoid.head.getObjectByName('rae-visor');
      check('test 37: the visor sits above the eye line, not over the eyes',
        Boolean(visor) && visor.position.y > 0.22 && (!faceBox || visor.position.y > faceBox.maxY),
        JSON.stringify({ visorY: visor?.position.y, faceTop: faceBox?.maxY }));

      for (const side of ['left', 'right']) {
        const hand = humanoid.hands?.[side];
        const pivot = humanoid.arms[side].elbowPivot;
        const handBox = hand?.geometry ? bounds(hand.geometry) : null;
        check(`test 37: the ${side} hand has fingers and a thumb`,
          hand?.isMesh === true && hand.parent === pivot && Boolean(handBox)
            && hand.geometry.attributes.position.count >= 96
            && handBox.height > 0.12 && handBox.width > 0.08,
          JSON.stringify({ mesh: Boolean(hand?.isMesh), parent: hand?.parent === pivot, box: handBox, vertices: hand?.geometry?.attributes?.position?.count }));
      }
      return results;
    },
  },
];
```

In `tools/test-npc-loot.mjs`: add the import next to the others and extend `ALL_TESTS`:

```js
import { groups as g12 } from './e2e/groups/12-character-anatomy.mjs';
...
const ALL_TESTS = [...g01, ...g02, ...g03, ...g04, ...g05, ...g06, ...g07, ...g08, ...g09, ...g10, ...g11, ...g12];
```

- [x] **Step 2: Run the focused test to verify it fails**

Run: `node tools/test-npc-loot.mjs --only "test 37"`
Expected: FAIL — the check count printed is for test 37 only (confirm the group name), several checks `not ok` (no `humanoid.face`, no `rae-skull`/`rae-hair`/`rae-visor` names, no `humanoid.hands`), ending `FAIL: N check(s) failed`.

- [x] **Step 3: Implement the anatomy in `game/src/humanoid.js`**

- Add `import { mergeGeometries } from './geo.js';`.
- **Skull** — replace the `skull` mesh's geometry with one merged geometry in head-local coordinates (mesh position 0, scale 1, name `rae-skull`):
  - skull sphere `SphereGeometry(0.175, 14, 11)` scaled `(0.94, 1.06, 0.92)` translated `(0, 0.12, 0)`, skin;
  - ears: two `SphereGeometry(0.035, 6, 4)` at `(±0.168, 0.12, -0.01)`, skin (this replaces the single `ear` mesh — delete it);
  - nose: `BoxGeometry(0.036, 0.05, 0.055)` at `(0, 0.125, 0.168)`, skin;
  - lids: two `BoxGeometry(0.06, 0.014, 0.014)` at `(±0.062, 0.19, 0.15)`, skin.
  - `computeBoundingBox()` on the merged geometry.
- **Face** — `this.face` = new `Mesh(faceGeometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }))`, child of `this.head` (position 0), geometry head-local, merged from parts with `color` (no `uv` issue; parts are boxes):
  - eye whites: `BoxGeometry(0.055, 0.04, 0.02)` at `(±0.062, 0.165, 0.148)`, `0xf1e9dc`;
  - pupils: `BoxGeometry(0.024, 0.028, 0.012)` at `(±0.062, 0.163, 0.16)`, `0x1a1420`;
  - brows: `BoxGeometry(0.07, 0.016, 0.016)` at `(±0.062, 0.203, 0.15)`, rotated `z` by ∓0.12 (outer end up), `0x1d171f`;
  - mouth: `BoxGeometry(0.085, 0.018, 0.014)` at `(0, 0.075, 0.15)`, `0x7c3a3f`.
  - `castShadow = true`; `computeBoundingBox()`.
- **Hair** — `hairCap` geometry `new THREE.SphereGeometry(0.183, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.36)` (was `0.62`), keep its scale/position, `hairCap.name = 'rae-hair'`.
- **Visor** — move `visor` to `(0, 0.252, 0.128)` with `rotation.x = -0.35` and name it `'rae-visor'`; move `visorShine` onto the band (e.g. `(-0.045, 0.268, 0.136)`, `rotation.x = -0.35`).
- **Hands** — replace the sphere `hand` inside each arm's `elbowPivot` with a merged hand geometry (skin material) positioned at `(0, -0.375, 0.015)`:
  - palm `BoxGeometry(0.072, 0.08, 0.045)` at `(0, 0, 0)`;
  - four fingers `BoxGeometry(0.015, 0.06, 0.02)` at `x = -0.0255, -0.0085, 0.0085, 0.0255`, `y = -0.07`, `z = 0.004`, each tilted `rotation.x = -0.25` around its top (translate to pivot, rotate, translate back);
  - thumb `BoxGeometry(0.02, 0.045, 0.022)` at `(side * -0.045, -0.012, 0.012)` rotated `z` by `side * 0.6` (inner side toward the body; `side` is the arm loop's `-1`/`1`), skin.
  - Store `this.hands = {}` with `this.hands[side === -1 ? 'left' : 'right'] = handMesh`; `computeBoundingBox()`.
- Keep everything else (torso, legs, shoes, bag, holster) untouched; the `head` group origin and torso child stay the same.

- [x] **Step 4: Run the focused test to verify it passes**

Run: `node tools/test-npc-loot.mjs --only "test 37"`
Expected: PASS — all `test 37` checks `ok`, `PASS: all checks passed`.

- [x] **Step 5: Run the full suite and commit**

Run: `node tools/test-npc-loot.mjs` → Expected `PASS: all checks passed` (previous total 517 + new test 37 checks).
Run: `node --test test/fuel.test.mjs test/loot.test.mjs test/radio.test.mjs test/lanes.test.mjs test/routing.test.mjs` → Expected 27 pass.

```bash
git add game/src/humanoid.js tools/e2e/groups/12-character-anatomy.mjs tools/test-npc-loot.mjs
git commit -m "feat: give Rae a complete face and fingered hands"
```

---

### Task 2: The crowd's faces, hands and shoes (`traffic-crowd.js`) + test 38 + test 10 update

**Files:**
- Modify: `game/src/traffic-crowd.js`
- Modify: `tools/e2e/groups/12-character-anatomy.mjs`
- Modify: `tools/e2e/groups/03-crowd.mjs` (test 10 mesh-count check)

**Interfaces:**
- Consumes: `mergeGeometries` from `game/src/geo.js`; `Crowd.writePart(name, slot, x, y, z, rotationX)`, `Crowd.hide(slot)`, `Crowd.setColors(slot, spec)`.
- Produces:
  - `export const CROWD_PAIRED = ['hands', 'shoes'];` in `game/src/traffic-crowd.js`, and `this.paired = CROWD_PAIRED` on the `Crowd` instance.
  - `crowd.meshes` gains `face` (capacity 168), `hands` (capacity 336), `shoes` (capacity 336); meshes `head` (merged skull + ears + nose + neck) and `hair` (raised cap) updated in place.
  - Paired meshes use indices `slot * 2` (left) and `slot * 2 + 1` (right); `write()` writes them; `hide(slot)` zeroes both.

- [x] **Step 1: Write the failing test group (test 38)**

Append to `tools/e2e/groups/12-character-anatomy.mjs` (inside `groups`, after test 37):

```js
  {
    name: 'test 38: the crowd has faces, hands and shoes',
    shot: 'street',
    body: function crowdAnatomy() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const bounds = (geometry) => {
        const pos = geometry.attributes.position;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < pos.count; i += 1) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
        return { minX, maxX, minY, maxY, minZ, maxZ, width: maxX - minX, height: maxY - minY, depth: maxZ - minZ };
      };
      const neon = window.__neon;
      const traffic = neon?.debug?.traffic;
      const crowd = traffic?.crowd;
      check('test 38: crowd hooks are exposed', Boolean(traffic && crowd?.meshes && typeof crowd.write === 'function'));
      if (!crowd?.meshes) return results;
      const paired = Array.isArray(crowd.paired) ? crowd.paired : [];
      check('test 38: the crowd renders face, hands and shoes',
        Boolean(crowd.meshes.face && crowd.meshes.hands && crowd.meshes.shoes)
          && crowd.meshes.face.instanceMatrix.count === 168
          && crowd.meshes.hands.instanceMatrix.count === 336
          && crowd.meshes.shoes.instanceMatrix.count === 336
          && paired.includes('hands') && paired.includes('shoes'),
        JSON.stringify({ counts: { face: crowd.meshes.face?.instanceMatrix.count, hands: crowd.meshes.hands?.instanceMatrix.count, shoes: crowd.meshes.shoes?.instanceMatrix.count }, paired }));

      const ped = traffic.spawnPed({ x: -63, z: 30.4, yaw: 0, mode: 'idle', armed: false });
      check('test 38: a pedestrian spawns', Boolean(ped));
      if (!ped) return results;
      const s = ped.slot;
      crowd.write(ped);
      const scaleAt = (name, index) => {
        const e = crowd.meshes[name].instanceMatrix.array;
        const o = index * 16;
        return Math.abs(e[o]) + Math.abs(e[o + 5]) + Math.abs(e[o + 10]);
      };
      const same = (a, ia, b, ib) => {
        const ea = crowd.meshes[a].instanceMatrix.array;
        const eb = crowd.meshes[b].instanceMatrix.array;
        for (let k = 0; k < 16; k += 1) if (Math.abs(ea[ia * 16 + k] - eb[ib * 16 + k]) > 1e-4) return false;
        return true;
      };
      check('test 38: face, hands and shoes are written for a pedestrian',
        scaleAt('face', s) > 0.1 && scaleAt('hands', s * 2) > 0.1 && scaleAt('hands', s * 2 + 1) > 0.1
          && scaleAt('shoes', s * 2) > 0.1 && scaleAt('shoes', s * 2 + 1) > 0.1,
        JSON.stringify({ face: scaleAt('face', s), handL: scaleAt('hands', s * 2), handR: scaleAt('hands', s * 2 + 1), shoeL: scaleAt('shoes', s * 2), shoeR: scaleAt('shoes', s * 2 + 1) }));
      check('test 38: the face, hands and shoes follow the head, arms and legs',
        same('face', s, 'head', s) && same('hands', s * 2, 'armLeft', s) && same('hands', s * 2 + 1, 'armRight', s)
          && same('shoes', s * 2, 'legLeft', s) && same('shoes', s * 2 + 1, 'legRight', s));

      ped.sitting = true;
      crowd.write(ped);
      check('test 38: a seated pedestrian keeps face, hands and shoes',
        scaleAt('face', s) > 0.1 && scaleAt('hands', s * 2) > 0.1 && scaleAt('hands', s * 2 + 1) > 0.1
          && scaleAt('shoes', s * 2) > 0.1 && scaleAt('shoes', s * 2 + 1) > 0.1);
      ped.sitting = false;
      ped.fall = 1;
      ped.hat = true;
      crowd.write(ped);
      check('test 38: a fallen, hatted pedestrian keeps face, hands and shoes',
        scaleAt('face', s) > 0.1 && scaleAt('hands', s * 2) > 0.1 && scaleAt('shoes', s * 2 + 1) > 0.1);
      ped.fall = 0;

      crowd.hide(s);
      check('test 38: hiding a pedestrian hides both paired instances',
        scaleAt('face', s) === 0 && scaleAt('hands', s * 2) === 0 && scaleAt('hands', s * 2 + 1) === 0
          && scaleAt('shoes', s * 2) === 0 && scaleAt('shoes', s * 2 + 1) === 0);
      traffic.despawnPed(ped);

      const headBox = bounds(crowd.meshes.head.geometry);
      check('test 38: the head geometry carries ears and a nose', headBox.width > 0.34 && headBox.maxZ > 0.16, JSON.stringify(headBox));
      const hairBox = bounds(crowd.meshes.hair.geometry);
      const faceBox = bounds(crowd.meshes.face.geometry);
      check('test 38: the hairline is raised above the face band and below a hat',
        hairBox.minY > 0.2 && hairBox.minY > faceBox.maxY && faceBox.maxY + 1.36 < 1.61,
        JSON.stringify({ hairline: hairBox.minY, faceTop: faceBox.maxY, hatBottom: 1.61 - 1.36 }));
      return results;
    },
  },
```

Note: `crowd.meshes.hair.geometry` is translated (0, 0.17, 0) in geometry space, so `hairBox.minY` is head-local already; the face geometry is head-local too.

- [x] **Step 2: Run the focused test to verify it fails**

Run: `node tools/test-npc-loot.mjs --only "test 38"`
Expected: FAIL — `not ok` for the face/hands/shoes checks (`crowd.meshes.face` undefined etc.), with test 38 names printed.

- [x] **Step 3: Implement in `game/src/traffic-crowd.js`**

- Add `import { mergeGeometries } from './geo.js';` and `export const CROWD_PAIRED = ['hands', 'shoes'];`.
- **headGeometry** — build in head-local coordinates with `mergeGeometries` (no part colours → no colour attribute; the instance colour is `spec.skin`):
  - skull `SphereGeometry(0.157, 8, 6)` scaled `(0.94, 1.03, 0.92)` translated `(0, 0.16, 0)`;
  - ears two `SphereGeometry(0.03, 5, 4)` translated `(±0.152, 0.17, 0)`;
  - nose `BoxGeometry(0.032, 0.04, 0.05)` translated `(0, 0.145, 0.155)`;
  - neck `CylinderGeometry(0.05, 0.058, 0.12, 6)` translated `(0, -0.01, 0)`.
  - Replace the existing `headGeometry` construction with this; `computeBoundingBox()`.
- **hairGeometry** — `new THREE.SphereGeometry(0.165, 8, 5, 0, TAU, 0, Math.PI * 0.36)` translated `(0, 0.17, 0)` (was `0.58`).
- **faceGeometry** (new part `face`, capacity `capacity`, vertex colours via `mergeGeometries` parts with `color`); material `new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })`; instance colour white in `setColors`:
  - eye whites `BoxGeometry(0.04, 0.03, 0.016)` at `(±0.058, 0.185, 0.14)`, `0xf1e9dc`;
  - pupils `BoxGeometry(0.018, 0.022, 0.01)` at `(±0.058, 0.184, 0.15)`, `0x1a1420`;
  - brows `BoxGeometry(0.05, 0.012, 0.012)` at `(±0.058, 0.21, 0.14)`, `0x1d171f`;
  - mouth `BoxGeometry(0.06, 0.014, 0.012)` at `(0, 0.105, 0.138)`, `0x7c3a3f`.
- **handGeometry** (new part `hands`, capacity `capacity * 2`): one hand in the arm's local frame — palm `BoxGeometry(0.05, 0.07, 0.035)` translated `(0, -0.5, 0.01)` + thumb `BoxGeometry(0.016, 0.03, 0.018)` translated `(0.03, -0.49, 0.01)` merged; instance colour `spec.skin`.
- **shoeGeometry** (new part `shoes`, capacity `capacity * 2`): shoe `BoxGeometry(0.15, 0.085, 0.26)` translated `(0, -0.8, 0.045)` + sole `BoxGeometry(0.155, 0.03, 0.27)` translated `(0, -0.85, 0.045)` merged; instance colour darkened `spec.pants` (`new THREE.Color(spec.pants).multiplyScalar(0.45)`).
- **parts/materials** — add `face`, `hands`, `shoes` to the `parts` map with their materials (`hands`, `shoes` standard roughness ~0.85; `face` vertex-colour material). `this.paired = CROWD_PAIRED`.
- **setColors(slot, spec)** — set `face` slot to `0xffffff`; `hands` at `slot * 2` and `slot * 2 + 1` to `spec.skin`; `shoes` at `slot * 2` and `slot * 2 + 1` to `pants × 0.45`.
- **hide(slot)** — for each `[name, mesh]` of `this.meshes`: if `CROWD_PAIRED.includes(name)`, zero `slot * 2` and `slot * 2 + 1`, else zero `slot`; set `instanceMatrix.needsUpdate`.
- **write(ped)** — after the head/hair writes add `this.writePart('face', slot, 0, seated ? 1.08 : 1.36, 0, 0);`; after the arm writes:
  `this.writePart('hands', slot * 2, 0.262, seated ? 1.04 : 1.3, 0, seated ? -0.52 : -arms);`
  `this.writePart('hands', slot * 2 + 1, -0.262, seated ? 1.04 : 1.3, 0, seated ? -0.52 : arms);`
  after the leg writes:
  `this.writePart('shoes', slot * 2, 0.102, seated ? 0.62 : 0.83, 0, seated ? -1.36 : swing);`
  `this.writePart('shoes', slot * 2 + 1, -0.102, seated ? 0.62 : 0.83, 0, seated ? -1.36 : -swing);`
  (These match the armLeft/armRight and legLeft/legRight transforms exactly, so the matrices compare equal in the test.)
- Update the module header comment: ten → thirteen instanced meshes.

- [x] **Step 4: Update test 10's crowd-mesh count check in `tools/e2e/groups/03-crowd.mjs`**

Replace the check body with:

```js
      check(
        'test 10: the instanced crowd capacity follows MAX_PEDS',
        traffic.crowd.capacity === 168 && Object.entries(traffic.crowd.meshes).every(
          ([name, mesh]) => mesh.instanceMatrix.count
            === ((traffic.crowd.paired ?? []).includes(name) ? 336 : 168),
        ),
        `capacity=${traffic.crowd.capacity}`,
      );
```

- [x] **Step 5: Run the focused tests to verify they pass**

Run: `node tools/test-npc-loot.mjs --only "test 38"` → Expected PASS.
Run: `node tools/test-npc-loot.mjs --only "test 10"` → Expected PASS (test 10, 10a, 10b names as present).
Run: `node tools/test-npc-loot.mjs --only "test 32"` → Expected PASS (the cig count 168 is unchanged).

- [x] **Step 6: Run the full suite and commit**

Run: `node tools/test-npc-loot.mjs` → Expected `PASS: all checks passed`.

```bash
git add game/src/traffic-crowd.js tools/e2e/groups/12-character-anatomy.mjs tools/e2e/groups/03-crowd.mjs
git commit -m "feat: give the crowd faces, hands and shoes"
```

---

### Task 3: Foot officers' faces, hands and shoes (`police-units.js`) + test 39

**Files:**
- Modify: `game/src/police-units.js`
- Modify: `tools/e2e/groups/12-character-anatomy.mjs`

**Interfaces:**
- Consumes: `mergeGeometries` from `game/src/geo.js`; `officer.group`, `officer.head` (the head mesh), `police.spawnOfficerAt(x, z, yaw, callsign)`.
- Produces: `officer.head` — the merged head mesh (sphere + ears + nose, officer's skin material, geometry in mesh-local coordinates centred on the head, `head.position.y === 1.74`); `officer.cap` — the cap mesh reference (`position.y === 1.9`, height 0.13); `officer.anatomy` — a `THREE.Mesh` child of `officer.group` with vertex-baked colours, geometry in officer-group-local coordinates (mesh position 0), containing face features, hands and shoes.

- [x] **Step 1: Write the failing test group (test 39)**

Append to `tools/e2e/groups/12-character-anatomy.mjs`:

```js
  {
    name: 'test 39: foot officers have complete faces and hands',
    shot: 'street',
    body: function officerAnatomy() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const bounds = (geometry) => {
        const pos = geometry.attributes.position;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < pos.count; i += 1) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
        return { minX, maxX, minY, maxY, minZ, maxZ, width: maxX - minX, height: maxY - minY, depth: maxZ - minZ };
      };
      const neon = window.__neon;
      const police = neon?.debug?.police;
      const player = neon?.debug?.player;
      check('test 39: police hooks are exposed', Boolean(police && typeof police.spawnOfficerAt === 'function' && player));
      if (!police || !player) return results;
      const officer = police.spawnOfficerAt(player.position.x + 6, player.position.z + 2, Math.PI, 'QA 39');
      check('test 39: an officer spawns', Boolean(officer));
      if (!officer) return results;
      const anatomy = officer.anatomy;
      check('test 39: the officer has a merged vertex-coloured anatomy mesh',
        anatomy?.isMesh === true && anatomy.parent === officer.group && anatomy.material?.vertexColors === true
          && anatomy.geometry.attributes.color != null,
        JSON.stringify({ mesh: Boolean(anatomy?.isMesh), parent: anatomy?.parent === officer.group, vertexColors: anatomy?.material?.vertexColors }));
      if (anatomy) {
        const box = bounds(anatomy.geometry);
        check('test 39: the anatomy mesh spans the face, the arm ends and the feet',
          box.maxY > 1.7 && box.maxZ > 0.14 && box.minY < 0.15 && box.width > 0.6, JSON.stringify(box));
      }
      const head = officer.head;
      const headBox = head?.isMesh ? bounds(head.geometry) : null;
      check('test 39: the officer head mesh carries two ears',
        Boolean(headBox) && headBox.width > 0.36, JSON.stringify(headBox));
      const cap = officer.cap;
      const capBottom = (cap?.position?.y ?? 0) - 0.065;
      check('test 39: the officer cap sits above the face', Boolean(cap) && capBottom > 1.8,
        JSON.stringify({ capY: cap?.position?.y, capBottom }));
      return results;
    },
  },
```

- [x] **Step 2: Run the focused test to verify it fails**

Run: `node tools/test-npc-loot.mjs --only "test 39"`
Expected: FAIL — `officer.anatomy` undefined, head geometry is the bare 0.34-wide sphere.

- [x] **Step 3: Implement in `game/src/police-units.js`**

- Add `import { mergeGeometries } from './geo.js';`.
- **Head**: in `build()`, replace the `head` sphere mesh with a merged geometry in mesh-local coordinates (centred on the head origin, `head.position.set(0, 1.74, 0)`, skin material): sphere `SphereGeometry(0.17, 10, 8)` + ears `SphereGeometry(0.028, 5, 4)` translated `(±0.19, 0, 0)` + nose `BoxGeometry(0.034, 0.045, 0.05)` translated `(0, -0.01, 0.165)`. Keep `this.head = head`, keep the cap, brim and badge (they sit above/around the head and stay) and add `this.cap = cap`.
- **Anatomy mesh**: `this.anatomy` = a new `THREE.Mesh(anatomyGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }))`, child of `this.group` at position 0; geometry in officer-group-local coordinates, merged with `mergeGeometries` and `color` parts:
  - face (head centre 1.74): eye whites `BoxGeometry(0.05, 0.036, 0.018)` at `(±0.06, 1.77, 0.15)` colour `0xf1e9dc`; pupils `BoxGeometry(0.022, 0.026, 0.012)` at `(±0.06, 1.768, 0.162)` colour `0x1a1420`; brows `BoxGeometry(0.062, 0.014, 0.014)` at `(±0.06, 1.805, 0.15)` colour `0x1d171f`; mouth `BoxGeometry(0.075, 0.016, 0.014)` at `(0, 1.695, 0.15)` colour `0x7c3a3f`;
  - hands (arm ends ≈ (±0.31, 0.93, 0.5)): skin-coloured box palms, e.g. `BoxGeometry(0.07, 0.085, 0.05)` at `(±0.31, 0.94, 0.52)` + thumb `BoxGeometry(0.02, 0.04, 0.022)` at `(±0.35, 0.95, 0.52)`, colour from the officer's skin (`skin` material's colour — use `skin.color.getHex()`);
  - shoes (leg pivots at y 0.9, leg box 0.84 tall): `BoxGeometry(0.17, 0.09, 0.28)` at `(±0.13, 0.06, 0.05)` colour `0x141821` + soles `BoxGeometry(0.175, 0.03, 0.29)` at `(±0.13, 0.02, 0.05)` colour `0x0c0e14`.
  - `castShadow = true`; `computeBoundingBox()`.
- `muzzle` and all behaviour unchanged.

- [x] **Step 4: Run the focused test to verify it passes**

Run: `node tools/test-npc-loot.mjs --only "test 39"` → Expected PASS.

- [x] **Step 5: Run the full suite and commit**

Run: `node tools/test-npc-loot.mjs` → Expected `PASS: all checks passed` (includes test 6 and 4 officer tests).

```bash
git add game/src/police-units.js tools/e2e/groups/12-character-anatomy.mjs
git commit -m "feat: give foot officers faces, hands and shoes"
```

---

### Task 4: Mission enforcers' faces, hands and hairline (`missions-actor.js`) + test 40

**Files:**
- Modify: `game/src/missions-actor.js`
- Modify: `tools/e2e/groups/12-character-anatomy.mjs`

**Interfaces:**
- Consumes: `mergeGeometries` from `game/src/geo.js`; `missions.spawnStagedEnemy(x, z)`; `Thug.head` (group, torso-local y 0.73), `Thug.torso` (y 0.99), `Thug.group`.
- Produces: `thug.headMesh` — merged head mesh (skull sphere + ears + nose, Thug's skin material, mesh-local coordinates; `headMesh.position.y = 0.12`), replacing the `skull` mesh; `thug.hair` — the hair cap mesh (name kept as a reference); `thug.anatomy` — a `THREE.Mesh` child of `thug.group` with vertex-baked colours, geometry in root-local coordinates (mesh position 0), containing face features and hands (the Thug's dark shoe boxes on the knees stay where they are).

- [x] **Step 1: Write the failing test group (test 40)**

Append to `tools/e2e/groups/12-character-anatomy.mjs`:

```js
  {
    name: 'test 40: mission enforcers have complete faces and hands',
    shot: 'street',
    body: function thugAnatomy() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const bounds = (geometry) => {
        const pos = geometry.attributes.position;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < pos.count; i += 1) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
        return { minX, maxX, minY, maxY, minZ, maxZ, width: maxX - minX, height: maxY - minY, depth: maxZ - minZ };
      };
      const neon = window.__neon;
      const missions = neon?.debug?.missions;
      const player = neon?.debug?.player;
      check('test 40: mission hooks are exposed', Boolean(missions && typeof missions.spawnStagedEnemy === 'function' && player));
      if (!missions || !player) return results;
      const thug = missions.spawnStagedEnemy(player.position.x + 7, player.position.z + 1);
      check('test 40: an enforcer spawns', Boolean(thug));
      if (!thug) return results;
      const anatomy = thug.anatomy;
      check('test 40: the enforcer has a merged vertex-coloured anatomy mesh',
        anatomy?.isMesh === true && anatomy.parent === thug.group && anatomy.material?.vertexColors === true
          && anatomy.geometry.attributes.color != null,
        JSON.stringify({ mesh: Boolean(anatomy?.isMesh), parent: anatomy?.parent === thug.group, vertexColors: anatomy?.material?.vertexColors }));
      if (anatomy) {
        const box = bounds(anatomy.geometry);
        check('test 40: the enforcer anatomy spans the face and the arm ends',
          box.maxY > 1.8 && box.maxZ > 0.14 && box.minY < 1.1 && box.width > 0.55, JSON.stringify(box));
      }
      const headMesh = thug.headMesh;
      const headBox = headMesh?.isMesh ? bounds(headMesh.geometry) : null;
      check('test 40: the enforcer head mesh carries two ears',
        Boolean(headBox) && headBox.width > 0.36, JSON.stringify(headBox));
      const hair = thug.hair;
      const hairBox = hair?.geometry ? bounds(hair.geometry) : null;
      const hairLow = hairBox ? hairBox.minY * (hair.scale?.y ?? 1) + (hair.position?.y ?? 0) : 0;
      check('test 40: the enforcer hairline is raised above the face', Boolean(hairBox) && hairLow > 0.2, JSON.stringify({ hairLow }));
      return results;
    },
  },
```

- [x] **Step 2: Run the focused test to verify it fails**

Run: `node tools/test-npc-loot.mjs --only "test 40"`
Expected: FAIL — no `thug.anatomy`/`thug.headMesh`, head is the bare sphere, hairline low.

- [x] **Step 3: Implement in `game/src/missions-actor.js`**

- Add `import { mergeGeometries } from './geo.js';`.
- **Head mesh**: replace the `skull` mesh with a merged geometry in mesh-local coordinates (skin material, `position.y = 0.12`): sphere `SphereGeometry(0.165, 12, 9)` scaled `(0.93, 1.05, 0.92)`; ears `SphereGeometry(0.03, 5, 4)` translated `(±0.18, 0, 0)`; nose `BoxGeometry(0.034, 0.045, 0.05)` translated `(0, -0.01, 0.17)`. Store as `this.headMesh = headMesh` (child of `this.head`), `headMesh.castShadow = true`.
- **Hair**: `const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.36), materials.hair); cap.position.y = 0.148; this.hair = cap;` (was `0.58`). The boss accent headband stays.
- **Anatomy mesh**: `this.anatomy` = new `THREE.Mesh(anatomyGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }))`, child of `this.group`, position 0; geometry in root-local coordinates (`mergeGeometries` with `color` parts). Head group origin is root y `0.99 + 0.73 = 1.72`; skull centre `1.72 + 0.12 = 1.84`.
  - face: eye whites `BoxGeometry(0.048, 0.034, 0.016)` at `(±0.057, 1.875, 0.146)` colour `0xf1e9dc`; pupils `BoxGeometry(0.02, 0.024, 0.012)` at `(±0.057, 1.873, 0.156)` colour `0x1a1420`; brows `BoxGeometry(0.06, 0.013, 0.014)` at `(±0.057, 1.91, 0.146)` colour `0x1d171f`; mouth `BoxGeometry(0.07, 0.015, 0.014)` at `(0, 1.795, 0.145)` colour `0x7c3a3f`;
  - hands: arm ends — shoulder at torso-local `(side * 0.29, 0.51)` → root y `1.50`; elbow at shoulder-local y `-0.31` → root y `1.19`; forearm box 0.28 tall → lower end root y ≈ 0.91; hand palm `BoxGeometry(0.06, 0.075, 0.045)` at `(±0.29, 0.88, 0.02)` + thumb `BoxGeometry(0.018, 0.036, 0.02)` at `(±0.325, 0.89, 0.02)`, colour from the Thug's skin material (`skin.color.getHex()`).
  - `castShadow = true`; `computeBoundingBox()`.
- Keep `Thug.headY`, `chestY`, the gun, the legs and the dark shoe boxes unchanged.

- [x] **Step 4: Run the focused test to verify it passes**

Run: `node tools/test-npc-loot.mjs --only "test 40"` → Expected PASS.

- [x] **Step 5: Run the full suite and commit**

Run: `node tools/test-npc-loot.mjs` → Expected `PASS: all checks passed` (includes test 5, 6 and the mission-crew tests).

```bash
git add game/src/missions-actor.js tools/e2e/groups/12-character-anatomy.mjs
git commit -m "feat: give mission enforcers faces, hands and a raised hairline"
```

---

### Task 5: Build text `1.0.1`, test 41, docs, media and evidence

**Files:**
- Modify: `game/index.html`
- Modify: `tools/e2e/groups/12-character-anatomy.mjs`
- Modify: `docs/guide/city.md`, `docs/guide/source-map.md`, `docs/guide/testing.md`, `docs/guide/building.md`, `README.md`
- Modify (media): `screenshots/1-cover.jpg`, `2-street.jpg`, `3-mission.jpg`, `4-title.jpg`, `docs/media/heist.jpg`, `docs/media/station.jpg`, `docs/media/overview.gif`, `docs/media/combat.jpg`

**Interfaces:**
- Consumes: the running game's title DOM `.title-side strong`; `node tools/capture.mjs --perf`, `node tools/capture-media.mjs`, `node tools/test-npc-loot.mjs`, `MAKEFUN_OUTPUT_DIR=out node main.ts --check`.
- Produces: `Build 1.0.1` in the title panel; test 41; updated docs and media.

- [x] **Step 1: Write the failing test group (test 41)**

Append to `tools/e2e/groups/12-character-anatomy.mjs`:

```js
  {
    name: 'test 41: the title shows the release build',
    shot: 'street',
    body: function buildText() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const label = document.querySelector('.title-side strong')?.textContent ?? '';
      check('test 41: the title shows Build 1.0.1', label === 'Build 1.0.1', label);
      const html = document.documentElement.innerHTML.includes('Build 1.0.1');
      check('test 41: the served page carries Build 1.0.1', html, label);
      return results;
    },
  },
```

- [x] **Step 2: Run the focused test to verify it fails**

Run: `node tools/test-npc-loot.mjs --only "test 41"`
Expected: FAIL — label is `Build 1.0`.

- [x] **Step 3: Bump the build text**

In `game/index.html` change `<span><strong>Build 1.0</strong> · The Solano story</span>` to `<span><strong>Build 1.0.1</strong> · The Solano story</span>`.

In `docs/guide/building.md` (publishing section), add one line: bump the `Build x.y.z` text in `game/index.html` (patch level +1, e.g. `1.0` → `1.0.1`) on every published wave.

- [x] **Step 4: Run the focused test to verify it passes**

Run: `node tools/test-npc-loot.mjs --only "test 41"` → Expected PASS.

- [x] **Step 5: Regenerate media and measure performance**

Run: `node tools/capture.mjs --perf` → Expected: the four screenshots + two gallery stills regenerate (1280×720, ≤ 256 KiB each), printed draw calls and medians inside the ceilings (chase ≤ 430, blockade ≤ 430, mall ≤ 260, title ≤ 380, station ≤ 290; heist ≤ 430); no console errors.
Run: `node tools/capture-media.mjs` → Expected: `docs/media/overview.gif` and `docs/media/combat.jpg` re-recorded without errors.
Look at `screenshots/3-mission.jpg` and `docs/media/station.jpg` (Read the images) to confirm faces/hands are visible and nothing is broken.

- [x] **Step 6: Update the docs**

- `docs/guide/city.md`: the "ten instanced meshes (eight body parts, a shopping bag and a cigarette…)" paragraph → thirteen instanced meshes (eight body parts, a face, hands, shoes, a shopping bag and a cigarette shown only while a smoker's hand is up); add a sentence that every pedestrian, officer and enforcer carries eyes, brows, nose, mouth, ears, hands and shoes; update the draw-call numbers to the measured ones.
- `docs/guide/source-map.md`: update the `humanoid.js`, `traffic-crowd.js`, `police-units.js` and `missions-actor.js` rows to mention the faces, hands and shoes.
- `docs/guide/testing.md`: add the five new groups (37–41) after group 36, and update the E2E count everywhere (`517` → the new total from the full run; update the entry-check sample line if the caps changed).
- `README.md`: update the E2E count (`517` → the new total).
- `docs/superpowers/specs/2026-12-18-character-anatomy-design.md`: set the status line to implemented with the measured evidence.

- [x] **Step 7: Run the full gates and commit**

Run: `node tools/test-npc-loot.mjs` → Expected `PASS: all checks passed` with the new total.
Run: `node --test test/fuel.test.mjs test/loot.test.mjs test/radio.test.mjs test/lanes.test.mjs test/routing.test.mjs` → Expected 27 pass.
Run: `MAKEFUN_OUTPUT_DIR=out node main.ts --check` → Expected exit 0, `check PASS`.

```bash
git add -A
git commit -m "docs: document the character anatomy wave and bump the build to 1.0.1"
```
