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
      return results;
    },
  },
];

