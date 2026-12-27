// City limits: the playable bounds cut the grid a metre or two before the
// painted asphalt and sand visibly end, so a car used to stop dead against an
// invisible wall on road that still looked open. This module puts real,
// visible barriers exactly where the player and vehicles stop: a concrete
// hoarding around the three city edges (north, south, east), hazard-striped
// and reflector-marked where a road meets it, and a wooden guard fence along
// the two sand ends on the west.
//
// Each edge is ONE continuous collider and ONE visual run, so a car cannot
// slip around a wall end on the sidewalk and reach the invisible clamp
// behind it. Everything merges into ONE vertex-coloured mesh (no textures, no
// RNG), so the whole boundary costs a single draw call. The collider face
// sits inside the world bounds, and the sand fences follow the sand height.

import * as THREE from '../../vendor/three.module.js';
import { ROADS_X, ROADS_Z, WORLD } from '../config.js';
import { addBox, addCylinder, material } from '../world-kit.js';
import { mergeGeometries } from '../geo.js';

const CONCRETE = 0x847d88;
const CONCRETE_DARK = 0x5f5964;
const HAZARD = 0xd9a441;
const HAZARD_DARK = 0x2a2733;
const REFLECT = 0xffc95c;
const FENCE_WOOD = 0x7a5a44;

const WALL_HEIGHT = 1.12;
const WALL_DEPTH = 0.9;
/** Face of the wall, measured inward from the world bound. */
const LIMIT_INSET = 1.4;
const POST_STEP = 6;

function collider(world, minX, maxX, minZ, maxZ, maxY) {
  world.colliders.push({ kind: 'prop', minX, maxX, minZ, maxZ, minY: 0, maxY });
}

/**
 * A straight run of concrete hoarding. `axis` is the axis the wall is thin
 * along. `crossings` are the road centre lines that get hazard chevrons and
 * a reflector cluster. Posts divide the panels every few metres; the panel
 * colours alternate slightly so a long wall still reads as buildable panels.
 */
function hoarding(parts, { axis, at, from, to, crossings }) {
  const length = to - from;
  const mid = (from + to) / 2;
  const tangent = axis === 'z' ? 'x' : 'z';
  const yaw = axis === 'z' ? 0 : Math.PI / 2;
  const place = (size, height, thick, alongAt, y, z, color) => {
    if (axis === 'z') addBox(parts, size, height, thick, alongAt, y, z ?? at, color);
    else addBox(parts, thick, height, size, z ?? at, y, alongAt, color);
  };

  // Main wall body, then a darker coping strip along its top.
  place(length, WALL_HEIGHT, WALL_DEPTH, mid, WALL_HEIGHT / 2, undefined, CONCRETE);
  place(length, 0.12, WALL_DEPTH + 0.16, mid, WALL_HEIGHT + 0.06, undefined, CONCRETE_DARK);

  // Posts every few metres, slightly proud of the face on both sides.
  for (let t = from + POST_STEP / 2; t < to; t += POST_STEP) {
    place(0.34, WALL_HEIGHT + 0.28, WALL_DEPTH + 0.22, t, (WALL_HEIGHT + 0.28) / 2, undefined, CONCRETE_DARK);
  }

  // Hazard chevrons and reflectors across every road that runs into the wall.
  // The chevron band is laid on the face the traffic sees, i.e. toward the
  // map interior.
  const face = at - Math.sign(at) * (WALL_DEPTH / 2 + 0.03);
  for (const line of crossings) {
    for (let i = 0; i < 8; i += 1) {
      const along = line - 5.6 + i * 1.6;
      place(1.0, 0.46, 0.06, along, WALL_HEIGHT * 0.56, face, i % 2 ? HAZARD : HAZARD_DARK);
    }
    for (let i = 0; i < 3; i += 1) {
      const along = line - 4.4 + i * 4.4;
      place(0.55, 0.15, 0.1, along, WALL_HEIGHT + 0.24, face, REFLECT);
    }
  }
  return { tangent, yaw };
}

/**
 * The wooden guard fence on a sand end, from the shoreline to the city edge.
 * Posts follow the sand height so the rails never float; each rail spans one
 * post gap and tilts with the local slope.
 */
function sandFence(parts, world, z) {
  const from = WORLD.shorelineX + 1.5;
  const to = WORLD.cityMinX + 1.5;
  const y0 = (x) => (world.beachHeight ? world.beachHeight(x, z) : 0);
  const posts = [];
  for (let x = from; x <= to + 0.01; x += 4) {
    const y = y0(x);
    posts.push({ x, y });
    addCylinder(parts, 0.09, 0.11, 1.3, 6, x, y + 0.64, z, FENCE_WOOD);
  }
  for (let i = 0; i < posts.length - 1; i += 1) {
    const a = posts[i];
    const b = posts[i + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y) + 0.06;
    const tilt = Math.atan2(b.y - a.y, b.x - a.x);
    for (const railY of [0.5, 1.0]) {
      addBox(parts, length, 0.1, 0.09, (a.x + b.x) / 2, (a.y + b.y) / 2 + railY, z, FENCE_WOOD, { rz: -tilt });
    }
  }
  collider(world, from - 0.4, to + 0.4, z - 0.2, z + 0.2, 1.4);
}

export function buildCityEdges(world) {
  const parts = [];
  const { bounds, cityMinX, cityMaxX, cityMinZ, cityMaxZ } = WORLD;

  // The three built edges. The walls run the full edge so no gap on a
  // sidewalk lets a car reach the invisible clamp; the crossings list only
  // decides where the hazard paint goes.
  const northAt = bounds.maxZ - LIMIT_INSET;
  const southAt = bounds.minZ + LIMIT_INSET;
  const eastAt = bounds.maxX - LIMIT_INSET;

  hoarding(parts, { axis: 'z', at: northAt, from: cityMinX - 2, to: cityMaxX + 0.5, crossings: ROADS_X });
  hoarding(parts, { axis: 'z', at: southAt, from: cityMinX - 2, to: cityMaxX + 0.5, crossings: ROADS_X });
  hoarding(parts, { axis: 'x', at: eastAt, from: southAt, to: northAt, crossings: ROADS_Z });

  collider(world, cityMinX - 2, cityMaxX + 0.5, northAt - WALL_DEPTH / 2 - 0.05, northAt + WALL_DEPTH / 2 + 0.05, WALL_HEIGHT + 0.3);
  collider(world, cityMinX - 2, cityMaxX + 0.5, southAt - WALL_DEPTH / 2 - 0.05, southAt + WALL_DEPTH / 2 + 0.05, WALL_HEIGHT + 0.3);
  collider(world, eastAt - WALL_DEPTH / 2 - 0.05, eastAt + WALL_DEPTH / 2 + 0.05, southAt, northAt, WALL_HEIGHT + 0.3);

  // The west sand ends: a low wood fence from the shoreline to the city edge,
  // sitting on the sand between the two hoardings.
  sandFence(parts, world, northAt);
  sandFence(parts, world, southAt);

  const mesh = new THREE.Mesh(
    mergeGeometries(parts),
    material(0xffffff, { vertexColors: true, roughness: 0.88, metalness: 0.02 }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'city-limits';
  world.root.add(mesh);
  world.cityLimits = { northAt, southAt, eastAt };
  return world.cityLimits;
}
