// Intersection routing for the lane model: pick straight, near (left) or far
// (right) at a cross road, and lay out the Bezier path between two lanes.
// Left-hand traffic: the near-side turn never meets oncoming cars, while the
// far-side turn crosses them. Pure geometry, no scene objects, so unit tests
// run under plain Node.

import {
  laneAt,
  laneOnMap,
  lanePosition,
  nextRoad,
  roadLines,
} from './traffic-lanes.js';

const DEFAULT_STOP = 12.4;
const TURN_CONTROL = 5;

/** Unit forward vector of a lane travelling on the ground plane. */
function laneForward(axis, direction) {
  return axis === 'x'
    ? { x: direction, z: 0 }
    : { x: 0, z: direction };
}

function turnLane(lane, crossLine, kind) {
  const targetAxis = lane.axis === 'x' ? 'z' : 'x';
  const targetDirection = lane.axis === 'x'
    ? (kind === 'near' ? lane.direction : -lane.direction)
    : (kind === 'near' ? -lane.direction : lane.direction);
  return laneAt(targetAxis, crossLine, targetDirection, lane.offset);
}

function turnStaysOnGrid(target, lane) {
  if (!roadLines(target.axis).includes(target.line)) return false;
  // The cross road's lane in the chosen direction must reach another cross
  // road, or the car would leave the grid.
  if (nextRoad(target.axis, target.line, target.direction, lane.line) === null) return false;
  return laneOnMap(target.axis, target.line, target.direction, target.offset);
}

/**
 * Roll a maneuver at the cross road ahead. `rng` returns [0, 1).
 * 0.00-0.60 straight, 0.60-0.85 near turn, 0.85-1.00 far turn.
 * A turn that would leave the grid falls back to the other turn or straight;
 * at the last cross road a straight roll is forced into a turn.
 */
export function chooseManeuver(rng, lane, along, crossLine) {
  const roll = rng();
  const preferred = roll < 0.6 ? 'straight' : roll < 0.85 ? 'near' : 'far';
  const straightStays = nextRoad(lane.axis, lane.line, lane.direction, crossLine) !== null;
  if (preferred === 'straight' && straightStays) return { kind: 'straight', target: lane };
  if (preferred !== 'straight') {
    const target = turnLane(lane, crossLine, preferred);
    if (turnStaysOnGrid(target, lane)) return { kind: preferred, target };
  }
  for (const kind of ['near', 'far']) {
    if (kind === preferred) continue;
    const target = turnLane(lane, crossLine, kind);
    if (turnStaysOnGrid(target, lane)) return { kind, target };
  }
  return { kind: 'straight', target: lane };
}

/** Point where the approaching lane reaches the turn, `entry` m before the cross road. */
export function turnEntryPoint(fromLane, crossLine, entry = DEFAULT_STOP) {
  const along = crossLine - fromLane.direction * entry;
  return lanePosition(fromLane.axis, fromLane.line, fromLane.direction, fromLane.offset, along);
}

/** Point where the target lane leaves the intersection, `exit` m past it. */
export function turnExitPoint(fromLane, toLane, exit = DEFAULT_STOP) {
  const along = fromLane.line + toLane.direction * exit;
  return lanePosition(toLane.axis, toLane.line, toLane.direction, toLane.offset, along);
}

/** Cubic Bezier from the approach lane to the target lane, ~0.5 m per sample. */
export function buildTurnPolyline(fromLane, toLane, crossLine, entry = DEFAULT_STOP, exit = DEFAULT_STOP) {
  const p0 = turnEntryPoint(fromLane, crossLine, entry);
  const p3 = turnExitPoint(fromLane, toLane, exit);
  if (p0.x === p3.x && p0.z === p3.z) return [p0, p3];
  const fromForward = laneForward(fromLane.axis, fromLane.direction);
  const toForward = laneForward(toLane.axis, toLane.direction);
  const p1 = {
    x: p0.x + fromForward.x * TURN_CONTROL,
    z: p0.z + fromForward.z * TURN_CONTROL,
  };
  const p2 = {
    x: p3.x - toForward.x * TURN_CONTROL,
    z: p3.z - toForward.z * TURN_CONTROL,
  };
  const chord = Math.hypot(p3.x - p0.x, p3.z - p0.z);
  const count = Math.max(12, Math.ceil(chord / 0.5));
  const path = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const mt = 1 - t;
    const a = mt * mt * mt;
    const b = 3 * mt * mt * t;
    const c = 3 * mt * t * t;
    const d = t * t * t;
    path.push({
      x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
      z: a * p0.z + b * p1.z + c * p2.z + d * p3.z,
    });
  }
  return path;
}
