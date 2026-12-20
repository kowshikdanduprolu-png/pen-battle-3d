import * as THREE from 'three';
import { DESK_DEPTH, DESK_TOP_Y } from './classroomBuilder';
import { createTieTexture } from './textures';

export interface StudentRig {
  group: THREE.Group;
  headPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  torsoGroup: THREE.Group;
  dispose: () => void;
}

interface BuildStudentOptions {
  role: 'player' | 'opponent';
  skinColor: number;
  shirtColor: number;
  hairColor: number;
  withTie?: boolean;
}

/**
 * Multi-part composite stylized-realistic Indian school student figure.
 * Built entirely from smooth sculpted primitives with realistic proportions.
 */
function buildStudent(opts: BuildStudentOptions): StudentRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const torsoGroup = new THREE.Group();
  group.add(torsoGroup);

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.skinColor,
      roughness: 0.56,
      metalness: 0.02,
    })
  );
  const shirtMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.shirtColor,
      roughness: 0.78,
      metalness: 0.0,
    })
  );
  const shirtShadowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdce2ec,
      roughness: 0.84,
      metalness: 0.0,
    })
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: opts.hairColor,
      roughness: 0.52,
      metalness: 0.08,
    })
  );
  const eyeWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.2 }));
  const irisMat = track(new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.12 }));

  // ------------------------------------------------------------------
  // TORSO (white short-sleeve Indian school uniform shirt)
  // ------------------------------------------------------------------
  const chest = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.185, 0.155, 0.44, 18)),
    shirtMat
  );
  chest.scale.set(1.22, 1, 0.72);
  chest.position.set(0, 0.86, 0);
  chest.castShadow = true;
  chest.receiveShadow = true;
  torsoGroup.add(chest);

  // Broad rounded shoulders
  const shoulders = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.215, 18, 12)),
    shirtMat
  );
  shoulders.scale.set(1.18, 0.46, 0.64);
  shoulders.position.set(0, 1.07, 0);
  shoulders.castShadow = true;
  torsoGroup.add(shoulders);

  // Center shirt placket & tiny buttons
  const placket = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.34, 0.015)), shirtShadowMat);
  placket.position.set(0, 0.91, 0.125);
  torsoGroup.add(placket);

  // Folded shirt collar
  const collarRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.088, 0.024, 10, 22)),
    shirtMat
  );
  collarRing.rotation.x = Math.PI / 2 - 0.18;
  collarRing.position.set(0, 1.135, 0.005);
  torsoGroup.add(collarRing);

  // School tie for opponent (navy & cream diagonal stripes matching Image 1!)
  if (opts.withTie) {
    const tieTex = track(createTieTexture());
    const tieMat = track(new THREE.MeshStandardMaterial({ map: tieTex, roughness: 0.65 }));
    const knot = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.048, 0.042)), tieMat);
    knot.position.set(0, 1.095, 0.105);
    knot.rotation.z = 0.04;
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.058, 0.25, 0.016)), tieMat);
    blade.position.set(0.006, 0.955, 0.135);
    blade.rotation.x = -0.14;
    torsoGroup.add(knot, blade);
  }

  // Trousers seated below waist
  const pantsMat = track(new THREE.MeshStandardMaterial({ color: 0x263147, roughness: 0.85 }));
  const hips = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.18, 0.26)), pantsMat);
  hips.position.set(0, 0.56, 0.02);
  torsoGroup.add(hips);

  // ------------------------------------------------------------------
  // NECK, HEAD, FACE & WAVY DARK HAIR
  // ------------------------------------------------------------------
  const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.058, 0.068, 0.11, 14)), skinMat);
  neck.position.set(0, 1.16, 0);
  torsoGroup.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.21, 0);
  torsoGroup.add(headPivot);

  const cranium = new THREE.Mesh(track(new THREE.SphereGeometry(0.128, 22, 18)), skinMat);
  cranium.scale.set(0.92, 1.08, 1.02);
  cranium.position.set(0, 0.115, 0.008);
  cranium.castShadow = true;
  headPivot.add(cranium);

  // Subtle sculpted jaw/chin
  const jaw = new THREE.Mesh(track(new THREE.SphereGeometry(0.088, 16, 12)), skinMat);
  jaw.scale.set(0.9, 0.82, 0.92);
  jaw.position.set(0, 0.048, 0.036);
  headPivot.add(jaw);

  // Ears
  const earGeo = track(new THREE.SphereGeometry(0.028, 10, 10));
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.scale.set(0.45, 1.05, 0.72);
  earL.position.set(-0.118, 0.11, -0.005);
  const earR = earL.clone();
  earR.position.x = 0.118;
  headPivot.add(earL, earR);

  // Nose, eyebrows, eyes, subtle mouth
  const nose = new THREE.Mesh(track(new THREE.ConeGeometry(0.017, 0.052, 8)), skinMat);
  nose.rotation.x = Math.PI * 0.62;
  nose.position.set(0, 0.095, 0.142);
  headPivot.add(nose);

  [-0.042, 0.042].forEach((ex) => {
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.017, 10, 8)), eyeWhiteMat);
    eye.scale.set(1.15, 0.68, 0.6);
    eye.position.set(ex, 0.125, 0.122);
    const pupil = new THREE.Mesh(track(new THREE.SphereGeometry(0.009, 8, 8)), irisMat);
    pupil.position.set(ex, 0.123, 0.132);
    const brow = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.01, 0.016)), hairMat);
    brow.position.set(ex, 0.149, 0.126);
    brow.rotation.z = ex < 0 ? -0.1 : 0.1;
    headPivot.add(eye, pupil, brow);
  });

  const mouth = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.048, 0.009, 0.012)),
    track(new THREE.MeshStandardMaterial({ color: 0x8f4e45, roughness: 0.55 }))
  );
  mouth.position.set(0, 0.048, 0.12);
  headPivot.add(mouth);

  // Thick, natural wavy dark hair cap built from overlapping sculpted locks
  const hairBase = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.136, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    hairMat
  );
  hairBase.scale.set(0.95, 1.08, 1.06);
  hairBase.position.set(0, 0.132, -0.006);
  hairBase.castShadow = true;
  headPivot.add(hairBase);

  // Back of hair (important for Player viewed from behind!)
  const hairBack = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.124, 16, 12)),
    hairMat
  );
  hairBack.scale.set(0.96, 1.05, 0.85);
  hairBack.position.set(0, 0.095, -0.055);
  headPivot.add(hairBack);

  // Layered wavy hair tufts around crown, temples, and nape
  const tuftGeo = track(new THREE.SphereGeometry(0.056, 10, 8));
  const tufts: Array<[number, number, number, number, number, number]> = [
    [0, 0.245, 0.03, 1.25, 0.65, 1.15],
    [-0.065, 0.228, 0.04, 1.05, 0.62, 1.0],
    [0.065, 0.228, 0.04, 1.05, 0.62, 1.0],
    [-0.098, 0.185, 0.015, 0.72, 0.82, 1.0],
    [0.098, 0.185, 0.015, 0.72, 0.82, 1.0],
    [0, 0.228, -0.065, 1.3, 0.72, 1.0],
    [-0.06, 0.19, -0.095, 1.0, 0.85, 0.88],
    [0.06, 0.19, -0.095, 1.0, 0.85, 0.88],
    [-0.045, 0.115, -0.125, 0.95, 0.8, 0.7],
    [0.045, 0.115, -0.125, 0.95, 0.8, 0.7],
    [0, 0.075, -0.12, 1.1, 0.65, 0.62],
    [0.015, 0.215, 0.092, 1.15, 0.52, 0.8], // front fringe wave
    [-0.045, 0.205, 0.09, 0.9, 0.5, 0.76],
  ];
  tufts.forEach(([x, y, z, sx, sy, sz]) => {
    const t = new THREE.Mesh(tuftGeo, hairMat);
    t.position.set(x, y, z);
    t.scale.set(sx, sy, sz);
    headPivot.add(t);
  });

  // ------------------------------------------------------------------
  // ARMS (Short-sleeve shirt cuffs + forearms + hands resting on desk)
  // ------------------------------------------------------------------
  const buildArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.23, 1.045, 0.01);

    // Short uniform sleeve
    const sleeve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.068, 0.062, 0.18, 12)), shirtMat);
    sleeve.position.set(side * 0.015, -0.075, 0.04);
    sleeve.rotation.x = -0.45;
    sleeve.rotation.z = side * 0.18;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    // Upper arm skin
    const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.048, 0.044, 0.17, 10)), skinMat);
    upper.position.set(side * 0.032, -0.17, 0.105);
    upper.rotation.x = -0.68;
    upper.rotation.z = side * 0.12;
    pivot.add(upper);

    // Forearm reaching onto the desk surface
    const forearm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.043, 0.034, 0.26, 12)), skinMat);
    forearm.position.set(side * -0.015, -0.26, 0.27);
    forearm.rotation.x = Math.PI * 0.44;
    forearm.rotation.z = side * -0.24;
    forearm.castShadow = true;
    pivot.add(forearm);

    // Hand palm
    const palm = new THREE.Mesh(track(new THREE.BoxGeometry(0.078, 0.032, 0.088)), skinMat);
    palm.position.set(side * -0.055, -0.295, 0.415);
    palm.rotation.y = side * -0.2;
    palm.castShadow = true;
    pivot.add(palm);

    // Fingers curled lightly ready to flick
    for (let f = 0; f < 4; f++) {
      const fx = side * -0.055 + (f - 1.5) * 0.018;
      const finger = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0085, 0.0075, 0.055, 6)), skinMat);
      finger.position.set(fx, -0.302, 0.475);
      finger.rotation.x = opts.role === 'opponent' && side === 1 && f === 1 ? Math.PI * 0.48 : Math.PI * 0.36;
      pivot.add(finger);
    }

    return pivot;
  };

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);
  torsoGroup.add(leftArmPivot, rightArmPivot);

  // Subtle pose tweaks so both students match Image 1 naturally
  if (opts.role === 'player') {
    // Player sits left-of-center behind desk, looking forward-right at desk
    headPivot.rotation.set(-0.26, -0.22, 0);
    leftArmPivot.rotation.set(-0.08, 0.12, -0.05);
    rightArmPivot.rotation.set(-0.06, -0.08, 0.0);
    rightArmPivot.position.set(0.24, 1.035, 0.05);
  } else {
    // Opponent leans forward looking down at his blue pen
    torsoGroup.rotation.x = 0.22;
    headPivot.rotation.set(0.32, 0.06, 0);
    rightArmPivot.rotation.set(0.02, -0.1, 0.0);
    leftArmPivot.rotation.set(0.18, 0.32, 0.12);
    // Keep left arm tucked modestly near edge
    leftArmPivot.position.set(-0.22, 1.0, -0.02);
  }

  return {
    group,
    headPivot,
    rightArmPivot,
    torsoGroup,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function buildStudents(): {
  player: StudentRig;
  opponent: StudentRig;
  dispose: () => void;
} {
  const player = buildStudent({
    role: 'player',
    skinColor: 0xc9926b,
    shirtColor: 0xf4f6fa,
    hairColor: 0x161210,
    withTie: false,
  });
  // Seated close behind-left of the hero desk matching Image 1's over-the-shoulder view!
  player.group.position.set(-0.74, 0.04, DESK_DEPTH / 2 + 0.36);
  player.group.rotation.y = Math.PI - 0.28;

  const opponent = buildStudent({
    role: 'opponent',
    skinColor: 0xcf9a74,
    shirtColor: 0xf2f4f8,
    hairColor: 0x181310,
    withTie: true,
  });
  // Seated across the desk slightly right-of-center matching Image 1
  opponent.group.position.set(0.34, DESK_TOP_Y - 0.72, -DESK_DEPTH / 2 - 0.38);
  opponent.group.rotation.y = -0.14;

  return {
    player,
    opponent,
    dispose: () => {
      player.dispose();
      opponent.dispose();
    },
  };
}
