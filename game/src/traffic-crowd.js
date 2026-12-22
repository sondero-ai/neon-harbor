// The pedestrian renderer: instanced meshes (torso, head, hair, face, upper
// arms, forearms, hands, thighs, shins, shoes, hat, bag, cigarette, phone)
// sharing one fixed 168-slot pool, so any number of live walkers costs the
// same handful of draw calls. Split limbs give real elbow and knee bends,
// which is what makes seated poses read as sitting instead of levitating.
// Hands and shoes are paired: two instances per pedestrian (left then right).
// Traffic owns the slots and simulation; this module only writes matrices and
// colours.

import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from './geo.js';
import { limbGeometry, shoeGeometry, torsoGeometry } from './body-geometry.js';

export const MAX_PEDS = 168;
export const CROWD_PAIRED = ['hands', 'shoes'];
const TAU = Math.PI * 2;

export class Crowd {
  constructor(scene, capacity = MAX_PEDS) {
    this.capacity = capacity;
    this.paired = CROWD_PAIRED;
    this.meshes = {};

    const torsoGeo = torsoGeometry(0.42, 0.56, 0.27);
    torsoGeo.translate(0, 0.27, 0);
    // Skull, ears, nose and neck merged in head-local coordinates; the
    // instance colour supplies the skin tone.
    const headGeometry = mergeGeometries([
      {
        geometry: new THREE.SphereGeometry(0.157, 12, 9),
        matrix: new THREE.Matrix4().compose(
          new THREE.Vector3(0, 0.16, 0),
          new THREE.Quaternion(),
          new THREE.Vector3(0.94, 1.03, 0.92),
        ),
      },
      { geometry: new THREE.SphereGeometry(0.03, 5, 4), matrix: new THREE.Matrix4().makeTranslation(-0.152, 0.17, 0) },
      { geometry: new THREE.SphereGeometry(0.03, 5, 4), matrix: new THREE.Matrix4().makeTranslation(0.152, 0.17, 0) },
      { geometry: new THREE.BoxGeometry(0.032, 0.04, 0.05), matrix: new THREE.Matrix4().makeTranslation(0, 0.145, 0.155) },
      { geometry: new THREE.CylinderGeometry(0.05, 0.058, 0.12, 6), matrix: new THREE.Matrix4().makeTranslation(0, -0.01, 0) },
    ]);
    headGeometry.computeBoundingBox();
    // The hair cap stops at the brow line so the face band stays open.
    const hairGeometry = new THREE.SphereGeometry(0.165, 12, 7, 0, TAU, 0, Math.PI * 0.36);
    hairGeometry.translate(0, 0.17, 0);
    // Eyes, brows and mouth in head-local coordinates, baked vertex colours.
    const faceGeometry = mergeGeometries([
      { geometry: new THREE.BoxGeometry(0.04, 0.03, 0.016), matrix: new THREE.Matrix4().makeTranslation(-0.058, 0.185, 0.14), color: 0xf1e9dc },
      { geometry: new THREE.BoxGeometry(0.04, 0.03, 0.016), matrix: new THREE.Matrix4().makeTranslation(0.058, 0.185, 0.14), color: 0xf1e9dc },
      { geometry: new THREE.BoxGeometry(0.018, 0.022, 0.01), matrix: new THREE.Matrix4().makeTranslation(-0.058, 0.184, 0.15), color: 0x1a1420 },
      { geometry: new THREE.BoxGeometry(0.018, 0.022, 0.01), matrix: new THREE.Matrix4().makeTranslation(0.058, 0.184, 0.15), color: 0x1a1420 },
      { geometry: new THREE.BoxGeometry(0.05, 0.012, 0.012), matrix: new THREE.Matrix4().makeTranslation(-0.058, 0.21, 0.14), color: 0x1d171f },
      { geometry: new THREE.BoxGeometry(0.05, 0.012, 0.012), matrix: new THREE.Matrix4().makeTranslation(0.058, 0.21, 0.14), color: 0x1d171f },
      { geometry: new THREE.BoxGeometry(0.06, 0.014, 0.012), matrix: new THREE.Matrix4().makeTranslation(0, 0.105, 0.138), color: 0x7c3a3f },
    ]);
    faceGeometry.computeBoundingBox();
    const armGeometry = limbGeometry(0.068, 0.054, 0.27);
    const forearmGeometry = limbGeometry(0.054, 0.042, 0.24);
    // One hand (palm + thumb) at the arm tip in the arm's own frame.
    const handGeometry = mergeGeometries([
      { geometry: new THREE.BoxGeometry(0.05, 0.07, 0.035), matrix: new THREE.Matrix4().makeTranslation(0, -0.26, 0.01) },
      { geometry: new THREE.BoxGeometry(0.016, 0.03, 0.018), matrix: new THREE.Matrix4().makeTranslation(0.03, -0.25, 0.01) },
    ]);
    const thighGeometry = limbGeometry(0.09, 0.07, 0.42, 1.15);
    const shinGeometry = limbGeometry(0.07, 0.052, 0.38, 1.13);
    // One shoe (upper + sole) at the foot in the leg's own frame.
    const shoeGeo = shoeGeometry(0.155, 0.12, 0.28);
    shoeGeo.translate(0, -0.415, 0.045);
    const hatGeometry = new THREE.CylinderGeometry(0.15, 0.185, 0.1, 8);
    hatGeometry.translate(0, 0.05, 0);
    // A shopping bag hangs from the right hand on the walk to the food court.
    const bagGeometry = new THREE.BoxGeometry(0.22, 0.2, 0.12);
    // A lit cigarette in the right hand; the tip points forward and slightly up.
    const cigGeometry = new THREE.BoxGeometry(0.03, 0.03, 0.12);
    cigGeometry.translate(0, 0, 0.06);
    // A phone held in both hands: dark slab with a lit screen facing up.
    const phoneGeometry = mergeGeometries([
      { geometry: new THREE.BoxGeometry(0.085, 0.016, 0.17), color: 0x14121c },
      { geometry: new THREE.BoxGeometry(0.074, 0.006, 0.155), matrix: new THREE.Matrix4().makeTranslation(0, 0.01, 0), color: 0xbfe8ff },
    ]);

    const makeMaterial = (roughness, metalness = 0.02) => new THREE.MeshStandardMaterial({ roughness, metalness });
    const materials = {
      torso: makeMaterial(0.88),
      head: makeMaterial(0.7),
      hair: makeMaterial(0.96),
      face: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
      arm: makeMaterial(0.9),
      hand: makeMaterial(0.85),
      leg: makeMaterial(0.92),
      shoe: makeMaterial(0.85),
      hat: makeMaterial(0.82),
      bag: makeMaterial(0.8),
    };

    const parts = {
      torso: [torsoGeo, materials.torso],
      head: [headGeometry, materials.head],
      hair: [hairGeometry, materials.hair],
      face: [faceGeometry, materials.face],
      armLeft: [armGeometry, materials.arm],
      armRight: [armGeometry, materials.arm],
      forearmLeft: [forearmGeometry, materials.arm],
      forearmRight: [forearmGeometry, materials.arm],
      hands: [handGeometry, materials.hand],
      thighLeft: [thighGeometry, materials.leg],
      thighRight: [thighGeometry, materials.leg],
      shinLeft: [shinGeometry, materials.leg],
      shinRight: [shinGeometry, materials.leg],
      shoes: [shoeGeo, materials.shoe],
      hat: [hatGeometry, materials.hat],
      bag: [bagGeometry, materials.bag],
      cig: [cigGeometry, new THREE.MeshBasicMaterial({ color: 0xffcf8a })],
      phone: [phoneGeometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })],
    };

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const paired = new Set(CROWD_PAIRED);
    for (const [name, [geometry, material]] of Object.entries(parts)) {
      const count = paired.has(name) ? capacity * 2 : capacity;
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      for (let i = 0; i < count; i += 1) {
        mesh.setMatrixAt(i, zero);
        mesh.setColorAt(i, new THREE.Color(0xffffff));
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
      this.meshes[name] = mesh;
    }
    this.zero = zero;
    this._base = new THREE.Matrix4();
    this._local = new THREE.Matrix4();
    this._out = new THREE.Matrix4();
    this._position = new THREE.Vector3();
    this._scale = new THREE.Vector3();
    this._quaternion = new THREE.Quaternion();
    this._euler = new THREE.Euler();
    this._color = new THREE.Color();
  }

  setColors(slot, spec) {
    this.meshes.torso.setColorAt(slot, this._color.setHex(spec.cloth));
    for (const name of ['armLeft', 'armRight', 'forearmLeft', 'forearmRight']) {
      this.meshes[name].setColorAt(slot, this._color.setHex(spec.cloth).multiplyScalar(0.86));
    }
    for (const name of ['thighLeft', 'thighRight', 'shinLeft', 'shinRight']) {
      this.meshes[name].setColorAt(slot, this._color.setHex(spec.pants));
    }
    this.meshes.head.setColorAt(slot, this._color.setHex(spec.skin));
    this.meshes.hair.setColorAt(slot, this._color.setHex(spec.hair));
    this.meshes.face.setColorAt(slot, this._color.setHex(0xffffff));
    this.meshes.hands.setColorAt(slot * 2, this._color.setHex(spec.skin));
    this.meshes.hands.setColorAt(slot * 2 + 1, this._color.setHex(spec.skin));
    this.meshes.shoes.setColorAt(slot * 2, this._color.setHex(spec.pants).multiplyScalar(0.45));
    this.meshes.shoes.setColorAt(slot * 2 + 1, this._color.setHex(spec.pants).multiplyScalar(0.45));
    this.meshes.hat.setColorAt(slot, this._color.setHex(spec.hatColor));
    this.meshes.bag.setColorAt(slot, this._color.setHex(spec.bagColor ?? 0x3a2a44));
    for (const mesh of Object.values(this.meshes)) mesh.instanceColor.needsUpdate = true;
  }

  hide(slot) {
    for (const [name, mesh] of Object.entries(this.meshes)) {
      if (CROWD_PAIRED.includes(name)) {
        mesh.setMatrixAt(slot * 2, this.zero);
        mesh.setMatrixAt(slot * 2 + 1, this.zero);
      } else {
        mesh.setMatrixAt(slot, this.zero);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  write(ped) {
    if (!ped.active) return;
    const slot = ped.slot;
    const seated = Boolean(ped.sitting);
    const bob = seated ? 0 : Math.abs(Math.sin(ped.phase)) * 0.034 * ped.motion;
    const scale = ped.scale;
    const fall = ped.fall ?? 0;
    this._euler.set(-fall * 1.45, ped.yaw, 0);
    this._quaternion.setFromEuler(this._euler);
    this._position.set(ped.x, ped.y + bob + 0.12 * fall, ped.z);
    this._scale.set(scale, scale, scale);
    this._base.compose(this._position, this._quaternion, this._scale);

    // Deterministic per-person variety: some sitters scroll a phone, some
    // rest hands on thighs, leg spread and slouch vary by slot.
    const variant = (slot * 37) % 10;
    const onPhone = seated && variant < 4;
    const spread = 0.09 + (variant % 3) * 0.025;
    const slouch = seated ? 0.05 + (variant % 4) * 0.022 : 0.04;
    const headPitch = onPhone ? 0.42 : seated ? 0.1 : 0;
    const hipY = seated ? 0.56 : 0.83;
    const shoulderY = seated ? 1.02 : 1.3;

    this.writePart('torso', slot, 0, seated ? 0.56 : 0.84, seated ? -0.03 : 0, slouch);
    const headY = seated ? 1.06 : 1.36;
    const headZ = seated ? 0.02 : 0;
    this.writePart('head', slot, 0, headY, headZ, headPitch);
    this.writePart('hair', slot, 0, headY + 0.01, headZ, headPitch);
    this.writePart('face', slot, 0, headY, headZ, headPitch);

    // Legs with a real knee: thigh from the hip, shin and shoe chained from
    // the knee point, so a seated shin drops to a flat foot on the floor.
    for (const side of [1, -1]) {
      const name = side > 0 ? 'Left' : 'Right';
      const phase = ped.phase + (side > 0 ? 0 : Math.PI);
      const thighAngle = seated
        ? -1.42 + (side > 0 ? 0 : 0.07)
        : Math.sin(phase) * 0.6 * ped.motion;
      const kneeBend = seated
        ? 1.34 + (side > 0 ? 0 : -0.1)
        : Math.max(0, Math.sin(phase + 0.8)) * 0.75 * ped.motion;
      const hipX = side * (seated ? spread : 0.102);
      this.writePart(`thigh${name}`, slot, hipX, hipY, 0, thighAngle);
      const kneeY = hipY - Math.cos(thighAngle) * 0.42;
      const kneeZ = -Math.sin(thighAngle) * 0.42;
      const shinAngle = thighAngle + kneeBend;
      this.writePart(`shin${name}`, slot, hipX, kneeY, kneeZ, shinAngle);
      this.writePart('shoes', slot * 2 + (side > 0 ? 0 : 1), hipX, kneeY, kneeZ, shinAngle);
    }

    // Arms with a real elbow. Walking swings from the shoulder with a soft
    // elbow; seated hands rest on the thighs, or both come together in the
    // lap holding a phone with the head bowed over it.
    for (const side of [1, -1]) {
      const name = side > 0 ? 'Left' : 'Right';
      const phase = ped.phase + (side > 0 ? Math.PI : 0);
      let shoulderAngle;
      let elbowBend;
      let shoulderX = side * 0.262;
      if (onPhone) {
        shoulderAngle = -0.34;
        elbowBend = -1.18;
        shoulderX = side * 0.21;
      } else if (seated) {
        shoulderAngle = -0.3;
        elbowBend = -0.72;
      } else {
        shoulderAngle = Math.sin(phase) * 0.47 * ped.motion;
        elbowBend = -0.22 - Math.max(0, Math.sin(phase)) * 0.3 * ped.motion;
      }
      this.writePart(`arm${name}`, slot, shoulderX, shoulderY, 0, shoulderAngle);
      const elbowY = shoulderY - Math.cos(shoulderAngle) * 0.27;
      const elbowZ = -Math.sin(shoulderAngle) * 0.27;
      const forearmAngle = shoulderAngle + elbowBend;
      this.writePart(`forearm${name}`, slot, shoulderX, elbowY, elbowZ, forearmAngle);
      this.writePart('hands', slot * 2 + (side > 0 ? 0 : 1), shoulderX, elbowY, elbowZ, forearmAngle);
    }

    if (onPhone) {
      // Between the hands, screen tilted up toward the bowed head, with a
      // faint thumb-scroll bob from the walk phase clock.
      const tap = Math.sin(ped.phase * 3.1) * 0.004;
      this.writePart('phone', slot, 0, 0.74 + tap, 0.34, -0.5);
    } else {
      this.meshes.phone.setMatrixAt(slot, this.zero);
    }
    if (ped.hat) {
      this.writePart('hat', slot, 0, seated ? 1.28 : 1.61, headZ, headPitch);
    } else {
      this.meshes.hat.setMatrixAt(slot, this.zero);
    }
    if (ped.bag) {
      this.writePart('bag', slot, -0.32, seated ? 0.66 : 0.82, 0.08, 0);
    } else {
      this.meshes.bag.setMatrixAt(slot, this.zero);
    }
    if (ped.smoking) {
      this.writePart('cig', slot, -0.30, seated ? 0.98 : 1.24, 0.16, -0.35);
    } else {
      this.meshes.cig.setMatrixAt(slot, this.zero);
    }
    for (const mesh of Object.values(this.meshes)) mesh.instanceMatrix.needsUpdate = true;
  }

  writePart(name, slot, x, y, z, rotationX) {
    this._local.makeRotationX(rotationX);
    this._local.setPosition(x, y, z);
    this._out.multiplyMatrices(this._base, this._local);
    this.meshes[name].setMatrixAt(slot, this._out);
  }
}
