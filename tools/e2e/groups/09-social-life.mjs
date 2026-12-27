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

      // Review fix: every player seat is clear ground to stand on, and a
      // street bench seat can be stood up from and walked away.
      const player = neon.debug.player;
      // Seats sit on their furniture; what must be clear is the step
      // forward the player takes when standing up from one.
      const blockedSeats = world.seats
        .filter((seat) => seat.playerSeat !== false
          && [0, Math.PI, Math.PI / 2, -Math.PI / 2].every((turn) => world.collides(
            seat.x + Math.sin(seat.yaw + turn) * 0.85, seat.z + Math.cos(seat.yaw + turn) * 0.85, 0.4)))
        .map((seat) => `${seat.kind}@${seat.x.toFixed(1)},${seat.z.toFixed(1)}`);
      check('test 32: every player seat is clear to stand up from', blockedSeats.length === 0,
        JSON.stringify(blockedSeats));
      const streetSeat = world.seats.find((seat) => seat.kind === 'street' && seat.playerSeat !== false && !seat.occupant);
      if (streetSeat && player) {
        player.teleport(streetSeat.x, streetSeat.z, streetSeat.yaw, streetSeat.yaw + Math.PI);
        const sat = player.sitAt(streetSeat);
        const seatedAt = { x: player.position.x, z: player.position.z };
        player.stand();
        player.cameraYaw = -Math.PI / 2;
        const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, {
          code, key: code.replace('Key', '').toLowerCase(), bubbles: true, cancelable: true,
        }));
        key('keydown', 'KeyW');
        neon.advance(1.2);
        key('keyup', 'KeyW');
        const moved = Math.hypot(player.position.x - seatedAt.x, player.position.z - seatedAt.z);
        check('test 32: a street bench seat can be stood up from and walked away',
          sat === true && player.sitting === false && moved > 1
            && world.collides(player.position.x, player.position.z, 0.46) === false,
          JSON.stringify({ sat, sitting: player.sitting, moved, x: player.position.x, z: player.position.z }));
        player.teleport(-63, 27.3, 0, 0);
      } else {
        check('test 32: a street bench seat can be stood up from and walked away', false, 'no free street seat');
      }

      // Review fix: no street bench sits on a block loop line. The loop line
      // beside each bench stays clear for a walker, and a walker walks it
      // straight past the bench.
      const benches = world.streetBenches ?? [];
      const onLoop = [];
      for (const bench of benches) {
        const block = traffic.nearestBlock(bench.x, bench.z);
        const reach = 2;
        for (let t = -reach; t <= reach; t += 0.25) {
          for (const [x, z] of [
            [bench.x + t, block.z - 17.4], [bench.x + t, block.z + 17.4],
            [block.x - 17.4, bench.z + t], [block.x + 17.4, bench.z + t],
          ]) {
            if (world.collides(x, z, 0.36)) onLoop.push(`bench ${bench.index}@${x.toFixed(1)},${z.toFixed(1)}`);
          }
        }
      }
      check('test 32: no street bench sits on a walker loop line', benches.length >= 4 && onLoop.length === 0,
        JSON.stringify({ benches: benches.length, onLoop: onLoop.slice(0, 6) }));
      const firstBench = benches[0];
      if (firstBench) {
        const lineZ = traffic.nearestBlock(firstBench.x, firstBench.z).z - 17.4;
        const lineWalker = traffic.spawnPed({
          x: firstBench.x - 2.4, z: lineZ, yaw: 0, mode: 'idle',
          target: { x: firstBench.x + 2.6, z: lineZ }, armed: false,
        });
        neon.advance(8);
        check('test 32: a walker walks the loop line straight past a bench',
          Boolean(lineWalker) && lineWalker.active
            && Math.abs(lineWalker.x - (firstBench.x + 2.6)) < 0.12
            && Math.abs(lineWalker.z - lineZ) < 0.08,
          JSON.stringify({ x: lineWalker?.x, z: lineWalker?.z, active: lineWalker?.active }));
        if (lineWalker?.active) traffic.despawnPed(lineWalker);
      } else {
        check('test 32: a walker walks the loop line straight past a bench', false, 'no street bench built');
      }

      // A bench sitter whose time is up stands up, steps off the bench on
      // foot (no pop: the step-off is animated), frees the seat so it rotates
      // to a fresh occupant, and walks out of the spot. Building 1.0.13
      // replaced the old wander-and-re-sit with this leave-for-good flow.
      const sitter = traffic.peds.find((ped) => ped.active && ped.mode === 'social'
        && ped.sitting && ped.seat?.kind === 'street');
      if (sitter) {
        const seat = sitter.seat;
        sitter.sitTimer = 0.01;
        let maxStep = 0;
        let stood = false;
        let seatFreed = false;
        let prevX = sitter.x;
        let prevZ = sitter.z;
        for (let i = 0; i < 60 * 20 && sitter.active; i += 1) {
          neon.advance(1 / 60);
          const step = Math.hypot(sitter.x - prevX, sitter.z - prevZ);
          if (step > maxStep) maxStep = step;
          prevX = sitter.x;
          prevZ = sitter.z;
          if (!sitter.sitting) stood = true;
          if (stood && seat.occupant === null) seatFreed = true;
        }
        const away = !sitter.active || Math.hypot(sitter.x - seat.x, sitter.z - seat.z) > 2;
        check('test 32: a bench sitter stands up and walks off without a jump',
          stood && seatFreed && away && maxStep < 0.3,
          JSON.stringify({ stood, seatFreed, away, active: sitter.active, maxStep, x: sitter.x, z: sitter.z }));
      } else {
        check('test 32: a bench sitter stands up and sits down without a jump', false, 'no seated bench sitter');
      }

      // Review fix: social walkers use the universal stuck recovery. A wedged
      // walker returns to a clear anchor, and despawns (freeing the spot) when
      // its anchor is blocked.
      const blockedSpot = { id: 'test-blocked', kind: 'chat', x: -66, z: 50, facing: 0, size: 1, occupants: [] };
      social.spots.push(blockedSpot);
      const wedgedPed = traffic.spawnPed({
        x: -66, z: 36.5, yaw: 0, mode: 'social', anchor: { x: -66, z: 50 },
        armed: false, social: { spot: blockedSpot, role: 'chat', wander: null },
      });
      if (wedgedPed) blockedSpot.occupants.push(wedgedPed);
      neon.advance(4);
      check('test 32: a social pedestrian whose anchor is blocked despawns and frees the spot',
        Boolean(wedgedPed) && wedgedPed.active === false && blockedSpot.occupants.length === 0,
        JSON.stringify({ active: wedgedPed?.active, occupants: blockedSpot.occupants.length, blockedTime: wedgedPed?.blockedTime }));
      const blockedIndex = social.spots.indexOf(blockedSpot);
      if (blockedIndex !== -1) social.spots.splice(blockedIndex, 1);
      const clearSpot = { id: 'test-clear', kind: 'chat', x: -60, z: 18.6, facing: 0, size: 2, occupants: [] };
      const recovering = traffic.spawnPed({
        x: -66, z: 36.5, yaw: 0, mode: 'social', anchor: { x: -60, z: 18.6 },
        armed: false, social: { spot: clearSpot, role: 'chat', wander: { x: -66, z: 36 } },
      });
      if (recovering) {
        traffic.recoverPed(recovering);
        check('test 32: a wedged social pedestrian returns to a clear anchor',
          recovering.active === true && recovering.target.x === -60 && recovering.target.z === 18.6
            && recovering.social.wander === null,
          JSON.stringify({ active: recovering.active, target: recovering.target, wander: recovering.social.wander }));
        const blockedAnchor = { id: 'test-blocked-2', kind: 'chat', x: -66, z: 50, facing: 0, size: 1, occupants: [] };
        const despawner = traffic.spawnPed({
          x: -66, z: 36.5, yaw: 0, mode: 'social', anchor: { x: -66, z: 50 },
          armed: false, social: { spot: blockedAnchor, role: 'chat', wander: null },
        });
        if (despawner) {
          traffic.recoverPed(despawner);
          check('test 32: recoverPed despawns a social pedestrian with a blocked anchor',
            despawner.active === false, JSON.stringify({ active: despawner.active }));
        } else {
          check('test 32: recoverPed despawns a social pedestrian with a blocked anchor', false, 'no ped slot');
        }
        traffic.despawnPed(recovering);
      } else {
        check('test 32: a wedged social pedestrian returns to a clear anchor', false, 'no ped slot');
        check('test 32: recoverPed despawns a social pedestrian with a blocked anchor', false, 'no ped slot');
      }

      // Review fix: a live New Game fills the social spots around the spawn,
      // not only the shot staging.
      neon.newGame();
      neon.advance(1);
      const nearSpots = ['vega-west-chat', 'vega-west-smoke', 'vega-west-bench']
        .map((id) => social.spots.find((spot) => spot.id === id));
      check('test 32: a live New Game fills the social spots around the spawn',
        nearSpots.every((spot) => spot && spot.occupants.some((ped) => ped.active && !ped.dead)),
        JSON.stringify(nearSpots.map((spot) => [spot?.id, spot?.occupants.filter((ped) => ped.active).length])));
      return results;
    },
  },
];
