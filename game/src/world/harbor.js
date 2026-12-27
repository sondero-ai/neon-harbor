// Harbor Works: the container terminal on the south beach. Two gantry cranes
// over stacked freight containers, a warehouse office, forklifts (one of them
// driving its yard loop), a fenced concrete pad with a gate onto the east
// road, and a cargo ship anchored off the yard in the water.
//
// Performance shape, like the rest of the world: everything static merges
// into ONE vertex-coloured mesh (no textures except the warehouse sign), the
// moving crane trolleys and the yard forklift are one merged mesh each, and
// the ship is two. The whole district costs eight draw calls and only when
// its bounding sphere is in frame, so the city shots never pay for it. No
// world RNG is consumed: colours and stack heights come from fixed tables,
// so the seeded city builds exactly as it did before this district existed.

import * as THREE from '../../vendor/three.module.js';
import { canvasTexture, makeGlowSprite, mergeGeometries } from '../geo.js';
import {
  addBox,
  addCylinder,
  addPart,
  basicMaterial,
  material,
  matrixFor,
} from '../world-kit.js';
import { HARBOR, WATER_Y } from './shared.js';

const PAD_Y = HARBOR.padY;
const CONTAINER_COLORS = [0x35a3ad, 0xe06a52, 0xe8b44a, 0x5b84c4, 0x6fae67, 0x9a5a92, 0xc98244, 0x4a9a8f];
const STEEL = 0x4c4a55;
const STEEL_DARK = 0x35323d;
const CRANE_PAINT = 0xd97b3f;
const CRANE_PAINT_B = 0x3fe0cf;

/** One 20ft container as merged local geometry, origin at its base centre. */
function containerGeometry(color) {
  const parts = [];
  const length = 6.1;
  const width = 2.44;
  const height = 2.6;
  addBox(parts, length, height, width, 0, height / 2, 0, color);
  // Corrugation ribs down both long sides.
  const ribColor = new THREE.Color(color).multiplyScalar(0.82).getHex();
  for (let i = 0; i < 7; i += 1) {
    const x = -length / 2 + 0.45 + i * ((length - 0.9) / 6);
    addBox(parts, 0.16, height - 0.24, 0.07, x, height / 2, width / 2 + 0.02, ribColor);
    addBox(parts, 0.16, height - 0.24, 0.07, x, height / 2, -width / 2 - 0.02, ribColor);
  }
  // Corner posts and the door frame on the east end.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(parts, 0.18, height, 0.18, sx * (length / 2 - 0.09), height / 2, sz * (width / 2 - 0.09), STEEL_DARK);
    }
  }
  addBox(parts, 0.07, height - 0.3, 0.09, length / 2 + 0.02, height / 2, 0, STEEL_DARK);
  addBox(parts, length - 0.2, 0.12, width - 0.2, 0, height - 0.02, 0, ribColor);
  return mergeGeometries(parts);
}

/** A forklift as merged local geometry, origin at the ground, forks at +x. */
function forkliftGeometry(paint) {
  const parts = [];
  addBox(parts, 2.2, 0.85, 1.25, -0.25, 0.62, 0, paint); // body
  addBox(parts, 0.7, 0.95, 1.2, -1.25, 0.7, 0, STEEL_DARK); // counterweight
  addBox(parts, 1.15, 0.12, 1.15, -0.35, 2.05, 0, STEEL_DARK); // cage roof
  for (const sx of [-0.85, 0.15]) {
    for (const sz of [-0.52, 0.52]) {
      addBox(parts, 0.09, 1.15, 0.09, sx, 1.5, sz, STEEL_DARK);
    }
  }
  addBox(parts, 0.55, 0.5, 0.6, -0.55, 1.15, 0, 0x2a2733); // seat block
  // Mast and raised forks carrying a crate.
  for (const sz of [-0.5, 0.5]) {
    addBox(parts, 0.14, 2.6, 0.14, 0.95, 1.3, sz, STEEL);
    addBox(parts, 1.25, 0.07, 0.16, 1.6, 0.42, sz * 0.72, STEEL);
  }
  addBox(parts, 0.12, 0.16, 1.14, 0.95, 2.52, 0, STEEL);
  addBox(parts, 1.15, 1.0, 1.15, 1.62, 0.95, 0, 0x9b6a42); // crate
  addBox(parts, 1.19, 0.14, 1.19, 1.62, 1.42, 0, 0x7a5233);
  // Wheels: cylinders turned so the axle runs across the body.
  for (const [x, radius] of [[0.55, 0.42], [-0.95, 0.34]]) {
    for (const sz of [-0.66, 0.66]) {
      addCylinder(parts, radius, radius, 0.24, 10, x, radius, sz, 0x1c1a20, { rx: Math.PI / 2 });
    }
  }
  addBox(parts, 0.3, 0.18, 0.3, -0.35, 2.2, 0, 0xffc95c); // beacon block
  return mergeGeometries(parts);
}

function collider(world, cx, cz, width, depth, height) {
  world.colliders.push({
    kind: 'prop',
    minX: cx - width / 2,
    maxX: cx + width / 2,
    minZ: cz - depth / 2,
    maxZ: cz + depth / 2,
    minY: 0,
    maxY: PAD_Y + height,
  });
}

export function buildHarbor(world) {
  const parts = [];
  const { minX, maxX, minZ, maxZ } = HARBOR;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;

  // Concrete pad with painted lanes. The pad top is the yard ground height
  // (world/query.js), so feet and tyres sit exactly on the paint.
  addBox(parts, maxX - minX, 0.32, maxZ - minZ, centerX, PAD_Y - 0.16, centerZ, 0x6a5a62);
  addBox(parts, maxX - minX - 2, 0.03, 0.35, centerX, PAD_Y + 0.015, minZ + 1.2, 0xd9a441);
  addBox(parts, maxX - minX - 2, 0.03, 0.35, centerX, PAD_Y + 0.015, maxZ - 1.2, 0xd9a441);
  for (let x = minX + 4; x < maxX - 2; x += 6) {
    addBox(parts, 2.6, 0.03, 0.28, x, PAD_Y + 0.015, 214, 0xf2ead7);
  }
  // Forklift loop lane paint.
  addBox(parts, 32, 0.03, 0.22, -195, PAD_Y + 0.015, 216.2, 0x3fe0cf);
  addBox(parts, 32, 0.03, 0.22, -195, PAD_Y + 0.015, 230.2, 0x3fe0cf);
  // Hazard stripes across the east gate.
  for (let i = 0; i < 6; i += 1) {
    addBox(parts, 0.85, 0.03, 0.38, maxX - 2.4, PAD_Y + 0.015, 210.8 + i * 1.55, i % 2 ? 0x2a2733 : 0xd9a441, { ry: 0.5 });
  }

  // Container stacks: a north row, a west row and a short south row, leaving
  // the middle of the yard open as the driving and dispatch lane.
  const containerGeometries = CONTAINER_COLORS.map((color) => containerGeometry(color));
  let containerCount = 0;
  const stack = (x, z, ry, levels, seed) => {
    for (let level = 0; level < levels; level += 1) {
      const geometry = containerGeometries[(seed + level * 3) % containerGeometries.length];
      parts.push({
        geometry,
        matrix: matrixFor(x, PAD_Y + level * 2.62, z, { ry }),
      });
      containerCount += 1;
    }
    const alongX = Math.abs(Math.sin(ry)) < 0.5;
    collider(world, x, z, alongX ? 6.3 : 2.7, alongX ? 2.7 : 6.3, levels * 2.62);
  };
  const northHeights = [2, 3, 1, 2, 3, 2, 1, 2, 3];
  northHeights.forEach((levels, i) => stack(minX + 6 + i * 6.55, minZ + 3.4, 0, levels, i));
  const westHeights = [3, 2, 2, 1];
  westHeights.forEach((levels, i) => stack(minX + 3.2, minZ + 12 + i * 6.55, Math.PI / 2, levels, i + 2));
  const southHeights = [2, 1, 3, 2];
  southHeights.forEach((levels, i) => stack(minX + 6 + i * 6.55, maxZ - 3.4, 0, levels, i + 4));

  // Two gantry cranes over the north row. Frames merge into the yard mesh;
  // each trolley with its spreader and hanging container is its own merged
  // mesh so world.update can slide it along the bridge.
  const craneMovers = [];
  const buildCrane = (cx, paint, phase) => {
    const legZ = [minZ + 0.9, minZ + 12.4];
    for (const sx of [-8, 8]) {
      for (const z of legZ) {
        addBox(parts, 0.65, 13, 0.65, cx + sx, PAD_Y + 6.5, z, paint);
        collider(world, cx + sx, z, 0.9, 0.9, 13);
      }
      // Cross brace between the leg pair.
      addBox(parts, 0.3, 9.5, 0.3, cx + sx, PAD_Y + 5.6, (legZ[0] + legZ[1]) / 2, paint, { rx: 0.62 });
      addBox(parts, 0.3, 9.5, 0.3, cx + sx, PAD_Y + 5.6, (legZ[0] + legZ[1]) / 2, paint, { rx: -0.62 });
    }
    for (const z of legZ) {
      addBox(parts, 17.6, 0.8, 0.8, cx, PAD_Y + 13.2, z, paint);
    }
    addBox(parts, 0.9, 0.9, legZ[1] - legZ[0] + 1.6, cx, PAD_Y + 13.9, (legZ[0] + legZ[1]) / 2, paint);
    addBox(parts, 2.4, 1.6, 2.2, cx - 8, PAD_Y + 14.2, legZ[0] + 1, STEEL_DARK); // operator cab
    addBox(parts, 1.9, 0.8, 0.08, cx - 8, PAD_Y + 14.3, legZ[0] + 2.12, 0x9fe8ff);
    world.addBeacon(cx, PAD_Y + 14.9, (legZ[0] + legZ[1]) / 2, 1.1);

    const moverParts = [];
    addBox(moverParts, 2.2, 1.0, 2.4, 0, 0, 0, STEEL_DARK); // trolley
    for (const sx of [-2.6, 2.6]) {
      for (const sz of [-0.95, 0.95]) {
        addBox(moverParts, 0.06, 5.4, 0.06, sx, -3.1, sz, 0x1c1a20); // cables
      }
    }
    addBox(moverParts, 6.3, 0.35, 2.6, 0, -5.95, 0, paint); // spreader
    moverParts.push({
      geometry: containerGeometries[Math.abs(Math.round(cx)) % containerGeometries.length],
      matrix: matrixFor(0, -8.72, 0),
    });
    const mover = new THREE.Mesh(
      mergeGeometries(moverParts),
      material(0xffffff, { vertexColors: true, roughness: 0.72, metalness: 0.12 }),
    );
    mover.castShadow = true;
    mover.position.set(cx, PAD_Y + 13.35, (legZ[0] + legZ[1]) / 2);
    mover.name = 'harbor-crane-trolley';
    world.root.add(mover);
    craneMovers.push({ mesh: mover, baseZ: mover.position.z, phase });
  };
  buildCrane(-208, CRANE_PAINT, 0);
  buildCrane(-181, CRANE_PAINT_B, 2.4);

  // Warehouse office on the east side, sign facing the dispatch lane.
  const shedX = -158;
  const shedZ = 227;
  addBox(parts, 15, 4.6, 10, shedX, PAD_Y + 2.3, shedZ, 0x5c4a56);
  addBox(parts, 15.8, 0.35, 10.8, shedX, PAD_Y + 4.78, shedZ, 0x3a2d39);
  addBox(parts, 15.2, 0.5, 10.2, shedX, PAD_Y + 4.35, shedZ, 0x2e7f86);
  for (let i = 0; i < 3; i += 1) {
    addBox(parts, 3.2, 3.1, 0.12, shedX - 4.6 + i * 4.6, PAD_Y + 1.55, shedZ - 5.04, 0x241e2c);
    addBox(parts, 3.2, 0.28, 0.14, shedX - 4.6 + i * 4.6, PAD_Y + 3.2, shedZ - 5.04, 0xd9a441);
  }
  for (let i = 0; i < 4; i += 1) {
    addBox(parts, 1.5, 0.9, 0.1, shedX - 5.4 + i * 3.6, PAD_Y + 3.7, shedZ - 5.04, 0xffc26e);
  }
  collider(world, shedX, shedZ, 15.2, 10.2, 5.1);

  // Static forklifts parked by the stacks; the third drives the loop.
  const forkliftPaints = [0xd9a441, 0xc65a4a];
  const parked = [
    { x: -196, z: 211.5, ry: 0.5 },
    { x: -219, z: 224, ry: -1.15 },
  ];
  parked.forEach((spot, i) => {
    parts.push({
      geometry: forkliftGeometry(forkliftPaints[i]),
      matrix: matrixFor(spot.x, PAD_Y, spot.z, { ry: spot.ry }),
    });
    collider(world, spot.x, spot.z, 2.6, 2.2, 2.4);
  });
  const yardForklift = new THREE.Mesh(
    forkliftGeometry(0x3fe0cf),
    material(0xffffff, { vertexColors: true, roughness: 0.66, metalness: 0.08 }),
  );
  yardForklift.castShadow = true;
  yardForklift.name = 'harbor-yard-forklift';
  world.root.add(yardForklift);

  // Barrels, crate clusters and bollards along the west quay edge.
  const barrelColors = [0x2e7f86, 0xc65a4a, 0xd9a441, 0x4a6fa5];
  for (let i = 0; i < 10; i += 1) {
    const x = minX + 8 + (i % 5) * 1.15;
    const z = 210 + Math.floor(i / 5) * 1.15;
    addCylinder(parts, 0.42, 0.42, 1.05, 9, x, PAD_Y + 0.53, z, barrelColors[i % barrelColors.length]);
  }
  collider(world, minX + 10.3, 210.6, 6, 2.4, 1.1);
  for (const [x, z] of [[-170, 205], [-168.6, 205.4], [-169.3, 206.6], [-214, 233], [-212.6, 233.3]]) {
    addBox(parts, 1.25, 1.25, 1.25, x, PAD_Y + 0.63, z, 0x8a5f3d, { ry: x * 0.37 });
  }
  collider(world, -169.3, 205.7, 3, 3, 1.4);
  collider(world, -213.3, 233.2, 3, 2.2, 1.4);
  for (let z = minZ + 5; z < maxZ - 3; z += 8) {
    addCylinder(parts, 0.32, 0.4, 0.95, 8, minX + 1.1, PAD_Y + 0.48, z, 0x35323d);
    addCylinder(parts, 0.34, 0.34, 0.18, 8, minX + 1.1, PAD_Y + 0.86, z, 0xd9a441);
  }

  // Perimeter fence with an east gate onto the road. Posts and rails merge;
  // colliders follow the same segments so the gate is the only way through
  // in a vehicle, while the yard stays reachable on foot from the beach.
  const fence = (x0, z0, x1, z1) => {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const posts = Math.max(2, Math.round(length / 6));
    for (let i = 0; i <= posts; i += 1) {
      const t = i / posts;
      addBox(parts, 0.14, 2.5, 0.14, x0 + (x1 - x0) * t, PAD_Y + 1.25, z0 + (z1 - z0) * t, STEEL);
    }
    const ry = Math.atan2(x1 - x0, z1 - z0);
    for (const y of [0.7, 1.5, 2.35]) {
      addBox(parts, 0.07, 0.07, length, (x0 + x1) / 2, PAD_Y + y, (z0 + z1) / 2, STEEL, { ry });
    }
    collider(
      world,
      (x0 + x1) / 2,
      (z0 + z1) / 2,
      Math.abs(x1 - x0) + 0.3,
      Math.abs(z1 - z0) + 0.3,
      2.5,
    );
  };
  fence(minX, minZ, maxX, minZ);
  fence(minX, maxZ, maxX, maxZ);
  fence(minX, minZ, minX, maxZ);
  fence(maxX, minZ, maxX, 209.5);
  fence(maxX, 220.5, maxX, maxZ);
  // Gate posts with lamps.
  for (const z of [209.5, 220.5]) {
    addBox(parts, 0.5, 3.4, 0.5, maxX, PAD_Y + 1.7, z, CRANE_PAINT);
    addBox(parts, 0.62, 0.3, 0.62, maxX, PAD_Y + 3.55, z, 0xffc95c);
    world.glowField.add({ x: maxX, y: PAD_Y + 3.55, z, scaleX: 4.2, color: 0xffc95c, brightness: 0.55 });
  }

  addBox(parts, 0.4, 0.4, 11.6, maxX, PAD_Y + 3.85, 215, CRANE_PAINT);

  // Yard light poles; the glow itself rides the shared instanced field.
  for (const [x, z] of [[-222, 200], [-186, 200], [-152, 200], [-222, 234], [-186, 234]]) {
    addCylinder(parts, 0.11, 0.15, 7.5, 7, x, PAD_Y + 3.75, z, STEEL_DARK);
    addBox(parts, 1.5, 0.14, 0.3, x, PAD_Y + 7.55, z, STEEL_DARK);
    addBox(parts, 1.3, 0.1, 0.22, x, PAD_Y + 7.45, z, 0xffe4b8);
    world.glowField.add({ x, y: PAD_Y + 7.4, z, scaleX: 6.5, color: 0xffd9a0, brightness: 0.5 });
    collider(world, x, z, 0.5, 0.5, 7.5);
  }

  for (const [x, z] of [[-166, 214], [-195, 214], [-158, 221], [-208, 205], [-181, 205]]) {
    world.glowField.add({ x, y: PAD_Y + 3.2, z, scaleX: 7.5, color: 0xffd9a0, brightness: 0.42 });
  }

  const yard = new THREE.Mesh(
    mergeGeometries(parts),
    material(0xffffff, { vertexColors: true, roughness: 0.82, metalness: 0.06 }),
  );
  yard.castShadow = true;
  yard.receiveShadow = true;
  yard.name = 'harbor-works-yard';
  world.root.add(yard);

  // The gate sign: the district's one texture, canvas-drawn like the
  // activity boards so no image asset ships with the game. Two single-sided
  // faces back to back, so the name reads correctly from the road AND from
  // inside the yard (a double-sided plane would mirror one of them).
  const signTexture = canvasTexture(1024, 192, (ctx, width, height) => {
    ctx.fillStyle = '#0a0712';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#3fe0cf';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, width - 24, height - 24);
    ctx.fillStyle = '#3fe0cf';
    ctx.fillRect(12, 12, 16, height - 24);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f7e8d2';
    ctx.font = '900 84px "Bahnschrift", "Arial Narrow", sans-serif';
    ctx.fillText('HARBOR WORKS', 56, 76);
    ctx.fillStyle = '#ffc95c';
    ctx.font = '700 34px "Bahnschrift", "Segoe UI", sans-serif';
    ctx.fillText('FREIGHT · CONTAINERS · EST. 1987', 58, 142);
  });
  const signMaterial = new THREE.MeshBasicMaterial({ map: signTexture, toneMapped: false, side: THREE.FrontSide });
  for (const facing of [1, -1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 1.8), signMaterial);
    sign.position.set(maxX + facing * 0.03, PAD_Y + 5.0, 215);
    sign.rotation.y = facing * Math.PI / 2;
    sign.name = facing > 0 ? 'harbor-works-sign' : 'harbor-works-sign-yard';
    world.root.add(sign);
  }

  buildCargoShip(world, containerGeometries);

  world.harbor = {
    bounds: { ...HARBOR },
    containers: containerCount,
    cranes: craneMovers.length,
    forklifts: parked.length + 1,
    ship: true,
    craneMovers,
    yardForklift,
    // The forklift loop: a rectangle in the open middle of the yard, clear
    // of the dispatch ring at (-166, 214) and the container rows.
    forkliftPath: [
      { x: -210, z: 217 },
      { x: -181, z: 217 },
      { x: -181, z: 229 },
      { x: -210, z: 229 },
    ],
  };
  return world.harbor;
}

/**
 * The anchored cargo ship west of the yard. One merged hull-and-freight mesh
 * plus one merged lit-window mesh, bobbing through the same boats list the
 * sailboats use so world.update animates it for free.
 */
function buildCargoShip(world, containerGeometries) {
  const group = new THREE.Group();
  group.position.set(-262, WATER_Y, 242);
  group.rotation.y = 0.1;
  group.name = 'harbor-cargo-ship';

  const parts = [];
  addBox(parts, 44, 3.6, 9.5, 0, 1.2, 0, 0x37424e); // hull
  addBox(parts, 44.6, 0.7, 10.1, 0, 3.15, 0, 0xc65a4a); // waterline band
  addPart(parts, new THREE.ConeGeometry(4.75, 9, 4), 26.2, 1.2, 0, 0x37424e, {
    rz: -Math.PI / 2,
    ry: Math.PI / 4,
    sz: 0.72,
  });
  addBox(parts, 42, 0.35, 8.6, -0.5, 3.6, 0, 0x4c4a55); // deck
  // Deck freight: two rows of containers, three bays long.
  let seed = 1;
  for (const bayX of [-13, -6.2, 0.6, 7.4, 14.2]) {
    for (const rowZ of [-2.1, 2.1]) {
      const levels = 1 + ((seed * 7) % 3);
      for (let level = 0; level < levels; level += 1) {
        parts.push({
          geometry: containerGeometries[(seed + level) % containerGeometries.length],
          matrix: matrixFor(bayX, 3.78 + level * 2.62, rowZ),
        });
      }
      seed += 1;
    }
  }
  // Superstructure aft with a funnel.
  addBox(parts, 5.5, 7.5, 7.6, -18.5, 7.4, 0, 0xe8dcc4);
  addBox(parts, 6.1, 0.4, 8.2, -18.5, 11.3, 0, 0x35323d);
  addCylinder(parts, 1.05, 1.2, 3.6, 10, -20.6, 12.6, 0, 0xc65a4a);
  addCylinder(parts, 0.09, 0.13, 6.5, 6, -16.4, 14.4, 0, STEEL_DARK);
  const hull = new THREE.Mesh(
    mergeGeometries(parts),
    material(0xffffff, { vertexColors: true, roughness: 0.78, metalness: 0.08 }),
  );
  hull.castShadow = true;
  group.add(hull);

  const litParts = [];
  for (let i = 0; i < 5; i += 1) {
    addBox(litParts, 0.1, 0.85, 1.05, -15.72, 9.9, -2.6 + i * 1.3, 0x9fe8ff);
  }
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 4; i += 1) {
      addBox(litParts, 0.1, 0.6, 0.8, -15.72, 5.6 + row * 1.7, -2.2 + i * 1.45, 0xffc26e);
    }
  }
  addPart(litParts, new THREE.SphereGeometry(0.22, 8, 6), -16.4, 17.8, 0, 0xff6f61);
  const lit = new THREE.Mesh(
    mergeGeometries(litParts),
    basicMaterial(0xffffff, { vertexColors: true }),
  );
  group.add(lit);

  const glow = makeGlowSprite(0xffc47a, 9, 0.5);
  glow.position.set(-18.5, 10.4, 0);
  group.add(glow);

  world.root.add(group);
  world.boats.push({ group, baseY: WATER_Y, phase: 1.7, speed: 0.32 });
  world.addBeacon(-278.4, WATER_Y + 17.8, 239.4, 1.0);
}
