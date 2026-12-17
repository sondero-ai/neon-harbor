// Phase 4 traffic checks: a car turns at an intersection, overtakes a stopped
// car, yields to a crosser, recovers, and never pops in the camera.
export const groups = [
  {
    name: 'test 35: cars turn, overtake and yield in the crosswalk',
    shot: 'street',
    body: function smartTraffic() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const traffic = neon?.debug?.traffic;
      const vehicles = neon?.debug?.vehicles;
      check('test 35: traffic and vehicles are exposed', Boolean(traffic && vehicles));
      if (!traffic || !vehicles) return results;
      traffic.carTarget = 0;
      for (const car of [...traffic.cars]) traffic.removeCar(car);
      for (const ped of [...traffic.peds]) traffic.despawnPed(ped);
      neon.debug.player.teleport(-63, 27.3);

      const turner = traffic.spawnLaneCar('sedan', 'x', 1, 27, -70, 9, { fuel: 1, laneOffset: 5 });
      let sawTurn = false;
      for (let i = 0; i < 900 && !sawTurn; i += 1) {
        neon.advance(0.1);
        sawTurn = turner.ai.mode === 'turn';
      }
      check('test 35: a car starts a turn at an intersection', sawTurn,
        JSON.stringify({ mode: turner.ai.mode, x: turner.position.x, z: turner.position.z }));

      // A turning car yields to a crosser in its path: a crosser 10 m ahead
      // along the car's heading makes the car brake to a stop short of it.
      let turnCrosser = null;
      if (sawTurn) {
        const fx = Math.sin(turner.yaw);
        const fz = Math.cos(turner.yaw);
        turnCrosser = traffic.spawnPed({
          x: turner.position.x + fx * 10, z: turner.position.z + fz * 10,
          yaw: 0, mode: 'cross', armed: false,
          target: { x: turner.position.x + fx * 20, z: turner.position.z + fz * 20 },
        });
      }
      let turnStopped = false;
      let minGap = Infinity;
      for (let i = 0; i < 40 && turnCrosser && turnCrosser.active && turner.ai.mode === 'turn'; i += 1) {
        neon.advance(0.05);
        if (!turnCrosser.active) break;
        const gap = Math.hypot(turnCrosser.x - turner.position.x, turnCrosser.z - turner.position.z);
        if (gap > 0.01) minGap = Math.min(minGap, gap);
        if (turner.speed < 0.6) turnStopped = true;
      }
      check('test 35: a turning car yields to a crosser in its path',
        sawTurn && Boolean(turnCrosser) && turnStopped && minGap > 2.2,
        JSON.stringify({
          sawTurn, stopped: turnStopped, minGap, speed: turner.speed,
          mode: turner.ai.mode, x: turner.position.x, z: turner.position.z,
        }));
      if (turnCrosser?.active) traffic.despawnPed(turnCrosser);

      for (let i = 0; i < 300 && turner.ai.mode === 'turn'; i += 1) neon.advance(0.1);
      check('test 35: the car finishes in a cross lane',
        turner.ai.axis !== 'x' || turner.ai.line !== 27,
        JSON.stringify({ axis: turner.ai.axis, line: turner.ai.line, offset: turner.ai.offset }));

      // A stopped story car blocks the outer lane; the follower changes lane.
      traffic.removeCar(turner);
      const blocker = vehicles.spawn('van', { x: -50, z: 32.0, yaw: Math.PI / 2 });
      blocker.setDriver(null);
      const follower = traffic.spawnLaneCar('sedan', 'x', 1, 27, -64, 9, { fuel: 1, laneOffset: 5 });
      let changed = false;
      for (let i = 0; i < 500 && !changed; i += 1) {
        neon.advance(0.1);
        changed = follower.ai.offset < 4.5;
      }
      check('test 35: a blocked car changes lane to pass', changed,
        JSON.stringify({ offset: follower.ai.offset, x: follower.position.x }));
      vehicles.remove(blocker);
      traffic.removeCar(follower);

      // A crosser in the path makes the car stop, not hit.
      const crosser = traffic.spawnPed({
        x: -30, z: 27, yaw: 0, mode: 'cross',
        target: { x: -30, z: 15 },
      });
      const approaching = traffic.spawnLaneCar('sedan', 'x', 1, 27, -38, 8, { fuel: 1, laneOffset: 1.8 });
      let stopped = false;
      for (let i = 0; i < 100; i += 1) {
        neon.advance(0.05);
        if (Math.abs(approaching.speed) < 0.6) stopped = true;
      }
      check('test 35: a turning or approaching car yields to a crosser', stopped,
        JSON.stringify({ speed: approaching.speed, x: approaching.position.x, z: approaching.position.z }));
      if (crosser) traffic.despawnPed(crosser);
      traffic.removeCar(approaching);
      return results;
    },
  },
  {
    name: 'test 36: cars never pop inside the camera',
    shot: 'street',
    body: function trafficView() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const traffic = neon?.debug?.traffic;
      const player = neon?.debug?.player;
      check('test 36: traffic hooks are exposed', Boolean(traffic && player));
      if (!traffic || !player) return results;
      traffic.carTarget = 0;
      for (const car of [...traffic.cars]) traffic.removeCar(car);
      const visible = traffic.spawnLaneCar('sedan', 'x', 1, 27, player.position.x + 20, 0, { fuel: 1, laneOffset: 1.8 });
      visible.ai.stuckTime = 999;
      visible.ai.blockedTime = 999;
      neon.advance(5);
      check('test 36: a stuck car in view is not removed', !visible.removed,
        JSON.stringify({ x: visible.position.x, z: visible.position.z }));
      player.teleport(-300, 200);
      neon.advance(5);
      check('test 36: the same car may be recycled far away', visible.removed === true,
        JSON.stringify({ removed: visible.removed }));

      // Review Focus: ambient spawns land 60-170 m from the player and outside
      // the camera frustum (with the 12 m view margin), never in view.
      player.teleport(-63, 27.3, 0, 0);
      for (const car of [...traffic.cars]) traffic.removeCar(car);
      traffic.carTarget = 5;
      const seen = new Set();
      const inViewSpawns = [];
      let spawnedCount = 0;
      for (let i = 0; i < 60 * 25 && spawnedCount < 4; i += 1) {
        neon.advance(1 / 60);
        for (const car of traffic.cars) {
          if (seen.has(car)) continue;
          seen.add(car);
          spawnedCount += 1;
          if (traffic.inViewAt(car.position.x, car.position.z, 12)) {
            inViewSpawns.push({ x: car.position.x, z: car.position.z });
          }
        }
      }
      check('test 36: ambient cars spawn outside the camera frustum',
        spawnedCount >= 4 && inViewSpawns.length === 0,
        JSON.stringify({ spawnedCount, inViewSpawns }));
      traffic.carTarget = 0;
      for (const car of [...traffic.cars]) traffic.removeCar(car);
      return results;
    },
  },
];

