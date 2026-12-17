// Phase 3-4 mall checks: the real upper floor, its escalators, the player gate,
// the sight-only slab and the shopper rides.
export const groups = [
  {
    name: 'test 33: the mall has a solid upper floor and two escalators',
    shot: 'mall-interior',
    body: function mallUpper() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const mall = neon?.debug?.world?.mall;
      const world = neon?.debug?.world;
      const player = neon?.debug?.player;
      const interactions = neon?.debug?.interactions;
      check('test 33: mall hooks are exposed', Boolean(mall && world && player && interactions));
      if (!mall || !world || !player || !interactions) return results;
      check('test 33: the upper floor is at 4.5 m', mall.upperFloor?.y === 4.5, String(mall.upperFloor?.y));
      check('test 33: two escalators exist', mall.escalators?.length === 2, `escalators=${mall.escalators?.length}`);
      check('test 33: both runs have opposite directions',
        mall.escalators?.some((run) => run.id === 'up') && mall.escalators?.some((run) => run.id === 'down'));
      check('test 33: the upper slab is sight-only',
        world.sightColliders.length > 0 && world.collides(44, 8, 0.4) === false,
        'the slab blocks ground movement');
      const ray = world.raycast({ x: 44, y: 1, z: 8 }, { x: 0, y: 1, z: 0 }, 20);
      check('test 33: a shot from the mall floor hits the slab',
        Boolean(ray) && ray.point.y > 4 && ray.point.y < 4.6, JSON.stringify(ray?.point ?? null));
      // Review Focus: the slab clips the camera beneath it while the atrium
      // void stays open, and a shot from below at an upstairs shopper stops at
      // the slab, not at the shopper.
      const vector = (x, y, z) => ({
        x,
        y,
        z,
        copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
        addScaledVector(v, s) { this.x += v.x * s; this.y += v.y * s; this.z += v.z * s; return this; },
      });
      const clipped = world.clipCamera(vector(55, 5.6, 12.5), vector(55, 1.2, 12.5), 0.3, vector(0, 0, 0));
      check('test 33: the upper slab clips the camera underneath it',
        clipped.y > 4.5 && clipped.y < 5.6, JSON.stringify({ x: clipped.x, y: clipped.y, z: clipped.z }));
      const open = world.clipCamera(vector(50, 5.6, 8), vector(50, 1.2, 8), 0.3, vector(0, 0, 0));
      check('test 33: the camera passes through the atrium void',
        open.y < 2, JSON.stringify({ x: open.x, y: open.y, z: open.z }));
      const life = neon?.debug?.mallLife ?? null;
      const traffic = neon?.debug?.traffic ?? null;
      const shopper = life?.spawnShopper?.(0) ?? null;
      if (shopper) {
        shopper.mallLevel = 1;
        shopper.floorY = 4.5;
        shopper.y = 4.5;
        shopper.x = 54;
        shopper.z = 12.5;
        shopper.sitting = false;
      }
      const fromBelow = world.raycast({ x: 54, y: 3.4, z: 12.5 }, { x: 0, y: 1, z: 0 }, 10);
      check('test 33: a shot from below hits the slab, not an upstairs shopper',
        Boolean(fromBelow) && fromBelow.point.y > 4.1 && fromBelow.point.y < 4.5
          && (!shopper || fromBelow.point.y < shopper.y + 1.12),
        JSON.stringify({ point: fromBelow?.point ?? null, shopper: shopper ? { x: shopper.x, y: shopper.y, z: shopper.z } : null }));
      if (shopper) traffic?.despawnPed?.(shopper);
      if (shopper && life) life.reset();
      const gates = mall.gates ?? [];
      check('test 33: a staff gate stands at each escalator foot',
        gates.length === 2
          && gates.every((gate) => gate.z === 4.4 && mall.escalators.some((run) => run.x === gate.x)),
        JSON.stringify(gates));
      const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, {
        code, key: code.replace('Key', '').toLowerCase(), bubbles: true, cancelable: true,
      }));
      for (const [index, gate] of gates.entries()) {
        player.teleport(gate.x, gate.z + 1.4, 0, 0);
        key('keydown', 'KeyW');
        neon.advance(2);
        key('keyup', 'KeyW');
        check(`test 33: the player cannot walk up escalator ${index + 1}`,
          player.position.y < 1 && player.position.z > gate.z + 0.3
            && Math.hypot(player.position.x - gate.x, player.position.z - gate.z) < 3.5,
          JSON.stringify({ x: player.position.x, y: player.position.y, z: player.position.z }));
      }
      const upperSeat = mall.seats.find((seat) => seat.level === 1);
      check('test 33: an upper seat exists', Boolean(upperSeat));
      if (upperSeat) {
        player.teleport(upperSeat.x, upperSeat.z, 0, 0);
        const seat = interactions.nearestSeat(upperSeat.x, upperSeat.z);
        check('test 33: the player is never offered an upper seat', !seat || seat.level !== 1,
          JSON.stringify(seat ? { level: seat.level, kind: seat.kind } : null));
      }
      return results;
    },
  },
  {
    name: 'test 34: a shopper rides up, walks, and rides down',
    shot: 'mall-interior',
    body: function mallRide() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const life = neon?.debug?.mallLife;
      const traffic = neon?.debug?.traffic;
      const mall = neon?.debug?.world?.mall;
      check('test 34: mall-life hooks are exposed', Boolean(life && traffic && mall));
      if (!life || !traffic || !mall) return results;
      life.reset();
      const up = mall.escalators.find((run) => run.id === 'up');
      const down = mall.escalators.find((run) => run.id === 'down');
      check('test 34: both runs are exposed', Boolean(up && down));
      if (!up || !down) return results;
      const ped = life.spawnShopper(0);
      check('test 34: a shopper spawned', Boolean(ped));
      if (!ped) return results;
      ped.route = [
        { type: 'walk', x: up.entry.x, z: up.entry.z, level: 0 },
        { type: 'escalator', id: 'up', entry: up.entry, exit: up.exit, level: 1 },
        { type: 'walk', x: 54, z: 13, level: 1 },
        { type: 'escalator', id: 'down', entry: down.entry, exit: down.exit, level: 0 },
        { type: 'walk', x: 54, z: 2, level: 0 },
      ];
      ped.routeIndex = 0;
      ped.target = { x: up.entry.x, z: up.entry.z };
      let rode = false;
      for (let i = 0; i < 200 && !rode; i += 1) {
        neon.advance(0.1);
        rode = Boolean(ped.riding);
      }
      check('test 34: the shopper starts riding', rode, JSON.stringify({ routeIndex: ped.routeIndex }));
      for (let i = 0; i < 100 && ped.riding; i += 1) neon.advance(0.1);
      check('test 34: the shopper reaches the upper floor', ped.mallLevel === 1 && Math.abs(ped.y - 4.5) < 0.05,
        JSON.stringify({ level: ped.mallLevel, y: ped.y }));
      check('test 34: the QA state counts the upstairs shoppers',
        (neon.state?.mall?.upperShoppers ?? 0) >= 1,
        JSON.stringify(neon.state?.mall ?? null));
      for (let i = 0; i < 300 && ped.mallLevel === 1; i += 1) neon.advance(0.1);
      check('test 34: the shopper comes back down', ped.mallLevel === 0 && ped.active === true,
        JSON.stringify({ level: ped.mallLevel, active: ped.active }));
      life.reset();
      life.settle(25);
      const seated = traffic.peds.find((entry) => entry.active && entry.mode === 'mall' && entry.sitting) ?? null;
      if (seated) {
        traffic.panic(seated.x, seated.z, 6);
        check('test 34: panic frees a mall chair', seated.seat === null || seated.seat.occupant !== seated);
      } else {
        check('test 34: a seated shopper exists for the panic check', false, 'none seated');
      }

      // Review Focus #2: a panic interrupts the ride at the nearer landing and
      // the shopper never resumes from the frozen t.
      life.reset();
      const rider = life.spawnShopper(0);
      rider.route = [
        { type: 'walk', x: up.entry.x, z: up.entry.z, level: 0 },
        { type: 'escalator', id: 'up', entry: up.entry, exit: up.exit, level: 1 },
        { type: 'walk', x: 54, z: 13, level: 1 },
        { type: 'escalator', id: 'down', entry: down.entry, exit: down.exit, level: 0 },
        { type: 'walk', x: 54, z: 2, level: 0 },
      ];
      rider.routeIndex = 0;
      rider.target = { x: up.entry.x, z: up.entry.z };
      for (let i = 0; i < 200 && !(rider.riding && rider.riding.t >= 0.4); i += 1) neon.advance(0.1);
      const panickedMidRide = Boolean(rider.riding);
      if (panickedMidRide) traffic.panic(rider.x, rider.z, 6);
      check('test 34: panic stops a ride at the nearer landing',
        panickedMidRide && rider.riding === null && rider.mallLevel === 0 && Math.abs(rider.y - 0.16) < 0.05,
        JSON.stringify({ riding: Boolean(rider.riding), level: rider.mallLevel, y: rider.y }));
      neon.advance(1);
      check('test 34: a panicked rider never resumes the frozen ride',
        rider.riding === null && rider.mallLevel === 0 && Math.abs(rider.y - 0.16) < 0.05,
        JSON.stringify({ riding: Boolean(rider.riding), level: rider.mallLevel, y: rider.y }));

      // Review Focus #2: a corpse drops to a landing instead of hanging mid-shaft.
      life.reset();
      const victim = life.spawnShopper(0);
      victim.route = [
        { type: 'walk', x: up.entry.x, z: up.entry.z, level: 0 },
        { type: 'escalator', id: 'up', entry: up.entry, exit: up.exit, level: 1 },
        { type: 'walk', x: 54, z: 13, level: 1 },
      ];
      victim.routeIndex = 0;
      victim.target = { x: up.entry.x, z: up.entry.z };
      for (let i = 0; i < 200 && !(victim.riding && victim.riding.t >= 0.4); i += 1) neon.advance(0.1);
      const killedMidRide = Boolean(victim.riding);
      if (killedMidRide) traffic.applyPlayerHit({ ped: victim, headshot: false }, 500);
      neon.advance(2 / 60);
      check('test 34: a shopper killed mid-ride drops to a floor',
        killedMidRide && victim.dead === true && victim.riding === null && victim.y < 0.5,
        JSON.stringify({ dead: victim.dead, riding: Boolean(victim.riding), y: victim.y }));

      // Review Focus #2: an upstairs panic runs the ring corridor to the down
      // escalator and rides it, never crossing the atrium void.
      life.reset();
      const walker = life.spawnShopper(0);
      walker.mallLevel = 1;
      walker.floorY = 4.5;
      walker.y = 4.5;
      walker.x = 48;
      walker.z = 12.5;
      walker.route = [
        { type: 'walk', x: 48, z: 12.5, level: 1 },
        { type: 'walk', x: 55, z: 12.5, level: 1 },
        { type: 'escalator', id: 'down', entry: down.entry, exit: down.exit, level: 0 },
        { type: 'walk', x: 54, z: 2, level: 0 },
      ];
      walker.routeIndex = 0;
      walker.target = { x: 55, z: 12.5 };
      const inVoid = (x, z) => x > 46.5 && x < 59.5 && z > 4.8 && z < 11;
      let voidSamples = 0;
      let rodeDown = false;
      let stayedUp = 0;
      let onFloor = 0;
      traffic.panic(walker.x, walker.z + 1.4, 6);
      for (let i = 0; i < 300 && !(walker.mallLevel === 0 && !walker.riding); i += 1) {
        neon.advance(0.1);
        if (walker.riding) {
          if (walker.riding.run.id === 'down') rodeDown = true;
        } else {
          if (inVoid(walker.x, walker.z)) voidSamples += 1;
          if (walker.mallLevel === 1) stayedUp = Math.max(stayedUp, walker.y);
          if (walker.mallLevel === 0) onFloor += 1;
        }
      }
      check('test 34: an upstairs panic never crosses the atrium void',
        voidSamples === 0 && stayedUp > 4.2,
        JSON.stringify({ voidSamples, stayedUp, x: walker.x, z: walker.z, level: walker.mallLevel }));
      check('test 34: an upstairs panic rides the down escalator to the floor',
        rodeDown && walker.mallLevel === 0 && walker.riding === null && onFloor > 0 && walker.y < 0.5,
        JSON.stringify({
          rodeDown, level: walker.mallLevel, riding: Boolean(walker.riding),
          y: walker.y, x: walker.x, z: walker.z, fleeing: walker.fleeTimer > 0,
        }));
      return results;
    },
  },
];
