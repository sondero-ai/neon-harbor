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
      const gate = mall.gates?.[0];
      check('test 33: a gate stands at the escalator foot', Boolean(gate));
      if (gate) {
        player.teleport(gate.x, gate.z + 1.4, 0, 0);
        const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, {
          code, key: code.replace('Key', '').toLowerCase(), bubbles: true, cancelable: true,
        }));
        key('keydown', 'KeyW');
        neon.advance(2);
        key('keyup', 'KeyW');
        check('test 33: the player cannot walk up the escalator',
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
      return results;
    },
  },
];
