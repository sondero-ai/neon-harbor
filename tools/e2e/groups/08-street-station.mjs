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
      return results;
    },
  },
];
