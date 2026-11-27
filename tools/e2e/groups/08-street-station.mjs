// Phase 1 street and station checks: the two landmark-block blade signs are
// gone, and the Solano Fuel pads sit beside their islands.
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
];
