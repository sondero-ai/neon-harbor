// Intersection routing for the lane model: pick straight, near (left) or far
// (right) at a cross road, and lay out the Bezier path between two lanes.
// Left-hand traffic: the near-side turn never meets oncoming cars, while the
// far-side turn crosses them. Pure geometry, no scene objects, so unit tests
// run under plain Node.

import {
  laneAt,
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

/**
 * Roll a maneuver at the cross road ahead. `rng` returns [0, 1).
 * 0.00-0.60 straight, 0.60-0.85 near turn, 0.85-1.00 far turn.
 * A turn that would leave the grid falls back to straight.
 */
export function chooseManeuver(rng, lane, along, crossLine) {
  const roll = rng();
  const kind = roll < 0.6 ? 'straight' : roll < 0.85 ? 'near' : 'far';
  if (kind === 'straight') return { kind, target: lane };
  const targetAxis = lane.axis === 'x' ? 'z' : 'x';
  const targetDirection = lane.axis === 'x'
    ? (kind === 'near' ? lane.direction : -lane.direction)
    : (kind === 'near' ? -lane.direction : lane.direction);
  const target = laneAt(targetAxis, crossLine, targetDirection, lane.offset);
  // The cross road must be a real road on the other axis, and its lane in the
  // chosen direction must reach another cross road or the car would leave
  // the grid.
  if (!roadLines(target.axis).includes(target.line)) return { kind: 'straight', target: lane };
  if (nextRoad(target.axis, target.line, target.direction, lane.line) === null) {
    return { kind: 'straight', target: lane };
  }
  return { kind, target };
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
