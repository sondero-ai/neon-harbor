// Solano Fuel: the gas station on block (-108, 0). It replaces one generic
// block with a forecourt, a canopy, two pump islands with four nozzles, a
// kiosk with a service bay, an air/water stand and a service lane parallel to
// the x = -81 road. Static geometry is merged by material so the whole
// forecourt costs about a dozen draw calls rather than one per part.
//
// The station also owns the two pump slots and the NPC pull-in / dock / pump
// / pull-out state machine. Pumps, kiosk, canopy columns and the air stand are
// normal world colliders, so walkers and cars resolve against them through the
// existing 2D circle tests.

import * as THREE from '../vendor/three.module.js';
import { WORLD } from './config.js';
import { quoteService } from './fuel.js';
import { makePaintDecal, makeSignTexture, mergeGeometries } from './geo.js';
import { addBox, addCylinder, basicMaterial, material } from './world-kit.js';
import { LANE_OUTER } from './traffic-lanes.js';

const clamp = THREE.MathUtils.clamp;

export const STATION_BOUNDS = { minX: -128, maxX: -88, minZ: -20, maxZ: 20 };
export const STATION_LABEL = 'SOLANO FUEL';
export const PUMP_POINTS = [
  { x: -100, z: -8 },
  { x: -100, z: 8 },
];
export const PUMP_SLOTS = [
  { x: -100, z: -10, yaw: -Math.PI / 2, pump: 0 },
  { x: -100, z: 10, yaw: -Math.PI / 2, pump: 1 },
];

// Only the types whose pull-in and dock are proven on both pads may divert.
// The van (5.16 m x 2.02 m, 0.5 rad steer) and the pickup (5.02 m, 0.55 rad)
// cannot clear the east canopy columns on the pad-1 approach and cannot
// settle either pad inside the dock window, so they keep driving until a
// wider forecourt route is proven.
const DIVERTIBLE_TYPES = new Set(['sedan', 'taxi', 'sports', 'muscle']);

const GROUND = WORLD.sidewalkHeight;
const KIOSK = { minX: -125, maxX: -115, minZ: -4, maxZ: 4 };
const ISLANDS = [
  { x: -100, z: -8 },
  { x: -100, z: 8 },
];
// East columns stand on the median between the exit lane (x = -90.3, road
// side, north half) and the entry lane (x = -94.2, pump side, south half),
// never in a driving line. The lanes are offset, not side-by-side for the
// full forecourt: entering traffic swings west toward the pumps, leaving
// traffic runs north beside the road and merges straight out.
const COLUMNS = [
  { x: -107.5, z: -9 },
  { x: -107.5, z: 9 },
  { x: -92.25, z: -9 },
  { x: -92.25, z: 9 },
];
const ENTRY_LANE_X = -94.2;
const EXIT_LANE_X = -90.3;
const AIR_STAND = { x: -116, z: 13 };
const CANOPY = { minX: -108, maxX: -92, minZ: -10, maxZ: 10, y: 4.7 };

function addCollider(world, kind, minX, maxX, minZ, maxZ, maxY) {
  world.colliders.push({ kind, minX, maxX, minZ, maxZ, minY: 0, maxY });
}

/** Paint a north-pointing arrow: a shaft with two chevron arms at its head. */
function addArrow(parts, x, z, y) {
  addBox(parts, 0.24, 0.012, 1.2, x, y, z, 0xf2ead7);
  for (const side of [-1, 1]) {
    addBox(parts, 0.6, 0.012, 0.16, x + side * 0.18, y, z + 0.56, 0xf2ead7, { ry: side * 0.6 });
  }
}

function signMesh({ title, sub, color, accent, bg, width = 512, height = 160, planeWidth = 10, planeHeight = 1 }) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(planeWidth, planeHeight),
    new THREE.MeshBasicMaterial({
      map: makeSignTexture({ title, sub, color, accent, bg, width, height }),
      toneMapped: false,
    }),
  );
}

export class GasStation {
  constructor(world) {
    this.world = world;
    this.bounds = { ...STATION_BOUNDS };
    this.label = STATION_LABEL;
    this.pumps = PUMP_POINTS.map((point) => ({ ...point }));
    this.slots = PUMP_SLOTS.map((slot) => ({ ...slot, car: null, phase: 'free', timer: 0 }));
    this.lights = [];
    this.onToast = null;
    this.traffic = null;
    this.vehicles = null;
    // QA counter: how many docked cars needed the never-jam exact-pose
    // fallback instead of settling inside the dock window. Normal play keeps
    // this at zero; the fault path still works when it is not.
    this.dockFallbacks = 0;

    const group = new THREE.Group();
    group.name = 'solano-fuel';
    world.root.add(group);
    this.group = group;

    const concrete = [];
    const canopyParts = [];
    const kioskParts = [];
    const islandParts = [];
    const columnParts = [];
    const airParts = [];
    const paint = [];
    const neon = [];
    const glass = [];

    // ---------------------------------------------------------------- slab
    // The forecourt sits on the block's sidewalk plane so cars keep the same
    // ground height they already use everywhere else on the block.
    addBox(concrete, 39.6, 0.12, 39.6, -108, GROUND / 2 - 0.03, 0, 0x3d3946);
    // A lighter apron under the canopy and a darker service-lane band.
    addBox(concrete, 17.4, 0.012, 21.4, -100, GROUND + 0.006, 0, 0x4b4652);
    // Entry band on the south half, exit band on the north half, with a
    // diagonal throat at each cut so the turn in and out flows.
    addBox(concrete, 3.6, 0.014, 21, ENTRY_LANE_X, GROUND + 0.007, -8.5, 0x2f2b36);
    addBox(concrete, 3.6, 0.014, 21, EXIT_LANE_X, GROUND + 0.007, 8.5, 0x35303e);
    addBox(concrete, 5.2, 0.013, 3.6, -91.5, GROUND + 0.007, -16.5, 0x2f2b36, { ry: 0.5 });
    addBox(concrete, 5.2, 0.013, 3.6, -89.5, GROUND + 0.007, 16.5, 0x35303e, { ry: -0.35 });
    // Raised median strip the east canopy columns stand on.
    addBox(concrete, 0.5, 0.09, 24, -92.25, GROUND + 0.045, 0, 0x6b6259);
    // The two curb cuts into the service lane are flush pads, not kerbs.
    for (const z of [-18, 18]) {
      addBox(concrete, 1.8, 0.04, 4.4, -88.2, GROUND - 0.02, z, 0x8d8579);
    }

    // ---------------------------------------------------------------- canopy
    const width = CANOPY.maxX - CANOPY.minX;
    const depth = CANOPY.maxZ - CANOPY.minZ;
    const cx = (CANOPY.minX + CANOPY.maxX) / 2;
    const cz = (CANOPY.minZ + CANOPY.maxZ) / 2;
    addBox(canopyParts, width, 0.35, depth, cx, 4.55, cz, 0x8f8073);
    addBox(canopyParts, width - 0.6, 0.08, depth - 0.6, cx, 4.34, cz, 0xe6dccb);
    // Fascia: a faded red band on all four edges.
    for (const z of [CANOPY.minZ - 0.12, CANOPY.maxZ + 0.12]) {
      addBox(canopyParts, width + 0.7, 0.62, 0.28, cx, 4.5, z, 0xa63a32);
    }
    for (const x of [CANOPY.minX - 0.12, CANOPY.maxX + 0.12]) {
      addBox(canopyParts, 0.28, 0.62, depth + 0.7, x, 4.5, cz, 0xa63a32);
    }
    // A warm neon edge under the fascia, so the forecourt reads at night.
    for (const z of [CANOPY.minZ + 0.04, CANOPY.maxZ - 0.04]) {
      addBox(neon, width - 0.5, 0.07, 0.1, cx, 4.14, z, 0xffc95c);
    }
    for (const x of [CANOPY.minX + 0.04, CANOPY.maxX - 0.04]) {
      addBox(neon, 0.1, 0.07, depth - 0.5, x, 4.14, cz, 0xffc95c);
    }
    // Two lit strips over the pump rows.
    for (const z of [-4.4, 4.4]) {
      addBox(neon, 12, 0.05, 0.26, cx, 4.3, z, 0xffe4b8);
    }

    // ---------------------------------------------------------------- columns
    for (const column of COLUMNS) {
      addBox(columnParts, 0.5, 4.25, 0.5, column.x, GROUND + 2.125, column.z, 0x2a2230);
      addBox(columnParts, 0.72, 0.16, 0.72, column.x, 4.28, column.z, 0xa63a32);
      addCollider(world, 'station', column.x - 0.25, column.x + 0.25, column.z - 0.25, column.z + 0.25, 4.5);
    }

    // ---------------------------------------------------------------- islands
    for (const island of ISLANDS) {
      addBox(concrete, 6.2, 0.12, 1.4, island.x, GROUND + 0.06, island.z, 0x6b6259);
      addBox(islandParts, 6, 0.95, 1.2, island.x, GROUND + 0.475, island.z, 0xd0c2ad);
      addBox(islandParts, 6.05, 0.07, 1.26, island.x, GROUND + 0.93, island.z, 0x8f8073);
      // Hazard bands at each end of the island.
      for (const end of [-1, 1]) {
        addBox(islandParts, 0.34, 0.62, 1.22, island.x + end * 2.62, GROUND + 0.4, island.z, 0xffc95c);
        addBox(islandParts, 0.34, 0.2, 1.22, island.x + end * 2.62, GROUND + 0.3, island.z, 0x2a2230);
      }
      for (const pumpX of [island.x - 1.2, island.x + 1.2]) {
        addBox(islandParts, 0.72, 0.14, 0.62, pumpX, GROUND + 0.97, island.z, 0x3a303c);
        addBox(islandParts, 0.56, 1.28, 0.46, pumpX, GROUND + 1.66, island.z, 0xe6dccb);
        addBox(islandParts, 0.62, 0.16, 0.5, pumpX, GROUND + 2.3, island.z, 0xa63a32);
        addBox(neon, 0.36, 0.16, 0.48, pumpX, GROUND + 2.02, island.z, 0x3fe0cf);
        // A dark nozzle holster and hose on the road-facing side of each
        // pump, so the island shows four distinct nozzles rather than two
        // overlapping pairs.
        const nozzleX = pumpX + 0.36;
        addBox(islandParts, 0.14, 0.24, 0.14, nozzleX, GROUND + 1.36, island.z + 0.3, 0x1d1a24);
        addCylinder(islandParts, 0.035, 0.035, 1.1, 6, nozzleX, GROUND + 0.85, island.z + 0.3, 0x1d1a24);
      }
      addCollider(world, 'prop', island.x - 3, island.x + 3, island.z - 0.6, island.z + 0.6, 1.05);
    }

    // ---------------------------------------------------------------- kiosk
    const kx = (KIOSK.minX + KIOSK.maxX) / 2;
    const kz = (KIOSK.minZ + KIOSK.maxZ) / 2;
    const kHeight = 3.45;
    const kBase = GROUND;
    // West, north and south walls, then the east wall split by the door.
    addBox(kioskParts, 0.3, kHeight, 8, KIOSK.minX + 0.15, kBase + kHeight / 2, kz, 0x6b4c45);
    addBox(kioskParts, 9.4, kHeight, 0.3, kx, kBase + kHeight / 2, KIOSK.maxZ - 0.15, 0x6b4c45);
    addBox(kioskParts, 9.4, kHeight, 0.3, kx, kBase + kHeight / 2, KIOSK.minZ + 0.15, 0x6b4c45);
    for (const z of [-2.45, 2.45]) {
      addBox(kioskParts, 0.3, kHeight, 3.1, KIOSK.maxX - 0.15, kBase + kHeight / 2, z, 0x6b4c45);
    }
    addBox(kioskParts, 0.3, 0.95, 1.8, KIOSK.maxX - 0.15, kBase + kHeight - 0.475, 0, 0x6b4c45);
    // Roof, parapet and a lit crown.
    addBox(kioskParts, 10.5, 0.28, 8.5, kx, kBase + kHeight + 0.14, kz, 0x3a303c);
    addBox(kioskParts, 10.7, 0.16, 8.7, kx, kBase + kHeight + 0.34, kz, 0x8f8073);
    for (const z of [KIOSK.minZ - 0.28, KIOSK.maxZ + 0.28]) {
      addBox(neon, 10.5, 0.12, 0.14, kx, kBase + kHeight + 0.02, z, 0xffc95c);
    }
    for (const x of [KIOSK.minX - 0.28, KIOSK.maxX + 0.28]) {
      addBox(neon, 0.14, 0.12, 8.5, x, kBase + kHeight + 0.02, kz, 0xffc95c);
    }
    // The east-facing door glass and its frame.
    addBox(glass, 0.06, 2.5, 1.76, KIOSK.maxX - 0.02, kBase + 1.4, 0, 0x8fd8e6);
    for (const z of [-0.92, 0.92]) {
      addBox(kioskParts, 0.12, 2.7, 0.12, KIOSK.maxX - 0.02, kBase + 1.35, z, 0x2a2230);
    }
    addBox(kioskParts, 0.12, 0.12, 1.96, KIOSK.maxX - 0.02, kBase + 2.72, 0, 0x2a2230);
    // A window north of the door.
    addBox(glass, 0.06, 1.4, 2.2, KIOSK.maxX - 0.02, kBase + 1.85, 2.55, 0x8fd8e6);
    // The service-bay roll-up door on the north face.
    addBox(kioskParts, 3.6, 2.8, 0.08, kx, kBase + 1.4, KIOSK.maxZ + 0.03, 0x4b3c49);
    for (let i = 0; i < 4; i += 1) {
      addBox(kioskParts, 3.5, 0.06, 0.1, kx, kBase + 0.62 + i * 0.52, KIOSK.maxZ + 0.05, 0x6b5a66);
    }
    // A small red awning over the east door.
    addBox(kioskParts, 1.1, 0.12, 3.6, KIOSK.maxX + 0.55, kBase + 2.95, 0, 0xa63a32);
    addCollider(world, 'station', KIOSK.minX, KIOSK.maxX, KIOSK.minZ, KIOSK.maxZ, 3.9);

    // ---------------------------------------------------------------- air stand
    addBox(airParts, 0.7, 1.2, 0.7, AIR_STAND.x, GROUND + 0.6, AIR_STAND.z, 0x3a3442);
    addBox(airParts, 0.62, 0.52, 0.62, AIR_STAND.x, GROUND + 1.45, AIR_STAND.z, 0xd0c2ad);
    addBox(neon, 0.42, 0.16, 0.66, AIR_STAND.x, GROUND + 1.46, AIR_STAND.z, 0x3fe0cf);
    addCylinder(airParts, 0.04, 0.04, 1.0, 6, AIR_STAND.x + 0.42, GROUND + 0.65, AIR_STAND.z + 0.28, 0x1d1a24);
    addCollider(world, 'prop', AIR_STAND.x - 0.4, AIR_STAND.x + 0.4, AIR_STAND.z - 0.4, AIR_STAND.z + 0.4, 1.7);

    // ---------------------------------------------------------------- paint
    // Separate entry and exit lanes: white edges, a yellow median line, and
    // northbound arrows in each lane so the one-way flow reads at a glance.
    // Lane edges only where each lane runs; the median line separates the
    // offset halves through the middle of the forecourt.
    addBox(paint, 0.09, 0.012, 20, -96.0, GROUND + 0.016, -8.5, 0xd8cbb2);
    addBox(paint, 0.09, 0.012, 20, -88.55, GROUND + 0.016, 8.5, 0xd8cbb2);
    for (const x of [-92.45, -92.05]) {
      addBox(paint, 0.07, 0.012, 24, x, GROUND + 0.016, 0, 0xd9b25e);
    }
    for (const z of [-14, -9, -4]) {
      addArrow(paint, ENTRY_LANE_X, z, GROUND + 0.018);
    }
    for (const z of [4, 9, 14]) {
      addArrow(paint, EXIT_LANE_X, z, GROUND + 0.018);
    }
    // Painted chevrons inside the forecourt cuts, not out on the road.
    for (const [z, side] of [[-18, -1], [18, 1]]) {
      addBox(paint, 1.5, 0.012, 0.16, -89.2, GROUND + 0.02, z + side * -0.55, 0xf2ead7, { ry: 0.55 * side });
      addBox(paint, 1.5, 0.012, 0.16, -89.2, GROUND + 0.02, z + side * 0.55, 0xf2ead7, { ry: -0.55 * side });
    }
    // Pump bay outlines and stop bars.
    for (const slot of PUMP_SLOTS) {
      for (const z of [slot.z - 1.35, slot.z + 1.35]) {
        addBox(paint, 5.2, 0.012, 0.06, slot.x, GROUND + 0.016, z, 0xffc95c);
      }
      for (const x of [slot.x - 2.6, slot.x + 2.6]) {
        addBox(paint, 0.06, 0.012, 2.7, x, GROUND + 0.016, slot.z, 0xffc95c);
      }
      addBox(paint, 0.14, 0.012, 2.2, slot.x - 2.45, GROUND + 0.017, slot.z, 0xf2ead7);
    }
    // Ground decals spelling ENTER in the entry lane and EXIT in the exit
    // lane, both inside the forecourt where the driver is already committed.
    const addPaintDecal = (title, name, x, z) => {
      const decal = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 1.6),
        new THREE.MeshBasicMaterial({
          map: makePaintDecal({ title }),
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      decal.name = name;
      decal.rotation.x = -Math.PI / 2;
      decal.rotation.z = Math.PI / 2;
      decal.position.set(x, GROUND + 0.03, z);
      group.add(decal);
      return decal;
    };
    addPaintDecal('ENTER', 'solano-enter-decal', ENTRY_LANE_X, -15.5);
    addPaintDecal('EXIT', 'solano-exit-decal', EXIT_LANE_X, 15.5);

    // ---------------------------------------------------------------- merging
    const merge = (parts, meshMaterial, { cast = true, receive = true } = {}) => {
      const mesh = new THREE.Mesh(mergeGeometries(parts), meshMaterial);
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      group.add(mesh);
      return mesh;
    };
    merge(concrete, material(0xffffff, { vertexColors: true, roughness: 0.86, metalness: 0.03 }));
    merge(canopyParts, material(0xffffff, { vertexColors: true, roughness: 0.72, metalness: 0.12 }));
    merge(kioskParts, material(0xffffff, { vertexColors: true, roughness: 0.78, metalness: 0.06 }));
    merge(islandParts, material(0xffffff, { vertexColors: true, roughness: 0.6, metalness: 0.18 }));
    merge(columnParts, material(0xffffff, { vertexColors: true, roughness: 0.58, metalness: 0.26 }));
    merge(airParts, material(0xffffff, { vertexColors: true, roughness: 0.68, metalness: 0.16 }));
    merge(paint, material(0xffffff, { vertexColors: true, roughness: 0.9, metalness: 0.02 }), { cast: false });
    merge(neon, basicMaterial(0xffffff, { vertexColors: true }), { cast: false, receive: false });
    merge(glass, new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.12,
      metalness: 0.4,
      transparent: true,
      opacity: 0.5,
      emissive: 0x1b3d46,
      emissiveIntensity: 0.4,
    }), { cast: false, receive: false });

    // ---------------------------------------------------------------- signs
    const canopySign = signMesh({
      title: STATION_LABEL,
      sub: 'FULL SERVICE · 24H',
      color: '#ffd27d',
      accent: '#3fe0cf',
      bg: '#140c16',
      width: 768,
      height: 160,
      planeWidth: 10.4,
      planeHeight: 1.0,
    });
    canopySign.position.set(CANOPY.maxX + 0.32, 4.5, 0);
    canopySign.rotation.y = Math.PI / 2;
    group.add(canopySign);

    // Lit fascias on the other approaches: cars enter from the south and leave
    // north, so the name must read from both ends of the service lane. The
    // south and north planes share the east sign's geometry and material.
    for (const [z, ry] of [[CANOPY.minZ - 0.32, Math.PI], [CANOPY.maxZ + 0.32, 0]]) {
      const fascia = new THREE.Mesh(canopySign.geometry, canopySign.material);
      fascia.position.set(cx, 4.5, z);
      fascia.rotation.y = ry;
      group.add(fascia);
    }

    const kioskSign = signMesh({
      title: STATION_LABEL,
      sub: 'KIOSK · OPEN 24H',
      color: '#ffd27d',
      accent: '#3fe0cf',
      bg: '#140c16',
      width: 512,
      height: 128,
      planeWidth: 3.2,
      planeHeight: 0.8,
    });
    kioskSign.position.set(KIOSK.maxX + 0.04, 3.12, 0);
    kioskSign.rotation.y = Math.PI / 2;
    group.add(kioskSign);

    const priceBoard = signMesh({
      title: 'FUEL 1.89',
      sub: 'DIESEL 2.05 · AIR FREE',
      color: '#3fe0cf',
      accent: '#ffd27d',
      bg: '#0d1a1c',
      width: 512,
      height: 200,
      planeWidth: 2.2,
      planeHeight: 0.86,
    });
    priceBoard.position.set(KIOSK.maxX + 0.04, 1.95, -2.3);
    priceBoard.rotation.y = Math.PI / 2;
    group.add(priceBoard);
    this.sign = canopySign;

    // ---------------------------------------------------------------- lights
    for (const [x, y, z] of [[-104, 4.2, 0], [-96, 4.2, 0]]) {
      const light = new THREE.PointLight(0xffd9a3, 80, 20, 2);
      light.position.set(x, y, z);
      group.add(light);
      this.lights.push(light);
    }
  }

  /** The nearest nozzle within `reach` of a point, or null. */
  atPump(point, reach = 3.5) {
    if (!point) return null;
    let best = null;
    let bestDistance = reach;
    for (const pump of this.pumps) {
      const distance = Math.hypot(pump.x - point.x, pump.z - point.z);
      if (distance < bestDistance) {
        best = pump;
        bestDistance = distance;
      }
    }
    return best;
  }

  /**
   * Fill the tank and repair the body for the quoted total, paid in cash. A
   * full, undamaged car costs nothing and is not a service. A wallet short of
   * the quote is refused with a toast; the car and the cash stay as they were.
   */
  service(player) {
    const car = player?.driving;
    if (!car) return { ok: false, quote: null };
    const quote = quoteService(car);
    if (quote.total <= 0) return { ok: false, quote };
    if (player.cash < quote.total) {
      this.onToast?.({ title: 'NOT ENOUGH CASH', sub: `NEED $${quote.total}`, life: 2.6 });
      return { ok: false, quote };
    }
    player.cash -= quote.total;
    car.fuel = 1;
    car.condition = 1;
    this.onToast?.({ title: 'SERVICE COMPLETE', sub: `$${quote.total} · FULL TANK · BODY REPAIRED`, life: 2.8 });
    return { ok: true, quote };
  }

  /** Clear the slots between city resets; a fresh city has no station cars. */
  reset() {
    for (const slot of this.slots) {
      slot.car = null;
      slot.phase = 'free';
      slot.timer = 0;
    }
  }

  /**
   * Freeze the forecourt for the ?shot=station capture: one car on a pad with
   * the hose out and a low tank, plus a low-fuel car rolling up the lane.
   */
  stageShot({ pump = 0, approach = 'pickup' } = {}) {
    this.reset();
    if (!this.vehicles) return null;
    const slot = this.slots[pump] ?? this.slots[0];

    const car = this.vehicles.spawn('sedan', {
      x: slot.x,
      z: slot.z,
      yaw: slot.yaw,
      fuel: 0.22,
      driver: 'ai',
    });
    car.condition = 0.58;
    car.setPose(slot.x, slot.z, slot.yaw);
    car.controls.throttle = 0;
    car.controls.brake = 1;
    car.controls.steer = 0;
    car.controls.handbrake = false;
    car.ai = {
      mode: 'pump',
      station: {
        slot,
        waypoints: this.pulloutFor(slot),
        index: 0,
        lastX: slot.x,
        lastZ: slot.z,
      },
    };
    slot.car = car;
    slot.phase = 'pump';
    slot.timer = 3;

    if (this.traffic) {
      const lane = this.traffic.spawnLaneCar(approach, 'z', 1, -81, -16, 6, { fuel: 0.24 });
      lane.ai.stationApproach = true;
      lane.controls.brake = 0;
    }
    return car;
  }

  // ---------------------------------------------------------------- NPC flow

  /** True while this station is driving the car through its forecourt. */
  owns(car) {
    return ['pullin', 'dock', 'pump', 'pullout'].includes(car?.ai?.mode);
  }

  /**
   * True when no other vehicle is parked on or beside a pad. A player can
   * park or service a car at a pump without claiming the slot, so the slot
   * table alone cannot tell whether a pad is free.
   */
  padClear(slot, ignore = null) {
    for (const car of this.vehicles?.list ?? []) {
      if (car === ignore || car.removed) continue;
      if (Math.hypot(car.position.x - slot.x, car.position.z - slot.z) < 4) return false;
    }
    return true;
  }

  /**
   * The pull-in route from the south cut. Pad 0 swings west off the lane and
   * runs straight at the mark. Pad 1 merges onto the entry lane south of the
   * south-east canopy column (x = -92.25, z = -9) and runs north to z = 9:
   * the old lane point at z = 6 was only four metres behind the turn, so the
   * turn began south of the north island and cut across its corner. Turning
   * from z = 9 hands the car to the dock with the nose already swinging onto
   * the pad line, and the dock PD finishes the line inside its window.
   */
  approachFor(slot) {
    if (slot.pump === 0) {
      return [
        { x: -88.5, z: -18 },
        { x: ENTRY_LANE_X, z: -14 },
        { x: -96, z: -10.6 },
        { x: slot.x, z: slot.z },
      ];
    }
    return [
      { x: -88.5, z: -18 },
      { x: ENTRY_LANE_X, z: -14 },
      { x: ENTRY_LANE_X, z: -2 },
      { x: ENTRY_LANE_X, z: 9 },
      { x: -98.3, z: 10.5 },
      { x: slot.x, z: slot.z },
    ];
  }

  /**
   * The pull-out route around the kiosk to the outer lane. The first leg
   * steps 1.4 m outward from the pad line so the body clears the west canopy
   * columns at z = +/-9; the merge is the outer northbound lane.
   */
  pulloutFor(slot) {
    if (slot.pump === 0) {
      return [
        { x: -103, z: -10 },
        { x: -109, z: -11.4 },
        { x: -111, z: -6 },
        { x: -111, z: 6 },
        { x: -110, z: 11 },
        { x: -106, z: 13.5 },
        { x: -97, z: 15 },
        { x: EXIT_LANE_X, z: 16.5 },
        { x: -86.0, z: 18 },
      ];
    }
    // The north exit swings the same arc as pad 0, 3 m south of the old
    // corner: the old (-111, 14) -> (-106, 15.5) leg drove the car's
    // left-front corner into the building at x -112.5..-111.5, z 17..18, and
    // it stalled there for ~1 s on every pull-out.
    return [
      { x: -103, z: 10 },
      { x: -108, z: 11 },
      { x: -110.2, z: 12.2 },
      { x: -108, z: 13.4 },
      { x: -100, z: 14.8 },
      { x: EXIT_LANE_X, z: 16.8 },
      { x: -86.0, z: 18 },
    ];
  }

  /**
   * True when a low-fuel car is approaching the forecourt entrance beside
   * this cross road: the lane AI keeps it straight through the junction so a
   * turn roll cannot steer it away from the pumps it was about to enter.
   */
  canDivertAhead(car, ai, cross) {
    if (!car || !ai) return false;
    if (ai.axis !== 'z' || ai.line !== -81 || ai.direction !== 1) return false;
    if (ai.offset !== LANE_OUTER) return false;
    if (!DIVERTIBLE_TYPES.has(car.type)) return false;
    if (car.fuel >= 0.35) return false;
    if (cross !== -27) return false;
    if (ai.stationCooldown > 0) return false;
    return this.slots.some((entry) => !entry.car && this.padClear(entry));
  }

  /**
   * A northbound car on the adjacent lane with a low tank pulls in when the
   * station is on its left, a slot is free and its cooldown has run out.
   * With both pumps busy it keeps driving and waits out a cooldown.
   */
  maybeDivert(car, ai, dt) {
    if (!car || !ai) return false;
    if (ai.stationCooldown > 0) ai.stationCooldown = Math.max(0, ai.stationCooldown - dt);
    if (ai.mode !== 'drive' || ai.axis !== 'z' || ai.line !== -81 || ai.direction !== 1) return false;
    if (ai.offset !== LANE_OUTER) return false;
    if (!DIVERTIBLE_TYPES.has(car.type)) return false;
    if (car.fuel >= 0.35) return false;
    if (car.position.z <= -26 || car.position.z >= -14) return false;
    if (ai.stationCooldown > 0) return false;
    // A player parked at a pump never claims the slot, so the pad itself must
    // be checked too; an occupied pad is skipped, not driven into.
    const slot = this.slots.find((entry) => !entry.car && this.padClear(entry));
    if (!slot) {
      ai.stationCooldown = 20;
      return false;
    }
    slot.car = car;
    slot.phase = 'pullin';
    slot.timer = 0;
    ai.mode = 'pullin';
    ai.stuckTime = 0;
    ai.station = {
      slot,
      waypoints: this.approachFor(slot),
      index: 0,
      lastX: car.position.x,
      lastZ: car.position.z,
    };
    return true;
  }

  /** Drive a station-owned car along its waypoints, pump, and merge back. */
  updateCar(car, dt) {
    const ai = car?.ai;
    const station = ai?.station;
    if (!ai || !station) return;
    if (car.removed) {
      this.releaseCar(car);
      return;
    }
    const slot = station.slot;

    if (ai.mode === 'pump') {
      car.controls.throttle = 0;
      car.controls.brake = 1;
      car.controls.steer = 0;
      car.controls.handbrake = false;
      // Keep the body square on the mark while it fills, even if another car
      // nudges it: a pump car only ever leaves under its own state machine.
      car.pitch = 0;
      car.roll = 0;
      if (car.position.x !== slot.x || car.position.z !== slot.z || car.yaw !== slot.yaw) {
        this.setExactPose(car, slot);
      }
      slot.timer = Math.max(0, slot.timer - dt);
      if (slot.timer <= 0) {
        car.fuel = 1;
        ai.mode = 'pullout';
        ai.stuckTime = 0;
        ai.pulloutTime = 0;
        station.waypoints = this.pulloutFor(slot);
        station.index = 0;
      }
      return;
    }

    if (ai.mode === 'dock') {
      this.updateDock(car, ai, station, dt);
      return;
    }

    const waypoints = station.waypoints;
    const lastIndex = waypoints.length - 1;
    // A car wedged on a collider can still report a nonzero forward speed
    // while its position does not change. Measure real travel instead, so the
    // 12 s recovery can retry the manoeuvre or free a failed slot.
    const moved = Math.hypot(car.position.x - station.lastX, car.position.z - station.lastZ);
    station.lastX = car.position.x;
    station.lastZ = car.position.z;
    let target = waypoints[station.index] ?? waypoints[lastIndex];
    let dx = target.x - car.position.x;
    let dz = target.z - car.position.z;
    let distance = Math.hypot(dx, dz);
    // Four metres of look-ahead at the intermediate marks keeps the car on
    // the outside of the forecourt turns; at 2 m it cut the pad-1 corner into
    // the east canopy column.
    const switchRadius = station.index === lastIndex ? 1.5 : 4;
    const reached = distance < switchRadius;
    if (reached && station.index < lastIndex) {
      station.index += 1;
      target = waypoints[station.index];
      dx = target.x - car.position.x;
      dz = target.z - car.position.z;
      distance = Math.hypot(dx, dz);
    }
    const isLast = station.index === lastIndex;

    // Hand over on the final straight, six metres out along the pad's own
    // axis. The dock needs that runway to pull a laterally offset car onto
    // the line before the mark; at four metres the crawl stalled short and
    // the exact-pose fallback settled every car.
    const forwardX = Math.sin(slot.yaw);
    const forwardZ = Math.cos(slot.yaw);
    const alongPad = -((car.position.x - slot.x) * forwardX + (car.position.z - slot.z) * forwardZ);
    if (ai.mode === 'pullin' && isLast && alongPad < 6) {
      ai.mode = 'dock';
      ai.dockTime = 0;
      ai.dockTries = 0;
      ai.dockReverse = null;
      return;
    }
    // Join the outer northbound lane at the exit cut: the lane fields take
    // over from the station state machine from here on. The acceptance radius
    // is 0.35 m, not the 15 cm the mark is drawn at: a pull-out car that
    // drives through the mark at 2 m/s used to miss the hand-over, circle the
    // forecourt and hold its pump slot forever.
    if (ai.mode === 'pullout' && isLast && distance < 0.35) {
      this.mergeOntoLane(car, ai);
      return;
    }
    // Never-jam watchdog: the kiosk loop is a genuine ~12 s drive, so the cap
    // sits well above it. A pull-out that is still moving but has not found
    // the merge within 20 s (a steering loop round the forecourt) hands over
    // at the merge pose instead of circling forever. A car that is genuinely
    // wedged is caught by the stuck path below, which retries the manoeuvre
    // and only recycles once it is out of sight.
    if (ai.mode === 'pullout') {
      ai.pulloutTime = (ai.pulloutTime ?? 0) + dt;
      if (ai.pulloutTime > 20 && moved / Math.max(dt, 1e-6) >= 0.4) {
        car.setPose(-86.0, 18, 0);
        this.mergeOntoLane(car, ai);
        return;
      }
    }

    let desired = distance < 4 ? 2.2 : 5;
    // The last leg is a slow crawl into the dock: at lane speed the car
    // carried too much momentum through the turn onto the pad line and the
    // dock could not settle it inside its six-second window. The pull-out
    // merge keeps its speed so it does not dawdle in the outer lane.
    if (ai.mode === 'pullin' && isLast) {
      desired = Math.max(0.8, Math.min(desired, 0.7 + alongPad * 0.05));
    }
    const speed = car.speed;
    if (speed < desired - 0.35) {
      // The old 0.12 throttle floor barely beat rolling resistance at walking
      // pace, so a station car could sit at 0.0 m/s against a waypoint it
      // needed to drive through: the pad-1 approach stalled on the entry lane
      // for 20 s, then retried and stalled again. A 0.3 floor pulls the car
      // off rest; the throttle still tapers smoothly with the deficit.
      car.controls.throttle = clamp((desired - speed) * 0.45, 0.3, 1);
      car.controls.brake = 0;
    } else if (speed > desired + 0.5) {
      car.controls.throttle = 0;
      car.controls.brake = clamp((speed - desired) * 0.32, 0.15, 1);
    } else {
      car.controls.throttle = 0;
      car.controls.brake = desired < 0.4 ? 0.35 : 0;
    }
    const error = Math.atan2(dx, dz) - car.yaw;
    // The forecourt turns are far tighter than a lane change: at the road
    // helper's usual 0.5 clamp the sedan's 0.58 rad steering limit works out
    // to a ~9.5 m radius, which cannot fit between the islands and columns.
    // A station car may use the full steering range while it manoeuvres, and
    // the gain keeps it on the lane line through the canopy columns.
    let steer = clamp(Math.atan2(Math.sin(error), Math.cos(error)) * 2.4, -1, 1);
    // The sports car's quick rack and 2.58 m wheelbase turn a 3.8 m circle at
    // full lock while the sedan needs 4.5 m, so the same pad-1 left turn cut
    // the island's north-east corner and wedged the sports in pull-in. Cap
    // the pull-in lock at a 4.5 m minimum radius (only the sports is hit;
    // the other types already steer wider than that).
    if (ai.mode === 'pullin') {
      const wheelbase = car.shape?.wheelbase ?? 2.74;
      const speedRatio = clamp(Math.abs(car.speed) / (car.spec?.maxSpeed ?? 33), 0, 1);
      const steerLimit = Math.max(0.05, (car.spec?.steer ?? 0.58) * (1 - speedRatio * 0.44));
      const cap = Math.min(1, Math.atan(wheelbase / 4.5) / steerLimit);
      steer = clamp(steer, -cap, cap);
    }
    car.controls.steer = steer;
    car.controls.handbrake = false;

    if (moved / Math.max(dt, 1e-6) < 0.4) ai.stuckTime += dt;
    else ai.stuckTime = 0;
    if (ai.stuckTime > 20) {
      // Never pop a car the player can see. Retry the manoeuvre; only recycle
      // a failure that is outside the camera frustum and well away.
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
  }

  /**
   * Hand a pumped car back to the lane AI at the exit cut. Shared by the
   * normal merge and the pull-out watchdog so both leave the state machine in
   * exactly the same shape.
   */
  mergeOntoLane(car, ai) {
    car.setPose(-86.0, 18, 0);
    ai.axis = 'z';
    ai.line = -81;
    ai.direction = 1;
    ai.offset = LANE_OUTER;
    ai.mode = 'drive';
    ai.stuckTime = 0;
    ai.blockedTime = 0;
    ai.leaderStoppedTime = 0;
    ai.laneChange = null;
    ai.turn = null;
    ai.recover = null;
    ai.maneuver = null;
    ai.maneuverFor = null;
    ai.pulloutTime = 0;
    this.releaseCar(car);
    delete ai.station;
  }

  /**
   * Settle the last few metres onto the pad line: follow the line through the
   * mark from a short look-ahead, crawl in without stalling, and snap to the
   * exact pose once the body is inside the 6 cm / 0.02 rad window. A failed
   * attempt reverses 1.2 m and tries once more; a second failure puts the
   * exact pose down directly so the slot never jams.
   */
  updateDock(car, ai, station, dt) {
    const slot = station.slot;
    if (ai.dockReverse) {
      // Back straight off the mark for the retry, then re-enter the dock.
      const reverse = ai.dockReverse;
      reverse.time += dt;
      car.controls.handbrake = false;
      car.controls.steer = 0;
      if (car.speed > -1.05) {
        car.controls.throttle = -1;
        car.controls.brake = 0;
      } else {
        car.controls.throttle = 0;
        car.controls.brake = 0.12;
      }
      const travelled = Math.hypot(car.position.x - reverse.fromX, car.position.z - reverse.fromZ);
      if (travelled >= 1.2 || reverse.time > 3) {
        ai.dockReverse = null;
        ai.dockTime = 0;
      }
      return;
    }

    ai.dockTime = (ai.dockTime ?? 0) + dt;
    const distance = Math.hypot(car.position.x - slot.x, car.position.z - slot.z);
    const headingError = Math.atan2(Math.sin(slot.yaw - car.yaw), Math.cos(slot.yaw - car.yaw));
    // Aim at the pad line: the projection of the car onto the line through
    // the pad along its yaw, plus two metres further along it. The short
    // look-ahead keeps the car tracking the line all the way to the mark.
    const forwardX = Math.sin(slot.yaw);
    const forwardZ = Math.cos(slot.yaw);
    const along = (car.position.x - slot.x) * forwardX + (car.position.z - slot.z) * forwardZ;
    const aimX = slot.x + forwardX * (along + 2);
    const aimZ = slot.z + forwardZ * (along + 2);
    const error = Math.atan2(aimX - car.position.x, aimZ - car.position.z) - car.yaw;
    // Keep a small speed floor: the old distance-proportional crawl decayed
    // to 0.02 m/s and stalled short of the mark with no steering authority
    // left. The car now passes through the window while it can still turn.
    const ahead = -along;
    const desired = Math.max(0.9, Math.min(2.2, 0.3 + ahead * 0.7));
    // The approach controller brakes below 0.4 m/s and would stop short of a
    // 6 cm mark; the dock keeps a small deadband so the crawl stays reachable.
    const deadband = Math.max(0.03, desired * 0.3);
    const speed = car.speed;
    if (ahead < -0.4) {
      car.controls.throttle = 0;
      car.controls.brake = 1;
    } else if (speed > desired + deadband) {
      car.controls.throttle = 0;
      car.controls.brake = clamp((speed - desired) * 1.1, 0.2, 1);
    } else if (speed < desired - deadband) {
      car.controls.throttle = clamp((desired - speed) * 0.8, 0.14, 1);
      car.controls.brake = 0;
    } else {
      car.controls.throttle = 0;
      car.controls.brake = 0;
    }
    // Endgame: pure pursuit only closes the pad line asymptotically, so a car
    // that entered the dock a few cm off the line crossed the mark 8-10 cm to
    // the side or 0.03-0.05 rad crooked and then drove past it into the
    // fallback. Once the car is near the line with a small heading error and
    // runway left, a stiff cross-track PD law (lateral offset + heading error)
    // cancels both errors inside the 6 cm / 0.02 rad settle window.
    const lateral = (car.position.x - slot.x) * forwardZ - (car.position.z - slot.z) * forwardX;
    if (Math.abs(lateral) < 0.4 && Math.abs(headingError) < 0.2 && ahead < 3.5) {
      car.controls.steer = clamp(-30 * lateral + 25 * headingError, -1, 1);
    } else {
      car.controls.steer = clamp(Math.atan2(Math.sin(error), Math.cos(error)) * 5, -1, 1);
    }
    car.controls.handbrake = false;

    if (distance < 0.06 && Math.abs(headingError) < 0.02) {
      this.settleAtPump(car, ai, station);
      return;
    }
    if (ai.dockTime > 6) {
      ai.dockTime = 0;
      ai.dockTries = (ai.dockTries ?? 0) + 1;
      if (ai.dockTries >= 2 && !this.padClear(slot, car)) {
        // Another vehicle is on the mark, usually a player who parked after
        // this car claimed the slot. Never snap into it: back off and keep
        // recovering until the pad is clear.
        ai.dockTries = 0;
        ai.dockReverse = { time: 0, fromX: car.position.x, fromZ: car.position.z };
        return;
      }
      if (ai.dockTries >= 2) {
        this.dockFallbacks += 1;
        this.settleAtPump(car, ai, station, true);
      } else {
        ai.dockReverse = { time: 0, fromX: car.position.x, fromZ: car.position.z };
      }
    }
  }

  /** Put the car exactly on the pad line and start its pump wait. */
  settleAtPump(car, ai, station, fallback = false) {
    const slot = station.slot;
    // Record the pre-snap error for QA and for the E2E evidence: a natural
    // settle must land inside the 6 cm / 0.02 rad window, while the fallback
    // is the never-jam fault path and must stay unused in normal play.
    car.dockError = {
      position: Math.hypot(car.position.x - slot.x, car.position.z - slot.z),
      heading: Math.abs(Math.atan2(Math.sin(slot.yaw - car.yaw), Math.cos(slot.yaw - car.yaw))),
      fallback,
    };
    this.setExactPose(car, slot);
    car.controls.throttle = 0;
    car.controls.brake = 1;
    car.controls.steer = 0;
    car.controls.handbrake = false;
    ai.mode = 'pump';
    ai.dockReverse = null;
    ai.dockTime = 0;
    ai.stuckTime = 0;
    slot.phase = 'pump';
    slot.timer = this.traffic?.rng ? 4 + this.traffic.rng() * 2 : 5;
  }

  /** Snap to a pad pose without dropping the body through the slab. */
  setExactPose(car, slot) {
    const y = car.position.y;
    car.setPose(slot.x, slot.z, slot.yaw);
    car.position.y = y;
    car.group.position.y = y;
    car.pitch = 0;
    car.roll = 0;
  }

  /** Free the slot a car owns and detach the station data from its AI. */
  releaseCar(car) {
    if (!car) return;
    for (const slot of this.slots) {
      if (slot.car === car) {
        slot.car = null;
        slot.phase = 'free';
        slot.timer = 0;
      }
    }
    if (car.ai) car.ai.station = null;
  }
}

export function buildGasStation(world) {
  return new GasStation(world);
}
