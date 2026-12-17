import { ROADS_X, ROADS_Z, WORLD } from './config.js';

export const LANE_INNER = 1.8;
export const LANE_OUTER = 5.0;
export const LANE_OFFSETS = [LANE_INNER, LANE_OUTER];

// Widest AI body half-width plus the collision probe radius: a lane centre
// closer than this to a world bound cannot be driven by a car.
const LANE_EDGE_CLEARANCE = 1.15;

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

/**
 * True when a lane centre sits far enough inside the world bounds (and the
 * city's west wall) for a car body to drive it. The outer lane on the edge
 * roads would otherwise overhang the world bounds and wedge the car.
 */
export function laneOnMap(axis, line, direction, offset) {
  const lateral = axis === 'x' ? line + direction * offset : line - direction * offset;
  if (axis === 'x') {
    return lateral > WORLD.bounds.minZ + LANE_EDGE_CLEARANCE
      && lateral < WORLD.bounds.maxZ - LANE_EDGE_CLEARANCE;
  }
  return lateral > WORLD.cityMinX + LANE_EDGE_CLEARANCE
    && lateral > WORLD.bounds.minX + LANE_EDGE_CLEARANCE
    && lateral < WORLD.bounds.maxX - LANE_EDGE_CLEARANCE;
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
