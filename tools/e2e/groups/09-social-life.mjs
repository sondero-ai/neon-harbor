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
  {
    name: 'test 32: the sidewalk has chat groups, benches and smokers',
    shot: 'street',
    body: function socialLife() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const traffic = neon?.debug?.traffic;
      const social = neon?.debug?.socialLife;
      const world = neon?.debug?.world;
      check('test 32: social hooks are exposed', Boolean(traffic && social && world));
      if (!traffic || !social || !world) return results;
      social.reset();
      social.settle();
      const active = traffic.peds.filter((ped) => ped.active && ped.mode === 'social');
      check('test 32: at least twelve social pedestrians spawn', active.length >= 12, `active=${active.length}`);
      check('test 32: the QA state reports the social crowd',
        neon.state?.social?.pedestrians >= 12 && neon.state.social.spots >= 12
          && neon.state.social.seated >= 1 && neon.state.social.occupiedSpots >= 1,
        JSON.stringify(neon.state?.social ?? null));
      check('test 32: the crowd has a cigarette part', Boolean(traffic.crowd.meshes.cig)
        && traffic.crowd.meshes.cig.instanceMatrix.count === 168, 'cig mesh missing');
      check('test 32: at least one street bench is occupied',
        world.seats.some((seat) => seat.kind === 'street' && seat.occupant && seat.occupant.mode === 'social'));
      const smokers = active.filter((ped) => ped.smoking);
      check('test 32: at least one pedestrian is smoking', smokers.length >= 1, `smokers=${smokers.length}`);
      const chat = social.spots.find((spot) => spot.kind === 'chat' && spot.occupants.length >= 2);
      check('test 32: a chat group exists', Boolean(chat));
      if (chat) {
        const [a, b] = chat.occupants;
        const facing = (ped, other) => {
          const yaw = Math.atan2(other.x - ped.x, other.z - ped.z);
          return Math.cos(ped.yaw - yaw);
        };
        check('test 32: chat partners face each other', facing(a, b) > 0.4 && facing(b, a) > 0.4,
          JSON.stringify({ a: a.yaw, b: b.yaw }));
      }
      const seated = world.seats.find((seat) => seat.kind === 'street' && seat.occupant && seat.occupant.mode === 'social');
      if (seated) {
        traffic.panic(seated.x, seated.z, 8);
        check('test 32: panic frees the bench', seated.occupant === null, 'seat still occupied');
      }

      // The refill budget holds a whole group back rather than overshooting
      // the sidewalk target, and restoring the budget refills the same spot.
      const refillSpot = social.spots.find((spot) => spot.id === 'mall-front-chat');
      if (refillSpot) {
        // Let the scheduled tick shed social peds beyond the despawn distance
        // first, so that pass does not shrink the count the gate is measured
        // against between saving and restoring the budget.
        social.timer = 0;
        social.update(0.6, neon.debug.player);
        for (const ped of refillSpot.occupants) traffic.despawnPed(ped);
        const target = traffic.sidewalkTarget;
        traffic.sidewalkTarget = traffic.sidewalkCount() + 1;
        social.timer = 0;
        social.update(0.6, neon.debug.player);
        check(
          'test 32: the sidewalk budget blocks a refill that would overshoot',
          refillSpot.occupants.filter((ped) => ped.active).length === 0,
          JSON.stringify({ occupants: refillSpot.occupants.length, target: traffic.sidewalkTarget }),
        );
        traffic.sidewalkTarget = target;
        social.timer = 0;
        social.update(0.6, neon.debug.player);
        const refilled = refillSpot.occupants.filter((ped) => ped.active && ped.mode === 'social').length;
        check('test 32: a restored budget refills the chat spot', refilled >= 2, `refilled=${refilled}`);
      } else {
        check('test 32: the sidewalk budget blocks a refill that would overshoot', false, 'mall-front-chat spot missing');
        check('test 32: a restored budget refills the chat spot', false, 'mall-front-chat spot missing');
      }
      return results;
    },
  },
];
