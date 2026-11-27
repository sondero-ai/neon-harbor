// Phase 3 mall checks: the real upper floor, its escalators, the player gate
// and the sight-only slab.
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
];
