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
  {
    name: 'test 38: the crowd has faces, hands and shoes',
    shot: 'street',
    body: function crowdAnatomy() {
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
      const traffic = neon?.debug?.traffic;
      const crowd = traffic?.crowd;
      check('test 38: crowd hooks are exposed', Boolean(traffic && crowd?.meshes && typeof crowd.write === 'function'));
      if (!crowd?.meshes) return results;
      const paired = Array.isArray(crowd.paired) ? crowd.paired : [];
      check('test 38: the crowd renders face, hands and shoes',
        Boolean(crowd.meshes.face && crowd.meshes.hands && crowd.meshes.shoes)
          && crowd.meshes.face.instanceMatrix.count === 168
          && crowd.meshes.hands.instanceMatrix.count === 336
          && crowd.meshes.shoes.instanceMatrix.count === 336
          && paired.includes('hands') && paired.includes('shoes'),
        JSON.stringify({ counts: { face: crowd.meshes.face?.instanceMatrix.count, hands: crowd.meshes.hands?.instanceMatrix.count, shoes: crowd.meshes.shoes?.instanceMatrix.count }, paired }));

      const ped = traffic.spawnPed({ x: -63, z: 30.4, yaw: 0, mode: 'idle', armed: false });
      check('test 38: a pedestrian spawns', Boolean(ped));
      if (!ped) return results;
      const s = ped.slot;
      crowd.write(ped);
      const scaleAt = (name, index) => {
        const e = crowd.meshes[name].instanceMatrix.array;
        const o = index * 16;
        return Math.abs(e[o]) + Math.abs(e[o + 5]) + Math.abs(e[o + 10]);
      };
      const same = (a, ia, b, ib) => {
        const ea = crowd.meshes[a].instanceMatrix.array;
        const eb = crowd.meshes[b].instanceMatrix.array;
        for (let k = 0; k < 16; k += 1) if (Math.abs(ea[ia * 16 + k] - eb[ib * 16 + k]) > 1e-4) return false;
        return true;
      };
      check('test 38: face, hands and shoes are written for a pedestrian',
        scaleAt('face', s) > 0.1 && scaleAt('hands', s * 2) > 0.1 && scaleAt('hands', s * 2 + 1) > 0.1
          && scaleAt('shoes', s * 2) > 0.1 && scaleAt('shoes', s * 2 + 1) > 0.1,
        JSON.stringify({ face: scaleAt('face', s), handL: scaleAt('hands', s * 2), handR: scaleAt('hands', s * 2 + 1), shoeL: scaleAt('shoes', s * 2), shoeR: scaleAt('shoes', s * 2 + 1) }));
      check('test 38: the face, hands and shoes follow the head, arms and legs',
        same('face', s, 'head', s) && same('hands', s * 2, 'forearmLeft', s) && same('hands', s * 2 + 1, 'forearmRight', s)
          && same('shoes', s * 2, 'shinLeft', s) && same('shoes', s * 2 + 1, 'shinRight', s));

      ped.sitting = true;
      crowd.write(ped);
      check('test 38: a seated pedestrian keeps face, hands and shoes',
        scaleAt('face', s) > 0.1 && scaleAt('hands', s * 2) > 0.1 && scaleAt('hands', s * 2 + 1) > 0.1
          && scaleAt('shoes', s * 2) > 0.1 && scaleAt('shoes', s * 2 + 1) > 0.1);
      ped.sitting = false;
      ped.fall = 1;
      ped.hat = true;
      crowd.write(ped);
      check('test 38: a fallen, hatted pedestrian keeps face, hands and shoes',
        scaleAt('face', s) > 0.1 && scaleAt('hands', s * 2) > 0.1 && scaleAt('shoes', s * 2 + 1) > 0.1);
      ped.fall = 0;

      crowd.hide(s);
      check('test 38: hiding a pedestrian hides both paired instances',
        scaleAt('face', s) === 0 && scaleAt('hands', s * 2) === 0 && scaleAt('hands', s * 2 + 1) === 0
          && scaleAt('shoes', s * 2) === 0 && scaleAt('shoes', s * 2 + 1) === 0);
      traffic.despawnPed(ped);

      const headBox = bounds(crowd.meshes.head.geometry);
      check('test 38: the head geometry carries ears and a nose', headBox.width > 0.34 && headBox.maxZ > 0.16, JSON.stringify(headBox));
      const hairBox = bounds(crowd.meshes.hair.geometry);
      const faceBox = bounds(crowd.meshes.face.geometry);
      check('test 38: the hairline is raised above the face band and below a hat',
        hairBox.minY > 0.2 && hairBox.minY > faceBox.maxY && faceBox.maxY + 1.36 < 1.61,
        JSON.stringify({ hairline: hairBox.minY, faceTop: faceBox.maxY, hatBottom: 1.61 - 1.36 }));
      return results;
    },
  },
  {
    name: 'test 39: foot officers have complete faces and hands',
    shot: 'street',
    body: function officerAnatomy() {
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
      const police = neon?.debug?.police;
      const player = neon?.debug?.player;
      check('test 39: police hooks are exposed', Boolean(police && typeof police.spawnOfficerAt === 'function' && player));
      if (!police || !player) return results;
      const officer = police.spawnOfficerAt(player.position.x + 6, player.position.z + 2, Math.PI, 'QA 39');
      check('test 39: an officer spawns', Boolean(officer));
      if (!officer) return results;
      const anatomy = officer.anatomy;
      check('test 39: the officer has a merged vertex-coloured anatomy mesh',
        anatomy?.isMesh === true && anatomy.parent === officer.group && anatomy.material?.vertexColors === true
          && anatomy.geometry.attributes.color != null,
        JSON.stringify({ mesh: Boolean(anatomy?.isMesh), parent: anatomy?.parent === officer.group, vertexColors: anatomy?.material?.vertexColors }));
      if (anatomy) {
        const box = bounds(anatomy.geometry);
        check('test 39: the anatomy mesh spans the face and the arm ends',
          box.maxY > 1.7 && box.maxZ > 0.25 && box.minY < 1.1 && box.width > 0.6, JSON.stringify(box));
        const handRegion = (sign) => {
          const pos = anatomy.geometry.attributes.position;
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity, count = 0;
          for (let i = 0; i < pos.count; i += 1) {
            const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
            if (sign * x < 0.2 || y > 1.2) continue;
            count += 1;
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
            if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
          }
          return { count, minX, maxX, minY, maxY, minZ, maxZ };
        };
        const right = handRegion(1), left = handRegion(-1);
        check('test 39: both hands sit at the real arm ends, not floating',
          right.count > 0 && left.count > 0
            && right.minY > 1.0 && right.maxY < 1.16 && right.minZ > 0.26 && right.maxZ < 0.40 && right.minX > 0.2 && right.maxX < 0.34
            && left.minY > 1.0 && left.maxY < 1.16 && left.minZ > 0.26 && left.maxZ < 0.40 && left.minX > -0.34 && left.maxX < -0.2,
          JSON.stringify({ right, left }));
      }
      const head = officer.head;
      const headBox = head?.isMesh ? bounds(head.geometry) : null;
      check('test 39: the officer head mesh carries two ears',
        Boolean(headBox) && headBox.width > 0.36, JSON.stringify(headBox));
      const cap = officer.cap;
      const capBottom = (cap?.position?.y ?? 0) - 0.065;
      check('test 39: the officer cap sits above the face', Boolean(cap) && capBottom > 1.8,
        JSON.stringify({ capY: cap?.position?.y, capBottom }));
      const legBoxes = (officer.legs ?? []).map((pivot) => {
        const leg = pivot.children.find((child) => child.isMesh && child.geometry?.attributes?.position);
        return leg ? bounds(leg.geometry) : null;
      });
      check('test 39: the shoes ride on both leg pivots',
        legBoxes.length === 2 && legBoxes.every((b) => b && b.minY < -0.88 && b.maxZ > 0.15 && b.height > 0.88),
        JSON.stringify(legBoxes));
      return results;
    },
  },
  {
    name: 'test 40: mission enforcers have complete faces and hands',
    shot: 'street',
    body: function thugAnatomy() {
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
      const missions = neon?.debug?.missions;
      const player = neon?.debug?.player;
      check('test 40: mission hooks are exposed', Boolean(missions && typeof missions.spawnStagedEnemy === 'function' && player));
      if (!missions || !player) return results;
      const thug = missions.spawnStagedEnemy(player.position.x + 7, player.position.z + 1);
      check('test 40: an enforcer spawns', Boolean(thug));
      if (!thug) return results;
      const anatomy = thug.anatomy;
      check('test 40: the enforcer has a merged vertex-coloured anatomy mesh on its head',
        anatomy?.isMesh === true && anatomy.parent === thug.head && anatomy.material?.vertexColors === true
          && anatomy.geometry.attributes.color != null,
        JSON.stringify({ mesh: Boolean(anatomy?.isMesh), parent: anatomy?.parent === thug.head, vertexColors: anatomy?.material?.vertexColors }));
      if (anatomy) {
        const box = bounds(anatomy.geometry);
        check('test 40: the anatomy face sits on the front of the head',
          box.maxY > 0.15 && box.maxZ > 0.14 && box.minY < 0.1 && box.width > 0.15, JSON.stringify(box));
      }
      const armBoxes = [thug.arms?.left, thug.arms?.right].map((arm) => {
        const mesh = arm?.elbow?.children?.find((child) => child.isMesh && child.geometry?.attributes?.position);
        if (!mesh) return null;
        return { ...bounds(mesh.geometry), color: mesh.geometry.attributes.color != null, parent: mesh.parent === arm.elbow };
      });
      check('test 40: both forearms carry hands attached to the elbow pivots',
        armBoxes.length === 2 && armBoxes.every((b) => b && b.parent && b.color && b.minY < -0.33 && b.height > 0.33),
        JSON.stringify(armBoxes));
      const headMesh = thug.headMesh;
      const headBox = headMesh?.isMesh ? bounds(headMesh.geometry) : null;
      check('test 40: the enforcer head mesh carries two ears',
        Boolean(headBox) && headBox.width > 0.36, JSON.stringify(headBox));
      const hair = thug.hair;
      const hairBox = hair?.geometry ? bounds(hair.geometry) : null;
      const hairLow = hairBox ? hairBox.minY * (hair.scale?.y ?? 1) + (hair.position?.y ?? 0) : 0;
      check('test 40: the enforcer hairline is raised above the face', Boolean(hairBox) && hairLow > 0.2, JSON.stringify({ hairLow }));
      return results;
    },
  },
  {
    name: 'test 41: the title shows the release build',
    shot: 'street',
    body: function buildText() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const label = document.querySelector('.title-side strong')?.textContent ?? '';
      check('test 41: the title shows Build 1.0.11', label === 'Build 1.0.11', label);
      const html = document.documentElement.innerHTML.includes('Build 1.0.11');
      check('test 41: the served page carries Build 1.0.11', html, label);
      return results;
    },
  },
];
