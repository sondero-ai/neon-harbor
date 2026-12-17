// Character anatomy: complete faces, hands and feet for Rae, the crowd, the
// foot officers and the mission enforcers, plus the build text.
export const groups = [
  {
    name: 'test 37: Rae has a complete face and hands',
    shot: 'street',
    body: function raeAnatomy() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const bounds = (geometry) => {
        const pos = geometry.attributes.position;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (let i = 0; i < pos.count; i += 1) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
        return { minX, maxX, minY, maxY, minZ, maxZ, width: maxX - minX, height: maxY - minY, depth: maxZ - minZ };
      };
      const neon = window.__neon;
      const humanoid = neon?.debug?.player?.humanoid;
      check('test 37: Rae anatomy hooks are exposed',
        Boolean(humanoid && humanoid.head && humanoid.arms?.left?.elbowPivot && humanoid.arms?.right?.elbowPivot));
      if (!humanoid || !humanoid.head) return results;

      const face = humanoid.face;
      const faceBox = face?.geometry ? bounds(face.geometry) : null;
      check('test 37: Rae has a vertex-coloured face mesh on her head',
        face?.isMesh === true && face.parent === humanoid.head && face.material?.vertexColors === true
          && face.geometry.attributes.color != null,
        JSON.stringify({ mesh: Boolean(face?.isMesh), parent: face?.parent === humanoid.head, vertexColors: face?.material?.vertexColors }));
      check('test 37: the face sits on the front of the head at eye height',
        Boolean(faceBox) && faceBox.maxZ > 0.13 && faceBox.minY > 0.04 && faceBox.maxY < 0.23 && faceBox.width > 0.14,
        JSON.stringify(faceBox));

      const skull = humanoid.head.getObjectByName('rae-skull');
      const skullBox = skull?.geometry ? bounds(skull.geometry) : null;
      check('test 37: the merged skull carries two ears and a nose',
        Boolean(skullBox) && skullBox.width > 0.36 && skullBox.maxZ > 0.17
          && Math.abs(skullBox.maxX + skullBox.minX) < 0.02,
        JSON.stringify(skullBox));

      const hair = humanoid.head.getObjectByName('rae-hair');
      const hairBox = hair?.geometry ? bounds(hair.geometry) : null;
      const hairLow = hairBox ? hairBox.minY * hair.scale.y + hair.position.y : 0;
      check('test 37: the hairline is raised above the face',
        Boolean(hairBox) && hairLow > 0.2 && (!faceBox || hairLow > faceBox.maxY),
        JSON.stringify({ hairLow, faceTop: faceBox?.maxY }));

      const visor = humanoid.head.getObjectByName('rae-visor');
      check('test 37: the visor sits above the eye line, not over the eyes',
        Boolean(visor) && visor.position.y > 0.22 && (!faceBox || visor.position.y > faceBox.maxY),
        JSON.stringify({ visorY: visor?.position.y, faceTop: faceBox?.maxY }));

      for (const side of ['left', 'right']) {
        const hand = humanoid.hands?.[side];
        const pivot = humanoid.arms[side].elbowPivot;
        const handBox = hand?.geometry ? bounds(hand.geometry) : null;
        check(`test 37: the ${side} hand has fingers and a thumb`,
          hand?.isMesh === true && hand.parent === pivot && Boolean(handBox)
            && hand.geometry.attributes.position.count >= 96
            && handBox.height > 0.12 && handBox.width > 0.08,
          JSON.stringify({ mesh: Boolean(hand?.isMesh), parent: hand?.parent === pivot, box: handBox, vertices: hand?.geometry?.attributes?.position?.count }));
      }
      return results;
    },
  },
];
