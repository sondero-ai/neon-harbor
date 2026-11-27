// Mall life. Shopper counts follow the city clock (quiet at night, busy at
// dusk), shoppers enter at one door, wander the shops and food court, ride the
// escalators up to the upper floor, occasionally take a chair for 20-60
// in-game minutes, and leave through the other door. Everything is driven by
// the existing crowd: each shopper is a normal traffic pedestrian with mode
// 'mall' and a route, so panic, death, loot and the crowd renderer all keep
// working without a second crowd system.

import { CLOCK_MINUTES_PER_SECOND } from './config.js';
import { periodAt } from './environment.js';
import { makeRng } from './random.js';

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
    const waypoint = ped.route && ped.routeIndex < ped.route.length ? ped.route[ped.routeIndex] : null;
    if (waypoint && waypoint.type !== 'escalator') {
      this.setLevel(ped, waypoint.level ?? 0);
      ped.target = { ...waypoint };
    } else {
      ped.target = ped.target ?? { x: ped.x, z: ped.z };
    }
    ped.pause = this.rng.range(0.2, 0.8);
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

  makeRoute(fromDoor, toDoor) {
    const up = this.mall?.escalators?.find((run) => run.id === 'up');
    const down = this.mall?.escalators?.find((run) => run.id === 'down');
    const route = [];
    const groundPicks = this.pickN(WAYPOINTS, 2);
    route.push(...groundPicks.map((p) => ({ type: 'walk', ...p, level: 0 })));
    if (up && down && this.rng.chance(0.4)) {
      route.push({ type: 'walk', x: up.entry.x, z: up.entry.z, level: 0 });
      route.push({ type: 'escalator', id: 'up', entry: up.entry, exit: up.exit, level: 1 });
      route.push(...this.pickN(UPPER_WAYPOINTS, 2).map((p) => ({ type: 'walk', ...p, level: 1 })));
      route.push({ type: 'escalator', id: 'down', entry: down.entry, exit: down.exit, level: 0 });
    }
    route.push(...this.pickN(WAYPOINTS, 1).map((p) => ({ type: 'walk', ...p, level: 0 })));
    route.push({ type: 'walk', ...DOOR_INSIDE[toDoor], level: 0 });
    return route;
  }

  spawnShopper(fromDoor = null) {
    const entry = fromDoor === null ? (this.rng.chance(0.5) ? 0 : 1) : fromDoor;
    const door = DOOR_INSIDE[entry];
    const route = this.makeRoute(entry, entry === 0 ? 1 : 0);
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
        ped.mallLevel = run.exit.y > run.entry.y ? 1 : 0;
        ped.floorY = ped.mallLevel === 1 ? 4.5 : 0.16;
        ped.x = run.exit.x;
        ped.z = run.exit.z;
        ped.y = ped.floorY;
        ped.routeIndex += 1;
        ped.target = ped.route[ped.routeIndex] ? { ...ped.route[ped.routeIndex] } : ped.target;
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
      if (run) {
        ped.riding = { run, t: 0 };
        return false;
      }
      ped.routeIndex += 1;
      if (ped.routeIndex >= ped.route.length) {
        this.traffic.despawnPed(ped);
        return false;
      }
      ped.target = { ...ped.route[ped.routeIndex] };
    }
    const moving = this.traffic.walkToward(ped, ped.speed, dt);
    if (moving) return true;

    // Reached a waypoint: a shopper near the food court or the upper benches
    // may take a chair on its current floor.
    if (ped.x > 55 && this.rng.chance(0.55)) {
      const seat = this.freeSeatNear(ped.x, ped.z, 12, ped.mallLevel);
      if (seat && this.seatPed(ped, seat)) return false;
    }
    ped.routeIndex += 1;
    if (ped.routeIndex >= ped.route.length) {
      this.traffic.despawnPed(ped);
      return false;
    }
    const next = ped.route[ped.routeIndex];
    if (next.type !== 'escalator') {
      ped.target = { ...next };
      ped.pause = this.rng.range(0.2, 1.0);
    }
    return false;
  }
}
