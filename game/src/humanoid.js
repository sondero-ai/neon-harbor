// Rae Solano, built from low-poly parts with a proper hip / knee / shoulder /
// elbow hierarchy. The rig is deliberately simple, but the walk cycle, run
// lean, idle breath and jump tuck make her read at screenshot distance.

import * as THREE from '../vendor/three.module.js';
import { mergeGeometries } from './geo.js';
import { limbGeometry, padGeometry, shoeGeometry, torsoGeometry } from './body-geometry.js';

const damp = THREE.MathUtils.damp;
const clamp = THREE.MathUtils.clamp;

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: options.roughness ?? 0.78,
    metalness: options.metalness ?? 0.04,
    ...options,
  });
}

function box(width, height, depth, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// One hand: palm, four slightly curled fingers and a thumb on the inner side,
// built around the origin so the elbow pivot places it at the wrist.
function handGeometry(side) {
  const parts = [{ geometry: new THREE.BoxGeometry(0.072, 0.08, 0.045) }];
  for (const x of [-0.0255, -0.0085, 0.0085, 0.0255]) {
    const matrix = new THREE.Matrix4()
      .makeTranslation(x, -0.07, 0.004)
      .multiply(new THREE.Matrix4().makeTranslation(0, 0.03, 0))
      .multiply(new THREE.Matrix4().makeRotationX(-0.25))
      .multiply(new THREE.Matrix4().makeTranslation(0, -0.03, 0));
    parts.push({ geometry: new THREE.BoxGeometry(0.015, 0.06, 0.02), matrix });
  }
  const thumbMatrix = new THREE.Matrix4()
    .makeTranslation(side * -0.045, -0.012, 0.012)
    .multiply(new THREE.Matrix4().makeRotationZ(side * 0.6));
  parts.push({ geometry: new THREE.BoxGeometry(0.02, 0.045, 0.022), matrix: thumbMatrix });
  const geometry = mergeGeometries(parts);
  geometry.computeBoundingBox();
  return geometry;
}

export class Humanoid {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'rae-solano';
    this.phase = 0;
    this.idleTime = 0;
    this.motion = 0;
    this.air = 0;
    this.aiming = false;
    this.aimAmount = 0;
    // Knife swing progress, 0..1. Applied on top of the walk and aim poses so
    // the right arm and hand thrust forward instead of only the blade.
    this.melee = 0;
    // Seated overrides the leg/arm/torso pose after the walk and aim blocks and
    // drops the rig so the hips sit at bench height with the feet on the floor.
    this.seated = false;

    const jacket = material(0xdf5961, { roughness: 0.72 });
    const jacketDark = material(0x9c3b45, { roughness: 0.8 });
    const shirt = material(0x251f2e, { roughness: 0.88 });
    const pants = material(0x1e1b2c, { roughness: 0.9 });
    const denim = material(0x2d2941, { roughness: 0.92 });
    const skin = material(0xb87a60, { roughness: 0.82 });
    const hair = material(0x28161d, { roughness: 0.92 });
    const teal = material(0x3ec8b9, { roughness: 0.66 });
    const cream = material(0xefe1c8, { roughness: 0.82 });
    const sole = material(0xd64d58, { roughness: 0.8 });
    const dark = material(0x1b1822, { roughness: 0.86 });
    const steel = material(0x7b7987, { roughness: 0.44, metalness: 0.55 });

    // Hips and torso. The torso group leans and bobs; the legs hang off the root.
    const hips = new THREE.Mesh(torsoGeometry(0.4, 0.22, 0.27, 0.92), pants);
    hips.position.set(0, 0.93, 0);
    this.group.add(hips);
    const belt = box(0.41, 0.055, 0.27, dark, 0, 1.035, 0);
    this.group.add(belt);

    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.98, 0);
    this.group.add(this.torso);

    const chest = new THREE.Mesh(torsoGeometry(0.5, 0.58, 0.31), jacket);
    chest.position.set(0, 0.3, 0);
    this.torso.add(chest);
    const shoulder = new THREE.Mesh(padGeometry(0.56, 0.2, 0.3), jacketDark);
    shoulder.position.set(0, 0.55, 0);
    this.torso.add(shoulder);
    const zip = box(0.026, 0.44, 0.012, jacketDark, 0, 0.31, 0.151);
    this.torso.add(zip);
    const collar = box(0.34, 0.07, 0.3, teal, 0, 0.6, 0);
    this.torso.add(collar);
    const undershirt = box(0.18, 0.3, 0.012, shirt, 0, 0.32, 0.152);
    this.torso.add(undershirt);

    // Messenger bag and strap: the courier silhouette.
    const bag = box(0.28, 0.28, 0.13, dark, 0.28, 0.05, -0.1);
    bag.rotation.z = -0.06;
    this.torso.add(bag);
    const bagFlap = box(0.26, 0.12, 0.02, teal, 0.28, 0.13, -0.166);
    bagFlap.rotation.z = -0.06;
    this.torso.add(bagFlap);
    const strap = box(0.055, 0.82, 0.025, teal, 0.02, 0.22, 0.162);
    strap.rotation.z = 0.48;
    this.torso.add(strap);

    // Head and hair.
    this.head = new THREE.Group();
    this.head.position.set(0, 0.72, 0);
    this.torso.add(this.head);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.13, 8), skin);
    neck.position.y = -0.02;
    neck.castShadow = true;
    this.head.add(neck);
    // Skull, ears, nose and lids in one merged mesh, baked in head-local
    // coordinates so the head group still moves it as a single piece.
    const skullGeometry = mergeGeometries([
      {
        geometry: new THREE.SphereGeometry(0.175, 14, 11),
        matrix: new THREE.Matrix4().compose(
          new THREE.Vector3(0, 0.12, 0),
          new THREE.Quaternion(),
          new THREE.Vector3(0.94, 1.06, 0.92),
        ),
      },
      { geometry: new THREE.SphereGeometry(0.035, 6, 4), matrix: new THREE.Matrix4().makeTranslation(-0.168, 0.12, -0.01) },
      { geometry: new THREE.SphereGeometry(0.035, 6, 4), matrix: new THREE.Matrix4().makeTranslation(0.168, 0.12, -0.01) },
      { geometry: new THREE.BoxGeometry(0.036, 0.05, 0.055), matrix: new THREE.Matrix4().makeTranslation(0, 0.125, 0.168) },
      { geometry: new THREE.BoxGeometry(0.06, 0.014, 0.014), matrix: new THREE.Matrix4().makeTranslation(-0.062, 0.19, 0.15) },
      { geometry: new THREE.BoxGeometry(0.06, 0.014, 0.014), matrix: new THREE.Matrix4().makeTranslation(0.062, 0.19, 0.15) },
    ]);
    skullGeometry.computeBoundingBox();
    const skull = new THREE.Mesh(skullGeometry, skin);
    skull.name = 'rae-skull';
    skull.castShadow = true;
    this.head.add(skull);

    // The face: eye whites and pupils, brows and the mouth line, one
    // vertex-coloured mesh in head-local coordinates.
    const faceGeometry = mergeGeometries([
      { geometry: new THREE.BoxGeometry(0.055, 0.04, 0.02), matrix: new THREE.Matrix4().makeTranslation(-0.062, 0.165, 0.148), color: 0xf1e9dc },
      { geometry: new THREE.BoxGeometry(0.055, 0.04, 0.02), matrix: new THREE.Matrix4().makeTranslation(0.062, 0.165, 0.148), color: 0xf1e9dc },
      { geometry: new THREE.BoxGeometry(0.024, 0.028, 0.012), matrix: new THREE.Matrix4().makeTranslation(-0.062, 0.163, 0.16), color: 0x1a1420 },
      { geometry: new THREE.BoxGeometry(0.024, 0.028, 0.012), matrix: new THREE.Matrix4().makeTranslation(0.062, 0.163, 0.16), color: 0x1a1420 },
      {
        geometry: new THREE.BoxGeometry(0.07, 0.016, 0.016),
        matrix: new THREE.Matrix4().makeTranslation(-0.062, 0.203, 0.15).multiply(new THREE.Matrix4().makeRotationZ(-0.12)),
        color: 0x1d171f,
      },
      {
        geometry: new THREE.BoxGeometry(0.07, 0.016, 0.016),
        matrix: new THREE.Matrix4().makeTranslation(0.062, 0.203, 0.15).multiply(new THREE.Matrix4().makeRotationZ(0.12)),
        color: 0x1d171f,
      },
      { geometry: new THREE.BoxGeometry(0.085, 0.018, 0.014), matrix: new THREE.Matrix4().makeTranslation(0, 0.075, 0.15), color: 0x7c3a3f },
    ]);
    faceGeometry.computeBoundingBox();
    this.face = new THREE.Mesh(faceGeometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
    this.face.castShadow = true;
    this.head.add(this.face);

    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.183, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.36), hair);
    hairCap.scale.set(1.0, 1.07, 0.98);
    hairCap.position.set(0, 0.155, -0.015);
    hairCap.name = 'rae-hair';
    hairCap.castShadow = true;
    this.head.add(hairCap);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), hair);
    bun.position.set(0, 0.155, -0.185);
    bun.scale.set(1, 0.9, 0.9);
    bun.castShadow = true;
    this.head.add(bun);
    const ponytail = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.02, 0.3, 6), hair);
    ponytail.position.set(0.03, 0.01, -0.22);
    ponytail.rotation.x = -0.55;
    ponytail.rotation.z = 0.18;
    ponytail.castShadow = true;
    this.head.add(ponytail);
    const visor = box(0.255, 0.055, 0.035, dark, 0, 0.252, 0.128);
    visor.rotation.x = -0.35;
    visor.name = 'rae-visor';
    this.head.add(visor);
    const visorShine = box(0.09, 0.018, 0.004, teal, -0.045, 0.268, 0.136);
    visorShine.rotation.x = -0.35;
    this.head.add(visorShine);

    // Arms.
    this.arms = {};
    this.hands = {};
    for (const side of [-1, 1]) {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.305, 0.53, 0);
      this.torso.add(shoulderPivot);
      const upper = new THREE.Mesh(limbGeometry(0.082, 0.064, 0.34), jacket);
      shoulderPivot.add(upper);
      const elbowPivot = new THREE.Group();
      elbowPivot.position.set(0, -0.335, 0);
      shoulderPivot.add(elbowPivot);
      const forearm = new THREE.Mesh(limbGeometry(0.064, 0.05, 0.3), jacketDark);
      elbowPivot.add(forearm);
      const cuff = box(0.125, 0.05, 0.135, teal, 0, -0.3, 0);
      elbowPivot.add(cuff);
      const hand = new THREE.Mesh(handGeometry(side), skin);
      hand.position.set(0, -0.375, 0.015);
      hand.castShadow = true;
      elbowPivot.add(hand);
      this.hands[side === -1 ? 'left' : 'right'] = hand;
      this.arms[side === -1 ? 'left' : 'right'] = { shoulderPivot, elbowPivot };
    }

    // Legs.
    this.legs = {};
    for (const side of [-1, 1]) {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.135, 0.92, 0);
      this.group.add(hipPivot);
      const thigh = new THREE.Mesh(limbGeometry(0.098, 0.074, 0.44, 1.16), denim);
      hipPivot.add(thigh);
      const thighStripe = box(0.018, 0.4, 0.01, teal, side * 0.088, -0.22, 0.1);
      hipPivot.add(thighStripe);
      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.44, 0);
      hipPivot.add(kneePivot);
      const shin = new THREE.Mesh(limbGeometry(0.074, 0.056, 0.4, 1.14), pants);
      kneePivot.add(shin);
      const shoe = new THREE.Mesh(shoeGeometry(0.185, 0.13, 0.32), cream);
      shoe.position.set(0, -0.435, 0.065);
      kneePivot.add(shoe);
      const shoeStripe = box(0.19, 0.03, 0.05, sole, 0, -0.462, 0.19);
      kneePivot.add(shoeStripe);
      this.legs[side === -1 ? 'left' : 'right'] = { hipPivot, kneePivot };
    }

    // A holstered sidearm for the silhouette; it becomes usable later.
    const holster = box(0.09, 0.2, 0.08, dark, -0.27, 0.02, -0.01);
    holster.rotation.z = 0.08;
    this.torso.add(holster);
    const grip = box(0.035, 0.09, 0.055, steel, -0.29, 0.13, -0.01);
    grip.rotation.z = 0.2;
    this.torso.add(grip);

    // Phone for seated idle: dark slab, lit screen, held in both hands.
    this.phone = new THREE.Group();
    const phoneBody = box(0.085, 0.17, 0.014, dark, 0, 0, 0);
    const phoneScreen = new THREE.Mesh(
      new THREE.BoxGeometry(0.074, 0.155, 0.004),
      new THREE.MeshBasicMaterial({ color: 0xbfe8ff, toneMapped: false }),
    );
    phoneScreen.position.z = 0.009;
    this.phone.add(phoneBody, phoneScreen);
    this.phone.position.set(0, 0.02, 0.34);
    this.phone.rotation.x = -0.55;
    this.phone.visible = false;
    this.torso.add(this.phone);
    this.seatedTime = 0;

    this.group.traverse((object) => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
    this.baseTorsoY = this.torso.position.y;
  }

  setFacing(angle) {
    this.group.rotation.y = angle;
  }

  update(dt, speed, airborne) {
    const speed01 = clamp(speed / 8.1, 0, 1.25);
    const moving = speed > 0.12;
    this.motion = damp(this.motion, moving ? clamp(speed / 4.15, 0.35, 1.8) : 0, 9, dt);
    this.air = damp(this.air, airborne ? 1 : 0, 9, dt);
    this.idleTime += dt;
    if (moving) this.phase += dt * (5.1 + speed * 0.82);

    const stride = clamp(this.motion, 0, 1.6);
    const amp = 0.42 + stride * 0.33;
    const swing = Math.sin(this.phase) * amp;
    const counter = Math.sin(this.phase + Math.PI) * amp;
    const kneeLeft = Math.max(0, Math.sin(this.phase + 0.82)) * (0.36 + stride * 0.58);
    const kneeRight = Math.max(0, Math.sin(this.phase + Math.PI + 0.82)) * (0.36 + stride * 0.58);
    const airTuck = this.air;

    this.legs.left.hipPivot.rotation.x = swing * (1 - airTuck) + airTuck * -0.5;
    this.legs.right.hipPivot.rotation.x = counter * (1 - airTuck) + airTuck * 0.35;
    this.legs.left.kneePivot.rotation.x = kneeLeft * (1 - airTuck) + airTuck * 0.95;
    this.legs.right.kneePivot.rotation.x = kneeRight * (1 - airTuck) + airTuck * 0.7;

    this.arms.left.shoulderPivot.rotation.x = counter * 0.72 * (1 - airTuck) - airTuck * 0.9;
    this.arms.right.shoulderPivot.rotation.x = swing * 0.72 * (1 - airTuck) - airTuck * 0.55;
    this.arms.left.shoulderPivot.rotation.z = 0.055 + airTuck * 0.45;
    this.arms.right.shoulderPivot.rotation.z = -0.055 - airTuck * 0.65;
    this.arms.left.elbowPivot.rotation.x = -0.12 - Math.max(0, swing) * 0.28 - airTuck * 0.25;
    this.arms.right.elbowPivot.rotation.x = -0.12 - Math.max(0, counter) * 0.28 - airTuck * 0.35;

    // Raise both arms into a two-handed aim without disturbing the walk cycle:
    // the blend is damped so lowering the pistol still reads as a motion.
    this.aimAmount = damp(this.aimAmount, this.aiming ? 1 : 0, 14, dt);
    if (this.aimAmount > 0.001) {
      const aim = this.aimAmount;
      this.arms.right.shoulderPivot.rotation.x = -1.47 * aim + (1 - aim) * this.arms.right.shoulderPivot.rotation.x;
      this.arms.right.shoulderPivot.rotation.z = -0.1 * aim + (1 - aim) * this.arms.right.shoulderPivot.rotation.z;
      this.arms.right.elbowPivot.rotation.x = -0.18 * aim + (1 - aim) * this.arms.right.elbowPivot.rotation.x;
      this.arms.left.shoulderPivot.rotation.x = -1.37 * aim + (1 - aim) * this.arms.left.shoulderPivot.rotation.x;
      this.arms.left.shoulderPivot.rotation.z = 0.38 * aim + (1 - aim) * this.arms.left.shoulderPivot.rotation.z;
      this.arms.left.elbowPivot.rotation.x = -0.62 * aim + (1 - aim) * this.arms.left.elbowPivot.rotation.x;
      this.torso.rotation.y = -0.13 * aim;
    } else {
      this.torso.rotation.y = 0;
    }

    // The stab: shoulder forward, elbow extended and the left arm countering.
    // The sine envelope peaks mid-swing, so melee = 0 leaves the pose exactly
    // as the walk and aim blocks left it.
    if (this.melee > 0.001) {
      const thrust = Math.sin(Math.PI * clamp(this.melee, 0, 1));
      this.arms.right.shoulderPivot.rotation.x = -1.78 * thrust + (1 - thrust) * this.arms.right.shoulderPivot.rotation.x;
      this.arms.right.shoulderPivot.rotation.z = -0.3 * thrust + (1 - thrust) * this.arms.right.shoulderPivot.rotation.z;
      this.arms.right.elbowPivot.rotation.x = 0.02 * thrust + (1 - thrust) * this.arms.right.elbowPivot.rotation.x;
      this.arms.left.shoulderPivot.rotation.x = 0.42 * thrust + (1 - thrust) * this.arms.left.shoulderPivot.rotation.x;
      this.arms.left.shoulderPivot.rotation.z = 0.24 * thrust + (1 - thrust) * this.arms.left.shoulderPivot.rotation.z;
      this.arms.left.elbowPivot.rotation.x = -0.5 * thrust + (1 - thrust) * this.arms.left.elbowPivot.rotation.x;
      this.torso.rotation.y = -0.26 * thrust + (1 - thrust) * this.torso.rotation.y;
    }

    const bob = Math.abs(Math.sin(this.phase)) * 0.038 * stride;
    const breath = Math.sin(this.idleTime * 1.7) * 0.006 * (1 - clamp(this.motion, 0, 1));
    this.torso.position.y = this.baseTorsoY + bob + breath - airTuck * 0.035;
    this.torso.rotation.x = stride * 0.075 + airTuck * 0.12;
    this.torso.rotation.z = Math.sin(this.phase) * 0.026 * stride;
    this.head.rotation.x = -stride * 0.04 + Math.sin(this.phase * 0.5) * 0.012;
    this.head.rotation.y = Math.sin(this.idleTime * 0.42) * 0.055 * (1 - clamp(this.motion, 0, 1));

    // Seated naturally: hips on a ~0.56 m seat, thighs sloping slightly
    // down to the knees, shins dropping to flat feet, a soft slouch, and
    // after a moment both hands come together over a phone with the head
    // bowed and a faint thumb-scroll bob. Runs last, wins over walk/aim.
    if (this.seated) {
      this.seatedTime += dt;
      const phoneBlend = clamp((this.seatedTime - 2.2) / 0.9, 0, 1);
      const ease = phoneBlend * phoneBlend * (3 - 2 * phoneBlend);
      this.group.position.y = -0.36;
      this.legs.left.hipPivot.rotation.x = -1.4;
      this.legs.right.hipPivot.rotation.x = -1.33;
      this.legs.left.hipPivot.rotation.z = 0.07;
      this.legs.right.hipPivot.rotation.z = -0.1;
      this.legs.left.kneePivot.rotation.x = 1.32;
      this.legs.right.kneePivot.rotation.x = 1.22;
      const lapShoulder = -0.3;
      const lapElbow = -0.74;
      const phoneShoulder = -0.36;
      const phoneElbow = -1.22;
      this.arms.left.shoulderPivot.rotation.x = lapShoulder + (phoneShoulder - lapShoulder) * ease;
      this.arms.right.shoulderPivot.rotation.x = lapShoulder + (phoneShoulder - lapShoulder) * ease;
      this.arms.left.shoulderPivot.rotation.z = 0.13 - 0.24 * ease;
      this.arms.right.shoulderPivot.rotation.z = -0.13 + 0.24 * ease;
      const tap = Math.sin(this.idleTime * 5.2) * 0.02 * ease;
      this.arms.left.elbowPivot.rotation.x = lapElbow + (phoneElbow - lapElbow) * ease;
      this.arms.right.elbowPivot.rotation.x = lapElbow + (phoneElbow - lapElbow) * ease + tap;
      this.torso.position.y = this.baseTorsoY - 0.03 + breath;
      this.torso.rotation.x = 0.07 + 0.09 * ease;
      this.torso.rotation.y = 0;
      this.torso.rotation.z = 0.015;
      this.head.rotation.x = 0.08 + 0.34 * ease;
      this.head.rotation.y = Math.sin(this.idleTime * 0.42) * 0.05 * (1 - ease);
      this.phone.visible = ease > 0.55;
      this.phone.position.y = 0.02 + Math.sin(this.idleTime * 5.2) * 0.003 * ease;
    } else {
      this.group.position.y = 0;
      this.seatedTime = 0;
      this.phone.visible = false;
      this.legs.left.hipPivot.rotation.z = 0;
      this.legs.right.hipPivot.rotation.z = 0;
    }
  }
}
