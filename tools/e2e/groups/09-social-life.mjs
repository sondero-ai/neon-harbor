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
  {
    name: 'test 31a: a paused pedestrian does not accumulate a stale block',
    shot: 'street',
    body: function pausedPedStaysPaused() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const traffic = neon?.debug?.traffic;
      check('test 31a: traffic is exposed', Boolean(traffic));
      if (!traffic) return results;
      const ped = traffic.spawnPed({
        x: -67, z: 18.1, yaw: 0, mode: 'idle',
        target: { x: -54, z: 0 },
      });
      check('test 31a: the bait pedestrian spawned', Boolean(ped));
      if (!ped) return results;
      // One walk step flags the target behind the block's tower, then the
      // pedestrian takes a deliberate rest longer than the recovery timeout.
      neon.advance(1 / 60);
      const flagged = ped.targetUnreachable === true;
      ped.blockedTime = 0;
      ped.pause = 3;
      neon.advance(1.5);
      check('test 31a: the blocked target is still flagged while resting',
        flagged && ped.targetUnreachable === true,
        JSON.stringify({ flagged, targetUnreachable: ped.targetUnreachable }));
      check('test 31a: a deliberate pause does not accumulate blocked time',
        ped.blockedTime === 0, JSON.stringify({ blockedTime: ped.blockedTime }));
      check('test 31a: a resting pedestrian keeps its target and pause',
        ped.active === true && ped.target.x === -54 && ped.target.z === 0 && ped.pause > 0,
        JSON.stringify({ target: ped.target, pause: ped.pause, x: ped.x, z: ped.z }));
      if (ped.active) traffic.despawnPed(ped);
      return results;
    },
  },
];
