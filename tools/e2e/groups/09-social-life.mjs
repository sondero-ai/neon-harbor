// Phase 2 pedestrian life: universal stuck recovery, then the social layer.
export const groups = [
  {
    name: 'test 31: a blocked pedestrian recovers',
    shot: 'street',
    body: function stuckRecovery() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const traffic = neon?.debug?.traffic;
      const world = neon?.debug?.world;
      check('test 31: traffic and world are exposed', Boolean(traffic && world));
      if (!traffic || !world) return results;
      const ped = traffic.spawnPed({
        x: -67, z: 18.1, yaw: 0, mode: 'idle',
        target: { x: -54, z: 0 },
      });
      check('test 31: the bait pedestrian spawned', Boolean(ped));
      if (!ped) return results;
      neon.advance(3);
      check(
        'test 31: the blocked pedestrian re-rolled its target',
        ped.active === true && (ped.target.x !== -54 || ped.target.z !== 0),
        JSON.stringify({ target: ped.target, blockedTime: ped.blockedTime }),
      );
      check(
        'test 31: the pedestrian is not inside a building',
        ped.active === false || world.collides(ped.x, ped.z, 0.3) === false,
        JSON.stringify({ x: ped.x, z: ped.z }),
      );
      if (ped.active) traffic.despawnPed(ped);
      return results;
    },
  },
];
