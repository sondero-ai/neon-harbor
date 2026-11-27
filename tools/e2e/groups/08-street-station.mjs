// Phase 1 street and station checks: the two landmark-block blade signs are
// gone, and the Solano Fuel pads sit beside their islands with painted lanes.
export const groups = [
  {
    name: 'test 29: no blade sign hides a landmark sign',
    shot: 'street',
    body: function bladeSigns() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const scene = window.__neon?.scene;
      check('test 29: the scene is exposed', Boolean(scene));
      if (!scene) return results;
      const bladeAt = (x, z) => {
        let found = null;
        scene.traverse((object) => {
          if (!object.isMesh || object.geometry?.type !== 'PlaneGeometry') return;
          const width = object.geometry.parameters?.width;
          const height = object.geometry.parameters?.height;
          const p = object.position;
          if (width !== 2.7 || height !== 6.3) return;
          if (Math.abs(p.x - x) < 0.6 && Math.abs(p.z - z) < 0.6) found = object;
        });
        return found;
      };
      for (const [x, label] of [[-108, 'Solano Fuel'], [54, 'Solano Mall']]) {
        check(`test 29: no blade hangs at x ${x} on the south kerb`, bladeAt(x, 18.7) === null, `${label} sign is covered`);
        check(`test 29: no blade hangs at x ${x} on the north kerb`, bladeAt(x, 35.3) === null, `${label} sign is covered`);
      }
      for (const [x, z] of [[-54, 18.7], [108, 18.7], [-54, 35.3], [108, 35.3]]) {
        check(`test 29: the blade at ${x},${z} is still mounted`, Boolean(bladeAt(x, z)), 'blade disappeared');
      }
      return results;
    },
  },
  {
    name: 'test 30: the fuel pads sit beside the pumps with painted lanes',
    shot: 'street',
    body: function stationPads() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const station = neon?.debug?.gasStation;
      const world = neon?.debug?.world;
      const scene = neon?.scene;
      check('test 30: station hooks are exposed', Boolean(station && world && scene));
      if (!station || !world || !scene) return results;
      check(
        'test 30: pads are centred beside the islands',
        station.slots[0].x === -100 && station.slots[0].z === -10
          && station.slots[1].x === -100 && station.slots[1].z === 10,
        JSON.stringify(station.slots.map((slot) => ({ x: slot.x, z: slot.z }))),
      );
      check(
        'test 30: the nozzles point at the pads',
        station.pumps[0].x === -100 && station.pumps[0].z === -8
          && station.pumps[1].z === 8,
        JSON.stringify(station.pumps),
      );
      check(
        'test 30: both pads are clear for a car',
        world.collides(-100, -10, 0.9) === false && world.collides(-100, 10, 0.9) === false,
        'a pad overlaps a collider',
      );
      for (const name of ['solano-enter-decal', 'solano-exit-decal']) {
        const object = scene.getObjectByName(name);
        check(`test 30: the ${name} is painted`, Boolean(object) && object.material?.transparent === true,
          object ? 'material is not transparent' : 'missing');
      }

      const traffic = neon.debug.traffic;
      const player = neon.debug.player;
      traffic.carTarget = 0;
      for (const car of [...traffic.cars]) traffic.removeCar(car);
      for (const ped of [...traffic.peds]) traffic.despawnPed(ped);
      player.teleport(-63, 27.3);
      const flagged = traffic.spawnLaneCar('sedan', 'z', 1, -81, -30, 9, { fuel: 0.2 });
      let pumpSlot = null;
      for (let i = 0; i < 600 && !pumpSlot; i += 1) {
        neon.advance(0.1);
        pumpSlot = station.slots.find((entry) => entry.car === flagged && entry.phase === 'pump') ?? null;
      }
      const yawError = flagged && pumpSlot
        ? Math.abs(Math.atan2(Math.sin(flagged.yaw - pumpSlot.yaw), Math.cos(flagged.yaw - pumpSlot.yaw)))
        : 99;
      check(
        'test 30: a docking car lands exactly on the pad line',
        Boolean(pumpSlot)
          && Math.hypot(flagged.position.x - pumpSlot.x, flagged.position.z - pumpSlot.z) < 0.08
          && yawError < 0.02
          && Math.abs(flagged.pitch) < 0.001
          && Math.abs(flagged.roll) < 0.001,
        JSON.stringify({
          x: flagged?.position.x, z: flagged?.position.z, yaw: flagged?.yaw,
          yawError, pitch: flagged?.pitch, roll: flagged?.roll,
        }),
      );
      // The exact-pose fallback is the never-jam fault path, not the normal
      // one: a normal dock must land inside its own window and never bump the
      // counter. The recorded error is the pre-snap measurement.
      check(
        'test 30: the dock settles naturally, without the pose fallback',
        station.dockFallbacks === 0
          && flagged?.dockError?.fallback === false
          && flagged.dockError.position < 0.06
          && flagged.dockError.heading < 0.02,
        JSON.stringify({ fallbacks: station.dockFallbacks, error: flagged?.dockError ?? null }),
      );

      // Every waypoint must be clear of islands, columns and kiosk with a car's
      // half-width of margin; a blocked midpoint between two clear endpoints
      // would still wedge the car, so each straight leg is sampled too.
      const pathClear = (points) => points.every((point) => world.collides(point.x, point.z, 0.9) === false);
      const legsClear = (points) => points.every((point, index) => {
        if (index === 0) return true;
        const from = points[index - 1];
        const steps = Math.max(2, Math.ceil(Math.hypot(point.x - from.x, point.z - from.z) / 0.5));
        for (let step = 1; step <= steps; step += 1) {
          const t = step / steps;
          if (world.collides(from.x + (point.x - from.x) * t, from.z + (point.z - from.z) * t, 0.9)) return false;
        }
        return true;
      });
      const pad0Approach = [{ x: -92, z: -18 }, { x: -92, z: -14 }, { x: -96, z: -10.6 }, { x: -100, z: -10 }];
      const pad1Approach = [{ x: -92, z: -18 }, { x: -90.2, z: -4 }, { x: -90.2, z: 10.6 }, { x: -100, z: 10 }];
      const pad0Exit = [{ x: -103, z: -10 }, { x: -109, z: -11.4 }, { x: -111, z: -6 }, { x: -111, z: 6 }, { x: -108, z: 12 }, { x: -96, z: 16.5 }, { x: -86.0, z: 18 }];
      const pad1Exit = [{ x: -103, z: 10 }, { x: -109, z: 11.4 }, { x: -111, z: 14 }, { x: -106, z: 16.5 }, { x: -96, z: 16.5 }, { x: -86.0, z: 18 }];
      check('test 30: the pad-0 approach is clear', pathClear(pad0Approach));
      check('test 30: the pad-1 approach is clear', pathClear(pad1Approach));
      check('test 30: the forecourt exit is clear', pathClear(pad1Exit));
      check('test 30: the pad-0 exit is clear', pathClear(pad0Exit));
      check('test 30: every pad-0 approach leg is clear', legsClear(pad0Approach));
      check('test 30: every pad-1 approach leg is clear', legsClear(pad1Approach));
      check('test 30: every pad-0 exit leg is clear', legsClear(pad0Exit));
      check('test 30: every pad-1 exit leg is clear', legsClear(pad1Exit));

      // A jam on the kiosk: the station retries the manoeuvre instead of
      // despawning the car the player is watching, and only recycles it once
      // the player is well away.
      traffic.removeCar(flagged);
      const jamSlot = station.slots[0];
      const jammed = traffic.spawnLaneCar('sedan', 'z', 1, -81, -20, 0, { fuel: 1 });
      jammed.setPose(-112.8, 0, -Math.PI / 2);
      jammed.ai.mode = 'pullin';
      jammed.ai.stuckTime = 0;
      jammed.ai.station = {
        slot: jamSlot,
        waypoints: [{ x: -120, z: 0 }],
        index: 0,
        lastX: -112.8,
        lastZ: 0,
      };
      jamSlot.car = jammed;
      jamSlot.phase = 'pullin';
      jamSlot.timer = 0;
      let removedNear = false;
      for (let i = 0; i < 150 && !removedNear; i += 1) {
        neon.advance(0.1);
        removedNear = jammed.removed === true;
      }
      check('test 30: a jammed car is not popped while the player watches', !removedNear,
        JSON.stringify({
          mode: jammed.ai.mode, x: jammed.position.x, z: jammed.position.z,
          stuckTime: jammed.ai.stuckTime, distance: Math.hypot(jammed.position.x - player.position.x, jammed.position.z - player.position.z),
        }));
      player.teleport(-300, 200);
      let removedFar = false;
      let removalDistance = null;
      for (let i = 0; i < 600 && !removedFar; i += 1) {
        neon.advance(0.1);
        removedFar = jammed.removed === true;
        if (removedFar) {
          removalDistance = Math.hypot(jammed.position.x - player.position.x, jammed.position.z - player.position.z);
        }
      }
      check('test 30: a jammed car recycles once the player is far', removedFar && removalDistance > 80,
        JSON.stringify({ removed: removedFar, removalDistance, mode: jammed.ai.mode }));
      return results;
    },
  },
];
