import * as THREE from 'three';
import type { PenSpec } from '../types/game';
import { createExclusivePenTexture } from './exclusivePenTextures';

/**
 * Shared physical dimensions matching penBuilder.ts so collisions remain identical & fair!
 * Tip oriented at +PEN_LENGTH/2, cap/finial at -PEN_LENGTH/2, centered at y=0.
 */
const PEN_LENGTH = 0.34;
const PEN_RADIUS = 0.0155;

export interface BuiltExclusivePen {
  group: THREE.Group;
  animate: (elapsed: number) => void;
  dispose: () => void;
}

/** Creates a jagged golden/cyan coiled dragon wrapped around the barrel along +X */
function addCoilingDragon(
  group: THREE.Group,
  track: <T extends { dispose: () => void }>(item: T) => T,
  goldMat: THREE.Material,
  eyeMat: THREE.Material,
  wingMat: THREE.Material,
  scaleFactor = 1.0
): THREE.Group {
  const dragon = new THREE.Group();
  const halfLen = PEN_LENGTH / 2;

  // Spiral curve hugging the pen barrel from tail to cap
  const pts: THREE.Vector3[] = [];
  const count = 28;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const x = halfLen * 0.62 - t * PEN_LENGTH * 1.08;
    const theta = t * Math.PI * 3.8;
    const rad = PEN_RADIUS * (1.28 + t * 0.22) * (scaleFactor > 1 ? 1.06 : 1);
    pts.push(new THREE.Vector3(x, Math.cos(theta) * rad, Math.sin(theta) * rad));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const coil = new THREE.Mesh(
    track(new THREE.TubeGeometry(curve, 36, 0.0052 * scaleFactor, 7, false)),
    goldMat
  );
  coil.castShadow = true;
  dragon.add(coil);

  // Dorsal spine ridges along the outer dragon crest
  for (let i = 3; i < 25; i += 3) {
    const p = curve.getPoint(i / 28);
    const dir = p.clone().setX(0).normalize();
    const spike = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.0038 * scaleFactor, 0.015 * scaleFactor, 5)),
      wingMat
    );
    spike.position.copy(p).addScaledVector(dir, 0.007 * scaleFactor);
    spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    dragon.add(spike);
  }

  // Sculpted Dragon Head rising near the rear cap
  const head = new THREE.Group();
  head.position.set(-halfLen - 0.006, 0.022 * scaleFactor, 0);
  head.rotation.z = 0.28;

  const skull = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.026 * scaleFactor, 0.018 * scaleFactor, 0.022 * scaleFactor)),
    goldMat
  );
  head.add(skull);

  const snout = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.012 * scaleFactor, 0.028 * scaleFactor, 6)),
    goldMat
  );
  snout.rotation.z = Math.PI / 2;
  snout.position.set(-0.02 * scaleFactor, -0.002, 0);
  head.add(snout);

  // Swept horns
  [-0.009, 0.009].forEach((hz) => {
    const horn = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.0035 * scaleFactor, 0.024 * scaleFactor, 5)),
      wingMat
    );
    horn.rotation.z = -0.6;
    horn.rotation.x = hz > 0 ? 0.3 : -0.3;
    horn.position.set(0.015 * scaleFactor, 0.016 * scaleFactor, hz * scaleFactor);
    head.add(horn);

    // Glowing dragon eyes
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.003 * scaleFactor, 6, 6)), eyeMat);
    eye.position.set(-0.009 * scaleFactor, 0.005 * scaleFactor, hz * 1.12 * scaleFactor);
    head.add(eye);
  });

  dragon.add(head);
  group.add(dragon);
  return dragon;
}

/** Builds a tall ornate royal crown with jeweled prongs at the rear cap */
function addJeweledCrown(
  group: THREE.Group,
  track: <T extends { dispose: () => void }>(item: T) => T,
  goldMat: THREE.Material,
  gemMat: THREE.Material,
  tall = false
): void {
  const halfLen = PEN_LENGTH / 2;
  const h = tall ? 0.026 : 0.018;
  const base = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.024, 0.017, h, 14)),
    goldMat
  );
  base.rotation.z = Math.PI / 2;
  base.position.set(-halfLen - h * 0.4, 0, 0);
  group.add(base);

  const prongs = tall ? 6 : 5;
  for (let i = 0; i < prongs; i++) {
    const a = (i / prongs) * Math.PI * 2;
    const tip = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.0055, tall ? 0.028 : 0.02, 6)),
      goldMat
    );
    tip.rotation.z = Math.PI / 2;
    tip.position.set(-halfLen - h - 0.008, Math.cos(a) * 0.021, Math.sin(a) * 0.021);
    group.add(tip);

    const gem = new THREE.Mesh(track(new THREE.SphereGeometry(0.0042, 8, 8)), gemMat);
    gem.position.set(-halfLen - h - 0.022, Math.cos(a) * 0.021, Math.sin(a) * 0.021);
    group.add(gem);
  }

  // Center crown orb finial
  const orb = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.01, 0)), gemMat);
  orb.position.set(-halfLen - h - 0.016, 0, 0);
  group.add(orb);
}

/** Adds subtle floating ambient aura particles orbiting Legendary & Mythical pens */
function addAuraParticles(
  group: THREE.Group,
  track: <T extends { dispose: () => void }>(item: T) => T,
  colorHex: number,
  count = 16,
  spread = 0.055
): THREE.Points {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const ang = t * Math.PI * 2;
    pos[i * 3] = (t - 0.5) * PEN_LENGTH * 0.92;
    pos[i * 3 + 1] = Math.sin(ang * 2) * spread * 0.65;
    pos[i * 3 + 2] = Math.cos(ang * 2) * spread * 0.65;
  }
  const geo = track(new THREE.BufferGeometry());
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = track(
    new THREE.PointsMaterial({
      color: colorHex,
      size: 0.013,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const pts = new THREE.Points(geo, mat);
  group.add(pts);
  return pts;
}

/** Builds a bespoke, multi-part 3D model for any of the 20 exclusive pens */
export function buildExclusivePenMesh(spec: PenSpec): BuiltExclusivePen {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const animators: Array<(t: number) => void> = [];

  const group = new THREE.Group();
  const halfLen = PEN_LENGTH / 2;
  const r = PEN_RADIUS;

  const decalTex = createExclusivePenTexture(spec.style);
  if (decalTex) track(decalTex);

  const isFaceted = spec.style === 'ice_storm' || spec.style === 'diamond' || spec.style === 'lamborghini';
  const barrelSides = isFaceted ? 6 : 20;

  const bodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: decalTex ? 0xffffff : spec.bodyColor,
      ...(decalTex ? { map: decalTex } : {}),
      roughness: spec.roughness,
      metalness: spec.metalness,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12,
      transparent: Boolean(spec.transparentBody),
      opacity: spec.transparentBody ? 0.72 : 1,
      envMapIntensity: spec.metalness > 0.4 ? 1.4 : 1.0,
    })
  );

  const capMat = track(
    new THREE.MeshPhysicalMaterial({
      color: spec.capColor,
      roughness: Math.max(0.12, spec.roughness),
      metalness: Math.max(0.25, spec.metalness),
      clearcoat: 0.8,
      envMapIntensity: 1.35,
    })
  );

  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.accentColor,
      roughness: 0.16,
      metalness: 0.92,
      envMapIntensity: 1.45,
    })
  );

  const glowMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.abilityColor,
      emissive: spec.abilityColor,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.3,
    })
  );

  const tipMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.tipColor,
      roughness: 0.14,
      metalness: 0.95,
      envMapIntensity: 1.4,
    })
  );

  // Core barrel silhouette tailored per pen family
  const barrelLen = PEN_LENGTH * 0.56;
  const barrel = new THREE.Mesh(
    track(
      spec.style === 'golden_king' || spec.style === 'royal_emperor'
        ? new THREE.LatheGeometry(
            [
              new THREE.Vector2(r * 0.88, -barrelLen / 2),
              new THREE.Vector2(r * 1.12, -barrelLen * 0.32),
              new THREE.Vector2(r * 0.94, 0),
              new THREE.Vector2(r * 1.14, barrelLen * 0.32),
              new THREE.Vector2(r * 0.92, barrelLen / 2),
            ],
            18
          )
        : new THREE.CylinderGeometry(
            spec.style === 'lamborghini' ? r * 1.05 : r,
            spec.style === 'ferrari' ? r * 0.88 : r * 0.95,
            barrelLen,
            barrelSides
          )
    ),
    bodyMat
  );
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.x = -0.005;
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  group.add(barrel);

  // Tapered grip & nose cone
  const gripLen = PEN_LENGTH * 0.18;
  const grip = new THREE.Mesh(
    track(new THREE.CylinderGeometry(r * 0.92, r * 1.05, gripLen, barrelSides)),
    track(
      new THREE.MeshStandardMaterial({
        color: spec.gripColor,
        roughness: 0.38,
        metalness: 0.45,
      })
    )
  );
  grip.rotation.z = -Math.PI / 2;
  grip.position.x = barrelLen / 2 + gripLen / 2 - 0.006;
  group.add(grip);

  const coneLen = 0.052;
  const cone = new THREE.Mesh(
    track(new THREE.ConeGeometry(r * 0.94, coneLen, barrelSides)),
    tipMat
  );
  cone.rotation.z = -Math.PI / 2;
  cone.position.x = halfLen - coneLen / 2 - 0.002;
  group.add(cone);

  const nib = new THREE.Mesh(track(new THREE.SphereGeometry(0.0036, 8, 8)), tipMat);
  nib.position.x = halfLen - 0.002;
  group.add(nib);

  // Rear cap housing
  const capLen = PEN_LENGTH * 0.27;
  const cap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(r * 1.14, r * 1.06, capLen, barrelSides)),
    capMat
  );
  cap.rotation.z = -Math.PI / 2;
  cap.position.x = -halfLen + capLen / 2 + 0.012;
  group.add(cap);

  // -------------------------------------------------------------------------
  // SIGNATURE BESPOKE 3D GEOMETRY FOR EACH OF THE 20 EXCLUSIVE PENS
  // -------------------------------------------------------------------------
  switch (spec.style) {
    case 'dragon_fire': {
      const goldDragonMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0x7c2d12,
          emissiveIntensity: 0.4,
          metalness: 0.92,
          roughness: 0.16,
        })
      );
      const flameEye = track(
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      const spineMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xea580c,
          emissiveIntensity: 1.2,
          roughness: 0.25,
        })
      );
      addCoilingDragon(group, track, goldDragonMat, flameEye, spineMat, 1.0);
      const aura = addAuraParticles(group, track, 0xf97316, 18, 0.055);
      animators.push((t) => {
        aura.rotation.x = t * 1.4;
      });
      break;
    }

    case 'ultimate_dragon': {
      const goldMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xfde047,
          emissive: 0x92400e,
          emissiveIntensity: 0.45,
          metalness: 0.96,
          roughness: 0.12,
        })
      );
      const crimsonEye = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      const wingMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xd97706,
          emissiveIntensity: 0.95,
          metalness: 0.78,
          roughness: 0.2,
        })
      );
      addCoilingDragon(group, track, goldMat, crimsonEye, wingMat, 1.22);

      // Blazing rotating dragon halo ring around cap
      const halo = new THREE.Mesh(track(new THREE.TorusGeometry(0.036, 0.0038, 8, 28)), glowMat);
      halo.rotation.y = Math.PI / 2;
      halo.position.set(-halfLen + 0.02, 0, 0);
      group.add(halo);
      const aura = addAuraParticles(group, track, 0xfacc15, 24, 0.068);
      animators.push((t) => {
        halo.rotation.x = t * 2.1;
        aura.rotation.x = -t * 1.65;
      });
      break;
    }

    case 'ice_storm': {
      const shardMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x7dd3fc,
          emissive: 0x0284c7,
          emissiveIntensity: 0.55,
          roughness: 0.06,
          metalness: 0.15,
          transparent: true,
          opacity: 0.85,
          clearcoat: 1.0,
        })
      );
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const shard = new THREE.Mesh(track(new THREE.ConeGeometry(0.007, 0.056, 4)), shardMat);
        shard.position.set(-0.04 - (i % 2) * 0.05, Math.cos(ang) * 0.022, Math.sin(ang) * 0.022);
        shard.rotation.z = 0.55;
        shard.rotation.x = ang;
        group.add(shard);
      }
      // Crown of sharp ice spikes on rear cap
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const icicle = new THREE.Mesh(track(new THREE.ConeGeometry(0.006, 0.042, 4)), shardMat);
        icicle.rotation.z = Math.PI / 2 + 0.28;
        icicle.position.set(-halfLen - 0.015, Math.cos(ang) * 0.012, Math.sin(ang) * 0.012);
        group.add(icicle);
      }
      const aura = addAuraParticles(group, track, 0xbae6fd, 14, 0.048);
      animators.push((t) => {
        aura.rotation.x = t * 0.9;
      });
      break;
    }

    case 'golden_king': {
      const rubyMat = track(
        new THREE.MeshPhysicalMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.4 })
      );
      addJeweledCrown(group, track, accentMat, rubyMat, false);
      // Raised gold collar rings
      [-0.08, 0.0, 0.075].forEach((rx) => {
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(r * 1.16, 0.0032, 8, 22)), accentMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.x = rx;
        group.add(ring);
      });
      const aura = addAuraParticles(group, track, 0xfacc15, 16, 0.052);
      animators.push((t) => {
        aura.rotation.x = t * 1.1;
      });
      break;
    }

    case 'royal_emperor': {
      const gemMat = track(
        new THREE.MeshPhysicalMaterial({ color: 0xc084fc, emissive: 0x7e22ce, emissiveIntensity: 0.7, roughness: 0.08, metalness: 0.3 })
      );
      addJeweledCrown(group, track, accentMat, gemMat, true);
      [-0.085, 0.065].forEach((rx) => {
        const band = new THREE.Mesh(track(new THREE.CylinderGeometry(r * 1.18, r * 1.18, 0.014, 20)), accentMat);
        band.rotation.z = -Math.PI / 2;
        band.position.x = rx;
        group.add(band);
      });
      const aura = addAuraParticles(group, track, 0xfacc15, 18, 0.055);
      animators.push((t) => {
        aura.rotation.x = -t * 1.05;
      });
      break;
    }

    case 'galaxy': {
      // Twin tilted luminous Saturn rings orbiting the pen barrel
      const ring1 = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.056, 0.0034, 8, 36)),
        track(new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.9 }))
      );
      ring1.rotation.set(Math.PI / 2.2, 0.45, 0.32);
      const ring2 = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.044, 0.0024, 8, 32)),
        track(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }))
      );
      ring2.rotation.set(Math.PI / 2.6, -0.5, -0.25);
      group.add(ring1, ring2);
      const aura = addAuraParticles(group, track, 0xe879f9, 18, 0.062);
      animators.push((t) => {
        ring1.rotation.z = t * 1.25;
        ring2.rotation.z = -t * 1.6;
        aura.rotation.x = t * 0.8;
      });
      break;
    }

    case 'thunder_bolt': {
      const boltMat = track(
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
      );
      // Two sculpted jagged lightning bolts hugging opposite sides
      [-1, 1].forEach((side) => {
        const boltPts = [
          new THREE.Vector3(-0.11, 0.022 * side, 0.01),
          new THREE.Vector3(-0.04, 0.032 * side, -0.006),
          new THREE.Vector3(0.01, 0.018 * side, 0.012),
          new THREE.Vector3(0.075, 0.029 * side, -0.008),
          new THREE.Vector3(0.11, 0.016 * side, 0.004),
        ];
        const bolt = new THREE.Mesh(
          track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(boltPts), 16, 0.0032, 5, false)),
          boltMat
        );
        group.add(bolt);
      });
      // Golden wing clip on cap
      [-1, 1].forEach((zDir) => {
        const wing = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.005, 0.02)), accentMat);
        wing.position.set(-halfLen + 0.06, r * 1.25, zDir * 0.014);
        wing.rotation.y = zDir * 0.35;
        group.add(wing);
      });
      const aura = addAuraParticles(group, track, 0x38bdf8, 16, 0.056);
      animators.push((t) => {
        aura.rotation.x = t * 2.5;
      });
      break;
    }

    case 'diamond': {
      const crystalMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0xe0f2fe,
          emissive: 0x0284c7,
          emissiveIntensity: 0.25,
          roughness: 0.04,
          metalness: 0.35,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.9,
        })
      );
      // Oversized solitaire diamond jewel at the cap end
      const gem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.026, 0)), crystalMat);
      gem.scale.set(1.25, 1, 1);
      gem.position.set(-halfLen - 0.018, 0, 0);
      group.add(gem);
      // Faceted collar rings down the barrel
      [-0.07, -0.015, 0.04].forEach((rx) => {
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(r * 1.12, 0.0028, 6, 8)), crystalMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.x = rx;
        group.add(ring);
      });
      animators.push((t) => {
        gem.rotation.x = t * 1.1;
      });
      break;
    }

    case 'shadow_ninja': {
      // Crimson shinobi headband wrap around cap + twin crossed katanas behind
      const band = new THREE.Mesh(
        track(new THREE.CylinderGeometry(r * 1.18, r * 1.18, 0.032, 16)),
        track(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }))
      );
      band.rotation.z = -Math.PI / 2;
      band.position.x = -halfLen + 0.068;
      group.add(band);

      const steelMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.95, roughness: 0.16 }));
      // Crossed twin ninja swords flanking the back of the pen
      [-1, 1].forEach((s) => {
        const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.004, 0.01)), steelMat);
        blade.position.set(-0.08, 0.026 * s, 0.02 * s);
        blade.rotation.z = 0.42 * s;
        blade.rotation.y = 0.25 * s;
        group.add(blade);
      });

      // Orbiting 4-point silver shuriken
      const shuriken = new THREE.Group();
      shuriken.position.set(0.03, 0.032, 0.032);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(track(new THREE.ConeGeometry(0.006, 0.024, 3)), steelMat);
        const a = (i * Math.PI) / 2;
        blade.position.set(Math.cos(a) * 0.012, Math.sin(a) * 0.012, 0);
        blade.rotation.z = a - Math.PI / 2;
        shuriken.add(blade);
      }
      group.add(shuriken);
      animators.push((t) => {
        shuriken.rotation.z = t * 5.2;
      });
      break;
    }

    case 'rainbow': {
      const colors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xa855f7];
      const ribbonGrp = new THREE.Group();
      colors.forEach((c, i) => {
        const arc = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.032 + i * 0.004, 0.0022, 6, 26, Math.PI * 1.45)),
          track(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.92 }))
        );
        arc.rotation.set(i * 0.45, Math.PI / 2 + i * 0.3, i * 0.8);
        arc.position.x = (i - 2) * 0.026;
        ribbonGrp.add(arc);
      });
      group.add(ribbonGrp);
      animators.push((t) => {
        ribbonGrp.rotation.x = t * 1.8;
      });
      break;
    }

    case 'lamborghini': {
      const carbonMat = track(new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.28, metalness: 0.72 }));
      // Aggressive side intake fins
      [-1, 1].forEach((s) => {
        const fin = new THREE.Mesh(track(new THREE.BoxGeometry(0.095, 0.01, 0.009)), carbonMat);
        fin.position.set(-0.02, 0, s * r * 1.18);
        group.add(fin);
      });
      // Beveled rear wedge spoiler
      const spoiler = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.006, 0.048)), carbonMat);
      spoiler.position.set(-halfLen + 0.028, r * 1.55, 0);
      spoiler.rotation.z = 0.22;
      group.add(spoiler);
      const strut = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.016, 0.026)), carbonMat);
      strut.position.set(-halfLen + 0.028, r * 1.18, 0);
      group.add(strut);
      const aura = addAuraParticles(group, track, 0xfacc15, 14, 0.048);
      animators.push((t) => {
        aura.rotation.x = t * 1.5;
      });
      break;
    }

    case 'ferrari': {
      const carbonMat = track(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.24, metalness: 0.78 }));
      // Twin-pillar curved GT rear wing clip
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.005, 0.052)), carbonMat);
      wing.position.set(-halfLen + 0.026, r * 1.58, 0);
      wing.rotation.z = 0.16;
      group.add(wing);
      [-0.016, 0.016].forEach((wz) => {
        const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.018, 0.005)), carbonMat);
        pillar.position.set(-halfLen + 0.026, r * 1.2, wz);
        group.add(pillar);
      });
      // Gold racing collar
      const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(r * 1.12, r * 1.12, 0.012, 20)), accentMat);
      collar.rotation.z = -Math.PI / 2;
      collar.position.x = 0.075;
      group.add(collar);
      const aura = addAuraParticles(group, track, 0xef4444, 14, 0.048);
      animators.push((t) => {
        aura.rotation.x = t * 1.9;
      });
      break;
    }

    case 'superman_hero': {
      const capeMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xdc2626,
          roughness: 0.52,
          metalness: 0.08,
          side: THREE.DoubleSide,
        })
      );
      // Broad heroic sculpted shoulder armor
      [-1, 1].forEach((s) => {
        const shoulder = new THREE.Mesh(track(new THREE.SphereGeometry(0.016, 10, 8)), capMat);
        shoulder.position.set(-0.082, 0.006, s * 0.022);
        shoulder.scale.set(1.3, 0.85, 0.85);
        group.add(shoulder);
      });
      // Sculpted heroic flowing crimson cape sweeping back from shoulders
      const capeShape = new THREE.Shape();
      capeShape.moveTo(0, -0.022);
      capeShape.lineTo(0, 0.022);
      capeShape.lineTo(-0.145, 0.048);
      capeShape.lineTo(-0.16, 0);
      capeShape.lineTo(-0.145, -0.048);
      capeShape.closePath();
      const capeGeo = track(
        new THREE.ExtrudeGeometry(capeShape, { depth: 0.003, bevelEnabled: false })
      );
      const cape = new THREE.Mesh(capeGeo, capeMat);
      cape.position.set(-0.08, r * 1.25, 0);
      cape.rotation.x = -Math.PI / 2;
      cape.rotation.y = 0.16;
      group.add(cape);
      animators.push((t) => {
        cape.rotation.y = 0.16 + Math.sin(t * 3.8) * 0.06;
      });
      break;
    }

    case 'spider_hero': {
      const webMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.35 }));
      // Raised black web rings along the barrel
      [-0.08, -0.03, 0.02, 0.07].forEach((wx) => {
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(r * 1.07, 0.002, 6, 18)), webMat);
        ring.rotation.y = Math.PI / 2;
        ring.position.x = wx;
        group.add(ring);
      });
      // Raised spider emblem crest
      const spiderBody = new THREE.Mesh(track(new THREE.SphereGeometry(0.009, 8, 8)), webMat);
      spiderBody.scale.set(1.4, 0.55, 0.9);
      spiderBody.position.set(-0.02, r * 1.15, 0);
      group.add(spiderBody);
      break;
    }

    case 'samurai': {
      // Wide authentic circular gilded tsuba handguard
      const tsuba = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.032, 0.032, 0.007, 16)),
        accentMat
      );
      tsuba.rotation.z = -Math.PI / 2;
      tsuba.position.x = -0.072;
      group.add(tsuba);
      // Ornate gold kashira pommel cap
      const pommel = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.02, 0.018, 0.022, 10)),
        accentMat
      );
      pommel.rotation.z = -Math.PI / 2;
      pommel.position.x = -halfLen - 0.004;
      group.add(pommel);
      // Side mini katana scabbard clip
      const hiltClip = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.11, 0.005, 0.009)),
        track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.96, roughness: 0.14 }))
      );
      hiltClip.position.set(-0.01, r * 1.24, 0);
      group.add(hiltClip);
      const aura = addAuraParticles(group, track, 0xf59e0b, 14, 0.05);
      animators.push((t) => {
        aura.rotation.x = t * 1.3;
      });
      break;
    }

    case 'neon_laser': {
      const cyanMat = track(new THREE.MeshBasicMaterial({ color: 0x06b6d4 }));
      const magentaMat = track(new THREE.MeshBasicMaterial({ color: 0xe879f9 }));
      // Glowing laser tube rings
      [-0.1, -0.04, 0.02, 0.08].forEach((lx, i) => {
        const ring = new THREE.Mesh(
          track(new THREE.TorusGeometry(r * 1.15, 0.0036, 8, 22)),
          i % 2 === 0 ? magentaMat : cyanMat
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.x = lx;
        group.add(ring);
      });
      break;
    }

    case 'aqua_wave': {
      const waveMat = track(
        new THREE.MeshPhysicalMaterial({
          color: 0x38bdf8,
          emissive: 0x0369a1,
          emissiveIntensity: 0.4,
          roughness: 0.08,
          transparent: true,
          opacity: 0.85,
          clearcoat: 1,
        })
      );
      // Curling water wave spirals wrapping around the barrel
      const wavePts: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const a = t * Math.PI * 3.4;
        wavePts.push(new THREE.Vector3((t - 0.5) * PEN_LENGTH * 0.82, Math.cos(a) * 0.027, Math.sin(a) * 0.027));
      }
      const waveTube = new THREE.Mesh(
        track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wavePts), 30, 0.0042, 6, false)),
        waveMat
      );
      group.add(waveTube);
      animators.push((t) => {
        waveTube.rotation.x = t * 1.5;
      });
      break;
    }

    case 'toxic_green': {
      const acidMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xa3e635,
          emissive: 0x65a30d,
          emissiveIntensity: 1.4,
          roughness: 0.15,
        })
      );
      // Raised industrial black containment rings + glowing acid core cap
      [-0.08, 0.068].forEach((tx) => {
        const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(r * 1.19, r * 1.19, 0.016, 16)), capMat);
        collar.rotation.z = -Math.PI / 2;
        collar.position.x = tx;
        group.add(collar);
      });
      const bioCore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.016, 0.016, 0.026, 14)), acidMat);
      bioCore.rotation.z = -Math.PI / 2;
      bioCore.position.x = -halfLen - 0.004;
      group.add(bioCore);
      const aura = addAuraParticles(group, track, 0x84cc16, 12, 0.044);
      animators.push((t) => {
        aura.rotation.x = t * 1.2;
      });
      break;
    }

    case 'cyber_x': {
      const cyanCore = track(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
      // Armor exoskeleton plates flanking the barrel
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const plate = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.005, 0.009)), capMat);
        plate.position.set(-0.01, Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15);
        plate.rotation.x = a;
        group.add(plate);
      }
      // Glowing cyan hexagonal core emblem
      const hex = new THREE.Mesh(track(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 6)), cyanCore);
      hex.position.set(0.0, r * 1.18, 0);
      group.add(hex);
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(r * 1.2, 0.0028, 6, 6)), cyanCore);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = 0.078;
      group.add(ring);
      break;
    }

    case 'phoenix': {
      const featherMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xea580c,
          emissiveIntensity: 0.72,
          metalness: 0.78,
          roughness: 0.22,
          side: THREE.DoubleSide,
        })
      );
      // Sweeping sculpted twin golden-flame phoenix wings spreading outward!
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.quadraticCurveTo(-0.02, 0.055, -0.095, 0.078);
      wingShape.lineTo(-0.068, 0.044);
      wingShape.lineTo(-0.088, 0.036);
      wingShape.lineTo(-0.055, 0.018);
      wingShape.lineTo(-0.065, 0.005);
      wingShape.closePath();
      const wingGeo = track(
        new THREE.ExtrudeGeometry(wingShape, { depth: 0.004, bevelEnabled: false })
      );
      const leftWing = new THREE.Mesh(wingGeo, featherMat);
      leftWing.position.set(-0.02, 0.01, 0.014);
      leftWing.rotation.x = -Math.PI / 2 + 0.35;
      const rightWing = new THREE.Mesh(wingGeo, featherMat);
      rightWing.position.set(-0.02, 0.01, -0.014);
      rightWing.scale.y = -1;
      rightWing.rotation.x = Math.PI / 2 - 0.35;
      group.add(leftWing, rightWing);

      const aura = addAuraParticles(group, track, 0xfb923c, 18, 0.06);
      animators.push((t) => {
        const flap = Math.sin(t * 4.2) * 0.14;
        leftWing.rotation.x = -Math.PI / 2 + 0.35 + flap;
        rightWing.rotation.x = Math.PI / 2 - 0.35 - flap;
        aura.rotation.x = t * 1.45;
      });
      break;
    }

    default:
      break;
  }

  // Subtle pocket clip on non-wing models so every pen feels grounded & authentic
  if (!['phoenix', 'superman_hero', 'shadow_ninja', 'samurai', 'ferrari', 'lamborghini'].includes(spec.style)) {
    const clip = new THREE.Mesh(
      track(new THREE.BoxGeometry(capLen * 0.78, 0.0045, 0.0085)),
      accentMat
    );
    clip.position.set(-halfLen + capLen * 0.54 + 0.012, r * 1.26, 0);
    group.add(clip);
  }

  return {
    group,
    animate: (elapsed: number) => {
      for (let i = 0; i < animators.length; i++) {
        animators[i](elapsed);
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
