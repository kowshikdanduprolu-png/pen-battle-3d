import * as THREE from 'three';
import type { PenSpec } from '../types/game';
import { buildExclusivePenMesh } from './exclusivePenModels';
import { createPenDecalTexture } from './textures';

/** Pen physical dimensions in world units (slightly hero-scaled so they read clearly on desk!) */
export const PEN_LENGTH = 0.34;
export const PEN_RADIUS = 0.0155;

export interface BuiltPen {
  group: THREE.Group;
  animate?: (elapsed: number) => void;
  dispose: () => void;
}

/**
 * Builds a realistic multi-part 3D pen model oriented along the local +X axis
 * (tip at +PEN_LENGTH/2, cap/finial at -PEN_LENGTH/2) resting centered at y = 0.
 */
export function buildPenMesh(spec: PenSpec): BuiltPen {
  if (spec.isExclusive) {
    return buildExclusivePenMesh(spec);
  }

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const halfLen = PEN_LENGTH / 2;
  const r = PEN_RADIUS;

  const decalTex = createPenDecalTexture(spec.style);
  if (decalTex) track(decalTex);

  // Main barrel material
  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: decalTex ? 0xffffff : spec.bodyColor,
      ...(decalTex ? { map: decalTex } : {}),
      roughness: spec.roughness,
      metalness: spec.metalness,
      clearcoat: spec.transparentBody ? 0.9 : 0.65,
      clearcoatRoughness: 0.14,
      transparent: Boolean(spec.transparentBody),
      opacity: spec.transparentBody ? 0.56 : 1,
      envMapIntensity: spec.metalness > 0.5 ? 1.3 : 0.9,
    })
  );

  const capMat = track(
    new THREE.MeshPhysicalMaterial({
      color: spec.capColor,
      roughness: Math.max(0.14, spec.roughness),
      metalness: spec.metalness > 0.5 ? spec.metalness : 0.12,
      clearcoat: 0.72,
      clearcoatRoughness: 0.15,
    })
  );

  const gripMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.gripColor,
      roughness: spec.style === 'pilot' || spec.style === 'cello' ? 0.72 : 0.35,
      metalness: spec.metalness > 0.7 ? 0.85 : 0.08,
    })
  );

  const tipMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.tipColor,
      roughness: 0.18,
      metalness: 0.9,
      envMapIntensity: 1.3,
    })
  );

  const clipMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.clipColor,
      roughness: spec.metalness > 0.5 ? 0.16 : 0.28,
      metalness: spec.clipColor === '#e5e7eb' || spec.clipColor === '#e2e8f0' || spec.clipColor === '#f5cb5c' ? 0.92 : 0.2,
      envMapIntensity: 1.2,
    })
  );

  // 1. Main Barrel (aligned along X by rotating cylinder Z -PI/2)
  const barrelLen = PEN_LENGTH * 0.58;
  const barrelGeo = track(
    new THREE.CylinderGeometry(
      r,
      r * 0.96,
      barrelLen,
      spec.style === 'classic' || spec.style === 'rexin' ? 6 : 18
    )
  );
  const barrel = new THREE.Mesh(barrelGeo, bodyMat);
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.x = -0.005;
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  group.add(barrel);

  // Inner ink tube for transparent pens (Classic, Rexin, Pilot)
  if (spec.transparentBody && spec.inkColor) {
    const ink = new THREE.Mesh(
      track(new THREE.CylinderGeometry(r * 0.32, r * 0.32, barrelLen + 0.06, 8)),
      track(new THREE.MeshStandardMaterial({ color: spec.inkColor, roughness: 0.3 }))
    );
    ink.rotation.z = -Math.PI / 2;
    ink.position.x = 0.015;
    group.add(ink);
  }

  // 2. Grip section
  const gripLen = PEN_LENGTH * 0.18;
  const grip = new THREE.Mesh(
    track(new THREE.CylinderGeometry(r * 0.95, r * 1.03, gripLen, 16)),
    gripMat
  );
  grip.rotation.z = -Math.PI / 2;
  grip.position.x = barrelLen / 2 + gripLen / 2 - 0.006;
  grip.castShadow = true;
  group.add(grip);

  // Grip ribs for Pilot / Cello pens
  if (spec.style === 'pilot' || spec.style === 'cello') {
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(
        track(new THREE.TorusGeometry(r * 1.03, 0.0018, 6, 16)),
        gripMat
      );
      rib.rotation.y = Math.PI / 2;
      rib.position.x = barrelLen / 2 + 0.01 + i * 0.013;
      group.add(rib);
    }
  }

  // 3. Tapered Nose Cone & Ballpoint Nib
  const coneLen = 0.048;
  const cone = new THREE.Mesh(
    track(new THREE.ConeGeometry(r * 0.92, coneLen, 16)),
    tipMat
  );
  cone.rotation.z = -Math.PI / 2;
  cone.position.x = halfLen - coneLen / 2 - 0.004;
  cone.castShadow = true;
  group.add(cone);

  const nib = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0032, 8, 8)),
    tipMat
  );
  nib.position.x = halfLen - 0.004;
  group.add(nib);

  // 4. Cap / Rear End
  const capLen = PEN_LENGTH * 0.27;
  const cap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(r * 1.12, r * 1.08, capLen, 18)),
    capMat
  );
  cap.rotation.z = -Math.PI / 2;
  cap.position.x = -halfLen + capLen / 2 + 0.015;
  cap.castShadow = true;
  group.add(cap);

  // Decorative center metallic ring (Parker, Faber-Castell, Lambo, Royal)
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      roughness: 0.2,
      metalness: 0.88,
      envMapIntensity: 1.3,
    })
  );
  const centerRing = new THREE.Mesh(
    track(new THREE.CylinderGeometry(r * 1.14, r * 1.14, 0.014, 18)),
    spec.style === 'parker' || spec.style === 'faber_castell' || spec.style === 'lambo' || spec.style === 'royal'
      ? accentMat
      : clipMat
  );
  centerRing.rotation.z = -Math.PI / 2;
  centerRing.position.x = -halfLen + capLen + 0.014;
  group.add(centerRing);

  // 5. Pocket Clip (running along top-back side)
  const clipLen = capLen * 0.82;
  const clip = new THREE.Mesh(
    track(new THREE.BoxGeometry(clipLen, 0.0045, 0.0085)),
    clipMat
  );
  clip.position.set(-halfLen + capLen * 0.56 + 0.012, r * 1.24, 0);
  clip.castShadow = true;
  group.add(clip);

  const clipMount = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.018, 0.008, 0.01)),
    clipMat
  );
  clipMount.position.set(-halfLen + 0.025, r * 1.14, 0);
  group.add(clipMount);

  // 6. Special Toppers matching Image 2 (Cute Bunny & Royal Crown!)
  if (spec.topper === 'bunny') {
    const bunnyMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }));
    const pinkMat = track(new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.4 }));
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.026, 14, 12)), bunnyMat);
    head.position.set(-halfLen - 0.006, 0.004, 0);
    group.add(head);

    [-0.012, 0.012].forEach((ez) => {
      const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.011, 10, 8)), bunnyMat);
      ear.scale.set(2.2, 0.65, 0.72);
      ear.position.set(-halfLen - 0.036, 0.008, ez);
      const inner = new THREE.Mesh(track(new THREE.SphereGeometry(0.006, 8, 6)), pinkMat);
      inner.scale.set(2.0, 0.55, 0.58);
      inner.position.set(-halfLen - 0.036, 0.012, ez);
      group.add(ear, inner);
    });
  } else if (spec.topper === 'crown') {
    const crownBase = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.022, 0.016, 0.016, 12)),
      accentMat
    );
    crownBase.rotation.z = Math.PI / 2;
    crownBase.position.set(-halfLen - 0.002, 0, 0);
    group.add(crownBase);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const point = new THREE.Mesh(track(new THREE.ConeGeometry(0.005, 0.018, 6)), accentMat);
      point.rotation.z = Math.PI / 2;
      point.position.set(-halfLen - 0.016, Math.cos(ang) * 0.018, Math.sin(ang) * 0.018);
      group.add(point);
    }
  }

  // Ensure end cap plug is closed
  const endCap = new THREE.Mesh(track(new THREE.SphereGeometry(r * 1.06, 12, 10)), capMat);
  endCap.scale.set(0.55, 1, 1);
  endCap.position.x = -halfLen + 0.015;
  group.add(endCap);

  return {
    group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
