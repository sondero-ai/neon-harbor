// Lane-following car AI on the two-lane road model: spawn a car in a lane,
// keep a safe gap, queue at the two-phase signals, yield to the player and to
// crossing pedestrians, pick straight or turning routes at each intersection,
// change lanes around a stopped leader, back out of a jam, and recycle only
// outside the camera frustum. Every function takes the Traffic instance;
// Vehicle physics lives in vehicles.js, lane geometry in traffic-lanes.js and
// the turn decisions in traffic-routing.js.

import * as THREE from '../vendor/three.module.js';
import { ROADS_X, ROADS_Z, WORLD } from './config.js';
import { TRAFFIC_MIX, pickVehicleColor } from './vehicles.js';
import { signalState } from './traffic-signals.js';
import {
  LANE_INNER,
  LANE_OUTER,
  adjacentOffset,
  laneOnMap,
  lanePosition,
  laneYaw,
  nextRoad,
  roadLines,
} from './traffic-lanes.js';
import { buildTurnPolyline, chooseManeuver } from './traffic-routing.js';

const clamp = THREE.MathUtils.clamp;
// Kept for compatibility with the old single-lane helpers; the lane model
// above owns the real offsets.
export const LANE_OFFSET = 3.2;
const STOP_LINE = 12.4;
// The ejected driver runs on the same panic timer as the pedestrian crowd, so
// the pedestrian module imports this one value instead of duplicating it.
export const PANIC_SECONDS = 6;

const LOOKAHEAD_MIN = 3;
const LOOKAHEAD_FACTOR = 1.2;
const TURN_LOOKAHEAD = 4.5;
const TURN_SAMPLE = 0.5;
const TURN_SLOW = 4.2;
const TURN_END_SLOW = 3;
const LANE_CHANGE_SPEED = 1.2; // metres per second of lateral drift
const LANE_WIDTH = LANE_OUTER - LANE_INNER;
const LEADER_STOPPED_SECONDS = 2;
const BLOCKED_RECOVER_SECONDS = 6;
const STUCK_RECOVER_SECONDS = 8;
const RECOVER_SECONDS = 1.6;
const RECOVER_WAIT_SECONDS = 4;
const RECOVER_TRIES = 3;
const SPAWN_MIN_DISTANCE = 60;
const SPAWN_MAX_DISTANCE = 170;
const SPAWN_VIEW_RANGE = 12;
const RECYCLE_DISTANCE = 260;
const RECYCLE_DISTANCE_NO_CAMERA = 250;
const RECYCLE_VIEW_DISTANCE = 110;
const RECYCLE_VIEW_RANGE = 10;

/** The car rule is exactly the lamp rule; amber and red both stop. */
function signalGreen(axis, elapsed) {
  return signalState(axis, elapsed) === 'green';
}

function wrapAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** A camera-frustum sphere test used by the spawn and recycle rules. */
export function makeView(camera) {
  if (!camera) return null;
  camera.updateMatrixWorld();
  const matrix = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const frustum = new THREE.Frustum().setFromProjectionMatrix(matrix);
  const sphere = new THREE.Sphere(new THREE.Vector3(), 1);
  return {
    contains(x, y, z, radius = 0) {
      sphere.center.set(x, y, z);
      sphere.radius = radius;
      return frustum.intersectsSphere(sphere);
    },
  };
}

/**
 * True when a car may be recycled: far beyond the street grid, or past the
 * view distance and outside the camera frustum. Without a camera it falls
 * back to a farther distance-only rule.
 */
export function canRecycle(traffic, car, view) {
  const player = traffic.player;
  if (!player) return false;
  const distance = Math.hypot(car.position.x - player.position.x, car.position.z - player.position.z);
  if (distance > RECYCLE_DISTANCE) return true;
  if (!view) return distance > RECYCLE_DISTANCE_NO_CAMERA;
  if (distance <= RECYCLE_VIEW_DISTANCE) return false;
  return !view.contains(car.position.x, car.position.y + 0.8, car.position.z, RECYCLE_VIEW_RANGE);
}

/** True when a new ambient car may appear at this point. */
export function canSpawnAt(traffic, view, x, z, minDistance = SPAWN_MIN_DISTANCE, maxDistance = SPAWN_MAX_DISTANCE) {
  const player = traffic.player;
  if (!player) return false;
  const distance = Math.hypot(x - player.position.x, z - player.position.z);
  if (distance < minDistance || distance > maxDistance) return false;
  if (!view) return true;
  return !view.contains(x, 0.8, z, SPAWN_VIEW_RANGE);
}

/** True when the stored camera can currently see the point. */
export function inView(traffic, x, z, radius = 0) {
  const view = makeView(traffic.camera ?? null);
  return view ? view.contains(x, 0.8, z, radius) : false;
}

export function spawnLaneCar(traffic, type, axis, direction, line, along, cruise = 11, options = {}) {
  const offset = options.laneOffset ?? LANE_OUTER;
  const point = lanePosition(axis, line, direction, offset, along);
  const car = traffic.vehicles.spawn(type, {
    x: point.x,
    z: point.z,
    yaw: laneYaw(axis, direction),
    color: options.color ?? pickVehicleColor(traffic.rng, type),
    driver: 'ai',
    speed: cruise * 0.72,
  });
  car.ai = {
    axis,
    direction,
    line,
    offset,
    cruise,
    speedBias: traffic.rng.range(0.9, 1.08),
    mode: 'drive',
    blockedTime: 0,
    stuckTime: 0,
    leaderStoppedTime: 0,
    laneChange: null,
    turn: null,
    recover: null,
    recoverTries: 0,
    station: null,
    stationCooldown: 0,
    maneuver: null,
    maneuverFor: null,
  };
  car.controls.brake = 0;
  car.fuel = options.fuel ?? 1;
  traffic.cars.push(car);
  return car;
}

export function spawnAmbientCar(traffic, player, minDistance = SPAWN_MIN_DISTANCE, maxDistance = SPAWN_MAX_DISTANCE, view = null) {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    // A car on axis 'x' drives along a z road line, and a car on axis 'z'
    // drives along an x road line. Picking the other list put cars on the
    // beach at x = -189 and -243, where they queued at phantom signals.
    const axis = traffic.rng.chance(0.5) ? 'x' : 'z';
    const line = traffic.rng.pick(roadLines(axis));
    const direction = traffic.rng.sign();
    let offset = traffic.rng.chance(0.5) ? LANE_INNER : LANE_OUTER;
    // The outer lane on an edge road overhangs the world bounds; use the
    // inner lane there rather than spawning a car that can never move.
    if (!laneOnMap(axis, line, direction, offset)) offset = adjacentOffset(offset);
    const along = axis === 'x'
      ? traffic.rng.range(WORLD.cityMinX + 18, WORLD.cityMaxX - 18)
      : traffic.rng.range(WORLD.cityMinZ + 18, WORLD.cityMaxZ - 18);
    const point = lanePosition(axis, line, direction, offset, along);
    if (!canSpawnAt(traffic, view, point.x, point.z, minDistance, maxDistance)) continue;
    let clear = true;
    for (const car of traffic.vehicles.list) {
      if (car === player.driving) continue;
      if (Math.hypot(car.position.x - point.x, car.position.z - point.z) < 12) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    const type = traffic.rng.pick(TRAFFIC_MIX);
    const car = traffic.spawnLaneCar(type, axis, direction, line, along, traffic.rng.range(10.5, 15), { laneOffset: offset });
    car.fuel = traffic.rng.chance(0.22) ? traffic.rng.range(0.1, 0.34) : 1;
    return car;
  }
  return null;
}

export function removeCar(traffic, car) {
  const index = traffic.cars.indexOf(car);
  if (index !== -1) traffic.cars.splice(index, 1);
  traffic.vehicles.remove(car);
  traffic.gasStation?.releaseCar(car);
}

/**
 * Pull the AI driver out at the driver door and send them running for six
 * seconds. Returns the new pedestrian, or null when the crowd has no slot
 * or the door is blocked (the caller then skips the toast).
 */
export function ejectDriver(traffic, car) {
  if (!car || car.removed) return null;
  const cos = Math.cos(car.yaw);
  const sin = Math.sin(car.yaw);
  // Driver's door: car-local left, just outside the bodywork, toward the
  // front of the cabin.
  const candidates = [
    [-(car.halfWidth + 0.65), 0.35],
    [car.halfWidth + 0.65, 0.35],
    [-(car.halfWidth + 0.65), -0.6],
  ];
  let spot = null;
  for (const [side, forward] of candidates) {
    const x = car.position.x + cos * side + sin * forward;
    const z = car.position.z - sin * side + cos * forward;
    if (traffic.world.collides(x, z, 0.36)) continue;
    if (traffic.vehicles.blocksPoint(x, z, 0.36, car)) continue;
    spot = { x, z };
    break;
  }
  if (!spot) return null;
  const ped = traffic.spawnPed({
    x: spot.x,
    z: spot.z,
    yaw: Math.atan2(car.position.x - spot.x, car.position.z - spot.z),
    mode: 'idle',
    armed: false,
  });
  if (!ped) return null;
  // No block route to resume: this is a one-way run away from the car.
  ped.blockX = 0;
  ped.blockZ = 0;
  ped.cornerIndex = 0;
  ped.crossingAxis = null;
  ped.nextBlockX = 0;
  ped.nextBlockZ = 0;
  ped.fleeResumeTarget = null;
  ped.pause = 0;
  ped.motion = 1;
  ped.fleeTimer = PANIC_SECONDS;
  ped.fleeFromX = car.position.x;
  ped.fleeFromZ = car.position.z;
  const dx = spot.x - car.position.x;
  const dz = spot.z - car.position.z;
  const length = Math.hypot(dx, dz) || 1;
  ped.target = { x: spot.x + (dx / length) * 12, z: spot.z + (dz / length) * 12 };
  ped.y = traffic.world.groundHeightAt(spot.x, spot.z);
  return ped;
}

// ---------------------------------------------------------------- lane helpers

function laneLongitudinal(vehicle, ai) {
  return ai.axis === 'x' ? vehicle.position.x : vehicle.position.z;
}

/** Perpendicular distance from a vehicle to the centreline of a lane. */
function laneLateralDistance(vehicle, ai, offset) {
  if (ai.axis === 'x') return Math.abs(vehicle.position.z - (ai.line + ai.direction * offset));
  return Math.abs(vehicle.position.x - (ai.line - ai.direction * offset));
}

/** True when a vehicle sits in the target lane within `range` along the road. */
function targetLaneOccupied(traffic, car, ai, offset, range) {
  const along = laneLongitudinal(car, ai);
  for (const other of traffic.vehicles.list) {
    if (other === car || other.removed) continue;
    if (laneLateralDistance(other, ai, offset) > 2.2) continue;
    if (Math.abs(laneLongitudinal(other, ai) - along) < range) return true;
  }
  return false;
}

/** True when an oncoming vehicle is inside or within 25 m of the intersection. */
function oncomingNear(traffic, car, ai, cross) {
  const roadYaw = laneYaw(ai.axis, ai.direction);
  const ix = ai.axis === 'x' ? cross : ai.line;
  const iz = ai.axis === 'x' ? ai.line : cross;
  for (const other of traffic.vehicles.list) {
    if (other === car || other.removed) continue;
    if (!other.driver && !other.ai) continue;
    const headingDot = Math.sin(other.yaw) * Math.sin(roadYaw) + Math.cos(other.yaw) * Math.cos(roadYaw);
    if (headingDot > -0.35) continue;
    if (Math.hypot(other.position.x - ix, other.position.z - iz) > 25) continue;
    const perp = ai.axis === 'x' ? Math.abs(other.position.z - ai.line) : Math.abs(other.position.x - ai.line);
    if (perp > 7) continue;
    // Ignore a car that already crossed the box and is driving away.
    const rel = ((ai.axis === 'x' ? other.position.x : other.position.z) - cross) * ai.direction;
    if (rel < -9) continue;
    return true;
  }
  return false;
}

/** Apply the throttle/brake profile that tracks a desired speed. */
function applyDriveControls(car, desired) {
  const speed = car.speed;
  if (speed < desired - 0.35) {
    car.controls.throttle = clamp((desired - speed) * 0.3, 0.12, 1);
    car.controls.brake = 0;
  } else if (speed > desired + 0.5) {
    car.controls.throttle = 0;
    car.controls.brake = clamp((speed - desired) * 0.32, 0.15, 1);
  } else {
    car.controls.throttle = 0;
    car.controls.brake = desired < 0.4 ? 0.35 : 0;
  }
  car.controls.handbrake = false;
}

/** The speed cap from a crossing pedestrian in the forward cone, or -1. */
function crosserLimit(traffic, car, forwardX, forwardZ, sideX, sideZ) {
  let limit = Infinity;
  for (const ped of traffic.peds) {
    if (!ped.active || ped.mode !== 'cross') continue;
    const dx = ped.x - car.position.x;
    const dz = ped.z - car.position.z;
    if (dx * dx + dz * dz > 400) continue;
    const ahead = dx * forwardX + dz * forwardZ;
    const lateral = dx * sideX + dz * sideZ;
    if (ahead <= 0 || ahead >= 20 || Math.abs(lateral) >= 7.2) continue;
    if (ahead < 12) return 0;
    limit = Math.min(limit, (ahead - 6) * 0.42);
  }
  return limit;
}

// ---------------------------------------------------------------- state changes

function startRecover(traffic, car, ai) {
  ai.mode = 'recover';
  ai.recover = { timer: RECOVER_SECONDS, waiting: false };
  ai.recoverTries = (ai.recoverTries ?? 0) + 1;
  ai.laneChange = null;
  ai.turn = null;
  ai.maneuver = null;
  ai.maneuverFor = null;
  car.controls.throttle = 0;
  car.controls.brake = 0;
  car.controls.steer = 0;
  car.controls.handbrake = false;
}

function startTurn(car, ai, maneuver, cross) {
  const fromLane = { axis: ai.axis, line: ai.line, direction: ai.direction, offset: ai.offset };
  const to = maneuver.target;
  ai.turn = {
    to: { axis: to.axis, line: to.line, direction: to.direction, offset: to.offset },
    path: buildTurnPolyline(fromLane, to, cross),
    index: 0,
  };
  ai.mode = 'turn';
  ai.laneChange = null;
  ai.leaderStoppedTime = 0;
  ai.blockedTime = 0;
  ai.stuckTime = 0;
}

/** Find the nearest clear lane point a stray car can join. */
function nearestLaneSpot(traffic, car) {
  const candidates = [];
  for (const axis of ['x', 'z']) {
    const minAlong = axis === 'x' ? WORLD.cityMinX : WORLD.cityMinZ;
    const maxAlong = axis === 'x' ? WORLD.cityMaxX : WORLD.cityMaxZ;
    const rawAlong = axis === 'x' ? car.position.x : car.position.z;
    const along = clamp(rawAlong, minAlong + 10, maxAlong - 10);
    for (const line of roadLines(axis)) {
      for (const direction of [-1, 1]) {
        for (const offset of [LANE_INNER, LANE_OUTER]) {
          if (!laneOnMap(axis, line, direction, offset)) continue;
          const point = lanePosition(axis, line, direction, offset, along);
          candidates.push({
            axis, line, direction, offset, x: point.x, z: point.z,
            distance: Math.hypot(point.x - car.position.x, point.z - car.position.z),
          });
        }
      }
    }
  }
  candidates.sort((a, b) => a.distance - b.distance);
  for (const spot of candidates) {
    if (traffic.world.collides(spot.x, spot.z, 1.0)) continue;
    if (traffic.vehicles.blocksPoint(spot.x, spot.z, 2.2, car)) continue;
    let pedNear = false;
    for (const ped of traffic.peds) {
      if (!ped.active) continue;
      if (Math.hypot(ped.x - spot.x, ped.z - spot.z) < 2.4) {
        pedNear = true;
        break;
      }
    }
    if (pedNear) continue;
    return spot;
  }
  return null;
}

/**
 * A car off the grid or in a blocked zone never vanishes in view: recycle it
 * when it is out of sight, otherwise put it back on the nearest clear lane.
 */
function rehomeOrRecycle(traffic, car, view) {
  if (canRecycle(traffic, car, view)) {
    removeCar(traffic, car);
    return;
  }
  const ai = car.ai;
  const spot = nearestLaneSpot(traffic, car);
  if (!spot) {
    ai.mode = 'recover';
    if (!ai.recover?.waiting) ai.recover = { timer: RECOVER_WAIT_SECONDS, waiting: true };
    car.controls.throttle = 0;
    car.controls.brake = 1;
    car.controls.steer = 0;
    car.controls.handbrake = false;
    return;
  }
  traffic.gasStation?.releaseCar(car);
  car.setPose(spot.x, spot.z, laneYaw(spot.axis, spot.direction));
  ai.axis = spot.axis;
  ai.line = spot.line;
  ai.direction = spot.direction;
  ai.offset = spot.offset;
  ai.mode = 'drive';
  ai.turn = null;
  ai.laneChange = null;
  ai.recover = null;
  ai.recoverTries = 0;
  ai.maneuver = null;
  ai.maneuverFor = null;
  ai.blockedTime = 0;
  ai.stuckTime = 0;
  ai.leaderStoppedTime = 0;
  car.controls.throttle = 0;
  car.controls.brake = 0;
  car.controls.steer = 0;
  car.controls.handbrake = false;
}

// ---------------------------------------------------------------- state machine

/** Reverse out of a jam for a moment, then retry; retries never pop in view. */
function updateRecover(traffic, car, ai, dt, view) {
  if (canRecycle(traffic, car, view)) {
    removeCar(traffic, car);
    return;
  }
  const rec = ai.recover;
  if (!rec || rec.waiting) {
    // After three failed attempts the car waits in place. It still recycles
    // once the player has moved on, and tries the lane again after a pause.
    car.controls.throttle = 0;
    car.controls.brake = 1;
    car.controls.steer = 0;
    car.controls.handbrake = false;
    if (!rec) {
      ai.recover = { timer: RECOVER_WAIT_SECONDS, waiting: true };
      return;
    }
    rec.timer -= dt;
    if (rec.timer <= 0) {
      ai.recover = null;
      ai.recoverTries = 0;
      ai.mode = 'drive';
    }
    return;
  }
  car.controls.throttle = -0.35;
  car.controls.brake = 0;
  car.controls.steer = 0;
  car.controls.handbrake = false;
  rec.timer -= dt;
  if (rec.timer > 0) return;
  ai.blockedTime = 0;
  ai.stuckTime = 0;
  ai.leaderStoppedTime = 0;
  ai.recover = null;
  if (ai.recoverTries >= RECOVER_TRIES) {
    ai.recover = { timer: RECOVER_WAIT_SECONDS, waiting: true };
    return;
  }
  ai.mode = 'drive';
}

/** Follow the turn polyline with pure pursuit until it meets the new lane. */
function updateTurn(traffic, car, ai, dt, player, view) {
  const turn = ai.turn;
  if (!turn || !turn.path || turn.path.length === 0) {
    ai.mode = 'drive';
    ai.turn = null;
    return;
  }
  const path = turn.path;
  const lastIndex = path.length - 1;
  const last = path[lastIndex];
  const to = turn.to;
  const toYaw = laneYaw(to.axis, to.direction);
  const remaining = Math.hypot(last.x - car.position.x, last.z - car.position.z);
  const past = (car.position.x - last.x) * Math.sin(toYaw) + (car.position.z - last.z) * Math.cos(toYaw);
  if (remaining < 1.1 || past > 0.6) {
    car.setPose(last.x, last.z, toYaw);
    ai.axis = to.axis;
    ai.line = to.line;
    ai.direction = to.direction;
    ai.offset = to.offset;
    ai.mode = 'drive';
    ai.turn = null;
    ai.laneChange = null;
    ai.maneuver = null;
    ai.maneuverFor = null;
    ai.blockedTime = 0;
    ai.stuckTime = 0;
    ai.leaderStoppedTime = 0;
    car.controls.throttle = 0;
    car.controls.brake = 0;
    car.controls.steer = 0;
    return;
  }

  let closest = turn.index ?? 0;
  let bestDistance = Math.hypot(path[closest].x - car.position.x, path[closest].z - car.position.z);
  while (closest < lastIndex) {
    const nextDistance = Math.hypot(path[closest + 1].x - car.position.x, path[closest + 1].z - car.position.z);
    if (nextDistance > bestDistance) break;
    closest += 1;
    bestDistance = nextDistance;
  }
  turn.index = closest;
  const lookPoints = Math.max(1, Math.round(TURN_LOOKAHEAD / TURN_SAMPLE));
  const target = path[Math.min(lastIndex, closest + lookPoints)];
  const headingError = wrapAngle(Math.atan2(target.x - car.position.x, target.z - car.position.z) - car.yaw);
  car.controls.steer = clamp(headingError * 3, -0.95, 0.95);

  let desired = remaining < 4 ? TURN_END_SLOW : TURN_SLOW;
  const forwardX = Math.sin(car.yaw);
  const forwardZ = Math.cos(car.yaw);
  const sideX = Math.cos(car.yaw);
  const sideZ = -Math.sin(car.yaw);
  let held = false;
  if (!player.driving) {
    const dx = player.position.x - car.position.x;
    const dz = player.position.z - car.position.z;
    const ahead = dx * forwardX + dz * forwardZ;
    const lateral = dx * sideX + dz * sideZ;
    if (ahead > 0 && ahead < 12 && Math.abs(lateral) < 2.6) {
      if (ahead < 8) {
        desired = 0;
        held = true;
      } else {
        desired = Math.min(desired, (ahead - 4) * 0.6);
      }
    }
  }
  const crosser = crosserLimit(traffic, car, forwardX, forwardZ, sideX, sideZ);
  if (crosser >= 0) {
    desired = Math.min(desired, crosser);
    if (crosser === 0) held = true;
  }
  applyDriveControls(car, desired);

  const stationary = Math.abs(car.speed) < 0.4;
  if (stationary && !held) ai.stuckTime += dt;
  else ai.stuckTime = 0;
  if (ai.stuckTime > STUCK_RECOVER_SECONDS) {
    if (canRecycle(traffic, car, view)) {
      removeCar(traffic, car);
      return;
    }
    startRecover(traffic, car, ai);
  }
}

/** Follow the lane, queue at signals, overtake a stopped leader, take turns. */
function updateDrive(traffic, car, ai, dt, elapsed, player, view) {
  // A car that once failed a recovery is recycled as soon as it is out of view.
  if (ai.recoverTries > 0 && canRecycle(traffic, car, view)) {
    removeCar(traffic, car);
    return;
  }
  if (ai.blockedTime > BLOCKED_RECOVER_SECONDS || ai.stuckTime > STUCK_RECOVER_SECONDS) {
    if (canRecycle(traffic, car, view)) {
      removeCar(traffic, car);
      return;
    }
    startRecover(traffic, car, ai);
    return;
  }

  // Blend the lane offset across an active lane change.
  if (ai.laneChange) {
    const lc = ai.laneChange;
    if (targetLaneOccupied(traffic, car, ai, lc.to, 8)) {
      // A vehicle moved into the target lane: cancel and stay in the lane.
      ai.offset = lc.from;
      ai.laneChange = null;
      ai.mode = 'drive';
      ai.leaderStoppedTime = 0;
      ai.maneuverFor = null;
    } else {
      lc.t += dt;
      const k = Math.min(1, lc.t / lc.duration);
      ai.offset = lc.from + (lc.to - lc.from) * k;
      if (k >= 1) {
        ai.offset = lc.to;
        ai.laneChange = null;
        ai.mode = 'drive';
        ai.leaderStoppedTime = 0;
        ai.maneuverFor = null;
      }
    }
  }

  const axis = ai.axis;
  const direction = ai.direction;
  const along = axis === 'x' ? car.position.x : car.position.z;
  const speed = car.speed;
  const forwardX = Math.sin(car.yaw);
  const forwardZ = Math.cos(car.yaw);
  const sideX = Math.cos(car.yaw);
  const sideZ = -Math.sin(car.yaw);

  let desired = ai.cruise * ai.speedBias;

  // Stop line for the next intersection, and the two-phase city signal.
  const cross = nextRoad(axis, ai.line, direction, along);
  const stopDistance = cross === null
    ? Infinity
    : (direction > 0 ? cross - STOP_LINE - along : along - (cross + STOP_LINE));
  const green = cross === null || signalGreen(axis, elapsed);
  const heldBySignal = !green && stopDistance > -0.4 && stopDistance < 26;
  if (heldBySignal) desired = Math.min(desired, Math.max(0, (stopDistance - 0.7) * 0.55));

  // Roll the maneuver once per approach; a station-bound car keeps straight.
  // A car that starts past the stop line (a forecourt merge, a spawn inside
  // the block end) drives through and rolls for the next cross road instead.
  let maneuver = null;
  if (cross !== null) {
    const choiceOffset = ai.laneChange ? ai.laneChange.to : ai.offset;
    const key = `${cross}:${choiceOffset}`;
    if (stopDistance < 26 && stopDistance > 0.5 && ai.maneuverFor !== key) {
      const lane = { axis, line: ai.line, direction, offset: choiceOffset };
      const keepStraight = traffic.gasStation?.canDivertAhead?.(car, ai, cross) === true;
      ai.maneuver = keepStraight
        ? { kind: 'straight', target: lane }
        : chooseManeuver(traffic.rng, lane, along, cross);
      ai.maneuverFor = key;
    }
    if (ai.maneuverFor === key) maneuver = ai.maneuver;
  }
  const wantsTurn = cross !== null && maneuver !== null && maneuver.kind !== 'straight';
  if (wantsTurn) {
    // Slow into the corner so the turn path can be tracked cleanly.
    desired = Math.min(desired, TURN_SLOW + Math.max(0, stopDistance) * 0.24);
  }
  let heldByOncoming = false;
  if (wantsTurn && maneuver.kind === 'far' && stopDistance > -0.4 && oncomingNear(traffic, car, ai, cross)) {
    // A far (right) turn crosses oncoming traffic: wait at the line, even on green.
    desired = Math.min(desired, Math.max(0, (stopDistance - 0.7) * 0.55));
    heldByOncoming = true;
  }

  // Keep a safe gap to anything ahead in the lane. Membership is measured
  // against the lane line (not the body's momentary heading), so a car that
  // is still settling into a new lane already ignores the old lane's leader.
  let leader = null;
  let leaderGap = Infinity;
  const gapOffset = ai.laneChange ? ai.laneChange.to : ai.offset;
  for (const other of traffic.vehicles.list) {
    if (other === car || other.removed) continue;
    const ahead = (laneLongitudinal(other, ai) - along) * direction;
    if (ahead < -0.5 || ahead > 30) continue;
    if (laneLateralDistance(other, ai, gapOffset) > 2.2) continue;
    const otherSpeed = Math.max(0, other.speed);
    const gap = ahead - car.halfLength - other.halfLength;
    const follow = Math.max(0, gap - 3.4) * 0.55 + otherSpeed;
    if (gap < 6.5) desired = 0;
    else desired = Math.min(desired, follow);
    if (gap < leaderGap) {
      leaderGap = gap;
      leader = other;
    }
  }

  // Yield to the player on foot.
  let heldByPlayer = false;
  if (!player.driving) {
    const dx = player.position.x - car.position.x;
    const dz = player.position.z - car.position.z;
    const ahead = dx * forwardX + dz * forwardZ;
    const lateral = dx * sideX + dz * sideZ;
    if (ahead > 0 && ahead < 17 && Math.abs(lateral) < 2.6) {
      if (ahead < 10) {
        desired = 0;
        heldByPlayer = true;
      } else {
        desired = Math.min(desired, (ahead - 5) * 0.6);
      }
    }
  }

  // Yield to a crosser in the forward cone.
  const crosser = crosserLimit(traffic, car, forwardX, forwardZ, sideX, sideZ);
  const heldByCrosser = crosser === 0;
  desired = Math.min(desired, crosser);

  // Overtake a stopped leader by changing to the adjacent lane.
  const legalHold = heldBySignal || heldByPlayer || heldByCrosser || heldByOncoming;
  const stoppedLeader = leader !== null && Math.abs(leader.speed) < 1.0 && leaderGap < 12;
  if (stoppedLeader && !legalHold && !ai.laneChange) ai.leaderStoppedTime += dt;
  else ai.leaderStoppedTime = 0;
  const blockedByVehicle = leader !== null && leaderGap < 8 && Math.abs(speed) < 0.6
    && !legalHold && !ai.laneChange;
  if (blockedByVehicle) ai.blockedTime += dt;
  else ai.blockedTime = 0;
  if (!ai.laneChange && ai.leaderStoppedTime > LEADER_STOPPED_SECONDS) {
    const to = adjacentOffset(ai.offset);
    const nearCross = cross !== null && stopDistance < 18;
    if (laneOnMap(axis, ai.line, direction, to) && !nearCross
      && !targetLaneOccupied(traffic, car, ai, to, 8)) {
      ai.laneChange = { from: ai.offset, to, t: 0, duration: LANE_WIDTH / LANE_CHANGE_SPEED };
      ai.mode = 'lanechange';
      ai.leaderStoppedTime = 0;
      ai.blockedTime = 0;
      ai.maneuverFor = null;
    }
  }

  // Commit to a turn once the car reaches the stop line on green.
  if (wantsTurn && green && !heldByOncoming && !ai.laneChange
    && stopDistance <= 0.5 && stopDistance > -4) {
    startTurn(car, ai, maneuver, cross);
    return;
  }

  applyDriveControls(car, desired);

  // While changing lanes the lane line itself drifts sideways, so steer at a
  // shorter look-ahead with more lock to follow it into the new lane.
  const speedAbs = Math.abs(speed);
  const look = ai.laneChange
    ? Math.max(2.5, speedAbs * 0.6)
    : Math.max(LOOKAHEAD_MIN, speedAbs * LOOKAHEAD_FACTOR);
  const target = lanePosition(axis, ai.line, direction, ai.offset, along + direction * look);
  const headingError = wrapAngle(Math.atan2(target.x - car.position.x, target.z - car.position.z) - car.yaw);
  const steerGain = ai.laneChange ? 3 : 2.4;
  const steerLimit = ai.laneChange ? 0.85 : 0.35;
  car.controls.steer = clamp(headingError * steerGain, -steerLimit, steerLimit);

  // Stuck bookkeeping: only time spent stationary without a reason counts.
  const stationary = Math.abs(speed) < 0.4;
  const waitingForReason = legalHold || (leader !== null && leaderGap < 8) || Boolean(ai.laneChange);
  if (stationary && !waitingForReason) ai.stuckTime += dt;
  else ai.stuckTime = 0;
}

export function updateCars(traffic, dt, elapsed, player, camera = null) {
  const view = camera ? makeView(camera) : null;
  for (const car of [...traffic.cars]) {
    if (car.removed) continue;
    if (car.driver !== 'ai') {
      // A player who carjacks a car at a pump must free that pad at once:
      // its station AI is gone, so the state machine would never release it.
      traffic.gasStation?.releaseCar(car);
      continue;
    }
    const ai = car.ai;
    if (!ai) continue;
    if (traffic.gasStation?.owns(car)) {
      traffic.gasStation.updateCar(car, dt);
      continue;
    }
    const laneSet = roadLines(ai.axis);
    const along = ai.axis === 'x' ? car.position.x : car.position.z;
    const minAlong = ai.axis === 'x' ? WORLD.cityMinX : WORLD.cityMinZ;
    const maxAlong = ai.axis === 'x' ? WORLD.cityMaxX : WORLD.cityMaxZ;
    const offGrid = !laneSet.includes(ai.line) || along < minAlong - 1 || along > maxAlong + 1;
    const blockedZone = typeof traffic.world.vehicleBlocked === 'function'
      && traffic.world.vehicleBlocked(car.position.x, car.position.z, false);
    if (offGrid || blockedZone) {
      rehomeOrRecycle(traffic, car, view);
      continue;
    }
    if (traffic.gasStation?.maybeDivert(car, ai, dt)) {
      traffic.gasStation.updateCar(car, dt);
      continue;
    }
    if (ai.mode === 'turn') updateTurn(traffic, car, ai, dt, player, view);
    else if (ai.mode === 'recover') updateRecover(traffic, car, ai, dt, view);
    else updateDrive(traffic, car, ai, dt, elapsed, player, view);
  }

  traffic.spawnTimer -= dt;
  if (traffic.spawnTimer <= 0) {
    traffic.spawnTimer = 0.65;
    const activeAi = traffic.cars.filter((car) => car.driver === 'ai').length;
    if (activeAi < traffic.carTarget) spawnAmbientCar(traffic, player, SPAWN_MIN_DISTANCE, SPAWN_MAX_DISTANCE, view);
  }
}
