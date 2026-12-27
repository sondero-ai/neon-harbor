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

      // Every waypoint must be clear of islands, columns and kiosk with the
      // divertible car's half-width as margin; a blocked midpoint between two
      // clear endpoints would still wedge the car, so each straight leg is
      // sampled too. The half-widths come from vehicle-geometry.js (the van
      // and pickup are not divertible; see DIVERTIBLE_TYPES).
      const halfWidths = { sedan: 0.92, taxi: 0.92, sports: 0.98, muscle: 0.99 };
      const pathClear = (points, halfWidth) => points.every((point) => world.collides(point.x, point.z, halfWidth) === false);
      const legsClear = (points, halfWidth) => points.every((point, index) => {
        if (index === 0) return true;
        const from = points[index - 1];
        const steps = Math.max(2, Math.ceil(Math.hypot(point.x - from.x, point.z - from.z) / 0.5));
        for (let step = 1; step <= steps; step += 1) {
          const t = step / steps;
          if (world.collides(from.x + (point.x - from.x) * t, from.z + (point.z - from.z) * t, halfWidth)) return false;
        }
        return true;
      });
      const pad0Approach = [{ x: -88.5, z: -18 }, { x: -94.2, z: -14 }, { x: -96, z: -10.6 }, { x: -100, z: -10 }];
      const pad1Approach = [{ x: -88.5, z: -18 }, { x: -94.2, z: -14 }, { x: -94.2, z: -2 }, { x: -94.2, z: 9 }, { x: -98.3, z: 10.5 }, { x: -100, z: 10 }];
      const pad0Exit = [{ x: -103, z: -10 }, { x: -109, z: -11.4 }, { x: -111, z: -6 }, { x: -111, z: 6 }, { x: -110, z: 11 }, { x: -106, z: 13.5 }, { x: -97, z: 15 }, { x: -90.3, z: 16.5 }, { x: -86.0, z: 18 }];
      const pad1Exit = [{ x: -103, z: 10 }, { x: -108, z: 11 }, { x: -110.2, z: 12.2 }, { x: -108, z: 13.4 }, { x: -100, z: 14.8 }, { x: -90.3, z: 16.8 }, { x: -86.0, z: 18 }];
      for (const [type, halfWidth] of Object.entries(halfWidths)) {
        check(`test 30: the pad-0 approach is clear for a ${type}`, pathClear(pad0Approach, halfWidth));
        check(`test 30: the pad-1 approach is clear for a ${type}`, pathClear(pad1Approach, halfWidth));
        check(`test 30: the forecourt exit is clear for a ${type}`, pathClear(pad1Exit, halfWidth));
        check(`test 30: the pad-0 exit is clear for a ${type}`, pathClear(pad0Exit, halfWidth));
        check(`test 30: every pad-0 approach leg is clear for a ${type}`, legsClear(pad0Approach, halfWidth));
        check(`test 30: every pad-1 approach leg is clear for a ${type}`, legsClear(pad1Approach, halfWidth));
        check(`test 30: every pad-0 exit leg is clear for a ${type}`, legsClear(pad0Exit, halfWidth));
        check(`test 30: every pad-1 exit leg is clear for a ${type}`, legsClear(pad1Exit, halfWidth));
      }

      // A jam on the kiosk: the station retries the manoeuvre instead of
      // despawning the car the player is watching, and only recycles it once
      // the player is well away.
      traffic.removeCar(flagged);
      const jamSlot = station.slots[0];
      // A car leaving the pad whose pull-out is wedged on the kiosk stays in
      // the waypoint follower (a pull-in vector would hand over to the dock
      // fallback instead of waiting on the station failure timer).
      const jammed = traffic.spawnLaneCar('sedan', 'z', 1, -81, -20, 0, { fuel: 1 });
      jammed.setPose(-112.8, 0, -Math.PI / 2);
      jammed.ai.mode = 'pullout';
      jammed.ai.stuckTime = 0;
      jammed.ai.station = {
        slot: jamSlot,
        waypoints: station.pulloutFor(jamSlot),
        index: 0,
        lastX: -112.8,
        lastZ: 0,
      };
      jamSlot.car = jammed;
      jamSlot.phase = 'pullin';
      jamSlot.timer = 0;
      // Hold the car on the kiosk past the 20 s station failure timer so the
      // retry path really runs: the car retries its approach instead of
      // popping while the player watches.
      let removedNear = false;
      let retried = false;
      for (let i = 0; i < 320 && !removedNear; i += 1) {
        if (!jammed.removed) jammed.setPose(-112.8, 0, -Math.PI / 2);
        const stuckBefore = jammed.ai.stuckTime;
        neon.advance(0.1);
        if (jammed.removed) retried = true;
        else if (jammed.ai.stuckTime < stuckBefore - 1) retried = true;
        removedNear = jammed.removed === true;
      }
      check('test 30: a jammed car retries instead of popping while the player watches',
        !removedNear && retried && jammed.ai.mode === 'pullin',
        JSON.stringify({
          retried, mode: jammed.ai.mode, x: jammed.position.x, z: jammed.position.z,
          stuckTime: jammed.ai.stuckTime, distance: Math.hypot(jammed.position.x - player.position.x, jammed.position.z - player.position.z),
        }));
      player.teleport(-300, 200);
      let removedFar = false;
      let removalDistance = null;
      for (let i = 0; i < 600 && !removedFar; i += 1) {
        if (!jammed.removed) jammed.setPose(-112.8, 0, -Math.PI / 2);
        neon.advance(0.1);
        removedFar = jammed.removed === true;
        if (removedFar) {
          removalDistance = Math.hypot(jammed.position.x - player.position.x, jammed.position.z - player.position.z);
        }
      }
      check('test 30: a jammed car recycles once the player is far', removedFar && removalDistance > 80,
        JSON.stringify({ removed: removedFar, removalDistance, mode: jammed.ai.mode }));

      // The station diverts from the outer northbound lane (x = -86.0) and
      // merges back into that same lane at the exit cut. A car in the inner
      // lane keeps driving past: the forecourt is off its side of the road.
      if (player.driving) player.exitVehicle();
      player.teleport(-63, 27.3);
      const outer = traffic.spawnLaneCar('sedan', 'z', 1, -81, -30, 9, { fuel: 0.2, laneOffset: 5 });
      let diverted = false;
      for (let i = 0; i < 400 && !diverted; i += 1) {
        neon.advance(0.1);
        diverted = outer.ai.mode !== 'drive';
      }
      check('test 30: only an outer-lane car diverts', diverted && outer.ai.offset === 5,
        JSON.stringify({ mode: outer.ai.mode, offset: outer.ai.offset }));
      for (let i = 0; i < 600 && outer.ai.mode !== 'drive'; i += 1) neon.advance(0.1);
      check('test 30: the station car rejoins the outer lane',
        Math.abs(outer.position.x + 86.0) < 0.6 && outer.ai.axis === 'z' && outer.ai.offset === 5,
        JSON.stringify({ x: outer.position.x, z: outer.position.z, ai: outer.ai }));

      traffic.removeCar(outer);
      for (const slot of station.slots) {
        slot.car = null;
        slot.phase = 'free';
        slot.timer = 0;
      }
      const inner = traffic.spawnLaneCar('sedan', 'z', 1, -81, -30, 9, { fuel: 0.2, laneOffset: 1.8 });
      let innerDiverted = false;
      let innerPassed = false;
      for (let i = 0; i < 200 && !innerPassed && !innerDiverted; i += 1) {
        neon.advance(0.1);
        innerDiverted = station.owns(inner) || inner.ai.mode !== 'drive';
        innerPassed = inner.position.z > -6;
      }
      check('test 30: an inner-lane car keeps driving past the station',
        !innerDiverted && innerPassed && inner.ai.offset === 1.8 && Math.abs(inner.position.x + 82.8) < 1.5,
        JSON.stringify({ mode: inner.ai.mode, offset: inner.ai.offset, x: inner.position.x, z: inner.position.z }));
      traffic.removeCar(inner);
      return results;
    },
  },
  {
    name: 'test 30a: every divertible type settles on both pads',
    shot: 'street',
    body: function dockEveryType() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const station = neon?.debug?.gasStation;
      const traffic = neon?.debug?.traffic;
      const vehicles = neon?.debug?.vehicles;
      const player = neon?.debug?.player;
      check('test 30a: station hooks are exposed', Boolean(station && traffic && vehicles && player));
      if (!station || !traffic || !vehicles || !player) return results;

      if (player.driving) player.exitVehicle();
      traffic.carTarget = 0;
      for (const ped of [...traffic.peds]) traffic.despawnPed(ped);
      player.teleport(-63, 27.3);
      const clearCars = () => {
        for (const car of [...traffic.cars]) traffic.removeCar(car);
        for (const car of [...vehicles.list]) vehicles.remove(car);
        for (const slot of station.slots) {
          slot.car = null;
          slot.phase = 'free';
          slot.timer = 0;
        }
      };
      const waitForPump = (car, limit) => {
        let slot = null;
        for (let i = 0; i < limit && !slot; i += 1) {
          neon.advance(0.1);
          slot = station.slots.find((entry) => entry.car === car && entry.phase === 'pump') ?? null;
        }
        return slot;
      };

      for (const type of ['sedan', 'taxi', 'sports', 'muscle']) {
        // Pad 0: the type is the only car, so the first free slot is pad 0.
        clearCars();
        const fallbacks0 = station.dockFallbacks;
        const solo = traffic.spawnLaneCar(type, 'z', 1, -81, -30, 11, { fuel: 0.2 });
        const slot0 = waitForPump(solo, 300);
        const error0 = solo.dockError ?? null;
        check(`test 30a: a ${type} settles naturally on pad 0`,
          Boolean(slot0) && slot0 === station.slots[0] && error0?.fallback === false
            && error0.position < 0.06 && error0.heading < 0.02
            && station.dockFallbacks === fallbacks0,
          JSON.stringify({ slot: slot0 ? station.slots.indexOf(slot0) : null, error: error0, fallbacks: station.dockFallbacks }));

        // Pad 1: a sedan filler takes pad 0 first; the type takes pad 1.
        clearCars();
        const fallbacks1 = station.dockFallbacks;
        const filler = traffic.spawnLaneCar('sedan', 'z', 1, -81, -32, 11, { fuel: 0.2 });
        const target = traffic.spawnLaneCar(type, 'z', 1, -81, -44, 12, { fuel: 0.2 });
        const slot1 = waitForPump(target, 420);
        const error1 = target.dockError ?? null;
        check(`test 30a: a ${type} settles naturally on pad 1`,
          Boolean(slot1) && slot1 === station.slots[1] && error1?.fallback === false
            && error1.position < 0.06 && error1.heading < 0.02
            && station.dockFallbacks === fallbacks1,
          JSON.stringify({
            slot: slot1 ? station.slots.indexOf(slot1) : null,
            error: error1,
            fallbacks: station.dockFallbacks,
            filler: filler.dockError ?? null,
          }));
      }

      // The van and pickup are not cleared for the forecourt; they must keep
      // driving instead of claiming a slot and failing the dock.
      for (const type of ['van', 'pickup']) {
        clearCars();
        const car = traffic.spawnLaneCar(type, 'z', 1, -81, -30, 10, { fuel: 0.2 });
        let passed = false;
        for (let i = 0; i < 160 && !passed; i += 1) {
          neon.advance(0.1);
          passed = car.position.z > -6;
        }
        check(`test 30a: the ${type} never diverts`,
          passed && car.ai.mode === 'drive' && station.owns(car) === false,
          JSON.stringify({ mode: car.ai.mode, x: car.position.x, z: car.position.z }));
      }
      return results;
    },
  },
  {
    name: 'test 30b: an occupied pad is never snapped onto',
    shot: 'street',
    body: function occupiedPad() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const station = neon?.debug?.gasStation;
      const traffic = neon?.debug?.traffic;
      const vehicles = neon?.debug?.vehicles;
      const player = neon?.debug?.player;
      check('test 30b: station hooks are exposed', Boolean(station && traffic && vehicles && player));
      if (!station || !traffic || !vehicles || !player) return results;

      if (player.driving) player.exitVehicle();
      traffic.carTarget = 0;
      for (const ped of [...traffic.peds]) traffic.despawnPed(ped);
      for (const car of [...traffic.cars]) traffic.removeCar(car);
      for (const car of [...vehicles.list]) vehicles.remove(car);
      player.teleport(-63, 27.3);
      const freeSlots = () => {
        for (const slot of station.slots) {
          slot.car = null;
          slot.phase = 'free';
          slot.timer = 0;
        }
      };
      freeSlots();

      // Part A: the player's car is on pad 0 before the NPC looks for a slot.
      const parked = vehicles.spawn('sedan', { x: -100, z: -10, yaw: -Math.PI / 2, fuel: 1 });
      player.enterVehicle(parked);
      player.exitVehicle();
      parked.controls.brake = 1;
      const fallbacksA = station.dockFallbacks;
      const npc = traffic.spawnLaneCar('sedan', 'z', 1, -81, -30, 11, { fuel: 0.2 });
      let npcSlot = null;
      for (let i = 0; i < 360 && !npcSlot; i += 1) {
        neon.advance(0.1);
        npcSlot = station.slots.find((entry) => entry.car === npc && entry.phase === 'pump') ?? null;
      }
      check('test 30b: an NPC skips a pad occupied by the player car',
        npcSlot === station.slots[1] && station.slots[0].car === null,
        JSON.stringify({ slot: npcSlot ? station.slots.indexOf(npcSlot) : null, slots: station.slots.map((slot) => Boolean(slot.car)) }));
      check('test 30b: the occupied pad keeps the player car and the NPC settles elsewhere',
        Math.hypot(parked.position.x + 100, parked.position.z + 10) < 0.8
          && npc.dockError?.fallback === false && npc.dockError.position < 0.06 && npc.dockError.heading < 0.02
          && station.dockFallbacks === fallbacksA,
        JSON.stringify({
          parked: { x: parked.position.x, z: parked.position.z },
          error: npc.dockError ?? null,
          fallbacks: station.dockFallbacks,
        }));

      // Part B: the player car arrives only after the NPC has claimed the pad.
      traffic.removeCar(npc);
      vehicles.remove(parked);
      player.teleport(-63, 27.3);
      freeSlots();
      const fallbacksB = station.dockFallbacks;
      const late = traffic.spawnLaneCar('sedan', 'z', 1, -81, -30, 11, { fuel: 0.2 });
      let lateSlot = null;
      for (let i = 0; i < 200 && !lateSlot; i += 1) {
        neon.advance(0.1);
        lateSlot = station.slots.find((entry) => entry.car === late) ?? null;
      }
      for (let i = 0; i < 120 && late.ai.mode !== 'dock'; i += 1) neon.advance(0.1);
      const blocker = vehicles.spawn('sedan', { x: -100, z: -10, yaw: -Math.PI / 2, fuel: 1 });
      blocker.controls.brake = 1;
      let maxStep = 0;
      let minPadDistance = 99;
      let snapped = false;
      let previous = { x: late.position.x, z: late.position.z };
      for (let i = 0; i < 220; i += 1) {
        neon.advance(0.1);
        const step = Math.hypot(late.position.x - previous.x, late.position.z - previous.z);
        maxStep = Math.max(maxStep, step);
        previous = { x: late.position.x, z: late.position.z };
        minPadDistance = Math.min(minPadDistance, Math.hypot(late.position.x + 100, late.position.z + 10));
        if (late.dockError?.fallback === true) snapped = true;
        if (late.ai.mode === 'pump' && late.dockError?.fallback !== false) snapped = true;
      }
      check('test 30b: a late player car is never snapped onto',
        snapped === false && station.dockFallbacks === fallbacksB
          && Math.hypot(blocker.position.x + 100, blocker.position.z + 10) < 1,
        JSON.stringify({
          fallbacks: station.dockFallbacks,
          error: late.dockError ?? null,
          mode: late.ai.mode,
          blocker: { x: blocker.position.x, z: blocker.position.z },
        }));
      check('test 30b: the NPC backs off instead of overlapping the player car',
        maxStep < 1 && minPadDistance > 1.5,
        JSON.stringify({ maxStep, minPadDistance, mode: late.ai.mode }));
      return results;
    },
  },
];
