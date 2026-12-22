// Smooth low-poly body shapes shared by Rae, the crowd, enforcers and
// officers. Tapered elliptical cylinders and capsule limbs read as rounded
// 3D forms under smooth shading, while each part stays a few hundred
// triangles and every rig keeps its existing mesh and draw-call count.

import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from './geo.js';

const SEGMENTS = 12;

/**
 * A torso or hip block: wider at the shoulders than the waist, elliptical
 * in plan so the silhouette curves instead of reading as a crate.
 * Centred on the origin.
 */
export function torsoGeometry(width, height, depth, taper = 0.84) {
  const geometry = new THREE.CylinderGeometry(0.5, 0.5 * taper, 1, SEGMENTS, 1);
  geometry.scale(width, height, depth);
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * One limb segment hanging from its pivot: a tapered tube with a rounded
 * joint cap at the top and a soft taper at the end. Origin at the pivot,
 * extending down -length, matching the old box limb frames.
 */
export function limbGeometry(radiusTop, radiusBottom, length, depthScale = 1.12) {
  const tube = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 10, 1);
  tube.scale(1, 1, depthScale);
  tube.translate(0, -length / 2, 0);
  const joint = new THREE.SphereGeometry(radiusTop, 10, 7);
  joint.scale(1, 0.82, depthScale);
  const geometry = mergeGeometries([{ geometry: tube }, { geometry: joint }]);
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * A rounded shoe: scaled sphere upper over a flattened capsule sole,
 * centred on the origin with the toe toward +z.
 */
export function shoeGeometry(width, height, depth) {
  const upper = new THREE.SphereGeometry(0.5, 10, 7);
  upper.scale(width, height, depth);
  upper.translate(0, height * 0.08, depth * 0.04);
  const sole = new THREE.SphereGeometry(0.5, 10, 6);
  sole.scale(width * 1.04, height * 0.42, depth * 1.03);
  sole.translate(0, -height * 0.34, depth * 0.04);
  const geometry = mergeGeometries([{ geometry: upper }, { geometry: sole }]);
  geometry.computeBoundingBox();
  return geometry;
}

/** A rounded shoulder or hip pad, centred on the origin. */
export function padGeometry(width, height, depth) {
  const geometry = new THREE.SphereGeometry(0.5, 12, 8);
  geometry.scale(width, height, depth);
  geometry.computeBoundingBox();
  return geometry;
}
