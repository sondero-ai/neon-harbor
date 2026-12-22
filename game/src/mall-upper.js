// The Solano Mall upper floor: a slab ring around the atrium void, glass
// railings with neon handrails, two escalators with one instanced step band,
// staff gates at the lower landings, two upper shopfronts, a cafe corner and
// six rail-side benches (twelve seats). The slab and its railings are
// sight-only colliders: rays and the camera stop at the floor, while ground
// movement (collides/resolveCircle) stays clear underneath. The gates are
// player-only colliders: world.collides blocks the player and vehicles, while
// resolveCircle lets MallLife shoppers cross them to reach the escalator
// foot.
//
// Static geometry merges by material into a handful of meshes; the step band
// is the only animated draw call, one InstancedMesh of sixty boxes.

import * as THREE from '../vendor/three.module.js';
import { makeSignTexture, mergeGeometries } from './geo.js';
import { addBox, addCylinder, basicMaterial, material } from './world-kit.js';

export const UPPER_FLOOR_Y = 4.5;

const INSET = 0.5;
const SLAB_THICKNESS = 0.28;
const ATRIUM = { minX: 46, maxX: 60, minZ: 4, maxZ: 11.5 };
const GROUND_LANDING_Z = 4.4;
const UPPER_LANDING_Z = 11.4;
const RUN_LENGTH = UPPER_LANDING_Z - GROUND_LANDING_Z;
const RUN_WIDTH = 1.1;
const RAIL_HEIGHT = 1.05;
const UP_X = 53.1;
const DOWN_X = 55.5;
const GATE_Z = 4.4;
const GATE_WIDTH = 1.3;
const GATE_DEPTH = 0.8;
const STAFF_HEIGHT = 2.2;
const STEPS_PER_RUN = 30;
const STEP_SPEED = 0.45;

// Six benches facing the void: three on the north band, one by the cafe on
// the south band and one on each side band. Twelve seats, all level 1.
const UPPER_BENCHES = [
  { x: 47, z: 12.9, yaw: Math.PI },
  { x: 50.5, z: 12.9, yaw: Math.PI },
  { x: 63, z: 12.9, yaw: Math.PI },
  { x: 58, z: 2.2, yaw: 0 },
  { x: 41.5, z: 8, yaw: Math.PI / 2 },
  { x: 62.5, z: 6, yaw: -Math.PI / 2 },
];

const UPPER_SHOPS = [
  { x: 47, title: 'HALO SPORTS', sub: 'SPORTSWEAR', color: '#3fe0cf' },
  { x: 60.5, title: 'PAPER TIDE', sub: 'BOOKS & PRINT', color: '#ff8fa0' },
];

function pushSightBox(world, list, box) {
  world.sightColliders.push(box);
  list.push(box);
}

function addRailing(world, sightColliders, glassParts, neonParts, minX, maxX, minZ, maxZ, upperY) {
  addBox(
    glassParts,
    maxX - minX,
    RAIL_HEIGHT,
    maxZ - minZ,
    (minX + maxX) / 2,
    upperY + RAIL_HEIGHT / 2,
    (minZ + maxZ) / 2,
    0x9fe8ff,
  );
  addBox(
    neonParts,
    maxX - minX + 0.05,
    0.07,
    maxZ - minZ + 0.05,
    (minX + maxX) / 2,
    upperY + RAIL_HEIGHT + 0.035,
    (minZ + maxZ) / 2,
    0x3fe0cf,
  );
  pushSightBox(world, sightColliders, {
    kind: 'mall-rail',
    minX,
    maxX,
    minY: upperY,
    maxY: upperY + RAIL_HEIGHT + 0.08,
    minZ,
    maxZ,
  });
}

function addBench(world, sightColliders, furnitureParts, seats, x, z, yaw, upperY) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const at = (lx, lz) => ({ x: x + lx * cos + lz * sin, z: z - lx * sin + lz * cos });
  addBox(furnitureParts, 1.9, 0.12, 0.55, x, upperY + 0.45, z, 0x7a5a44, { ry: yaw });
  const back = at(0, -0.24);
  addBox(furnitureParts, 1.9, 0.5, 0.08, back.x, upperY + 0.74, back.z, 0x6a4c3a, { ry: yaw });
  for (const side of [-1, 1]) {
    const leg = at(side * 0.78, 0);
    addBox(furnitureParts, 0.13, 0.44, 0.48, leg.x, upperY + 0.24, leg.z, 0x3a3034, { ry: yaw });
    const seatAt = at(side * 0.45, 0);
    seats.push({
      x: seatAt.x,
      z: seatAt.z,
      y: upperY,
      yaw,
      kind: 'mall',
      level: 1,
      playerSeat: false,
      occupant: null,
    });
  }
  const halfX = 0.98 * Math.abs(cos) + 0.32 * Math.abs(sin);
  const halfZ = 0.98 * Math.abs(sin) + 0.32 * Math.abs(cos);
  pushSightBox(world, sightColliders, {
    kind: 'mall-bench',
    minX: x - halfX,
    maxX: x + halfX,
    minY: upperY,
    maxY: upperY + 1.05,
    minZ: z - halfZ,
    maxZ: z + halfZ,
  });
}

export function buildMallUpper(world, group, bounds, { floorY = 0, ceilingY = 8.3 } = {}) {
  const upperY = UPPER_FLOOR_Y;
  const inner = {
    minX: bounds.minX + INSET,
    maxX: bounds.maxX - INSET,
    minZ: bounds.minZ + INSET,
    maxZ: bounds.maxZ - INSET,
  };

  const slabParts = [];
  const trimParts = [];
  const glassParts = [];
  const neonParts = [];
  const furnitureParts = [];
  const seats = [];
  const escalators = [];
  const gates = [];
  const sightColliders = [];

  // ------------------------------------------------------------- upper slab
  // A ring around the atrium hole; the four boxes leave x 46-60, z 4-11.5
  // open to the ground floor.
  const ring = [
    { minX: inner.minX, maxX: inner.maxX, minZ: inner.minZ, maxZ: ATRIUM.minZ },
    { minX: inner.minX, maxX: inner.maxX, minZ: ATRIUM.maxZ, maxZ: inner.maxZ },
    { minX: inner.minX, maxX: ATRIUM.minX, minZ: ATRIUM.minZ, maxZ: ATRIUM.maxZ },
    { minX: ATRIUM.maxX, maxX: inner.maxX, minZ: ATRIUM.minZ, maxZ: ATRIUM.maxZ },
  ];
  for (const slab of ring) {
    addBox(
      slabParts,
      slab.maxX - slab.minX,
      SLAB_THICKNESS,
      slab.maxZ - slab.minZ,
      (slab.minX + slab.maxX) / 2,
      upperY - SLAB_THICKNESS / 2,
      (slab.minZ + slab.maxZ) / 2,
      0x6a5560,
    );
    pushSightBox(world, sightColliders, {
      kind: 'mall-slab',
      minX: slab.minX,
      maxX: slab.maxX,
      minY: upperY - SLAB_THICKNESS,
      maxY: upperY,
      minZ: slab.minZ,
      maxZ: slab.maxZ,
    });
  }

  // --------------------------------------------------------------- railings
  // Around the void, with gaps where the two escalator runs cross the edge.
  addRailing(world, sightColliders, glassParts, neonParts, ATRIUM.minX, ATRIUM.minX + 0.06, ATRIUM.minZ, ATRIUM.maxZ, upperY);
  addRailing(world, sightColliders, glassParts, neonParts, ATRIUM.maxX - 0.06, ATRIUM.maxX, ATRIUM.minZ, ATRIUM.maxZ, upperY);
  const edgeSpans = [
    [ATRIUM.minX, 52.45],
    [53.75, 54.85],
    [56.15, ATRIUM.maxX],
  ];
  for (const [x0, x1] of edgeSpans) {
    addRailing(world, sightColliders, glassParts, neonParts, x0, x1, ATRIUM.minZ, ATRIUM.minZ + 0.06, upperY);
    addRailing(world, sightColliders, glassParts, neonParts, x0, x1, ATRIUM.maxZ - 0.06, ATRIUM.maxZ, upperY);
  }

  // --------------------------------------------------------------- escalators
  const rise = upperY - floorY;
  const incline = Math.atan2(rise, RUN_LENGTH);
  const stepGeometry = new THREE.BoxGeometry(0.98, 0.17, 0.22);
  const stepMesh = new THREE.InstancedMesh(
    stepGeometry,
    material(0x8f97a8, { roughness: 0.5, metalness: 0.4 }),
    STEPS_PER_RUN * 2,
  );
  stepMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  stepMesh.castShadow = false;
  stepMesh.receiveShadow = true;
  group.add(stepMesh);
  const dummy = new THREE.Object3D();

  for (const spec of [
    { id: 'up', x: UP_X, entryZ: GROUND_LANDING_Z, exitZ: UPPER_LANDING_Z, entryY: floorY, exitY: upperY, yaw: 0 },
    { id: 'down', x: DOWN_X, entryZ: UPPER_LANDING_Z, exitZ: GROUND_LANDING_Z, entryY: upperY, exitY: floorY, yaw: Math.PI },
  ]) {
    const midY = (spec.entryY + spec.exitY) / 2;
    const midZ = (spec.entryZ + spec.exitZ) / 2;
    // Static balustrades and neon handrails, tilted with the run. The length
    // is the run plus a lip, so the rails start and end at the landings.
    const balustradeLength = RUN_LENGTH + 1.2;
    for (const side of [-1, 1]) {
      const bx = spec.x + side * 0.62;
      addBox(trimParts, 0.1, 0.2, balustradeLength, bx, midY + 0.08, midZ, 0x2a2230, { rx: -incline });
      addBox(glassParts, 0.06, 0.95, balustradeLength, bx, midY + 0.55, midZ, 0x9fe8ff, { rx: -incline });
      addBox(neonParts, 0.08, 0.08, balustradeLength, bx, midY + 1.06, midZ, 0x3fe0cf, { rx: -incline });
    }
    // Landing plates bridge the slab edge at both ends.
    addBox(trimParts, RUN_WIDTH + 0.45, 0.07, 1.15, spec.x, floorY + 0.035, GROUND_LANDING_Z, 0x8f97a8);
    addBox(trimParts, RUN_WIDTH + 0.45, 0.07, 1.15, spec.x, upperY + 0.035, UPPER_LANDING_Z, 0x8f97a8);
    addBox(trimParts, RUN_WIDTH + 0.2, 0.03, 0.16, spec.x, floorY + 0.09, GROUND_LANDING_Z + 0.5, 0xffc95c);
    addBox(trimParts, RUN_WIDTH + 0.2, 0.03, 0.16, spec.x, upperY + 0.09, UPPER_LANDING_Z - 0.5, 0xffc95c);

    escalators.push({
      id: spec.id,
      x: spec.x,
      entry: { x: spec.x, z: spec.entryZ, y: spec.entryY },
      exit: { x: spec.x, z: spec.exitZ, y: spec.exitY },
      yaw: spec.yaw,
      length: Math.hypot(RUN_LENGTH, rise),
    });

    // A waist-high staff barrier at the lower landing, facing the hall (+z).
    // The collider spans the whole gate body (z 4.0-4.8) and is player-only:
    // world.collides stops the player and vehicles, while resolveCircle lets
    // MallLife shoppers cross it to board the escalator (Task 7).
    const gate = { x: spec.x, z: GATE_Z, width: GATE_WIDTH, depth: GATE_DEPTH };
    gates.push(gate);
    const gateFront = GATE_Z + GATE_DEPTH / 2;
    const gateBack = GATE_Z - GATE_DEPTH / 2;
    for (const side of [-1, 1]) {
      // Corner posts at the hall face and the gate's side rails.
      addBox(trimParts, 0.09, 1.15, 0.09, spec.x + side * GATE_WIDTH / 2, floorY + 0.575, gateFront, 0x2a2230);
      addBox(trimParts, 0.06, 0.9, GATE_DEPTH, spec.x + side * GATE_WIDTH / 2, floorY + 0.45, GATE_Z, 0x8f97a8);
    }
    addBox(trimParts, GATE_WIDTH, 0.1, 0.1, spec.x, floorY + 1.08, gateFront, 0xffc95c);
    addBox(trimParts, GATE_WIDTH, 0.08, 0.08, spec.x, floorY + 0.62, gateFront, 0x8f97a8);
    addBox(trimParts, GATE_WIDTH, 0.06, 0.06, spec.x, floorY + 0.26, gateFront, 0x2a2230);
    const gateBox = {
      kind: 'staff',
      playerOnly: true,
      minX: spec.x - GATE_WIDTH / 2,
      maxX: spec.x + GATE_WIDTH / 2,
      minY: floorY,
      maxY: STAFF_HEIGHT,
      minZ: gateBack,
      maxZ: gateFront,
    };
    world.colliders.push(gateBox);
    // The sight copy needs no flag: the camera and rays treat every box alike.
    pushSightBox(world, sightColliders, {
      kind: gateBox.kind,
      minX: gateBox.minX,
      maxX: gateBox.maxX,
      minY: gateBox.minY,
      maxY: gateBox.maxY,
      minZ: gateBox.minZ,
      maxZ: gateBox.maxZ,
    });
  }

  // One animated band: thirty steps per run, scrolled by simulation time.
  let elapsed = 0;
  function placeSteps() {
    const phase = (elapsed * STEP_SPEED / RUN_LENGTH) % 1;
    let index = 0;
    for (const run of escalators) {
      for (let i = 0; i < STEPS_PER_RUN; i += 1) {
        const t = (i / STEPS_PER_RUN + phase) % 1;
        dummy.position.set(
          run.x,
          run.entry.y + (run.exit.y - run.entry.y) * t - 0.085,
          run.entry.z + (run.exit.z - run.entry.z) * t,
        );
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        stepMesh.setMatrixAt(index, dummy.matrix);
        index += 1;
      }
    }
    stepMesh.instanceMatrix.needsUpdate = true;
  }
  placeSteps();

  // -------------------------------------------------------------- upper shops
  for (const shop of UPPER_SHOPS) {
    addBox(furnitureParts, 4.4, 2.3, 0.16, shop.x, upperY + 1.15, inner.maxZ - 0.1, 0x2a2230);
    addBox(furnitureParts, 3.9, 0.85, 0.7, shop.x, upperY + 0.425, inner.maxZ - 0.85, 0x5a4656);
    addBox(glassParts, 3.6, 0.45, 0.6, shop.x, upperY + 1.2, inner.maxZ - 0.9, 0x9fe8ff, {});
    addBox(neonParts, 3.7, 0.05, 0.05, shop.x, upperY + 0.9, inner.maxZ - 0.78, 0xffc95c);
    const texture = makeSignTexture({
      title: shop.title,
      sub: shop.sub,
      color: shop.color,
      accent: '#3fe0cf',
      width: 512,
      height: 148,
    });
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 0.95),
      new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
    );
    sign.position.set(shop.x, upperY + 1.95, inner.maxZ - 0.22);
    sign.rotation.y = Math.PI;
    group.add(sign);
  }

  // Cafe corner on the south band: counter, back bar, display case and sign.
  addBox(furnitureParts, 5.0, 2.1, 0.16, 60, upperY + 1.05, inner.minZ + 0.12, 0x2a2230);
  addBox(furnitureParts, 4.6, 0.9, 0.7, 60, upperY + 0.45, inner.minZ + 0.75, 0x6b4c3c);
  addBox(glassParts, 2.0, 0.5, 0.6, 58.5, upperY + 1.2, inner.minZ + 0.75, 0x9fe8ff, {});
  addBox(neonParts, 4.2, 0.05, 0.05, 60, upperY + 0.95, inner.minZ + 0.84, 0xffc95c);
  addCylinder(furnitureParts, 0.42, 0.42, 0.06, 14, 66.5, upperY + 0.78, 2.6, 0xd9c8b4);
  addCylinder(furnitureParts, 0.08, 0.12, 0.72, 8, 66.5, upperY + 0.36, 2.6, 0x3a303c);
  const cafeTexture = makeSignTexture({
    title: 'SKY CAFE',
    sub: 'COFFEE · ATRIUM VIEW',
    color: '#ffc95c',
    accent: '#3fe0cf',
    width: 640,
    height: 160,
  });
  const cafeSign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.95),
    new THREE.MeshBasicMaterial({ map: cafeTexture, toneMapped: false }),
  );
  cafeSign.position.set(60, upperY + 1.85, inner.minZ + 0.22);
  group.add(cafeSign);

  // ------------------------------------------------------------------ benches
  for (const bench of UPPER_BENCHES) {
    addBench(world, sightColliders, furnitureParts, seats, bench.x, bench.z, bench.yaw, upperY);
  }

  // ---------------------------------------------------------------- gate plates
  // One shared STAFF ONLY plate texture, merged into a single mesh.
  const plateParts = [];
  for (const gate of gates) {
    const geometry = new THREE.PlaneGeometry(0.92, 0.26);
    const matrix = new THREE.Matrix4();
    matrix.setPosition(gate.x, floorY + 0.64, GATE_Z + GATE_DEPTH / 2 + 0.06);
    plateParts.push({ geometry, matrix });
  }
  const staffTexture = makeSignTexture({
    title: 'STAFF ONLY',
    sub: 'ESCALATOR',
    color: '#ffc95c',
    accent: '#ff8fa0',
    bg: '#141018',
    width: 384,
    height: 128,
  });
  const plateMesh = new THREE.Mesh(
    mergeGeometries(plateParts),
    new THREE.MeshBasicMaterial({ map: staffTexture, toneMapped: false }),
  );
  group.add(plateMesh);

  // ---------------------------------------------------------------- merging
  if (slabParts.length > 0) {
    const slabMesh = new THREE.Mesh(
      mergeGeometries(slabParts),
      material(0xffffff, { vertexColors: true, roughness: 0.82, metalness: 0.05 }),
    );
    slabMesh.receiveShadow = true;
    group.add(slabMesh);
  }
  if (trimParts.length > 0) {
    const trimMesh = new THREE.Mesh(
      mergeGeometries(trimParts),
      material(0xffffff, { vertexColors: true, roughness: 0.42, metalness: 0.5 }),
    );
    trimMesh.castShadow = true;
    trimMesh.receiveShadow = true;
    group.add(trimMesh);
  }
  if (furnitureParts.length > 0) {
    const furnitureMesh = new THREE.Mesh(
      mergeGeometries(furnitureParts),
      material(0xffffff, { vertexColors: true, roughness: 0.72, metalness: 0.06 }),
    );
    furnitureMesh.receiveShadow = true;
    group.add(furnitureMesh);
  }
  if (glassParts.length > 0) {
    const glassMesh = new THREE.Mesh(
      mergeGeometries(glassParts),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.14,
        metalness: 0.42,
        transparent: true,
        opacity: 0.58,
        emissive: 0x24505c,
        emissiveIntensity: 0.5,
      }),
    );
    group.add(glassMesh);
  }
  if (neonParts.length > 0) {
    const neonMesh = new THREE.Mesh(mergeGeometries(neonParts), basicMaterial(0xffffff, { vertexColors: true }));
    group.add(neonMesh);
    (world.neonMaterials ??= []).push(neonMesh.material);
  }

  // One atrium light above the void, the only new light on the upper floor.
  const atriumLight = new THREE.PointLight(0xffe4b8, 105, 22, 2);
  atriumLight.position.set(53, Math.min(ceilingY - 1.1, upperY + 2.7), 8);
  group.add(atriumLight);

  function update(dt) {
    elapsed += Math.max(0, Number(dt) || 0);
    placeSteps();
  }

  return {
    upperFloor: { y: upperY, bounds: { ...inner } },
    escalators,
    gates,
    seats,
    update,
    sightColliders,
  };
}
