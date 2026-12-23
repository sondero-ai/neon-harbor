// Mall life. Shopper counts follow the city clock (quiet at night, busy at
// dusk), shoppers enter at one door, wander the shops and food court, ride the
// escalators up to the upper floor, occasionally take a chair for 20-60
// in-game minutes, and leave through the other door. Everything is driven by
// the existing crowd: each shopper is a normal traffic pedestrian with mode
// 'mall' and a route, so panic, death, loot and the crowd renderer all keep
// working without a second crowd system. Upper-floor routes follow a ring
// corridor around the atrium hole, because walking is 2D and the upper slab is
// sight-only: a straight leg between the bands would cross the void.

import * as THREE from '../vendor/three.module.js';
import { CLOCK_MINUTES_PER_SECOND } from './config.js';
import { periodAt } from './environment.js';
import { makeRng } from './random.js';
import { FLEE_SPEED } from './traffic-peds.js';

const damp = THREE.MathUtils.damp;

const SHOPPER_TARGET = { night: 4, dawn: 10, day: 20, dusk: 30 };
const WAYPOINTS = [
  { x: 44.5, z: 8 },
  { x: 50, z: 5.2 },
  { x: 52, z: 10.5 },
  { x: 57, z: 4.8 },
  { x: 58.5, z: 8 },
  { x: 59.5, z: 12 },
  { x: 64, z: 7 },
  { x: 46, z: 13 },
  { x: 47, z: 3.4 },
  { x: 64, z: 11.7 },
];
// Six spots on the upper slab, 1 m clear of the atrium railings and clear of
// the ground-floor props whose 2D colliders still apply one level up.
const UPPER_WAYPOINTS = [
  { x: 49, z: 3 },
  { x: 63, z: 3 },
  { x: 48, z: 12.5 },
  { x: 55, z: 12.5 },
  { x: 45, z: 9.5 },
  { x: 61, z: 6 },
];
const DOOR_INSIDE = [
  { x: 54, z: 14.4 },
  { x: 54, z: 1.6 },
];

// The upper slab is a ring around the atrium hole. Walking is 2D and the slab
// and its railings are sight-only, so a straight leg between the escalator
// landings and the upper picks would cut across the void. Every upper leg is
// therefore routed along this corridor tree, whose lines stay clear of the
// ground-floor props that the pedestrian collision still applies one level up:
// the back corridor runs west-east above the shops, the east and front
// corridors mirror it, and a short west spur reaches the west bench.
const ATRIUM = { minX: 46, maxX: 60, minZ: 4, maxZ: 11.5 };
const RING_NODES = [
  { x: 45.1, z: 13.2 }, // back corridor, west end
  { x: 62.5, z: 13.2 }, // back corridor, east end
  { x: 62.5, z: 2.6 }, // front corridor, east end
  { x: 45.1, z: 2.6 }, // front corridor, west end
  { x: 45.1, z: 9.5 }, // west spur, under the west bench
];
const RING_EDGES = [[0, 1], [1, 2], [2, 3], [0, 4]];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/** Snap an upper-floor point onto the walkable corridor tree. */
function ringAnchor(x, z) {
  if (z < ATRIUM.minZ) return { x: clamp(x, 45.1, 62.5), z: 2.6, edge: [2, 3] };
  if (x > ATRIUM.maxX) return { x: 62.5, z: clamp(z, 2.6, 13.2), edge: [1, 2] };
  if (x < ATRIUM.minX) return { x: 45.1, z: clamp(z, 9.5, 13.2), edge: [0, 4] };
  return { x: clamp(x, 45.1, 62.5), z: 13.2, edge: [0, 1] };
}

/** Shortest path along the corridor tree between two anchors. */
function corridorPath(from, to) {
  const start = ringAnchor(from.x, from.z);
  const goal = ringAnchor(to.x, to.z);
  const nodes = [...RING_NODES, { x: start.x, z: start.z }, { x: goal.x, z: goal.z }];
  const startIndex = RING_NODES.length;
  const goalIndex = startIndex + 1;
  const edges = [...RING_EDGES];
  for (const endpoint of start.edge) edges.push([startIndex, endpoint]);
  for (const endpoint of goal.edge) edges.push([goalIndex, endpoint]);
  const distance = nodes.map(() => Infinity);
  const previous = nodes.map(() => -1);
  const done = new Set();
  distance[startIndex] = 0;
  while (done.size < nodes.length) {
    let current = -1;
    for (let i = 0; i < nodes.length; i += 1) {
      if (done.has(i)) continue;
      if (current === -1 || distance[i] < distance[current]) current = i;
    }
    if (current === -1 || !Number.isFinite(distance[current])) break;
    done.add(current);
    for (const [a, b] of edges) {
      const next = a === current ? b : b === current ? a : -1;
      if (next === -1 || done.has(next)) continue;
      const weight = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
      if (distance[current] + weight < distance[next]) {
        distance[next] = distance[current] + weight;
        previous[next] = current;
      }
    }
  }
  const path = [];
  for (let index = goalIndex; index !== -1; index = previous[index]) path.push(nodes[index]);
  path.reverse();
  return { start, goal, points: path.map((node) => ({ x: node.x, z: node.z })) };
}

/** Corridor legs that take a shopper from one upper stop to the next. */
function upperLegs(from, to) {
  const { start, goal, points } = corridorPath(from, to);
  const legs = [];
  const push = (point) => {
    const last = legs[legs.length - 1];
    if (last && Math.hypot(last.x - point.x, last.z - point.z) < 0.05) return;
    legs.push(point);
  };
  if (Math.hypot(start.x - from.x, start.z - from.z) > 0.05) push({ x: start.x, z: start.z });
  for (const point of points.slice(1)) push(point);
  if (Math.hypot(to.x - goal.x, to.z - goal.z) > 0.05) push({ x: to.x, z: to.z });
  return legs;
}

export class MallLife {
  constructor(traffic, mall, environment = null) {
    this.traffic = traffic;
    this.mall = mall;
    this.environment = environment;
    this.rng = makeRng(0x6d411);
    this.shoppers = [];
    this.target = 0;
    this.spawnTimer = 0;
    this.lastMinutes = null;
  }

  targetFor(minutes) {
    return SHOPPER_TARGET[periodAt(minutes)] ?? SHOPPER_TARGET.night;
  }

  get activeShoppers() {
    return this.shoppers.filter((ped) => ped.active && !ped.dead && ped.mode === 'mall');
  }

  reset() {
    for (const seat of this.mall?.seats ?? []) {
      if (seat.occupant && seat.occupant !== 'player') seat.occupant = null;
    }
    for (const ped of this.shoppers) {
      ped.active = false;
      ped.sitting = false;
      ped.seat = null;
      ped.mallLevel = 0;
      ped.floorY = null;
      ped.riding = null;
      ped.fleeDown = false;
      ped.fleePath = null;
      ped.fleePathIndex = 0;
    }
    this.shoppers = [];
    this.target = 0;
    this.spawnTimer = 0;
    this.lastMinutes = null;
  }

  freeSeatNear(x, z, reach = 16, level = 0) {
    let best = null;
    let bestDistance = reach;
    for (const seat of this.mall?.seats ?? []) {
      if (seat.occupant) continue;
      if ((seat.level ?? 0) !== level) continue;
      const distance = Math.hypot(seat.x - x, seat.z - z);
      if (distance < bestDistance) {
        best = seat;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Put a shopper on the level the given floor height belongs to. */
  setLevel(ped, level) {
    ped.mallLevel = level === 1 ? 1 : 0;
    ped.floorY = ped.mallLevel === 1 ? 4.5 : 0.16;
  }

  seatPed(ped, seat, minutes = null) {
    if (!seat || seat.occupant) return false;
    ped.sitting = true;
    ped.seat = seat;
    seat.occupant = ped;
    ped.x = seat.x;
    ped.z = seat.z;
    this.setLevel(ped, seat.level ?? 0);
    ped.y = seat.y ?? this.traffic.world.groundHeightAt(seat.x, seat.z);
    ped.yaw = seat.yaw;
    ped.motion = 0;
    ped.sitTimer = minutes ?? this.rng.range(20, 60);
    return true;
  }

  standPed(ped) {
    this.traffic.releasePedSeat(ped);
    this.traffic.stepOffSeat(ped);
    const waypoint = ped.route && ped.routeIndex < ped.route.length ? ped.route[ped.routeIndex] : null;
    if (waypoint && waypoint.type !== 'escalator') {
      this.setLevel(ped, waypoint.level ?? 0);
      ped.target = { ...waypoint };
    } else {
      ped.target = ped.target ?? { x: ped.x, z: ped.z };
    }
    ped.pause = this.rng.range(0.2, 0.8);
  }

  /**
   * Panic on the upper floor: run the ring corridor to the down escalator and
   * ride it down, instead of fleeing in a straight line across the atrium
   * void (the slab is sight-only and the corridor legs are the only clear
   * walk). Returns true while it is steering the shopper; the caller ticks the
   * panic timer. Once the shopper is on the ground floor with the ride done it
   * returns false and the normal ground flee (or the trimmed route) takes over.
   */
  fleeUpstairs(ped, dt) {
    const down = this.mall?.escalators?.find((run) => run.id === 'down');
    if (!down) {
      ped.fleeDown = false;
      return false;
    }
    if (ped.riding) {
      if (ped.fleeDown !== true || ped.riding.run !== down) return false;
      const run = ped.riding.run;
      ped.riding.t = Math.min(1, ped.riding.t + (dt * 1.6) / run.length);
      const t = ped.riding.t;
      ped.x = run.entry.x + (run.exit.x - run.entry.x) * t;
      ped.z = run.entry.z + (run.exit.z - run.entry.z) * t;
      ped.y = run.entry.y + (run.exit.y - run.entry.y) * t;
      ped.yaw = run.yaw;
      ped.motion = 0;
      if (t >= 1) {
        ped.riding = null;
        ped.fleeDown = false;
        ped.fleePath = null;
        this.setLevel(ped, 0);
        ped.x = run.exit.x;
        ped.z = run.exit.z;
        ped.y = ped.floorY;
        this.resumeAfterFleeDown(ped);
      }
      return true;
    }
    if (ped.fleeDown !== true) {
      if (ped.fleeTimer <= 0 || ped.mallLevel !== 1) return false;
      if (ped.sitting || ped.seat) this.traffic.releasePedSeat(ped);
    }
    if (ped.mallLevel !== 1) {
      ped.fleeDown = false;
      return false;
    }
    ped.fleeDown = true;
    if (Math.hypot(down.entry.x - ped.x, down.entry.z - ped.z) <= 0.6) {
      ped.riding = { run: down, t: 0 };
      ped.fleePath = null;
      ped.fleePathIndex = 0;
      return true;
    }
    if (!ped.fleePath || ped.fleePathIndex >= ped.fleePath.length) {
      ped.fleePath = upperLegs({ x: ped.x, z: ped.z }, { x: down.entry.x, z: down.entry.z });
      ped.fleePathIndex = 0;
      ped.pause = 0;
    }
    let point = ped.fleePath[ped.fleePathIndex];
    while (point && Math.hypot(point.x - ped.x, point.z - ped.z) < 0.1) {
      ped.fleePathIndex += 1;
      point = ped.fleePath[ped.fleePathIndex];
    }
    if (point) {
      ped.target = point;
      const moving = this.traffic.walkToward(ped, Math.max(1.1, ped.speed * FLEE_SPEED), dt);
      if (moving) {
        ped.motion = damp(ped.motion, 1, 8, dt);
        ped.phase += dt * 7;
      } else {
        // The leg point is reached (or the leg is blocked): take the next one.
        ped.fleePathIndex += 1;
      }
    } else {
      ped.fleePath = null;
    }
    ped.y = damp(ped.y, Number.isFinite(ped.floorY) ? ped.floorY : 4.5, 15, dt);
    return true;
  }

  /** Trim a shopper's route to its next ground-floor leg after a flee ride. */
  resumeAfterFleeDown(ped) {
    const route = ped.route ?? [];
    let index = ped.routeIndex ?? 0;
    while (index < route.length - 1
      && !(route[index].type === 'escalator' && route[index].id === 'down')) {
      index += 1;
    }
    if (index < route.length && route[index].type === 'escalator' && route[index].id === 'down') index += 1;
    while (index < route.length && (route[index].type !== 'walk' || (route[index].level ?? 0) !== 0)) index += 1;
    const next = route[index];
    const resume = next && next.type === 'walk' ? { x: next.x, z: next.z } : null;
    ped.routeIndex = resume ? index : route.length;
    if (resume) {
      this.setLevel(ped, 0);
      ped.target = { x: resume.x, z: resume.z };
    } else {
      ped.target = { x: ped.x, z: ped.z };
    }
    // A panic timer that is still running keeps steering a ground flee; it
    // restores this route leg when it ends (null resumes on the next tick).
    ped.fleeResumeTarget = ped.fleeTimer > 0 && resume ? { x: resume.x, z: resume.z } : null;
  }

  /** Pick up to `count` distinct entries from a pool. */
  pickN(pool, count) {
    const copy = [...pool];
    const picks = [];
    for (let i = 0; i < count && copy.length > 0; i += 1) {
      const index = Math.floor(this.rng() * copy.length) % copy.length;
      picks.push(copy.splice(index, 1)[0]);
    }
    return picks;
  }

  makeRoute(toDoor) {
    const up = this.mall?.escalators?.find((run) => run.id === 'up');
    const down = this.mall?.escalators?.find((run) => run.id === 'down');
    const route = [];
    const groundPicks = this.pickN(WAYPOINTS, 2);
    route.push(...groundPicks.map((p) => ({ type: 'walk', ...p, level: 0 })));
    if (up && down && this.rng.chance(0.4)) {
      route.push({ type: 'walk', x: up.entry.x, z: up.entry.z, level: 0 });
      route.push({ type: 'escalator', id: 'up', entry: up.entry, exit: up.exit, level: 1 });
      const stops = [up.exit, ...this.pickN(UPPER_WAYPOINTS, 2), down.entry];
      for (let i = 1; i < stops.length; i += 1) {
        for (const point of upperLegs(stops[i - 1], stops[i])) {
          route.push({ type: 'walk', x: point.x, z: point.z, level: 1 });
        }
      }
      route.push({ type: 'escalator', id: 'down', entry: down.entry, exit: down.exit, level: 0 });
    }
    route.push(...this.pickN(WAYPOINTS, 1).map((p) => ({ type: 'walk', ...p, level: 0 })));
    route.push({ type: 'walk', ...DOOR_INSIDE[toDoor], level: 0 });
    return route;
  }

  spawnShopper(fromDoor = null) {
    const entry = fromDoor === null ? (this.rng.chance(0.5) ? 0 : 1) : fromDoor;
    const door = DOOR_INSIDE[entry];
    const route = this.makeRoute(entry === 0 ? 1 : 0);
    const ped = this.traffic.spawnPed({
      x: door.x,
      z: door.z,
      yaw: entry === 0 ? Math.PI : 0,
      mode: 'mall',
      anchor: { x: door.x, z: door.z },
      phase: this.rng.range(0, Math.PI * 2),
      armed: false,
      bag: this.rng.chance(0.45),
    });
    if (!ped) return null;
    ped.speed = this.rng.range(0.95, 1.35);
    ped.route = route;
    ped.routeIndex = 0;
    ped.target = { ...route[0] };
    ped.pause = 0;
    ped.mallShopper = true;
    this.shoppers.push(ped);
    return ped;
  }

  /**
   * Seat a share of the crowd that settle() just spawned straight away after a
   * clock seek or a load. Only those fresh shoppers are candidates, so a
   * shopper staged by hand keeps walking its own route.
   */
  seedSeated(candidates = this.activeShoppers) {
    const seated = this.activeShoppers.filter((ped) => ped.sitting).length;
    const want = Math.min(8, Math.floor(this.target / 4));
    let assigned = seated;
    for (const ped of candidates) {
      if (assigned >= want) break;
      if (!ped.active || ped.sitting) continue;
      const seat = this.freeSeatNear(ped.x, ped.z, 40, ped.mallLevel);
      if (!seat) continue;
      if (ped.routeIndex >= ped.route.length - 1) {
        ped.routeIndex = 1;
        ped.target = { ...ped.route[1] };
      }
      if (this.seatPed(ped, seat)) assigned += 1;
    }
  }

  settle(target) {
    this.target = target;
    let active = this.activeShoppers;
    const fresh = [];
    while (active.length < target) {
      const ped = this.spawnShopper();
      if (!ped) break;
      fresh.push(ped);
      active = this.activeShoppers;
    }
    while (active.length > target) {
      const candidate = [...active].reverse().find((ped) => !ped.sitting) ?? active[active.length - 1];
      this.traffic.despawnPed(candidate);
      active = this.activeShoppers;
    }
    this.seedSeated(fresh);
  }

  update(dt, clockMinutes) {
    const target = this.targetFor(clockMinutes);
    this.target = target;
    const delta = this.lastMinutes === null ? Infinity : Math.abs(clockMinutes - this.lastMinutes);
    const seek = delta > 90 || clockMinutes < this.lastMinutes - 1;
    this.lastMinutes = clockMinutes;
    if (seek) {
      this.settle(target);
      return;
    }
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    this.spawnTimer = 0.45;
    const active = this.activeShoppers;
    if (active.length < target) {
      this.spawnShopper();
    } else if (active.length > target) {
      const candidate = [...active].reverse().find((ped) => !ped.sitting) ?? active[active.length - 1];
      this.traffic.despawnPed(candidate);
    }
  }

  /** Drive one mall pedestrian; returns true while it is walking. */
  updatePed(ped, dt) {
    if (!ped.active || ped.dead) {
      this.traffic.releasePedSeat(ped);
      return false;
    }
    if (ped.riding) {
      const run = ped.riding.run;
      ped.riding.t = Math.min(1, ped.riding.t + (dt * 1.6) / run.length);
      const t = ped.riding.t;
      ped.x = run.entry.x + (run.exit.x - run.entry.x) * t;
      ped.z = run.entry.z + (run.exit.z - run.entry.z) * t;
      ped.y = run.entry.y + (run.exit.y - run.entry.y) * t;
      ped.yaw = run.yaw;
      ped.motion = 0;
      if (t >= 1) {
        ped.riding = null;
        this.setLevel(ped, run.exit.y > run.entry.y ? 1 : 0);
        ped.x = run.exit.x;
        ped.z = run.exit.z;
        ped.y = ped.floorY;
        ped.routeIndex += 1;
        const next = ped.route[ped.routeIndex];
        if (next && next.type !== 'escalator') {
          this.setLevel(ped, next.level ?? ped.mallLevel);
          ped.target = { ...next };
        }
      }
      return false;
    }
    if (ped.sitting) {
      ped.sitTimer -= dt * CLOCK_MINUTES_PER_SECOND;
      if (ped.sitTimer <= 0) this.standPed(ped);
      return false;
    }
    if (!ped.route) {
      ped.target = { x: 54, z: 8 };
      return this.traffic.walkToward(ped, ped.speed, dt);
    }
    if (ped.routeIndex >= ped.route.length) {
      this.traffic.despawnPed(ped);
      return false;
    }
    const waypoint = ped.route[ped.routeIndex];
    if (waypoint.type === 'escalator') {
      const run = this.mall.escalators.find((entry) => entry.id === waypoint.id);
      const originLevel = run && run.entry.y > 1 ? 1 : 0;
      if (!run || ped.mallLevel !== originLevel) {
        // Unknown run, or a leg left over from an interrupted ride: skip it
        // instead of writing a target without x/z.
        ped.routeIndex += 1;
        if (ped.routeIndex >= ped.route.length) {
          this.traffic.despawnPed(ped);
          return false;
        }
        const next = ped.route[ped.routeIndex];
        if (next.type !== 'escalator') {
          this.setLevel(ped, next.level ?? 0);
          ped.target = { ...next };
        }
        return false;
      }
      const distance = Math.hypot(ped.x - run.entry.x, ped.z - run.entry.z);
      if (distance > 0.6) {
        // Board only from the foot of the run: walk to the landing first, so
        // a route leg that starts on another band never teleports the rider.
        if (!ped.target || ped.target.x !== run.entry.x || ped.target.z !== run.entry.z) {
          ped.target = { x: run.entry.x, z: run.entry.z };
        }
        return this.traffic.walkToward(ped, ped.speed, dt);
      }
      ped.riding = { run, t: 0 };
      return false;
    }
    const moving = this.traffic.walkToward(ped, ped.speed, dt);
    if (moving) return true;

    // Reached a waypoint: a shopper may take a free chair on its own floor,
    // unless the waypoint is the exit door. The ground reach keeps seating by
    // the food court; the shorter upper reach seats only the bench it walked
    // past, so the walk back stays on the same band.
    if (ped.routeIndex < ped.route.length - 1 && this.rng.chance(0.55)) {
      const reach = ped.mallLevel === 1 ? 2 : 5;
      const seat = this.freeSeatNear(ped.x, ped.z, reach, ped.mallLevel);
      if (seat && this.seatPed(ped, seat)) return false;
    }
    ped.routeIndex += 1;
    if (ped.routeIndex >= ped.route.length) {
      this.traffic.despawnPed(ped);
      return false;
    }
    const next = ped.route[ped.routeIndex];
    if (next.type !== 'escalator') {
      this.setLevel(ped, next.level ?? 0);
      ped.target = { ...next };
      ped.pause = this.rng.range(0.2, 1.0);
    }
    return false;
  }
}
