import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DESK_TOP_Y } from './classroomBuilder';

export type ExpressionMood = 'focused' | 'happy' | 'disappointed' | 'surprised';

export interface CharacterLoadStatus {
  loading: boolean;
  progress: number; // 0..100
  playerLoaded: boolean;
  opponentLoaded: boolean;
  error: string | null;
}

export interface StudentPoseTargets {
  torsoLeanX: number;
  headPitch: number;
  headYaw: number;
  rightArmLift: number;
  rightArmSwing: number;
  rightIndexCurl: number;
  leftArmLift: number;
  hipsBounceY: number;
  celebrateWave: number; // 0 = seated desk pose, >0 = celebratory raised arms
  isWinner: boolean;
  isLoser: boolean;
  expression: ExpressionMood;
  blink: number;
}

export interface StudentDebugInfo {
  role: 'player' | 'opponent';
  url: string;
  loaded: boolean;
  error: string | null;
  inScene: boolean;
  visible: boolean;
  position: [number, number, number];
  rotationY: number;
  scale: [number, number, number];
  meshCount: number;
  visibleMeshCount: number;
  animationNames: string[];
  worldBoundsMin: [number, number, number] | null;
  worldBoundsMax: [number, number, number] | null;
}

export interface StudentRig {
  group: THREE.Group;
  modelRoot: THREE.Group;
  torsoGroup: THREE.Group;
  headPivot: THREE.Object3D;
  rightArmPivot: THREE.Object3D;
  leftArmPivot: THREE.Object3D;
  indexFingerPivot: THREE.Object3D | null;
  baseTorsoRotX: number;
  baseHeadRotX: number;
  baseHeadRotY: number;
  baseRightArmRot: THREE.Euler;
  baseLeftArmRot: THREE.Euler;
  isLoaded: () => boolean;
  getLoadError: () => string | null;
  getAnimationNames: () => string[];
  setExpression: (mood: ExpressionMood) => void;
  setBlink: (amount: number) => void;
  applyPose: (dt: number, state: StudentPoseTargets) => void;
  getDebugInfo: (scene: THREE.Scene) => StudentDebugInfo;
  reload: () => void;
  dispose: () => void;
}

export interface StudentsBundle {
  player: StudentRig;
  opponent: StudentRig;
  update: (dt: number) => void;
  retry: () => void;
  dispose: () => void;
}

export interface BuildStudentsOptions {
  maxAnisotropy?: number;
  isSoftwareGl?: boolean;
  isMobile?: boolean;
  onStatus?: (status: CharacterLoadStatus) => void;
  onLoaded?: (role: 'player' | 'opponent', meta: { animations: string[]; url: string }) => void;
  onError?: (role: 'player' | 'opponent', message: string) => void;
}

const PLAYER_GLB_URL = '/models/Athletic_man.glb';
const OPPONENT_GLB_URL = '/models/Athletic_man_1.glb';

// Realistic seated student proportions relative to DESK_TOP_Y = 0.74m
const CHARACTER_SCALE = 1.24;
const SEATED_HIPS_Y = 0.51;
const HAND_DESK_Y = DESK_TOP_Y + 0.022;

/** Materials in both Ara 3D Gen GLBs that overlap and clip through the Cap & skull */
const HIDDEN_OVERLAP_MATERIALS = new Set(['Beret', 'Beret rim', 'Badge']);

// Reusable scratch math objects (zero per-frame allocations)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vD = new THREE.Vector3();
const _vE = new THREE.Vector3();
const _vF = new THREE.Vector3();
const _qA = new THREE.Quaternion();
const _qB = new THREE.Quaternion();
const _qC = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _box = new THREE.Box3();

function aimBoneWorldDir(
  root: THREE.Object3D,
  bone: THREE.Object3D | undefined,
  child: THREE.Object3D | undefined,
  targetWorldDir: THREE.Vector3
): void {
  if (!bone || !child || !bone.parent) return;
  if (targetWorldDir.lengthSq() < 1e-6) return;
  root.updateMatrixWorld(true);
  bone.getWorldPosition(_vA);
  child.getWorldPosition(_vB);
  _vC.copy(_vB).sub(_vA);
  if (_vC.lengthSq() < 1e-8) return;
  _vC.normalize();
  _vD.copy(targetWorldDir).normalize();
  _qA.setFromUnitVectors(_vC, _vD);
  bone.getWorldQuaternion(_qB);
  _qA.multiply(_qB);
  bone.parent.getWorldQuaternion(_qC);
  bone.quaternion.copy(_qC.invert().multiply(_qA));
}

function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      geometries.add(mesh.geometry);
    }
    const matList = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const mat of matList) {
      materials.add(mat);
      const std = mat as THREE.MeshStandardMaterial;
      if (std.map) textures.add(std.map);
      if (std.normalMap) textures.add(std.normalMap);
      if (std.roughnessMap) textures.add(std.roughnessMap);
      if (std.metalnessMap) textures.add(std.metalnessMap);
      if (std.emissiveMap) textures.add(std.emissiveMap);
      if (std.alphaMap) textures.add(std.alphaMap);
    }
  });

  textures.forEach((t) => t.dispose());
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}

interface MorphBinding {
  mesh: THREE.SkinnedMesh;
  index: number;
}

function createStudentRig(opts: {
  role: 'player' | 'opponent';
  url: string;
  position: THREE.Vector3;
  rotationY: number;
  baseTorsoRotX: number;
  baseHeadRotX: number;
  handTargetRight: THREE.Vector3;
  handTargetLeft: THREE.Vector3;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
  isMobile: boolean;
  deferLoad?: boolean;
  onProgress?: (fraction: number) => void;
  onLoaded?: (role: 'player' | 'opponent', meta: { animations: string[]; url: string }) => void;
  onError?: (role: 'player' | 'opponent', message: string) => void;
}): { rig: StudentRig; updateMixer: (dt: number) => void } {
  const group = new THREE.Group();
  group.name = `student_${opts.role}_root`;
  group.position.copy(opts.position);
  group.rotation.y = opts.rotationY;

  const modelRoot = new THREE.Group();
  modelRoot.name = `student_${opts.role}_model`;
  group.add(modelRoot);

  // Empty structural placeholders (zero visible geometry) for safe typing while GLB loads
  const torsoGroup = new THREE.Group();
  const dummyHead = new THREE.Object3D();
  const dummyRightArm = new THREE.Object3D();
  const dummyLeftArm = new THREE.Object3D();

  let loaded = false;
  let disposed = false;
  let loadError: string | null = null;
  let loadAttempt = 0;
  let animationNames: string[] = [];
  let mixer: THREE.AnimationMixer | null = null;
  let loadedScene: THREE.Object3D | null = null;

  const bones: Record<string, THREE.Object3D | undefined> = {};
  const morphs = new Map<string, MorphBinding[]>();

  let currentMood: ExpressionMood = 'focused';
  let currentBlink = 0;
  const morphCurrent: Record<string, number> = {};

  const setMorphWeight = (name: string, weight: number) => {
    const bindings = morphs.get(name);
    if (!bindings) return;
    const clamped = Math.max(0, Math.min(1, weight));
    for (const b of bindings) {
      if (b.mesh.morphTargetInfluences) {
        b.mesh.morphTargetInfluences[b.index] = clamped;
      }
    }
  };

  const applyFacialMorphs = (dt: number) => {
    if (!loaded) return;
    const targets: Record<string, number> = {
      eyeBlinkLeft: currentBlink,
      eyeBlinkRight: currentBlink,
      eyeWideLeft: 0,
      eyeWideRight: 0,
      eyeSquintLeft: 0,
      eyeSquintRight: 0,
      browDownLeft: 0,
      browDownRight: 0,
      browInnerUp: 0,
      browOuterUpLeft: 0,
      browOuterUpRight: 0,
      mouthSmile: 0,
      mouthFrown: 0,
      mouthPress: 0,
      jawOpen: 0,
    };

    if (currentMood === 'focused') {
      targets.browDownLeft = 0.22;
      targets.browDownRight = 0.22;
      targets.eyeSquintLeft = 0.1;
      targets.eyeSquintRight = 0.1;
      targets.mouthPress = 0.14;
    } else if (currentMood === 'happy') {
      targets.mouthSmile = 0.9;
      targets.browOuterUpLeft = 0.35;
      targets.browOuterUpRight = 0.35;
      targets.eyeSquintLeft = 0.24;
      targets.eyeSquintRight = 0.24;
      targets.jawOpen = 0.18;
    } else if (currentMood === 'disappointed') {
      targets.mouthFrown = 0.72;
      targets.browInnerUp = 0.62;
      targets.browDownLeft = 0.2;
      targets.browDownRight = 0.2;
    } else if (currentMood === 'surprised') {
      targets.eyeWideLeft = 0.78;
      targets.eyeWideRight = 0.78;
      targets.browOuterUpLeft = 0.62;
      targets.browOuterUpRight = 0.62;
      targets.browInnerUp = 0.45;
      targets.jawOpen = 0.32;
    }

    const damp = Math.min(1, dt * 10);
    for (const [k, target] of Object.entries(targets)) {
      if (k === 'eyeBlinkLeft' || k === 'eyeBlinkRight') {
        setMorphWeight(k, target);
      } else {
        const prev = morphCurrent[k] ?? 0;
        const next = prev + (target - prev) * damp;
        morphCurrent[k] = next;
        setMorphWeight(k, next);
      }
    }
  };

  // Precomputed character orientation vectors
  const fwd = new THREE.Vector3(Math.sin(opts.rotationY), 0, Math.cos(opts.rotationY));
  const charRight = new THREE.Vector3(-Math.cos(opts.rotationY), 0, Math.sin(opts.rotationY));
  const worldUp = new THREE.Vector3(0, 1, 0);

  const applySeatedPose = (dt: number, state: StudentPoseTargets) => {
    if (!loaded || !loadedScene) return;

    const hips = bones['Hips'];
    const spine = bones['Spine'];
    const spine1 = bones['Spine1'];
    const spine2 = bones['Spine2'];
    const neck = bones['Neck'];
    const head = bones['Head'];
    const lUpLeg = bones['LeftUpLeg'];
    const lLeg = bones['LeftLeg'];
    const lFoot = bones['LeftFoot'];
    const lToe = bones['LeftToeBase'];
    const rUpLeg = bones['RightUpLeg'];
    const rLeg = bones['RightLeg'];
    const rFoot = bones['RightFoot'];
    const rToe = bones['RightToeBase'];
    const rArm = bones['RightArm'];
    const rFore = bones['RightForeArm'];
    const rHand = bones['RightHand'];
    const lArm = bones['LeftArm'];
    const lFore = bones['LeftForeArm'];
    const lHand = bones['LeftHand'];
    const rIdx1 = bones['RightHandIndex1'];
    const rIdx2 = bones['RightHandIndex2'];

    // 1. Anchor pelvis squarely on the wooden bench (keep subtle Idle micro-motion)
    if (hips) {
      _qA.setFromEuler(_euler.set(0, 0, 0));
      hips.quaternion.slerp(_qA, 0.92);
    }

    group.updateMatrixWorld(true);
    if (hips) {
      hips.getWorldPosition(_vA);
      modelRoot.position.y += SEATED_HIPS_Y + state.hipsBounceY - _vA.y;
    }

    // 2. Upright posture with gentle forward lean so eyes remain visible under the cap brim!
    const totalLean = state.torsoLeanX;
    if (spine) {
      _qA.setFromEuler(_euler.set(totalLean * 0.42, 0, 0));
      spine.quaternion.slerp(_qA, 0.88);
    }
    if (spine1) {
      _qA.setFromEuler(_euler.set(totalLean * 0.30, 0, 0));
      spine1.quaternion.slerp(_qA, 0.88);
    }
    if (spine2) {
      _qA.setFromEuler(_euler.set(totalLean * 0.28, 0, 0));
      spine2.quaternion.slerp(_qA, 0.88);
    }

    // 3. Neck & Head gaze (keep chin up enough on opponent so eyes & face clearly show below brim)
    if (neck) {
      _qA.setFromEuler(_euler.set(state.headPitch * 0.38, state.headYaw * 0.35, 0));
      neck.quaternion.slerp(_qA, 0.9);
    }
    if (head) {
      _qA.setFromEuler(_euler.set(state.headPitch * 0.62, state.headYaw * 0.65, 0));
      head.quaternion.slerp(_qA, 0.92);
    }

    // 4. Legs bent into a natural 90° sitting posture beneath the desk shelf (y <= 0.48m)
    aimBoneWorldDir(
      group,
      lUpLeg,
      lLeg,
      _vE.copy(fwd).addScaledVector(charRight, -0.10).addScaledVector(worldUp, -0.09)
    );
    aimBoneWorldDir(
      group,
      lLeg,
      lFoot,
      _vE.copy(worldUp).negate().addScaledVector(fwd, 0.08)
    );
    aimBoneWorldDir(
      group,
      lFoot,
      lToe,
      _vE.copy(fwd).addScaledVector(charRight, -0.05)
    );

    aimBoneWorldDir(
      group,
      rUpLeg,
      rLeg,
      _vE.copy(fwd).addScaledVector(charRight, 0.10).addScaledVector(worldUp, -0.09)
    );
    aimBoneWorldDir(
      group,
      rLeg,
      rFoot,
      _vE.copy(worldUp).negate().addScaledVector(fwd, 0.08)
    );
    aimBoneWorldDir(
      group,
      rFoot,
      rToe,
      _vE.copy(fwd).addScaledVector(charRight, 0.05)
    );

    // 5. Arms & hands: raised celebration OR natural palm-down resting beside each pen
    if (state.isWinner && state.celebrateWave > 0) {
      const wave = Math.sin(state.celebrateWave) * 0.25;
      aimBoneWorldDir(
        group,
        rArm,
        rFore,
        _vE.copy(worldUp).multiplyScalar(0.85).addScaledVector(charRight, 0.45 + wave * 0.4).addScaledVector(fwd, 0.2)
      );
      aimBoneWorldDir(
        group,
        rFore,
        rHand,
        _vE.copy(worldUp).multiplyScalar(0.95).addScaledVector(charRight, -0.15 + wave).addScaledVector(fwd, 0.1)
      );
      aimBoneWorldDir(
        group,
        lArm,
        lFore,
        _vE.copy(worldUp).multiplyScalar(0.85).addScaledVector(charRight, -0.45 - wave * 0.4).addScaledVector(fwd, 0.2)
      );
      aimBoneWorldDir(
        group,
        lFore,
        lHand,
        _vE.copy(worldUp).multiplyScalar(0.95).addScaledVector(charRight, 0.15 - wave).addScaledVector(fwd, 0.1)
      );
    } else {
      const rTarget = _vF
        .copy(opts.handTargetRight)
        .addScaledVector(worldUp, state.rightArmLift)
        .addScaledVector(fwd, state.rightArmSwing);

      group.updateMatrixWorld(true);
      if (rArm && rFore && rHand) {
        rArm.getWorldPosition(_vA);
        _vE
          .copy(rTarget)
          .sub(_vA)
          .addScaledVector(worldUp, -0.24)
          .addScaledVector(charRight, 0.16);
        aimBoneWorldDir(group, rArm, rFore, _vE);
        group.updateMatrixWorld(true);
        rFore.getWorldPosition(_vB);
        aimBoneWorldDir(group, rFore, rHand, _vE.copy(rTarget).sub(_vB));
      }

      const lTarget = _vF
        .copy(opts.handTargetLeft)
        .addScaledVector(worldUp, state.leftArmLift);

      group.updateMatrixWorld(true);
      if (lArm && lFore && lHand) {
        lArm.getWorldPosition(_vA);
        _vE
          .copy(lTarget)
          .sub(_vA)
          .addScaledVector(worldUp, -0.26)
          .addScaledVector(charRight, -0.16);
        aimBoneWorldDir(group, lArm, lFore, _vE);
        group.updateMatrixWorld(true);
        lFore.getWorldPosition(_vB);
        aimBoneWorldDir(group, lFore, lHand, _vE.copy(lTarget).sub(_vB));
      }

      // Gently angle palms flat toward the walnut desk surface
      if (rHand) {
        const rMid = bones['RightHandMiddle1'];
        if (rMid) {
          aimBoneWorldDir(group, rHand, rMid, _vE.copy(fwd).addScaledVector(worldUp, -0.22));
        }
        rHand.rotation.z *= 0.35;
      }
      if (lHand) {
        const lMid = bones['LeftHandMiddle1'];
        if (lMid) {
          aimBoneWorldDir(group, lHand, lMid, _vE.copy(fwd).addScaledVector(worldUp, -0.22));
        }
        lHand.rotation.z *= 0.35;
      }
      if (rIdx1) {
        rIdx1.rotation.x = state.rightIndexCurl;
      }
      if (rIdx2) {
        rIdx2.rotation.x = state.rightIndexCurl * 0.65;
      }
    }

    // 6. Facial expressions & blinking via real GLB morph targets
    applyFacialMorphs(dt);
  };

  const clearLoadedModel = () => {
    if (mixer) {
      mixer.stopAllAction();
      mixer = null;
    }
    if (loadedScene) {
      disposeObjectTree(loadedScene);
      modelRoot.remove(loadedScene);
      loadedScene = null;
    }
    Object.keys(bones).forEach((k) => delete bones[k]);
    morphs.clear();
    loaded = false;
  };

  const startLoad = () => {
    clearLoadedModel();
    loadError = null;
    const myAttempt = ++loadAttempt;
    opts.onProgress?.(0);

    const loader = new GLTFLoader();
    loader.load(
      opts.url,
      (gltf: GLTF) => {
        if (disposed || myAttempt !== loadAttempt) {
          disposeObjectTree(gltf.scene);
          return;
        }

        const scene = gltf.scene;
        loadedScene = scene;
        scene.name = `${opts.role}_gltf_scene`;
        scene.scale.setScalar(CHARACTER_SCALE);

        let meshCount = 0;
        let visibleMeshCount = 0;

        scene.traverse((obj) => {
          if (obj.name && (obj as THREE.Bone).isBone) {
            bones[obj.name] = obj;
          } else if (obj.name && !bones[obj.name]) {
            bones[obj.name] = obj;
          }

          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          meshCount++;

          mesh.frustumCulled = false;
          // Skip heavy skinned shadow-map pass on mobile & software GL to protect frame rate and VRAM
          const useShadows = !opts.isSoftwareGl && !opts.isMobile;
          mesh.castShadow = useShadows;
          mesh.receiveShadow = useShadows;

          const matList = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          let hideMesh = false;

          for (const mat of matList) {
            if (!mat) continue;
            const matName = mat.name || '';

            if (HIDDEN_OVERLAP_MATERIALS.has(matName)) {
              hideMesh = true;
              continue;
            }

            const std = mat as THREE.MeshStandardMaterial;
            if (std.map) std.map.anisotropy = opts.maxAnisotropy;
            if (std.normalMap) std.normalMap.anisotropy = opts.maxAnisotropy;

            if (matName === 'Hair') {
              std.alphaTest = 0.48;
              std.transparent = false;
              std.depthWrite = true;
              std.side = THREE.DoubleSide;
              std.polygonOffset = true;
              std.polygonOffsetFactor = 1;
              std.polygonOffsetUnits = 1;
              std.envMapIntensity = 0.25;
            } else if (matName === 'Cap' || matName === 'Cap underbrim') {
              std.polygonOffset = true;
              std.polygonOffsetFactor = -1;
              std.polygonOffsetUnits = -1;
              std.roughness = 0.88;
              std.envMapIntensity = 0.25;
            } else if (matName === 'Eyebrows' || matName === 'Eyelashes' || matName === 'Skin details') {
              std.transparent = true;
              std.depthWrite = false;
              std.side = THREE.DoubleSide;
              std.polygonOffset = true;
              std.polygonOffsetFactor = -1;
              std.polygonOffsetUnits = -1;
              std.envMapIntensity = 0.25;
            } else if (matName === 'Skin') {
              std.roughness = 0.82;
              std.metalness = 0.0;
              std.envMapIntensity = 0.22;
              // Gently reduce highlight blowout under warm sunlight without replacing textures
              std.color.setHex(opts.role === 'opponent' ? 0xf2d9c6 : 0xf4dfd0);
            } else if (matName === 'Eyes') {
              std.roughness = 0.14;
              std.envMapIntensity = 0.9;
            } else if (matName === 'Outfit') {
              std.roughness = 0.92;
              std.metalness = 0.0;
              std.envMapIntensity = 0.25;
            } else {
              std.envMapIntensity = 0.55;
            }
            std.needsUpdate = true;
          }

          if (hideMesh) {
            mesh.visible = false;
          } else {
            mesh.visible = true;
            visibleMeshCount++;
          }

          const skinned = obj as THREE.SkinnedMesh;
          if (skinned.isSkinnedMesh && skinned.morphTargetDictionary && skinned.morphTargetInfluences) {
            for (const [mName, idx] of Object.entries(skinned.morphTargetDictionary)) {
              const arr = morphs.get(mName) ?? [];
              arr.push({ mesh: skinned, index: idx });
              morphs.set(mName, arr);
            }
          }
        });

        modelRoot.add(scene);

        animationNames = gltf.animations.map((a) => a.name);
        if (gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(scene);
          const idleClip = gltf.animations.find((a) => a.name === 'Idle') ?? gltf.animations[0];
          const action = mixer.clipAction(idleClip);
          action.play();
          mixer.update(opts.role === 'opponent' ? 1.15 : 0.0);
        }

        loaded = true;
        opts.onProgress?.(1);

        applySeatedPose(0.016, {
          torsoLeanX: opts.baseTorsoRotX,
          headPitch: opts.baseHeadRotX,
          headYaw: 0,
          rightArmLift: 0,
          rightArmSwing: 0,
          rightIndexCurl: 0.22,
          leftArmLift: 0,
          hipsBounceY: 0,
          celebrateWave: 0,
          isWinner: false,
          isLoser: false,
          expression: 'focused',
          blink: 0,
        });

        console.info(
          `[PenBattle3D] Loaded ${opts.role} model (${opts.url}): ${visibleMeshCount}/${meshCount} meshes visible, animations=[${animationNames.join(', ')}]`
        );

        opts.onLoaded?.(opts.role, {
          animations: animationNames,
          url: opts.url,
        });
      },
      (xhr) => {
        if (disposed || myAttempt !== loadAttempt) return;
        if (xhr.total > 0) {
          opts.onProgress?.(Math.min(0.99, xhr.loaded / xhr.total));
        }
      },
      (err) => {
        if (disposed || myAttempt !== loadAttempt) return;
        const msg = err instanceof Error ? err.message : String(err);
        loadError = `Failed to load ${opts.role} character (${opts.url}): ${msg}`;
        console.error(`[PenBattle3D] ${loadError}`);
        opts.onError?.(opts.role, loadError);
      }
    );
  };

  if (!opts.deferLoad) {
    startLoad();
  }

  const rig: StudentRig = {
    group,
    modelRoot,
    torsoGroup,
    headPivot: dummyHead,
    rightArmPivot: dummyRightArm,
    leftArmPivot: dummyLeftArm,
    indexFingerPivot: null,
    baseTorsoRotX: opts.baseTorsoRotX,
    baseHeadRotX: opts.baseHeadRotX,
    baseHeadRotY: 0,
    baseRightArmRot: new THREE.Euler(0, 0, 0),
    baseLeftArmRot: new THREE.Euler(0, 0, 0),
    isLoaded: () => loaded,
    getLoadError: () => loadError,
    getAnimationNames: () => [...animationNames],
    setExpression: (mood) => {
      currentMood = mood;
    },
    setBlink: (amount) => {
      currentBlink = amount;
    },
    applyPose: applySeatedPose,
    getDebugInfo: (activeScene: THREE.Scene): StudentDebugInfo => {
      let inScene = false;
      let cur: THREE.Object3D | null = group;
      while (cur) {
        if (cur === activeScene) {
          inScene = true;
          break;
        }
        cur = cur.parent;
      }
      let meshCount = 0;
      let visibleMeshCount = 0;
      group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          meshCount++;
          if (o.visible) visibleMeshCount++;
        }
      });
      group.updateMatrixWorld(true);
      let min: [number, number, number] | null = null;
      let max: [number, number, number] | null = null;
      if (loadedScene) {
        _box.setFromObject(loadedScene);
        if (!_box.isEmpty()) {
          min = [+_box.min.x.toFixed(3), +_box.min.y.toFixed(3), +_box.min.z.toFixed(3)];
          max = [+_box.max.x.toFixed(3), +_box.max.y.toFixed(3), +_box.max.z.toFixed(3)];
        }
      }
      return {
        role: opts.role,
        url: opts.url,
        loaded,
        error: loadError,
        inScene,
        visible: group.visible,
        position: [+group.position.x.toFixed(3), +group.position.y.toFixed(3), +group.position.z.toFixed(3)],
        rotationY: +group.rotation.y.toFixed(3),
        scale: loadedScene
          ? [+loadedScene.scale.x.toFixed(3), +loadedScene.scale.y.toFixed(3), +loadedScene.scale.z.toFixed(3)]
          : [1, 1, 1],
        meshCount,
        visibleMeshCount,
        animationNames: [...animationNames],
        worldBoundsMin: min,
        worldBoundsMax: max,
      };
    },
    reload: startLoad,
    dispose: () => {
      disposed = true;
      clearLoadedModel();
    },
  };

  return {
    rig,
    updateMixer: (dt: number) => {
      if (mixer) {
        mixer.update(dt);
      }
    },
  };
}

export function buildStudents(optionsOrAnisotropy: BuildStudentsOptions | number = 8): StudentsBundle {
  const opts: BuildStudentsOptions =
    typeof optionsOrAnisotropy === 'number'
      ? { maxAnisotropy: optionsOrAnisotropy }
      : optionsOrAnisotropy;

  const maxAnisotropy = opts.maxAnisotropy ?? 8;
  const isSoftwareGl = opts.isSoftwareGl ?? false;
  const isMobile = opts.isMobile ?? false;

  const progressMap = { player: 0, opponent: 0 };
  const loadedMap = { player: false, opponent: false };
  const errorMap: { player: string | null; opponent: string | null } = {
    player: null,
    opponent: null,
  };
  let startedOpponent = false;

  const emitStatus = () => {
    const pct = Math.round(((progressMap.player + progressMap.opponent) / 2) * 100);
    const err = errorMap.player || errorMap.opponent;
    const allLoaded = loadedMap.player && loadedMap.opponent;
    opts.onStatus?.({
      loading: !allLoaded && !err,
      progress: allLoaded ? 100 : pct,
      playerLoaded: loadedMap.player,
      opponentLoaded: loadedMap.opponent,
      error: err,
    });
  };

  emitStatus();

  // Load sequentially (player first, then opponent) to cut peak mobile decode RAM in half!
  let opponentRef: StudentRig | null = null;
  const startOpponentOnce = () => {
    if (startedOpponent || !opponentRef) return;
    startedOpponent = true;
    opponentRef.reload();
  };

  // Player (Athletic_man.glb): foreground-left framing with unobstructed view of BOTH pens & aiming arrow!
  const player = createStudentRig({
    role: 'player',
    url: PLAYER_GLB_URL,
    position: new THREE.Vector3(-0.74, 0, 0.88),
    rotationY: Math.PI - 0.36,
    baseTorsoRotX: 0.12,
    baseHeadRotX: 0.08,
    handTargetRight: new THREE.Vector3(-0.30, HAND_DESK_Y, 0.48),
    handTargetLeft: new THREE.Vector3(-0.82, HAND_DESK_Y, 0.46),
    maxAnisotropy,
    isSoftwareGl,
    isMobile,
    deferLoad: false,
    onProgress: (f) => {
      progressMap.player = f;
      emitStatus();
    },
    onLoaded: (role, meta) => {
      loadedMap.player = true;
      progressMap.player = 1;
      errorMap.player = null;
      emitStatus();
      opts.onLoaded?.(role, meta);
      startOpponentOnce();
    },
    onError: (role, msg) => {
      errorMap.player = msg;
      emitStatus();
      opts.onError?.(role, msg);
      startOpponentOnce();
    },
  });

  // Opponent (Athletic_man_1.glb): directly opposite player, chin up so eyes & expressions show cleanly under the cap!
  const opponent = createStudentRig({
    role: 'opponent',
    url: OPPONENT_GLB_URL,
    position: new THREE.Vector3(0.24, 0, -0.88),
    rotationY: -0.14,
    baseTorsoRotX: 0.06,
    baseHeadRotX: -0.06,
    handTargetRight: new THREE.Vector3(0.08, HAND_DESK_Y, -0.44),
    handTargetLeft: new THREE.Vector3(0.42, HAND_DESK_Y, -0.44),
    maxAnisotropy,
    isSoftwareGl,
    isMobile,
    deferLoad: true,
    onProgress: (f) => {
      progressMap.opponent = f;
      emitStatus();
    },
    onLoaded: (role, meta) => {
      loadedMap.opponent = true;
      progressMap.opponent = 1;
      errorMap.opponent = null;
      emitStatus();
      opts.onLoaded?.(role, meta);
    },
    onError: (role, msg) => {
      errorMap.opponent = msg;
      emitStatus();
      opts.onError?.(role, msg);
    },
  });
  opponentRef = opponent.rig;

  return {
    player: player.rig,
    opponent: opponent.rig,
    update: (dt: number) => {
      player.updateMixer(dt);
      opponent.updateMixer(dt);
    },
    retry: () => {
      startedOpponent = false;
      progressMap.player = 0;
      progressMap.opponent = 0;
      loadedMap.player = false;
      loadedMap.opponent = false;
      errorMap.player = null;
      errorMap.opponent = null;
      emitStatus();
      player.rig.reload();
    },
    dispose: () => {
      player.rig.dispose();
      opponent.rig.dispose();
    },
  };
}
