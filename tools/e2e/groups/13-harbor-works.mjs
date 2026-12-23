// Harbor Works: the container terminal district, its freight contracts and
// the adaptive-resolution surface, plus the Build 1.0.13 title text.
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
      check('test 42: the title panel reads Build 1.0.13',
        document.body.textContent.includes('Build 1.0.13'));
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
];
