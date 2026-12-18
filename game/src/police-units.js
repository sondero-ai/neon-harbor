// The Harbor PD foot officer: the navy uniform mesh and the short-range
// pursuit and sidearm behaviour. The class keeps its own `this`; the Police
// instance passes itself to update so the officer can read the down state.

import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from './geo.js';

const damp = THREE.MathUtils.damp;

// ---------------------------------------------------------------- officer

let officerMaterials = null;
function getOfficerMaterials() {
  if (officerMaterials) return officerMaterials;
  officerMaterials = {
    navy: new THREE.MeshStandardMaterial({ color: 0x1c2a45, roughness: 0.8, metalness: 0.08 }),
    navyDark: new THREE.MeshStandardMaterial({ color: 0x131d31, roughness: 0.85 }),
    vest: new THREE.MeshStandardMaterial({ color: 0x0d1018, roughness: 0.75, metalness: 0.12 }),
    skin: new THREE.MeshStandardMaterial({ color: 0xa77456, roughness: 0.82 }),
    skinB: new THREE.MeshStandardMaterial({ color: 0x6f4835, roughness: 0.82 }),
    cap: new THREE.MeshStandardMaterial({ color: 0x111a2c, roughness: 0.7 }),
    badge: new THREE.MeshStandardMaterial({ color: 0xffc95c, roughness: 0.3, metalness: 0.7, emissive: 0x4a3005 }),
    gun: new THREE.MeshStandardMaterial({ color: 0x2d2b36, roughness: 0.35, metalness: 0.7 }),
    limb: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
  };
  return officerMaterials;
}

export class Officer {
  constructor(scene, world, x, z, rng) {
    this.scene = scene;
    this.world = world;
    this.x = x;
    this.z = z;
    this.y = world.groundHeightAt(x, z);
    this.yaw = rng.range(0, Math.PI * 2);
    this.health = 100;
    this.speed = 0;
    this.phase = rng.range(0, Math.PI * 2);
    this.shootTimer = rng.range(0.5, 1.6);
    this.losTimer = rng.range(0, 0.3);
    this.los = false;
    this.dead = false;
    this.deadTimer = 0;
    this.removed = false;
    this.build(getOfficerMaterials(), rng);
    this.applyTransform();
  }

  build(materials, rng) {
    this.group = new THREE.Group();
    this.group.name = 'harbor-pd-officer';
    const skin = rng.chance(0.5) ? materials.skin : materials.skinB;
    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.24), materials.navyDark);
    hips.position.y = 0.92;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.3), materials.navy);
    torso.position.y = 1.28;
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.34), materials.vest);
    vest.position.y = 1.32;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.32), materials.navyDark);
    collar.position.y = 1.58;
    // Skull, ears and nose in one mesh, baked in head-local coordinates so
    // the head still reads as a single piece above the collar.
    const headGeometry = mergeGeometries([
      { geometry: new THREE.SphereGeometry(0.17, 10, 8) },
      { geometry: new THREE.SphereGeometry(0.028, 5, 4), matrix: new THREE.Matrix4().makeTranslation(-0.19, 0, 0) },
      { geometry: new THREE.SphereGeometry(0.028, 5, 4), matrix: new THREE.Matrix4().makeTranslation(0.19, 0, 0) },
      { geometry: new THREE.BoxGeometry(0.034, 0.045, 0.05), matrix: new THREE.Matrix4().makeTranslation(0, -0.01, 0.165) },
    ]);
    const head = new THREE.Mesh(headGeometry, skin);
    head.position.set(0, 1.74, 0);
    this.head = head;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.19, 0.13, 10), materials.cap);
    cap.position.y = 1.9;
    this.cap = cap;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.14), materials.cap);
    brim.position.set(0, 1.85, 0.14);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.02), materials.badge);
    badge.position.set(-0.15, 1.44, 0.165);
    this.group.add(hips, torso, vest, collar, head, cap, brim, badge);

    // Face and hands in one vertex-coloured mesh, baked in officer-group-local
    // coordinates so they share the officer's one draw. Hands are built in each
    // arm's own frame and baked through the arm's transform, so every palm is
    // flush with the real arm bottom face and follows the arm's tilt.
    const skinColor = skin.color.getHex();
    const armMatrix = (side) => new THREE.Matrix4().compose(
      new THREE.Vector3(side * 0.31, 1.32, 0.12),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.72, 0, side * -0.12)),
      new THREE.Vector3(1, 1, 1),
    );
    const anatomyParts = [
      // Face features around the head centre at y 1.74.
      { geometry: new THREE.BoxGeometry(0.05, 0.036, 0.018), matrix: new THREE.Matrix4().makeTranslation(-0.06, 1.77, 0.15), color: 0xf1e9dc },
      { geometry: new THREE.BoxGeometry(0.05, 0.036, 0.018), matrix: new THREE.Matrix4().makeTranslation(0.06, 1.77, 0.15), color: 0xf1e9dc },
      { geometry: new THREE.BoxGeometry(0.022, 0.026, 0.012), matrix: new THREE.Matrix4().makeTranslation(-0.06, 1.768, 0.162), color: 0x1a1420 },
      { geometry: new THREE.BoxGeometry(0.022, 0.026, 0.012), matrix: new THREE.Matrix4().makeTranslation(0.06, 1.768, 0.162), color: 0x1a1420 },
      { geometry: new THREE.BoxGeometry(0.062, 0.014, 0.014), matrix: new THREE.Matrix4().makeTranslation(-0.06, 1.805, 0.15), color: 0x1d171f },
      { geometry: new THREE.BoxGeometry(0.062, 0.014, 0.014), matrix: new THREE.Matrix4().makeTranslation(0.06, 1.805, 0.15), color: 0x1d171f },
      { geometry: new THREE.BoxGeometry(0.075, 0.016, 0.014), matrix: new THREE.Matrix4().makeTranslation(0, 1.695, 0.15), color: 0x7c3a3f },
    ];
    for (const side of [-1, 1]) {
      const arm = armMatrix(side);
      anatomyParts.push(
        // Palm top overlaps the arm bottom face by ~0.0175; the thumb sits on
        // the inner side toward the body.
        { geometry: new THREE.BoxGeometry(0.07, 0.085, 0.05), matrix: arm.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.305, 0)), color: skinColor },
        { geometry: new THREE.BoxGeometry(0.02, 0.04, 0.022), matrix: arm.clone().multiply(new THREE.Matrix4().makeTranslation(side * -0.05, -0.30, 0)), color: skinColor },
      );
    }
    const anatomyGeometry = mergeGeometries(anatomyParts);
    anatomyGeometry.computeBoundingBox();
    this.anatomy = new THREE.Mesh(anatomyGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    this.anatomy.castShadow = true;
    this.group.add(this.anatomy);

    // Both arms are held in a low ready position; the right hand carries the
    // sidearm so the silhouette says "police" at a glance.
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.56, 0.17), materials.navyDark);
      arm.position.set(side * 0.31, 1.32, 0.12);
      arm.rotation.x = -0.72;
      arm.rotation.z = side * -0.12;
      this.group.add(arm);
    }
    this.gun = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.26), materials.gun);
    this.gun.position.set(0.31, 1.26, 0.62);
    this.group.add(this.gun);

    this.legs = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.13, 0.9, 0);
      // Leg, shoe and sole merged in pivot-local coordinates so the shoe
      // swings with the animated leg pivot and still costs one mesh.
      const legGeometry = mergeGeometries([
        { geometry: new THREE.BoxGeometry(0.16, 0.84, 0.19), matrix: new THREE.Matrix4().makeTranslation(0, -0.42, 0), color: 0x131d31 },
        { geometry: new THREE.BoxGeometry(0.17, 0.09, 0.28), matrix: new THREE.Matrix4().makeTranslation(0, -0.84, 0.05), color: 0x141821 },
        { geometry: new THREE.BoxGeometry(0.175, 0.03, 0.29), matrix: new THREE.Matrix4().makeTranslation(0, -0.88, 0.05), color: 0x0c0e14 },
      ]);
      legGeometry.computeBoundingBox();
      const leg = new THREE.Mesh(legGeometry, materials.limb);
      pivot.add(leg);
      this.group.add(pivot);
      this.legs.push(pivot);
    }
    this.group.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    this.scene.add(this.group);
  }

  get muzzle() {
    return {
      x: this.x + Math.sin(this.yaw) * 0.66,
      y: this.y + 1.33,
      z: this.z + Math.cos(this.yaw) * 0.66,
    };
  }

  applyTransform() {
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.yaw;
  }

  update(dt, player, police) {
    if (this.removed) return;
    if (this.dead) {
      this.deadTimer -= dt;
      this.group.rotation.z = damp(this.group.rotation.z, Math.PI / 2, 7, dt);
      this.group.position.y = damp(this.group.position.y, this.y - 0.28, 3.5, dt);
      if (this.deadTimer <= 0) this.remove();
      return;
    }
    const dx = player.position.x - this.x;
    const dz = player.position.z - this.z;
    const distance = Math.hypot(dx, dz);
    const targetYaw = Math.atan2(dx, dz);
    this.yaw += Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw)) * (1 - Math.exp(-10 * dt));

    let move = 0;
    if (!police.down && distance > 3.2) {
      const speed = distance > 16 ? 4.6 : 3.3;
      move = 1;
      this.phase += dt * (5.4 + speed * 0.7);
      const step = speed * dt;
      const nx = this.x + (dx / Math.max(0.001, distance)) * step;
      const nz = this.z + (dz / Math.max(0.001, distance)) * step;
      const full = this.world.resolveCircle(nx, nz, 0.38);
      if (Math.hypot(full.x - nx, full.z - nz) < 0.01) {
        this.x = full.x;
        this.z = full.z;
      } else {
        const slideX = this.world.resolveCircle(nx, this.z, 0.38);
        if (Math.abs(slideX.x - nx) < 0.01 && Math.abs(slideX.z - this.z) < 0.01) {
          this.x = slideX.x;
        } else {
          const slideZ = this.world.resolveCircle(this.x, nz, 0.38);
          if (Math.abs(slideZ.z - nz) < 0.01 && Math.abs(slideZ.x - this.x) < 0.01) this.z = slideZ.z;
        }
      }
    } else if (!police.down && distance < 12) {
      // Hold the perimeter but keep shuffling so they are not statues.
      this.phase += dt * 3.2;
      move = 0.35;
    }

    this.legs[0].rotation.x = Math.sin(this.phase) * 0.58 * move;
    this.legs[1].rotation.x = Math.sin(this.phase + Math.PI) * 0.58 * move;
    this.y = damp(this.y, this.world.groundHeightAt(this.x, this.z), 16, dt);
    this.speed = move * (distance > 16 ? 4.6 : 3.3);
    this.applyTransform();
  }

  remove() {
    this.removed = true;
    this.scene.remove(this.group);
  }
}
