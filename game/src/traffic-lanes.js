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
