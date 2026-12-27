// Sidewalk social life: people who gather at Luna Plaza, wait outside the
// mall, smoke beside the kerb and sit on the new street benches. Each social
// pedestrian is a normal traffic pedestrian with mode 'social' and a spot, so
// panic, death, loot, seating and the instanced crowd keep working unchanged.
// The spots themselves live in social-spots.js; this module validates them
// against the built world, seats people, and refills groups near the player
// without ever exceeding the sidewalk budget.

import * as THREE from '../vendor/three.module.js';
import { CLOCK_MINUTES_PER_SECOND } from './config.js';
import { makeRng } from './random.js';
import { SOCIAL_SPOTS } from './social-spots.js';
import { walkLineClear } from './traffic-peds.js';

const TAU = Math.PI * 2;
const damp = THREE.MathUtils.damp;

const REFILL_SECONDS = 0.5;
const REFILL_MIN_DISTANCE = 30;
const REFILL_MAX_DISTANCE = 140;
const DESPAWN_DISTANCE = 190;
const CHAT_RADIUS = 0.55;
const ANCHOR_REACH = 0.6;
const WALK_SPEED = 0.7;

export class SocialLife {
  constructor(traffic, world) {
    this.traffic = traffic;
    this.world = world;
    this.rng = makeRng(0x50c1a1);
    this.timer = 0;
    this._spots = SOCIAL_SPOTS
      .map((spot) => ({ ...spot, occupants: [] }))
      .filter((spot) => this.spotValid(spot));
  }

  get spots() {
    return this._spots;
  }

  // ---------------------------------------------------------------- validation

  /** A bench spot is only usable while its bench survived the world build. */
  benchFor(spot) {
    if (!spot || spot.benchIndex === undefined) return null;
    if (!Array.isArray(this.world.streetBenches)) return null;
    return this.world.streetBenches.find((bench) => bench.index === spot.benchIndex) ?? null;
  }

  /** The anchor must be clear ground inside the block, and its bench must exist. */
  spotValid(spot) {
    if (this.world.collides(spot.x, spot.z, 0.45)) return false;
    if (!this.world.onBlock(spot.x, spot.z)) return false;
    if (spot.kind === 'bench' && !this.benchFor(spot)) return false;
    return true;
  }

  // ---------------------------------------------------------------- life cycle

  reset() {
    // traffic.reset() already hid every slot before reusing it, so never hide
    // a stale slot here: it may belong to a fresh beach or sidewalk walker.
    const live = new Set(this.traffic.peds);
    for (const spot of this._spots) {
      for (const ped of spot.occupants) {
        if (live.has(ped)) {
          this.traffic.despawnPed(ped);
        } else {
          ped.active = false;
          ped.sitting = false;
          ped.seat = null;
          ped.smoking = false;
        }
      }
      spot.occupants = [];
    }
    for (const seat of this.world.seats ?? []) {
      if (seat.occupant && seat.occupant !== 'player' && seat.occupant.mode === 'social') seat.occupant = null;
    }
  }

  /** Fill every free spot whose anchor is clear. Used by shots and tests. */
  settle() {
    for (const spot of this._spots) {
      if (spot.occupants.some((ped) => ped.active && !ped.dead)) continue;
      spot.occupants = [];
      if (!this.spotValid(spot)) continue;
      this.fillSpot(spot);
    }
  }

  fillSpot(spot) {
    const bench = spot.kind === 'bench' ? this.benchFor(spot) : null;
    const seats = bench ? bench.seats.filter((entry) => !entry.occupant) : [];
    const occupants = spot.occupants.filter((ped) => ped.active && !ped.dead);
    const missing = Math.max(0, spot.size - occupants.length);
    for (let i = 0; i < missing; i += 1) {
      const seat = seats[i];
      const place = seat ? { x: seat.x, z: seat.z, yaw: spot.facing } : this.placement(spot, i);
      // Ring and row members stand away from the anchor, so each derived spot
      // gets its own collider check and is simply skipped when it does not fit.
      if (!seat && this.world.collides(place.x, place.z, 0.25)) continue;
      const ped = this.traffic.spawnPed({
        x: place.x,
        z: place.z,
        yaw: place.yaw,
        mode: 'social',
        anchor: { x: spot.x, z: spot.z },
        phase: this.rng.range(0, TAU),
        armed: false,
        smoking: spot.kind === 'smoke' && i === 0,
        social: { spot, role: spot.kind, wander: null },
      });
      if (!ped) break;
      ped.speed = this.rng.range(0.9, 1.25);
      if (ped.smoking) ped.smokeTimer = this.rng.range(0.4, 1.6);
      if (bench) {
        const seat = bench.seats.find((entry) => !entry.occupant);
        if (seat && this.seatAt(ped, seat)) this.traffic.crowd.write(ped);
      }
      occupants.push(ped);
    }
    spot.occupants = occupants;
  }

  /** Where occupant `index` stands: a ring for chat, a row for smoke, the anchor for a bench without a free seat. */
  placement(spot, index) {
    if (spot.kind === 'chat') {
      const angle = (index / Math.max(1, spot.size)) * TAU;
      const x = spot.x + Math.cos(angle) * CHAT_RADIUS;
      const z = spot.z + Math.sin(angle) * CHAT_RADIUS;
      return { x, z, yaw: Math.atan2(spot.x - x, spot.z - z) };
    }
    if (spot.kind === 'smoke') {
      const side = (index - (spot.size - 1) / 2) * CHAT_RADIUS;
      const x = spot.x + Math.cos(spot.facing) * side;
      const z = spot.z - Math.sin(spot.facing) * side;
      return { x, z, yaw: spot.facing };
    }
    return { x: spot.x, z: spot.z, yaw: spot.facing };
  }

  /** Sit a social pedestrian, mirroring MallLife.seatPed. */
  seatAt(ped, seat) {
    if (!seat || seat.occupant) return false;
    ped.sitting = true;
    ped.seat = seat;
    seat.occupant = ped;
    ped.x = seat.x;
    ped.z = seat.z;
    ped.y = seat.y;
    ped.yaw = seat.yaw;
    ped.motion = 0;
    ped.sitTimer = this.rng.range(20, 60);
    return true;
  }

  standPed(ped) {
    const spot = ped.social?.spot;
    this.traffic.releasePedSeat(ped);
    if (!spot) return;
    // Step clear of the bench first: the seat point is on the bench, inside
    // its collider, and walking from there is what wedged sitters in place.
    // The step is animated over a few frames instead of teleporting, so the
    // sitter does not pop sideways off the bench.
    const off = this.traffic.stepOffTarget(ped);
    if (off) {
      ped.social.stepping = { fromX: ped.x, fromZ: ped.z, x: off.x, z: off.z, time: 0 };
    } else {
      this.traffic.stepOffSeat(ped);
      ped.y = this.world.groundHeightAt(ped.x, ped.z);
    }
    // A sitter whose time is up leaves the spot for good, so the seat
    // rotates to a fresh pedestrian instead of the same one re-sitting.
    let exit = null;
    for (let attempt = 0; attempt < 16 && !exit; attempt += 1) {
      const angle = this.rng.range(0, TAU);
      const reach = this.rng.range(13, 20);
      const x = spot.x + Math.cos(angle) * reach;
      const z = spot.z + Math.sin(angle) * reach;
      if (this.world.collides(x, z, 0.4) || !this.world.onBlock(x, z)) continue;
      if (!walkLineClear(this.world, ped.x, ped.z, x, z)) continue;
      exit = { x, z };
    }
    ped.social.departing = {
      target: exit ?? { x: ped.x + Math.sin(ped.yaw) * 14, z: ped.z + Math.cos(ped.yaw) * 14 },
      stuck: 0,
      lastX: ped.x,
      lastZ: ped.z,
    };
    ped.social.wander = null;
    ped.target = { ...ped.social.departing.target };
    ped.pause = 0;
    ped.motion = 0;
    this.traffic.crowd.write(ped);
  }

  // ---------------------------------------------------------------- per frame

  /** Refill empty spots around the player, one group per tick, under the budget. */
  update(dt, player) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = REFILL_SECONDS;
    if (!player) return;
    const px = player.position.x;
    const pz = player.position.z;

    for (const spot of this._spots) {
      if (spot.occupants.length > 0 && !spot.occupants.some((ped) => ped.active && !ped.dead)) {
        spot.occupants = [];
      }
      for (const ped of spot.occupants) {
        if (!ped.active) continue;
        if (Math.hypot(ped.x - px, ped.z - pz) > DESPAWN_DISTANCE) this.traffic.despawnPed(ped);
      }
    }

    for (const spot of this._spots) {
      const alive = spot.occupants.filter((ped) => ped.active && !ped.dead).length;
      if (alive >= spot.size) continue;
      const distance = Math.hypot(spot.x - px, spot.z - pz);
      if (distance < REFILL_MIN_DISTANCE || distance > REFILL_MAX_DISTANCE) continue;
      if (!this.spotValid(spot)) continue;
      // Refuse a group that would overshoot the sidewalk budget instead of
      // checking only the head count before spawning the whole group.
      if (this.traffic.sidewalkCount() + (spot.size - alive) > this.traffic.sidewalkTarget) return;
      this.fillSpot(spot);
      return;
    }
  }

  /** Drive one social pedestrian; returns true only while it is walking. */
  updatePed(ped, dt) {
    const social = ped.social;
    if (!ped.active || ped.dead || !social) {
      if (ped.seat) this.traffic.releasePedSeat(ped);
      return false;
    }
    const spot = social.spot;

    if (ped.sitting) {
      ped.motion = 0;
      ped.sitTimer -= dt * CLOCK_MINUTES_PER_SECOND;
      if (ped.sitTimer <= 0) this.standPed(ped);
      return false;
    }

    // Stepping off the furniture: a short, collision-free slide from the
    // seat point onto clear ground before the walk-out starts.
    if (social.stepping) {
      const stepping = social.stepping;
      stepping.time += dt;
      const k = Math.min(1, stepping.time / 0.35);
      ped.x = stepping.fromX + (stepping.x - stepping.fromX) * k;
      ped.z = stepping.fromZ + (stepping.z - stepping.fromZ) * k;
      ped.y = this.world.groundHeightAt(ped.x, ped.z);
      ped.motion = damp(ped.motion, 0.5, 8, dt);
      if (k >= 1) {
        social.stepping = null;
        if (social.departing) {
          social.departing.lastX = ped.x;
          social.departing.lastZ = ped.z;
        }
      }
      this.traffic.crowd.write(ped);
      return true;
    }

    // Departing: walk out of the spot and despawn, freeing the seat for a
    // replacement. A watchdog guarantees no one stands stuck by the bench.
    if (social.departing) {
      const departing = social.departing;
      ped.target = departing.target;
      const moving = this.traffic.walkToward(ped, Math.max(0.8, ped.speed * WALK_SPEED), dt);
      const travelled = Math.hypot(ped.x - departing.lastX, ped.z - departing.lastZ);
      departing.lastX = ped.x;
      departing.lastZ = ped.z;
      departing.stuck = travelled / Math.max(dt, 1e-6) < 0.25 ? departing.stuck + dt : 0;
      const arrived = Math.hypot(departing.target.x - ped.x, departing.target.z - ped.z) < 0.8;
      if (arrived || departing.stuck > 3.5) {
        spot.occupants = spot.occupants.filter((entry) => entry !== ped);
        this.traffic.despawnPed(ped);
        return false;
      }
      ped.motion = damp(ped.motion, moving ? 1 : 0, moving ? 8 : 9, dt);
      return moving;
    }

    // A bench pedestrian that just stood up takes one wander step before it
    // walks back and sits down again.
    if (social.wander) {
      ped.target = social.wander;
      const moving = this.traffic.walkToward(ped, Math.max(0.6, ped.speed * WALK_SPEED), dt);
      if (moving) {
        ped.motion = damp(ped.motion, 1, 8, dt);
        return true;
      }
      ped.motion = damp(ped.motion, 0, 9, dt);
      social.wander = null;
      ped.pause = this.rng.range(1.5, 3.5);
      return false;
    }

    // Bench sitters walk to their own seat point before sitting, so seating
    // never snaps them sideways across the seat.
    if (social.role === 'bench') {
      const bench = this.benchFor(spot);
      const seat = bench ? bench.seats.find((entry) => !entry.occupant) : null;
      if (!seat) {
        ped.yaw = spot.facing;
        ped.motion = damp(ped.motion, 0, 9, dt);
        return false;
      }
      if (Math.hypot(seat.x - ped.x, seat.z - ped.z) > 0.2) {
        if (!ped.target || ped.target.x !== seat.x || ped.target.z !== seat.z) {
          ped.target = { x: seat.x, z: seat.z };
        }
        const moving = this.traffic.walkToward(ped, Math.max(0.6, ped.speed * WALK_SPEED), dt);
        ped.motion = damp(ped.motion, moving ? 1 : 0, moving ? 8 : 9, dt);
        return moving;
      }
      if (this.seatAt(ped, seat)) {
        this.traffic.crowd.write(ped);
        return false;
      }
      ped.motion = damp(ped.motion, 0, 9, dt);
      return false;
    }

    const dx = spot.x - ped.x;
    const dz = spot.z - ped.z;
    if (Math.hypot(dx, dz) > ANCHOR_REACH) {
      ped.target = { x: spot.x, z: spot.z };
      const moving = this.traffic.walkToward(ped, Math.max(0.6, ped.speed * WALK_SPEED), dt);
      ped.motion = damp(ped.motion, moving ? 1 : 0, moving ? 8 : 9, dt);
      return moving;
    }

    if (social.role === 'chat') {
      // Face the first other member of the group and bob a little.
      const other = spot.occupants.find((entry) => entry !== ped && entry.active && !entry.dead);
      if (other) {
        const yaw = Math.atan2(other.x - ped.x, other.z - ped.z);
        ped.yaw += Math.atan2(Math.sin(yaw - ped.yaw), Math.cos(yaw - ped.yaw)) * (1 - Math.exp(-6 * dt));
      }
      ped.phase += dt * 2.2;
      ped.motion = damp(ped.motion, 0.22, 6, dt);
      return false;
    }

    // Smoke: face outward and puff a small grey cloud every few seconds.
    ped.yaw = spot.facing;
    ped.phase += dt * 1.4;
    ped.motion = damp(ped.motion, 0, 6, dt);
    if (ped.smoking) {
      ped.smokeTimer = (ped.smokeTimer ?? this.rng.range(1, 3)) - dt;
      if (ped.smokeTimer <= 0) {
        ped.smokeTimer = this.rng.range(2, 4);
        this.traffic.player?.effects?.smokePuff(ped.x, ped.y + 1.25, ped.z, {
          scale: 0.35,
          life: 1.4,
          color: 0x9a9a9a,
          rise: 0.35,
          rng: this.rng,
        });
      }
    }
    return false;
  }
}
