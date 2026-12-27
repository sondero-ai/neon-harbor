// Harbor Works: the container terminal district, its freight contracts and
// the adaptive-resolution surface, plus the Build 1.0.16 title text.
export const groups = [
  {
    name: 'test 42: the Harbor Works terminal stands on the south beach',
    shot: 'harbor',
    body: function harborDistrict() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const world = neon?.debug?.world;
      const harbor = neon?.harbor;
      check('test 42: harbor hooks are exposed', Boolean(world && harbor && harbor.bounds));
      if (!world || !harbor) return results;

      check('test 42: the yard holds containers, two cranes, forklifts and a ship',
        harbor.containers >= 24 && harbor.cranes === 2 && harbor.forklifts === 3 && harbor.ship === true,
        JSON.stringify(harbor));
      check('test 42: the pad is the yard ground height',
        world.onHarborYard(-187, 217) === true
          && Math.abs(world.groundHeightAt(-187, 217) - harbor.bounds.padY) < 1e-6
          && world.onHarborYard(-187, 150) === false,
        `ground=${world.groundHeightAt(-187, 217)}`);
      check('test 42: container stacks and the fence collide, the east gate is open',
        world.collides(-220, 199.4, 0.45) === true
          && world.collides(-187, 196, 0.45) === true
          && world.collides(-148, 215, 0.45) === false,
        JSON.stringify({
          stack: world.collides(-220, 199.4, 0.45),
          fence: world.collides(-187, 196, 0.45),
          gate: world.collides(-148, 215, 0.45),
        }));
      const scene = neon.scene;
      check('test 42: yard, sign, trolleys, forklift and ship are in the scene',
        Boolean(scene.getObjectByName('harbor-works-yard'))
          && Boolean(scene.getObjectByName('harbor-works-sign'))
          && Boolean(scene.getObjectByName('harbor-crane-trolley'))
          && Boolean(scene.getObjectByName('harbor-yard-forklift'))
          && Boolean(scene.getObjectByName('harbor-cargo-ship')));
      const yard = scene.getObjectByName('harbor-works-yard');
      check('test 42: the static yard is one merged vertex-coloured mesh',
        yard?.isMesh === true && yard.material?.vertexColors === true
          && yard.geometry.attributes.color != null
          && yard.geometry.attributes.position.count > 3000,
        JSON.stringify({ vertices: yard?.geometry?.attributes?.position?.count }));
      check('test 42: the title panel reads Build 1.0.16',
        document.body.textContent.includes('Build 1.0.16'));
      return results;
    },
  },
  {
    name: 'test 43: a Harbor Works freight contract pays and persists',
    shot: 'harbor',
    body: function harborContractFlow() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const player = neon?.debug?.player;
      const vehicles = neon?.debug?.vehicles;
      check('test 43: freight hooks are exposed', Boolean(player && vehicles && neon.harbor));
      if (!player || !vehicles) return results;

      neon.newGame();
      neon.advance(0.2);
      const cashBefore = neon.combat.cash;
      const truck = vehicles.spawn('pickup', { x: -166, z: 214, yaw: Math.PI / 2 });
      player.teleport(-166, 217.5, 0, 0);
      player.enterVehicle(truck);
      neon.advance(0.3);
      const active = neon.harbor.jobs.active;
      check('test 43: driving into the dispatch ring loads the first contract',
        Boolean(active) && active.contract === 'foundry-steel' && active.timer > 60,
        JSON.stringify(neon.harbor.jobs));
      check('test 43: the challenge card names the freight run',
        neon.activities.challenge?.title === 'Harbor Works'
          && String(neon.activities.challenge?.sub || '').includes('FOUNDRY GATE'),
        JSON.stringify(neon.activities.challenge));

      truck.position.set(324, truck.position.y, 216);
      neon.advance(0.3);
      const jobs = neon.harbor.jobs;
      check('test 43: delivery pays, records the run and rotates the contract',
        jobs.active === null && jobs.done === 1 && jobs.best > 0 && jobs.next === 'motor-parts'
          && neon.combat.cash > cashBefore + 1400,
        JSON.stringify({ jobs, cash: neon.combat.cash, cashBefore }));

      neon.saveGame();
      neon.debug.activities.harborDone = 0;
      neon.debug.activities.harborBest = 0;
      neon.continueGame();
      check('test 43: Continue restores the freight record from the save',
        neon.harbor.jobs.done === 1 && neon.harbor.jobs.best > 0,
        JSON.stringify(neon.harbor.jobs));
      return results;
    },
  },
  {
    name: 'test 44: the harbor shot stays inside the draw-call budget',
    shot: 'harbor',
    body: function harborBudget() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const stats = neon.renderStats();
      check('test 44: harbor main-pass draws stay at or below the 430 ceiling',
        stats.main > 0 && stats.main <= 430,
        JSON.stringify(stats));
      check('test 44: adaptive resolution is exposed and idle on a frozen shot',
        neon.performance?.adaptiveScale === 1 && neon.performance?.pixelRatio > 0,
        JSON.stringify(neon.performance));
      neon.debug.player.teleport(-187, 217, 0, 0);
      neon.advance(0.2);
      check('test 44: the HUD names the Harbor Works district and yard',
        neon.state?.district === 'Harbor Works' && neon.state?.street === 'FREIGHT YARD',
        JSON.stringify({ district: neon.state?.district, street: neon.state?.street }));
      return results;
    },
  },
  {
    name: 'test 45: the city limits are visible walls, and the gate sign reads from the road',
    shot: 'harbor',
    body: function cityLimits() {
      const results = [];
      const check = (name, ok, detail = '') => {
        results.push({ name, ok: ok === true, detail: ok === true ? '' : String(detail || '') });
      };
      const neon = window.__neon;
      const world = neon?.debug?.world;
      const limits = world?.cityLimits;
      check('test 45: the city-limits barrier is built and exposed', Boolean(limits), JSON.stringify(limits));
      if (!world || !limits) return results;

      const mesh = neon.scene.getObjectByName('city-limits');
      check('test 45: the limits merge into one vertex-coloured mesh',
        mesh?.isMesh === true && mesh.material?.vertexColors === true
          && mesh.geometry.attributes.color != null
          && mesh.geometry.attributes.position.count > 600,
        JSON.stringify({ vertices: mesh?.geometry?.attributes?.position?.count }));
      check('test 45: the three hoardings sit on the world bounds',
        limits.eastAt < 356 && limits.eastAt > 350
          && limits.northAt < 248 && limits.northAt > 242
          && limits.southAt > -248 && limits.southAt < -242,
        JSON.stringify(limits));

      // Every road mouth is walled: a car cannot reach the invisible clamp.
      const mouths = [];
      for (const z of [-243, -189, -135, -81, -27, 27, 81, 135, 189, 243]) mouths.push([limits.eastAt - 0.6, z]);
      for (const x of [-135, -81, -27, 27, 81, 135, 189, 243, 297, 351]) {
        mouths.push([x, limits.northAt - 0.6]);
        mouths.push([x, limits.southAt + 0.6]);
      }
      const open = mouths.filter(([x, z]) => !world.collides(x, z, 0.42)).length;
      check('test 45: every road mouth meets a solid barrier', open === 0, `${open} open mouth(s)`);

      // Physically drive a real car at the east limit and confirm it stops at
      // the wall face, with the barrier in front of it rather than empty road.
      neon.newGame();
      neon.advance(0.2);
      const player = neon.debug.player;
      const vehicles = neon.debug.vehicles;
      const car = vehicles.spawn('pickup', { x: 300, z: 27, yaw: Math.PI / 2 });
      player.teleport(300, 27, 0, 0);
      player.enterVehicle(car);
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
      for (let i = 0; i < 300; i += 1) neon.advance(1 / 60);
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true }));
      const stoppedBeforeClamp = car.position.x < limits.eastAt - 0.9 && car.position.x > limits.eastAt - 4;
      check('test 45: a car driving east stops at the visible wall, not the invisible clamp',
        stoppedBeforeClamp,
        JSON.stringify({ end: [+car.position.x.toFixed(2), +car.position.z.toFixed(2)], wall: limits.eastAt }));
      check('test 45: the car is still drivable after the stop (not wedged in a seam)',
        Number.isFinite(car.position.x) && Math.abs(car.position.z - 27) < 1.2,
        JSON.stringify({ z: +car.position.z.toFixed(2) }));
      player.exitVehicle();
      vehicles.remove(car);

      // The gate sign has two single-sided faces, so the name is not mirrored
      // from either side. A DoubleSide plane would be, which is the bug this
      // pins: one face toward the road, one toward the yard.
      const roadSign = neon.scene.getObjectByName('harbor-works-sign');
      const yardSign = neon.scene.getObjectByName('harbor-works-sign-yard');
      check('test 45: the gate sign faces both ways with separate single-sided planes',
        roadSign?.material?.side === 0 && yardSign?.material?.side === 0
          && Math.abs(roadSign.rotation.y - Math.PI / 2) < 1e-6
          && Math.abs(yardSign.rotation.y + Math.PI / 2) < 1e-6
          && Math.abs(roadSign.position.x - yardSign.position.x) < 0.1,
        JSON.stringify({
          roadSide: roadSign?.material?.side, yardSide: yardSign?.material?.side,
          roadYaw: roadSign?.rotation?.y, yardYaw: yardSign?.rotation?.y,
        }));
      return results;
    },
  },
];
