import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getPenSpec } from '../data/pens';
import type {
  CameraPreset,
  Difficulty,
  GameMode,
  GraphicsQuality,
  LiveGameState,
  PenId,
  PenStats,
  TurnOwner,
} from '../types/game';
import { soundEngine } from './audio';
import { buildClassroom, DESK_TOP_Y } from './classroomBuilder';
import { buildPenMesh, type BuiltPen } from './penBuilder';
import {
  createInitialPenBodies,
  isPenMoving,
  type PenBody,
  stepDeskPhysics,
} from './physics';
import { buildStudents, type CharacterLoadStatus } from './studentBuilder';
import { createContactShadowTexture } from './textures';

export interface IntroStateSnapshot {
  phase: 0 | 1 | 2 | 3 | 4;
  progress: number;
  finished: boolean;
}

export interface EngineCallbacks {
  onLiveState: (state: LiveGameState) => void;
  onScoreAwarded: (who: TurnOwner, points: number, xpGain: number, coinGain: number) => void;
  onStatEvent: (event: 'shot' | 'hit' | 'knockoff' | 'selfFall') => void;
  onIntroProgress?: (snapshot: IntroStateSnapshot) => void;
  onCharactersStatus?: (status: CharacterLoadStatus) => void;
  onMatchComplete?: (
    battleId: number,
    winner: TurnOwner,
    playerScore: number,
    opponentScore: number
  ) => void;
}

const MATCH_WIN_SCORE = 30;

const CAMERA_PRESETS: Record<CameraPreset, { pos: THREE.Vector3; target: THREE.Vector3 }> = {
  // Matches Image 1 iconic over-the-shoulder sunlit classroom view!
  match: {
    pos: new THREE.Vector3(-0.34, 1.48, 2.08),
    target: new THREE.Vector3(-0.04, 0.94, -0.22),
  },
  // Clean elevated tactical view for precise aiming
  overview: {
    pos: new THREE.Vector3(0.0, 2.18, 1.48),
    target: new THREE.Vector3(0.0, 0.74, -0.05),
  },
  // Cinematic side angle highlighting the classroom & pens
  side: {
    pos: new THREE.Vector3(1.55, 1.42, 0.92),
    target: new THREE.Vector3(-0.08, 0.82, -0.18),
  },
};

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class PenBattleEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private isSoftwareGl: boolean;
  private isMobile: boolean;
  private previewScene: THREE.Scene;
  private previewCamera: THREE.PerspectiveCamera;
  private previewPen: BuiltPen | null = null;
  private previewPenId: PenId | null = null;
  private previewPedestalRingMat: THREE.MeshBasicMaterial;
  private previewGlowLight: THREE.PointLight;
  private previewDiscGeo: THREE.CylinderGeometry;
  private previewDiscMat: THREE.MeshStandardMaterial;
  private previewRingGeo: THREE.TorusGeometry;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private classroom: ReturnType<typeof buildClassroom>;
  private students: ReturnType<typeof buildStudents>;
  private playerPenMesh: BuiltPen;
  private opponentPenMesh: BuiltPen;
  private playerShadow: THREE.Mesh;
  private opponentShadow: THREE.Mesh;
  private shadowTex: THREE.CanvasTexture;

  // 3D Aiming Guide Arrow (white dashed line + chevron head on desk surface)
  private aimGroup: THREE.Group;
  private aimDashMeshes: THREE.Mesh[] = [];
  private aimHeadMesh: THREE.Mesh;
  private aimRingMesh: THREE.Mesh;

  // Game state
  private playerPenId: PenId;
  private playerStats: PenStats;
  private mode: GameMode;
  private difficulty: Difficulty;
  private showGuide: boolean;
  private paused = false;
  private showcaseMode = true;

  // Lightweight zero-GC trail particle ring buffer for special pen abilities
  private trailPoints: THREE.Points;
  private trailLife: Float32Array;
  private trailCursor = 0;
  private trailSpawnAcc = 0;
  private readonly TRAIL_COUNT = 60;
  private readonly _trailColorA = new THREE.Color();
  private readonly _trailColorB = new THREE.Color();

  // Cinematic 3D Intro choreography (5-scene trailer)
  private introActive = true;
  private introTime = 0;
  private introLastPhase: -1 | 0 | 1 | 2 | 3 | 4 = -1;
  private introLastEmit = 0;
  private introBellPlayed = false;
  private introP1Placed = false;
  private introP2Placed = false;
  private introShotFired = false;
  private introCounterFired = false;
  private introSlowMoTimer = 0;
  private introCollidedOnce = false;
  private introShakeIntensity = 0;
  private introShowcaseGroup: THREE.Group;
  private introShowcasePens: BuiltPen[] = [];
  private introSparkPoints: THREE.Points;
  private introSparkVel: Float32Array;
  private introSparkAge = 99;
  private lightningLine: THREE.Line;
  private lightningTimer = 0;
  private readonly INTRO_DURATION = 16.0;

  // Victory, Slow-Motion Replay & Student Celebration
  private battleId = 1;
  private matchEnded = false;
  private matchWinner: TurnOwner | null = null;
  private isSlowMoReplay = false;
  private slowMoReplayTime = 0;
  private slowMoCollided = false;
  private lastShotSnapshot: {
    player: PenBody;
    opponent: PenBody;
    shooter: TurnOwner;
  } | null = null;
  private celebratingWinner: TurnOwner | null = null;
  private celebrateTimer = 0;
  private oppBlinkTimer = 2.1;
  private oppBlinkElapsed = -1;
  private playerBlinkTimer = 3.4;
  private playerBlinkElapsed = -1;
  private oppFlickTimer = 0;
  private hitReactTimer = 0;
  private oppHeadLookX = 0.3;
  private oppHeadLookY = 0.04;

  private bodies: { player: PenBody; opponent: PenBody };
  private turn: TurnOwner = 'player';
  private playerScore = 10; // matches Image 1 starting HUD feel (resettable via Pause -> Reset Match)
  private opponentScore = 0;
  private isSimulating = false;
  private isAiming = false;
  private hasInteracted = false;
  private activeHitThisTurn = false;
  private activeShotBy: TurnOwner | null = null;
  private activeShotPending = false;
  private cpuThinkTimer = 0;
  private settleTimer = 0;
  private opponentFellThisTurn = false;
  private playerFellThisTurn = false;
  private resetAfterFallTimer = 0;
  private toastCounter = 1;
  private scorePopCounter = 1;
  private toastMessage: { id: number; text: string } | null = null;
  private scorePopup: LiveGameState['scorePopup'] = null;
  private matchBanner: string | null = null;

  // Aiming math
  private raycaster = new THREE.Raycaster();
  private deskPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DESK_TOP_Y);
  private aimAnchor = new THREE.Vector3();
  private aimCurrent = new THREE.Vector3();
  private aimDir = new THREE.Vector3(0.32, 0, -0.94).normalize();
  private aimPower = 0;
  private pointerId: number | null = null;
  private lastAimScreen = { x: 0, y: 0 };

  // Camera damping
  private desiredCamPos = CAMERA_PRESETS.match.pos.clone();
  private desiredCamTarget = CAMERA_PRESETS.match.target.clone();
  private transitioningCam = false;

  // Reusable scratch vectors (zero GC in loop)
  private readonly _v3 = new THREE.Vector3();
  private readonly _ndc = new THREE.Vector2();
  private readonly _proj = new THREE.Vector3();

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private lastEmitTime = 0;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initial: {
      playerPen: PenId;
      playerStats?: PenStats;
      mode: GameMode;
      difficulty: Difficulty;
      cameraPreset: CameraPreset;
      graphics: GraphicsQuality;
      showGuide: boolean;
      soundEnabled: boolean;
    },
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.playerPenId = initial.playerPen;
    this.playerStats = initial.playerStats
      ? { ...initial.playerStats }
      : { ...getPenSpec(initial.playerPen).baseStats };
    this.mode = initial.mode;
    this.difficulty = initial.difficulty;
    this.showGuide = initial.showGuide;
    soundEngine.setEnabled(initial.soundEnabled);

    this.isSoftwareGl = detectSoftwareWebGL();
    this.isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      Math.min(window.innerWidth, window.innerHeight) < 768;
    const forcePerf = initial.graphics === 'performance';

    this.renderer = new THREE.WebGLRenderer({
      // Disable MSAA on mobile phones to cut framebuffer VRAM by ~4x on Android Chrome
      antialias: !this.isSoftwareGl && !forcePerf && !this.isMobile,
      powerPreference: this.isMobile ? 'default' : 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.setPixelRatio(
      this.isSoftwareGl || forcePerf
        ? 1
        : this.isMobile
          ? Math.min(window.devicePixelRatio || 1, 1.25)
          : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !forcePerf;
    this.renderer.shadowMap.type = this.isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 240);
    this.renderer.setSize(w, h, false);

    // Scene & subtle sunlit classroom atmospheric fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe6d8bc);
    this.scene.fog = new THREE.FogExp2(0xe2d4b8, 0.042);

    // Single shared Studio RoomEnvironment reflection (reused by both classroom AND shop preview!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envSource = new RoomEnvironment();
    this.envRT = pmrem.fromScene(envSource, 0.04);
    this.scene.environment = this.envRT.texture;
    envSource.dispose();
    pmrem.dispose();

    // Lightweight shared Pen Shop preview scene (ZERO extra WebGLRenderer!)
    this.previewScene = new THREE.Scene();
    this.previewScene.background = new THREE.Color(0x0b1120);
    this.previewScene.environment = this.envRT.texture;
    this.previewCamera = new THREE.PerspectiveCamera(34, 1.6, 0.05, 10);
    this.previewCamera.position.set(0, 0.20, 0.76);
    this.previewCamera.lookAt(0, -0.01, 0);
    const pHemi = new THREE.HemisphereLight(0xdbeeff, 0x1e293b, 0.9);
    const pKey = new THREE.DirectionalLight(0xfff5e0, 2.3);
    pKey.position.set(1.4, 2.2, 2.0);
    const pRim = new THREE.DirectionalLight(0x93c5fd, 1.1);
    pRim.position.set(-1.6, 1.0, -1.6);
    this.previewGlowLight = new THREE.PointLight(0xfacc15, 2.0, 2.0);
    this.previewGlowLight.position.set(0, -0.08, 0.18);
    this.previewScene.add(pHemi, pKey, pRim, this.previewGlowLight);
    this.previewDiscGeo = new THREE.CylinderGeometry(0.185, 0.21, 0.018, 32);
    this.previewDiscMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.85,
      roughness: 0.22,
    });
    const pDisc = new THREE.Mesh(this.previewDiscGeo, this.previewDiscMat);
    pDisc.position.y = -0.1;
    this.previewScene.add(pDisc);
    this.previewRingGeo = new THREE.TorusGeometry(0.19, 0.006, 8, 40);
    this.previewPedestalRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.95,
    });
    const pRing = new THREE.Mesh(this.previewRingGeo, this.previewPedestalRingMat);
    pRing.rotation.x = Math.PI / 2;
    pRing.position.y = -0.09;
    this.previewScene.add(pRing);

    // Camera (widen FOV gracefully on narrow portrait phones so both students & pens stay framed!)
    const preset = CAMERA_PRESETS[initial.cameraPreset] ?? CAMERA_PRESETS.match;
    const aspect = w / h;
    const fov = aspect < 0.95 ? THREE.MathUtils.clamp(44 + (0.95 - aspect) * 46, 44, 68) : 44;
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.08, 40);
    if (aspect < 0.85 && initial.cameraPreset === 'match') {
      this.camera.position.set(-0.56, 1.54, 2.38);
      this.desiredCamPos.set(-0.56, 1.54, 2.38);
      this.desiredCamTarget.set(-0.18, 0.94, -0.22);
    } else {
      this.camera.position.copy(preset.pos);
      this.desiredCamPos.copy(preset.pos);
      this.desiredCamTarget.copy(preset.target);
    }

    // OrbitControls (only active when dragging empty background / inspecting; locked during pen aiming)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(preset.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 1.15;
    this.controls.maxDistance = 3.8;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minAzimuthAngle = -Math.PI * 0.65;
    this.controls.maxAzimuthAngle = Math.PI * 0.65;
    this.controls.addEventListener('start', () => {
      this.transitioningCam = false;
    });
    this.controls.update();

    // Lighting Rig: Balanced warm golden sunlight from left windows + natural sky fill (no skin blowout!)
    const hemi = new THREE.HemisphereLight(0xdbeeff, 0x8a5e34, 0.56);
    this.scene.add(hemi);

    const sunKey = new THREE.DirectionalLight(0xfff0d0, 1.72);
    sunKey.position.set(-4.6, 3.9, 1.8);
    sunKey.castShadow = true;
    const shadowSize = this.isMobile ? 512 : 1024;
    sunKey.shadow.mapSize.width = shadowSize;
    sunKey.shadow.mapSize.height = shadowSize;
    sunKey.shadow.camera.near = 0.8;
    sunKey.shadow.camera.far = 14;
    sunKey.shadow.camera.left = -3.2;
    sunKey.shadow.camera.right = 3.2;
    sunKey.shadow.camera.top = 2.6;
    sunKey.shadow.camera.bottom = -2.2;
    sunKey.shadow.bias = -0.0005;
    sunKey.shadow.normalBias = 0.025;
    this.scene.add(sunKey);

    // Subtle cool right-side fill + back rim so dark pens & clothing contours read cleanly
    const fillLight = new THREE.DirectionalLight(0xcbe0ff, 0.42);
    fillLight.position.set(3.5, 2.4, 2.8);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe7b8, 0.40);
    rimLight.position.set(-1.5, 2.8, -3.6);
    this.scene.add(rimLight);

    // Gentle warm sunlit bounce light off the walnut desk onto student faces & necks
    const deskBounce = new THREE.PointLight(0xffcf9e, 0.32, 3.4, 1.8);
    deskBounce.position.set(-0.08, 0.92, -0.18);
    this.scene.add(deskBounce);

    // Build Classroom, Students, Pens & Contact Shadows
    const rawAniso = this.renderer.capabilities.getMaxAnisotropy();
    const maxAniso = this.isMobile ? Math.min(rawAniso, 4) : rawAniso;
    this.classroom = buildClassroom(maxAniso, this.isSoftwareGl || this.isMobile);
    this.scene.add(this.classroom.group);

    this.students = buildStudents({
      maxAnisotropy: maxAniso,
      isSoftwareGl: this.isSoftwareGl,
      isMobile: this.isMobile,
      onStatus: (status) => {
        this.callbacks.onCharactersStatus?.(status);
      },
      onError: (_role, message) => {
        this.pushToast(message);
      },
    });
    this.scene.add(this.students.player.group);
    this.scene.add(this.students.opponent.group);

    const playerSpec = getPenSpec(this.playerPenId);
    const opponentSpec = getPenSpec('classic');
    this.bodies = createInitialPenBodies(playerSpec.weight, opponentSpec.weight);

    this.playerPenMesh = buildPenMesh(playerSpec);
    this.opponentPenMesh = buildPenMesh(opponentSpec);
    this.scene.add(this.playerPenMesh.group);
    this.scene.add(this.opponentPenMesh.group);

    // 3D Pen Collection Showcase Lineup (shown during Shot 2 of the cinematic intro)
    this.introShowcaseGroup = new THREE.Group();
    const showcaseIds: PenId[] = ['royal', 'lambo', 'parker', 'spider', 'nike', 'cute'];
    showcaseIds.forEach((id, idx) => {
      const built = buildPenMesh(getPenSpec(id));
      const offset = idx - (showcaseIds.length - 1) / 2;
      built.group.position.set(offset * 0.23, DESK_TOP_Y + 0.19, -0.05 + Math.abs(offset) * 0.045);
      built.group.rotation.set(0.18, -0.35 + offset * 0.08, 0.24);
      built.group.scale.setScalar(1.22);
      this.introShowcasePens.push(built);
      this.introShowcaseGroup.add(built.group);
    });
    this.introShowcaseGroup.visible = false;
    this.scene.add(this.introShowcaseGroup);

    // Subtle golden spark/fire burst for cinematic pen-collision & victory celebrations
    const sparkCount = 44;
    const sparkPos = new Float32Array(sparkCount * 3);
    this.introSparkVel = new Float32Array(sparkCount * 3);
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfde047,
      size: 0.036,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.introSparkPoints = new THREE.Points(sparkGeo, sparkMat);
    this.introSparkPoints.visible = false;
    this.scene.add(this.introSparkPoints);

    // Jagged electric lightning flash mesh for epic slow-mo impacts & victory!
    const boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(7 * 3), 3));
    const boltMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
    });
    this.lightningLine = new THREE.Line(boltGeo, boltMat);
    this.lightningLine.visible = false;
    this.scene.add(this.lightningLine);

    // Special pen ability motion trail (purely visual, never alters collisions or scoring)
    const trailPos = new Float32Array(this.TRAIL_COUNT * 3);
    const trailCol = new Float32Array(this.TRAIL_COUNT * 3);
    this.trailLife = new Float32Array(this.TRAIL_COUNT);
    for (let i = 0; i < this.TRAIL_COUNT; i++) {
      trailPos[i * 3 + 1] = -10;
    }
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
    const trailMat = new THREE.PointsMaterial({
      size: 0.042,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.trailPoints = new THREE.Points(trailGeo, trailMat);
    this.trailPoints.frustumCulled = false;
    this.scene.add(this.trailPoints);

    this.oppHeadLookX = this.students.opponent.baseHeadRotX;
    this.oppHeadLookY = this.students.opponent.baseHeadRotY;

    // Soft elongated contact shadows directly beneath each pen
    this.shadowTex = createContactShadowTexture();
    const sGeo = new THREE.PlaneGeometry(0.42, 0.085);
    const sMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    });
    this.playerShadow = new THREE.Mesh(sGeo, sMat);
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.opponentShadow = new THREE.Mesh(sGeo, sMat.clone());
    this.opponentShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.playerShadow, this.opponentShadow);

    // Build crisp 3D aiming guide arrow sitting flush on the desk surface
    this.aimGroup = new THREE.Group();
    const dashGeo = new THREE.PlaneGeometry(0.022, 0.044);
    const dashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(dashGeo, dashMat.clone());
      m.rotation.x = -Math.PI / 2;
      this.aimDashMeshes.push(m);
      this.aimGroup.add(m);
    }

    const headShape = new THREE.Shape();
    headShape.moveTo(0, 0.055);
    headShape.lineTo(0.046, -0.028);
    headShape.lineTo(0, -0.008);
    headShape.lineTo(-0.046, -0.028);
    headShape.closePath();
    const headGeo = new THREE.ShapeGeometry(headShape);
    this.aimHeadMesh = new THREE.Mesh(
      headGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.aimHeadMesh.rotation.x = -Math.PI / 2;
    this.aimGroup.add(this.aimHeadMesh);

    // Subtle target ring under active pen
    this.aimRingMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.042, 0.052, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffe48f,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.aimRingMesh.rotation.x = -Math.PI / 2;
    this.aimGroup.add(this.aimRingMesh);

    this.scene.add(this.aimGroup);

    // Sync initial visual positions & showcase aiming guide right on load (like Image 1!)
    this.syncPenTransforms();
    this.updateAimGuideGeometry(true, 0.56);

    // Pre-compile shaders on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind pointer/touch & resize events
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Handle WebGL context loss safely
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);

    // Register single-renderer preview bridge so PenPreview3D never spawns a 2nd WebGLRenderer!
    (window as unknown as Record<string, unknown>).__penBattleRenderPreview = (
      penId: PenId,
      rarityHex: number,
      targetCanvas: HTMLCanvasElement,
      spinOffset: number,
      elapsedSec: number
    ) => {
      if (this.disposed) return;
      const ctx2d = targetCanvas.getContext('2d');
      if (!ctx2d) return;
      if (this.previewPenId !== penId || !this.previewPen) {
        if (this.previewPen) {
          this.previewScene.remove(this.previewPen.group);
          this.previewPen.dispose();
          this.previewPen = null;
        }
        const spec = getPenSpec(penId);
        const built = buildPenMesh(spec);
        built.group.position.set(0, 0.025, 0);
        built.group.rotation.set(0.15, spinOffset, 0.28);
        built.group.scale.setScalar(1.18);
        this.previewScene.add(built.group);
        this.previewPen = built;
        this.previewPenId = penId;
      }
      this.previewPedestalRingMat.color.setHex(rarityHex);
      this.previewGlowLight.color.setHex(rarityHex);
      this.previewPen.group.rotation.y = spinOffset;
      this.previewPen.group.position.y = 0.025 + Math.sin(elapsedSec * 2.1) * 0.012;
      this.previewPen.animate?.(elapsedSec);

      const dpr = this.renderer.getPixelRatio();
      const dom = this.renderer.domElement;
      const tw = Math.max(1, targetCanvas.width);
      const th = Math.max(1, targetCanvas.height);
      const cw = Math.max(1, dom.width);
      const ch = Math.max(1, dom.height);
      const drawW = Math.min(cw, tw);
      const drawH = Math.min(ch, th);
      const cssW = drawW / dpr;
      const cssH = drawH / dpr;

      this.previewCamera.aspect = drawW / drawH;
      this.previewCamera.updateProjectionMatrix();

      const prevShadowAuto = this.renderer.shadowMap.autoUpdate;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.setScissorTest(true);
      this.renderer.setViewport(0, 0, cssW, cssH);
      this.renderer.setScissor(0, 0, cssW, cssH);
      this.renderer.render(this.previewScene, this.previewCamera);
      ctx2d.clearRect(0, 0, tw, th);
      // WebGL origin is bottom-left, so copy from y = ch - drawH
      ctx2d.drawImage(dom, 0, ch - drawH, drawW, drawH, 0, 0, tw, th);
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, cw / dpr, ch / dpr);
      this.renderer.render(this.scene, this.camera);
      this.renderer.shadowMap.autoUpdate = prevShadowAuto;
    };

    // Emit initial state & expose read-only debug inspector for live scene verification
    (window as unknown as Record<string, unknown>).__penBattleDebug = () => {
      const frustum = new THREE.Frustum();
      const projScreen = new THREE.Matrix4().multiplyMatrices(
        this.camera.projectionMatrix,
        this.camera.matrixWorldInverse
      );
      frustum.setFromProjectionMatrix(projScreen);
      const pInfo = this.students.player.getDebugInfo(this.scene);
      const oInfo = this.students.opponent.getDebugInfo(this.scene);
      const pBox = pInfo.worldBoundsMin && pInfo.worldBoundsMax
        ? new THREE.Box3(
            new THREE.Vector3(...pInfo.worldBoundsMin),
            new THREE.Vector3(...pInfo.worldBoundsMax)
          )
        : null;
      const oBox = oInfo.worldBoundsMin && oInfo.worldBoundsMax
        ? new THREE.Box3(
            new THREE.Vector3(...oInfo.worldBoundsMin),
            new THREE.Vector3(...oInfo.worldBoundsMax)
          )
        : null;
      return {
        cameraPos: this.camera.position.toArray().map((v) => +v.toFixed(3)),
        cameraTarget: this.controls.target.toArray().map((v) => +v.toFixed(3)),
        cameraFov: +this.camera.fov.toFixed(1),
        introActive: this.introActive,
        showcaseMode: this.showcaseMode,
        player: { ...pInfo, inFrustum: pBox ? frustum.intersectsBox(pBox) : false },
        opponent: { ...oInfo, inFrustum: oBox ? frustum.intersectsBox(oBox) : false },
      };
    };

    this.emitLiveState(true);
    this.lastTime = performance.now();
    this.tick();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  private getActivePenBody(): PenBody {
    return this.turn === 'player' ? this.bodies.player : this.bodies.opponent;
  }

  private screenToDeskPoint(clientX: number, clientY: number, out: THREE.Vector3): boolean {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this._ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this._ndc, this.camera);
    return this.raycaster.ray.intersectPlane(this.deskPlane, out) !== null;
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.paused) return;
    soundEngine.unlock();

    // Only allow aiming when idle and it's a human player's turn
    const canHumanAim =
      !this.isSimulating &&
      this.resetAfterFallTimer <= 0 &&
      (this.turn === 'player' || this.mode === 'local2p');

    if (!canHumanAim) return;

    const hit = this.screenToDeskPoint(e.clientX, e.clientY, this._v3);
    if (!hit) return;

    const active = this.getActivePenBody();
    const distToPen = Math.hypot(this._v3.x - active.x, this._v3.z - active.z);

    // Generous touch target around the active pen (great for Android thumbs!)
    if (distToPen <= 0.34) {
      this.isAiming = true;
      this.hasInteracted = true;
      this.pointerId = e.pointerId;
      this.controls.enabled = false;
      this.aimAnchor.set(active.x, DESK_TOP_Y + 0.005, active.z);
      this.aimCurrent.copy(this.aimAnchor);
      this.aimPower = 0.08;
      this.aimDir.set(
        this.turn === 'player' ? 0.32 : -0.32,
        0,
        this.turn === 'player' ? -0.94 : 0.94
      ).normalize();
      this.updateAimScreenAnchor(active);
      this.emitLiveState(true);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.isAiming || this.pointerId !== e.pointerId) return;
    const hit = this.screenToDeskPoint(e.clientX, e.clientY, this.aimCurrent);
    if (!hit) return;

    const dx = this.aimAnchor.x - this.aimCurrent.x;
    const dz = this.aimAnchor.z - this.aimCurrent.z;
    const dragLen = Math.hypot(dx, dz);

    if (dragLen > 0.02) {
      let dirX = dx / dragLen;
      let dirZ = dz / dragLen;
      // Accuracy stat gives subtle, balanced magnetic aim assistance toward target pen
      if (this.turn === 'player' && !this.bodies.opponent.fallen) {
        const tx = this.bodies.opponent.x - this.aimAnchor.x;
        const tz = this.bodies.opponent.z - this.aimAnchor.z;
        const tLen = Math.hypot(tx, tz) || 1;
        const tdx = tx / tLen;
        const tdz = tz / tLen;
        const aimAngle = Math.atan2(dirZ, dirX);
        const targetAngle = Math.atan2(tdz, tdx);
        let diff = targetAngle - aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const assistCone = 0.02 + (this.playerStats.accuracy / 100) * 0.11;
        if (Math.abs(diff) < assistCone) {
          const blend = 0.25 + (this.playerStats.accuracy / 100) * 0.45;
          const snapped = aimAngle + diff * blend;
          dirX = Math.cos(snapped);
          dirZ = Math.sin(snapped);
        }
      }
      this.aimDir.set(dirX, 0, dirZ);
    }
    this.aimPower = Math.max(0.05, Math.min(1, dragLen / 0.62));
    this.updateAimScreenAnchor(this.getActivePenBody());
    this.emitLiveState(true);
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.isAiming || this.pointerId !== e.pointerId) return;
    this.isAiming = false;
    this.pointerId = null;
    this.controls.enabled = true;

    if (this.aimPower >= 0.14) {
      this.launchActivePen(this.aimDir.x, this.aimDir.z, this.aimPower);
    } else {
      this.aimPower = 0;
      this.emitLiveState(true);
    }
  };

  private updateAimScreenAnchor(active: PenBody): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this._proj.set(active.x - 0.16, DESK_TOP_Y + 0.14, active.z);
    this._proj.project(this.camera);
    this.lastAimScreen.x = ((this._proj.x + 1) / 2) * rect.width;
    this.lastAimScreen.y = ((-this._proj.y + 1) / 2) * rect.height;
  }

  private launchActivePen(dirX: number, dirZ: number, power: number): void {
    if (this.matchEnded || this.isSlowMoReplay) return;
    const active = this.getActivePenBody();
    const minSpeed = 0.72;
    const maxSpeed = 2.95;
    const isPlayerShot = this.turn === 'player';
    // Apply individual pen stats: Power (launch strength), Stability (less wobble)
    const powerMult = isPlayerShot ? 0.84 + (this.playerStats.power / 100) * 0.36 : 1.0;
    const omegaScale = isPlayerShot ? 1.25 - (this.playerStats.stability / 100) * 0.72 : 1.0;
    const speed = ((minSpeed + power * (maxSpeed - minSpeed)) * powerMult) / Math.sqrt(active.mass);

    active.vx = dirX * speed;
    active.vz = dirZ * speed;
    // Slight natural flick spin scaled by pen Stability stat
    active.omega = (Math.random() - 0.5) * 4.5 * power * omegaScale;

    // Save exact initial state so we can replay the winning hit in dramatic slow motion!
    this.lastShotSnapshot = {
      player: { ...this.bodies.player },
      opponent: { ...this.bodies.opponent },
      shooter: this.turn,
    };

    this.isSimulating = true;
    this.activeShotBy = this.turn;
    this.activeShotPending = true;
    this.activeHitThisTurn = false;
    this.opponentFellThisTurn = false;
    this.playerFellThisTurn = false;
    this.settleTimer = 0;
    this.aimPower = 0;

    soundEngine.playFlick(power);
    if (this.turn === 'player') {
      this.callbacks.onStatEvent('shot');
    } else {
      // Trigger realistic opponent hand & index finger flick animation!
      this.oppFlickTimer = 0.42;
    }
    this.emitLiveState(true);
  }

  private triggerCpuShot(): void {
    const opp = this.bodies.opponent;
    const player = this.bodies.player;
    const dx = player.x - opp.x;
    const dz = player.z - opp.z;
    const dist = Math.hypot(dx, dz) || 1;

    // Accuracy scales with difficulty
    const spread = this.difficulty === 'easy' ? 0.34 : this.difficulty === 'medium' ? 0.14 : 0.04;
    const baseAngle = Math.atan2(dz, dx) + (Math.random() - 0.5) * spread;
    const idealPower = Math.max(0.32, Math.min(0.88, dist * 0.92 + (Math.random() - 0.5) * spread * 0.6));

    this.launchActivePen(Math.cos(baseAngle), Math.sin(baseAngle), idealPower);
  }

  private resolveTurnAfterSettle(): void {
    const shooter = this.activeShotBy ?? this.turn;
    const shooterFell = shooter === 'player' ? this.playerFellThisTurn : this.opponentFellThisTurn;
    const targetFell = shooter === 'player' ? this.opponentFellThisTurn : this.playerFellThisTurn;

    if (targetFell && !shooterFell) {
      // Exact rule from prompt: knocking opponent off desk awards 0 points!
      this.pushToast('Knocked off desk! 0 pts');
      if (shooter === 'player') this.callbacks.onStatEvent('knockoff');
      this.resetAfterFallTimer = 1.0;
    } else if (shooterFell) {
      // Exact rule from prompt: own pen falls off desk -> lose turn
      this.pushToast(shooter === 'player' ? 'Pen fell off! Turn lost' : 'Opponent pen fell off!');
      if (shooter === 'player') this.callbacks.onStatEvent('selfFall');
      this.resetAfterFallTimer = 1.0;
    } else if (this.activeHitThisTurn) {
      // Exact rule: hit while opponent stays on desk -> +10 points (no duplicate points per turn)
      if (shooter === 'player') {
        this.playerScore += 10;
        this.callbacks.onScoreAwarded('player', 10, 60, 40);
        this.callbacks.onStatEvent('hit');
        this.triggerScorePopup('+10', this.bodies.opponent, 'gold');
        soundEngine.playScore();
      } else {
        this.opponentScore += 10;
        this.callbacks.onScoreAwarded('opponent', 10, 20, 10);
        this.triggerScorePopup('+10', this.bodies.player, 'red');
        soundEngine.playScore();
      }
    }

    // Check for match victory (first to MATCH_WIN_SCORE = 30)
    if (!this.matchEnded && (this.playerScore >= MATCH_WIN_SCORE || this.opponentScore >= MATCH_WIN_SCORE)) {
      const winner: TurnOwner = this.playerScore >= MATCH_WIN_SCORE ? 'player' : 'opponent';
      this.matchEnded = true;
      this.matchWinner = winner;
      this.isSimulating = false;
      this.activeShotPending = false;
      this.celebratingWinner = winner;
      this.celebrateTimer = 0;

      // Kick off dramatic slow-motion replay of the final winning hit!
      if (this.lastShotSnapshot) {
        this.bodies = {
          player: { ...this.lastShotSnapshot.player },
          opponent: { ...this.lastShotSnapshot.opponent },
        };
        this.isSlowMoReplay = true;
        this.slowMoReplayTime = 0;
        this.slowMoCollided = false;
        this.syncPenTransforms();
      } else {
        this.finishMatchVictory(winner);
      }
      this.emitLiveState(true);
      return;
    }

    // Alternate turns
    this.isSimulating = false;
    this.activeShotPending = false;
    this.turn = this.turn === 'player' ? 'opponent' : 'player';
    if (this.turn === 'opponent' && this.mode === 'cpu') {
      this.cpuThinkTimer = this.resetAfterFallTimer > 0 ? 1.85 : 0.95;
    }
    this.emitLiveState(true);
  }

  private finishMatchVictory(winner: TurnOwner): void {
    this.isSlowMoReplay = false;
    this.triggerSparkBurst(winner === 'player' ? -0.1 : 0.2, DESK_TOP_Y + 0.14, winner === 'player' ? 0.2 : -0.25, 0xfacc15, 1.35);
    this.triggerLightningFlash(winner === 'player' ? -0.15 : 0.15, 0);
    this.callbacks.onMatchComplete?.(
      this.battleId,
      winner,
      this.playerScore,
      this.opponentScore
    );
    this.emitLiveState(true);
  }

  private triggerScorePopup(text: string, body: PenBody, color: 'gold' | 'red' | 'blue'): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this._proj.set(body.x, DESK_TOP_Y + 0.12, body.z);
    this._proj.project(this.camera);
    const x = Math.max(80, Math.min(rect.width - 80, ((this._proj.x + 1) / 2) * rect.width + 64));
    const y = Math.max(90, Math.min(rect.height - 90, ((-this._proj.y + 1) / 2) * rect.height));
    this.scorePopup = {
      id: this.scorePopCounter++,
      text,
      x,
      y,
      color,
    };
  }

  private pushToast(text: string): void {
    this.toastMessage = {
      id: this.toastCounter++,
      text,
    };
  }

  private updateAimGuideGeometry(visible: boolean, powerRatio: number): void {
    this.aimGroup.visible = visible;
    if (!visible) return;

    const active = this.getActivePenBody();
    if (active.fallen) {
      this.aimGroup.visible = false;
      return;
    }

    const accBonus = this.turn === 'player' ? (this.playerStats.accuracy / 100) * 0.2 : 0;
    const totalLen = 0.24 + powerRatio * 0.42 + accBonus;
    const count = this.aimDashMeshes.length;
    const yaw = Math.atan2(this.aimDir.x, -this.aimDir.z);

    this.aimRingMesh.position.set(active.x, DESK_TOP_Y + 0.004, active.z);

    for (let i = 0; i < count; i++) {
      const mesh = this.aimDashMeshes[i];
      const t = (i + 0.85) / (count + 0.9);
      const d = t * totalLen;
      mesh.position.set(
        active.x + this.aimDir.x * d,
        DESK_TOP_Y + 0.006,
        active.z + this.aimDir.z * d
      );
      mesh.rotation.z = -yaw;
      const mat = mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.42 + t * 0.52;
    }

    this.aimHeadMesh.position.set(
      active.x + this.aimDir.x * (totalLen + 0.02),
      DESK_TOP_Y + 0.007,
      active.z + this.aimDir.z * (totalLen + 0.02)
    );
    this.aimHeadMesh.rotation.z = -yaw;
  }

  private syncPenTransforms(): void {
    const syncOne = (body: PenBody, mesh: BuiltPen, shadow: THREE.Mesh) => {
      mesh.group.position.set(body.x, body.y, body.z);
      mesh.group.rotation.set(body.tiltX, body.angle, body.tiltZ);
      const onDesk = !body.fallen;
      shadow.visible = onDesk || body.y > 0.02;
      shadow.position.set(body.x, onDesk ? DESK_TOP_Y + 0.002 : 0.009, body.z);
      shadow.rotation.z = body.angle;
      const s = onDesk ? 1 : Math.max(0.45, 1 - (body.y - 0.02) * 0.4);
      shadow.scale.set(s, s, 1);
    };
    syncOne(this.bodies.player, this.playerPenMesh, this.playerShadow);
    syncOne(this.bodies.opponent, this.opponentPenMesh, this.opponentShadow);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    // Advance GLB AnimationMixers ("Idle" breathing/sway clips)
    this.students.update(dt);

    // Periodic smooth eye blinking via actual GLB morph targets (eyeBlinkLeft/eyeBlinkRight)
    const updateBlink = (
      timerKey: 'oppBlinkTimer' | 'playerBlinkTimer',
      elapsedKey: 'oppBlinkElapsed' | 'playerBlinkElapsed'
    ): number => {
      if (this[elapsedKey] >= 0) {
        this[elapsedKey] += dt;
        const dur = 0.16;
        if (this[elapsedKey] >= dur) {
          this[elapsedKey] = -1;
          this[timerKey] = 2.4 + Math.random() * 2.8;
          return 0;
        }
        return Math.sin((this[elapsedKey] / dur) * Math.PI);
      }
      this[timerKey] -= dt;
      if (this[timerKey] <= 0) {
        this[elapsedKey] = 0;
      }
      return 0;
    };
    const oppBlink = updateBlink('oppBlinkTimer', 'oppBlinkElapsed');
    const playerBlink = updateBlink('playerBlinkTimer', 'playerBlinkElapsed');
    this.students.opponent.setBlink(oppBlink);
    this.students.player.setBlink(playerBlink);

    if (this.hitReactTimer > 0) {
      this.hitReactTimer = Math.max(0, this.hitReactTimer - dt);
    }
    if (this.oppFlickTimer > 0) {
      this.oppFlickTimer = Math.max(0, this.oppFlickTimer - dt);
    }

    const breath = Math.sin(this.elapsed * 1.65) * 0.004;
    const oppBreath = Math.sin(this.elapsed * 1.45 + 1.2) * 0.0045;

    if (this.celebratingWinner === 'player') {
      this.celebrateTimer += dt;
      const bounce = Math.abs(Math.sin(this.celebrateTimer * 7.2)) * 0.036;
      this.students.player.setExpression('happy');
      this.students.player.applyPose(dt, {
        torsoLeanX: 0.04,
        headPitch: 0.04,
        headYaw: Math.sin(this.celebrateTimer * 2.2) * 0.08,
        rightArmLift: 0,
        rightArmSwing: 0,
        rightIndexCurl: 0.15,
        leftArmLift: 0,
        hipsBounceY: bounce,
        celebrateWave: this.celebrateTimer * 8.5,
        isWinner: true,
        isLoser: false,
        expression: 'happy',
        blink: playerBlink,
      });

      this.students.opponent.setExpression('disappointed');
      this.students.opponent.applyPose(dt, {
        torsoLeanX: 0.34,
        headPitch: 0.42,
        headYaw: 0,
        rightArmLift: 0,
        rightArmSwing: 0,
        rightIndexCurl: 0.28,
        leftArmLift: 0,
        hipsBounceY: oppBreath * 0.5,
        celebrateWave: 0,
        isWinner: false,
        isLoser: true,
        expression: 'disappointed',
        blink: oppBlink,
      });
    } else if (this.celebratingWinner === 'opponent') {
      this.celebrateTimer += dt;
      const bounce = Math.abs(Math.sin(this.celebrateTimer * 7.2)) * 0.036;
      this.students.opponent.setExpression('happy');
      this.students.opponent.applyPose(dt, {
        torsoLeanX: 0.04,
        headPitch: 0.04,
        headYaw: Math.sin(this.celebrateTimer * 2.2) * 0.08,
        rightArmLift: 0,
        rightArmSwing: 0,
        rightIndexCurl: 0.15,
        leftArmLift: 0,
        hipsBounceY: bounce,
        celebrateWave: this.celebrateTimer * 8.5,
        isWinner: true,
        isLoser: false,
        expression: 'happy',
        blink: oppBlink,
      });

      this.students.player.setExpression('disappointed');
      this.students.player.applyPose(dt, {
        torsoLeanX: 0.32,
        headPitch: 0.38,
        headYaw: 0,
        rightArmLift: 0,
        rightArmSwing: 0,
        rightIndexCurl: 0.28,
        leftArmLift: 0,
        hipsBounceY: breath * 0.5,
        celebrateWave: 0,
        isWinner: false,
        isLoser: true,
        expression: 'disappointed',
        blink: playerBlink,
      });
    } else if (!this.introActive) {
      const reactPulse = this.hitReactTimer > 0 ? Math.sin((this.hitReactTimer / 0.55) * Math.PI) : 0;
      const handIdle = Math.sin(this.elapsed * 1.15) * 0.008;

      const mood = reactPulse > 0.15 ? 'surprised' : 'focused';
      this.students.opponent.setExpression(mood);
      this.students.player.setExpression(mood);

      // Opponent dynamically tracks the active/player pen smoothly on the desk
      const lookPen =
        this.isSimulating || this.turn === 'player' ? this.bodies.player : this.bodies.opponent;
      const dx = lookPen.x - this.students.opponent.group.position.x;
      const dz = lookPen.z - this.students.opponent.group.position.z;
      const rawYaw = Math.atan2(dx, dz) - this.students.opponent.group.rotation.y;
      const targetYaw = THREE.MathUtils.clamp(rawYaw, -0.34, 0.34) + Math.sin(this.elapsed * 0.55) * 0.025;
      const targetPitch =
        this.students.opponent.baseHeadRotX +
        THREE.MathUtils.clamp((0.9 - Math.hypot(dx, dz)) * 0.06, -0.08, 0.04) -
        reactPulse * 0.08;
      this.oppHeadLookX = THREE.MathUtils.damp(this.oppHeadLookX, targetPitch, 5.5, dt);
      this.oppHeadLookY = THREE.MathUtils.damp(this.oppHeadLookY, targetYaw, 5.5, dt);

      // Crisp opponent flick gesture synchronized with CPU shot timer
      let oppArmSwing = 0;
      let oppArmLift = -handIdle * 0.6;
      let oppIdxCurl = 0.24 + Math.sin(this.elapsed * 1.6) * 0.04;
      if (this.oppFlickTimer > 0) {
        const u = 1 - this.oppFlickTimer / 0.42;
        const swing = u < 0.35 ? -u * 0.52 : Math.sin(((u - 0.35) / 0.65) * Math.PI) * 0.32;
        oppArmSwing = swing * 0.16;
        oppArmLift = Math.max(0, -swing * 0.04);
        oppIdxCurl = 0.24 - swing * 1.45;
      }

      this.students.player.applyPose(dt, {
        torsoLeanX: this.students.player.baseTorsoRotX + reactPulse * 0.055,
        headPitch: this.students.player.baseHeadRotX + reactPulse * 0.05,
        headYaw: this.students.player.baseHeadRotY + Math.sin(this.elapsed * 0.45) * 0.03,
        rightArmLift: handIdle,
        rightArmSwing: 0,
        rightIndexCurl: 0.22 + Math.sin(this.elapsed * 1.4) * 0.03,
        leftArmLift: 0,
        hipsBounceY: breath,
        celebrateWave: 0,
        isWinner: false,
        isLoser: false,
        expression: mood,
        blink: playerBlink,
      });

      this.students.opponent.applyPose(dt, {
        torsoLeanX: this.students.opponent.baseTorsoRotX - reactPulse * 0.065,
        headPitch: this.oppHeadLookX,
        headYaw: this.oppHeadLookY,
        rightArmLift: oppArmLift,
        rightArmSwing: oppArmSwing,
        rightIndexCurl: oppIdxCurl,
        leftArmLift: 0,
        hipsBounceY: oppBreath,
        celebrateWave: 0,
        isWinner: false,
        isLoser: false,
        expression: mood,
        blink: oppBlink,
      });
    } else {
      // Keep both GLB characters naturally seated & breathing during the cinematic intro
      // (Scene 2 lifts each player's right hand when placing their pen!)
      const pLift = this.introTime >= 3.8 && this.introTime < 5.03
        ? Math.max(0, 1 - (this.introTime - 3.8) / 0.96) * 0.14
        : 0;
      const oLift = this.introTime >= 5.03 && this.introTime < 6.26
        ? Math.max(0, 1 - (this.introTime - 5.03) / 0.89) * 0.14
        : 0;
      this.students.player.applyPose(dt, {
        torsoLeanX: this.students.player.baseTorsoRotX,
        headPitch: this.students.player.baseHeadRotX,
        headYaw: Math.sin(this.elapsed * 0.5) * 0.04,
        rightArmLift: pLift,
        rightArmSwing: pLift * 0.25,
        rightIndexCurl: 0.25,
        leftArmLift: 0,
        hipsBounceY: breath,
        celebrateWave: 0,
        isWinner: false,
        isLoser: false,
        expression: 'focused',
        blink: playerBlink,
      });
      this.students.opponent.applyPose(dt, {
        torsoLeanX: this.students.opponent.baseTorsoRotX,
        headPitch: this.students.opponent.baseHeadRotX,
        headYaw: Math.sin(this.elapsed * 0.45 + 1.0) * 0.04,
        rightArmLift: oLift,
        rightArmSwing: oLift * 0.25,
        rightIndexCurl: 0.25,
        leftArmLift: 0,
        hipsBounceY: oppBreath,
        celebrateWave: 0,
        isWinner: false,
        isLoser: false,
        expression: 'focused',
        blink: oppBlink,
      });
    }
    this.classroom.globeSphere.rotation.y += dt * 0.08;
    this.classroom.dustMotes.position.y = Math.sin(this.elapsed * 0.35) * 0.06;

    // Animate exclusive pen parts (orbiting rings, dragon halo, wings, cape, shuriken)
    this.playerPenMesh.animate?.(this.elapsed);
    this.opponentPenMesh.animate?.(this.elapsed);
    this.updateAbilityTrail(dt);

    // Cinematic 3D Intro Choreography (active on app open until START GAME or Skip Intro)
    if (this.introActive) {
      this.updateCinematicIntro(dt);
    } else if (this.isSlowMoReplay) {
      // Dramatic slow-motion replay of the final winning hit!
      this.slowMoReplayTime += dt;
      const slowDt = dt * 0.26;
      const ev = stepDeskPhysics(this.bodies.player, this.bodies.opponent, slowDt);
      if (ev.collided && !this.slowMoCollided) {
        this.slowMoCollided = true;
        this.introShakeIntensity = 0.045;
        soundEngine.playSlowMoImpact();
        soundEngine.playPenClack(0.95);
        this.triggerSparkBurst(ev.collisionX, DESK_TOP_Y + 0.04, ev.collisionZ, 0xf97316, 1.3);
        this.triggerLightningFlash(ev.collisionX, ev.collisionZ);
      }
      const u = Math.min(1, this.slowMoReplayTime / 2.3);
      this.smoothLerpCam(
        0.72, 1.04, 0.88,
        -0.55, 1.18, 1.38,
        0.04, DESK_TOP_Y + 0.02, -0.02,
        0.02, DESK_TOP_Y + 0.04, -0.06,
        u
      );
      if (this.slowMoReplayTime >= 2.3 && this.matchWinner) {
        this.finishMatchVictory(this.matchWinner);
      }
    } else if (this.showcaseMode) {
      // Gentle cinematic classroom camera sway on login screen
      const swayX = Math.sin(this.elapsed * 0.28) * 0.24;
      const swayY = Math.sin(this.elapsed * 0.19) * 0.04;
      this.camera.position.set(
        CAMERA_PRESETS.match.pos.x + swayX,
        CAMERA_PRESETS.match.pos.y + swayY,
        CAMERA_PRESETS.match.pos.z + Math.cos(this.elapsed * 0.22) * 0.08
      );
      this.controls.target.set(
        CAMERA_PRESETS.match.target.x + swayX * 0.2,
        CAMERA_PRESETS.match.target.y,
        CAMERA_PRESETS.match.target.z
      );
      this.controls.update();
    } else if (this.transitioningCam) {
      // Smooth camera preset transition
      this.camera.position.lerp(this.desiredCamPos, 1 - Math.exp(-6.5 * dt));
      this.controls.target.lerp(this.desiredCamTarget, 1 - Math.exp(-6.5 * dt));
      if (this.camera.position.distanceTo(this.desiredCamPos) < 0.008) {
        this.camera.position.copy(this.desiredCamPos);
        this.controls.target.copy(this.desiredCamTarget);
        this.transitioningCam = false;
      }
      this.controls.update();
    } else {
      this.controls.update();
    }

    // Apply micro camera shake decay
    if (this.introShakeIntensity > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.introShakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.introShakeIntensity;
      this.introShakeIntensity *= Math.pow(0.08, dt);
    }

    // Animate golden collision sparks & fire embers if active
    if (this.introSparkAge < 0.95) {
      this.introSparkAge += dt;
      const posAttr = this.introSparkPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < arr.length / 3; i++) {
        arr[i * 3] += this.introSparkVel[i * 3] * dt;
        arr[i * 3 + 1] += this.introSparkVel[i * 3 + 1] * dt;
        arr[i * 3 + 2] += this.introSparkVel[i * 3 + 2] * dt;
        this.introSparkVel[i * 3 + 1] -= 2.4 * dt;
      }
      posAttr.needsUpdate = true;
      const sm = this.introSparkPoints.material as THREE.PointsMaterial;
      sm.opacity = Math.max(0, 1 - this.introSparkAge / 0.95);
      if (this.introSparkAge >= 0.95) {
        this.introSparkPoints.visible = false;
      }
    }

    // Fade lightning flash
    if (this.lightningTimer > 0) {
      this.lightningTimer -= dt;
      const lm = this.lightningLine.material as THREE.LineBasicMaterial;
      lm.opacity = Math.max(0, this.lightningTimer / 0.28);
      if (this.lightningTimer <= 0) {
        this.lightningLine.visible = false;
      }
    }

    // Keep spawning celebratory golden spark bursts periodically while winner celebrates
    if (this.celebratingWinner && !this.isSlowMoReplay && Math.floor(this.celebrateTimer * 2.2) !== Math.floor((this.celebrateTimer - dt) * 2.2)) {
      const cx = this.celebratingWinner === 'player' ? -0.35 : 0.32;
      const cz = this.celebratingWinner === 'player' ? 0.35 : -0.35;
      this.triggerSparkBurst(cx + (Math.random() - 0.5) * 0.6, DESK_TOP_Y + 0.16, cz, Math.random() > 0.35 ? 0xfacc15 : 0xf97316, 0.9);
    }

    if (!this.paused && !this.introActive && !this.isSlowMoReplay && !this.matchEnded) {
      // Fall recovery reset timer
      if (this.resetAfterFallTimer > 0) {
        this.resetAfterFallTimer -= dt;
        if (this.resetAfterFallTimer <= 0) {
          this.resetPens();
        }
      }

      // Physics simulation step (Speed & Stability stats tune player drag gently & fairly)
      if (this.isSimulating) {
        const events = stepDeskPhysics(this.bodies.player, this.bodies.opponent, dt, {
          playerLinearDragScale: 1.14 - (this.playerStats.speed / 100) * 0.28,
          playerAngularDragScale: 0.85 + (this.playerStats.stability / 100) * 0.55,
        });
        if (events.collided) {
          soundEngine.playPenClack(events.collisionIntensity);
          this.hitReactTimer = 0.55;
          if (!this.activeHitThisTurn && this.activeShotPending) {
            this.activeHitThisTurn = true;
            if (events.collisionIntensity > 0.65) {
              const pSpec = getPenSpec(this.playerPenId);
              const colorNum = new THREE.Color(pSpec.abilityColor).getHex();
              const powerBurst =
                pSpec.ability === 'fire' ||
                pSpec.ability === 'phoenix_flame' ||
                pSpec.ability === 'golden_impact' ||
                pSpec.ability === 'royal_gold' ||
                pSpec.ability === 'ultimate_dragon'
                  ? 1.32
                  : 0.9;
              this.triggerSparkBurst(
                events.collisionX,
                DESK_TOP_Y + 0.035,
                events.collisionZ,
                pSpec.ability === 'none' ? 0xfde047 : colorNum,
                powerBurst
              );
              if (pSpec.ability === 'lightning' || pSpec.ability === 'ultimate_dragon') {
                this.triggerLightningFlash(events.collisionX, events.collisionZ);
              }
            }
          }
        }
        if (events.playerFell) {
          this.playerFellThisTurn = true;
          soundEngine.playFall();
        }
        if (events.opponentFell) {
          this.opponentFellThisTurn = true;
          soundEngine.playFall();
        }

        const moving = isPenMoving(this.bodies.player) || isPenMoving(this.bodies.opponent);
        if (!moving) {
          this.settleTimer += dt;
          if (this.settleTimer >= 0.35) {
            this.resolveTurnAfterSettle();
          }
        } else {
          this.settleTimer = 0;
        }
      } else if (this.turn === 'opponent' && this.mode === 'cpu' && this.resetAfterFallTimer <= 0) {
        this.cpuThinkTimer -= dt;
        if (this.cpuThinkTimer <= 0) {
          this.triggerCpuShot();
        }
      }
    }

    this.syncPenTransforms();

    // Show aiming guide: live while aiming, OR clean showcase arrow before first shot (matching Image 1!)
    const showShowcaseArrow =
      !this.introActive &&
      !this.showcaseMode &&
      !this.hasInteracted &&
      this.turn === 'player' &&
      !this.isSimulating &&
      this.showGuide;
    if (this.isAiming) {
      this.updateAimGuideGeometry(true, this.aimPower);
    } else if (showShowcaseArrow) {
      const p = this.bodies.player;
      const o = this.bodies.opponent;
      this.aimDir.set(o.x - p.x, 0, o.z - p.z).normalize();
      this.updateAimGuideGeometry(true, 0.56);
    } else {
      this.updateAimGuideGeometry(false, 0);
    }

    this.renderer.render(this.scene, this.camera);

    // Occasional throttled HUD sync for power meter screen coordinate
    if (this.isAiming && now - this.lastEmitTime > 40) {
      this.emitLiveState(false);
      this.lastEmitTime = now;
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private emitLiveState(immediate: boolean): void {
    if (!immediate && this.disposed) return;
    if (!this.hasInteracted && this.lastAimScreen.x === 0) {
      this.updateAimScreenAnchor(this.bodies.player);
    }
    this.callbacks.onLiveState({
      turn: this.turn,
      playerScore: this.playerScore,
      opponentScore: this.opponentScore,
      isSimulating: this.isSimulating,
      isAiming: this.isAiming,
      isSlowMoReplay: this.isSlowMoReplay,
      aimPower: this.isAiming ? this.aimPower : !this.hasInteracted ? 0.56 : 0,
      aimScreenX: this.lastAimScreen.x,
      aimScreenY: this.lastAimScreen.y,
      scorePopup: this.scorePopup,
      toastMessage: this.toastMessage,
      matchBanner: this.matchBanner,
      hasInteracted: this.hasInteracted,
    });
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.95 ? THREE.MathUtils.clamp(44 + (0.95 - aspect) * 46, 44, 68) : 44;
    if (aspect < 0.85 && !this.introActive && !this.isAiming) {
      this.camera.position.set(-0.56, 1.54, 2.38);
      this.controls.target.set(-0.18, 0.94, -0.22);
      this.controls.update();
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.updateAimScreenAnchor(this.getActivePenBody());
  }

  // ------------------------------------------------------------------
  // PUBLIC API FOR REACT HUD & MODALS
  // ------------------------------------------------------------------
  private triggerSparkBurst(
    x: number,
    y: number,
    z: number,
    colorHex = 0xfde047,
    power = 1.0
  ): void {
    const posAttr = this.introSparkPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length / 3; i++) {
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.45 + Math.random() * 1.45) * power;
      this.introSparkVel[i * 3] = Math.cos(angle) * spd;
      this.introSparkVel[i * 3 + 1] = (0.7 + Math.random() * 1.25) * power;
      this.introSparkVel[i * 3 + 2] = Math.sin(angle) * spd;
    }
    posAttr.needsUpdate = true;
    this.introSparkAge = 0;
    this.introSparkPoints.visible = true;
    const sm = this.introSparkPoints.material as THREE.PointsMaterial;
    sm.color.setHex(colorHex);
    sm.opacity = 1;
  }

  private updateAbilityTrail(dt: number): void {
    const pSpec = getPenSpec(this.playerPenId);
    const body = this.bodies.player;
    const speed = Math.hypot(body.vx, body.vz);
    const posAttr = this.trailPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = this.trailPoints.geometry.getAttribute('color') as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const colArr = colAttr.array as Float32Array;

    let anyChanged = false;

    // Emit themed particles while moving or spinning (only for pens with an ability)
    if (
      pSpec.ability !== 'none' &&
      !this.introActive &&
      !body.fallen &&
      (speed > 0.14 || Math.abs(body.omega) > 1.2)
    ) {
      this.trailSpawnAcc += dt * (pSpec.ability === 'rainbow' ? 75 : 52);
      this._trailColorA.set(pSpec.abilityColor);
      this._trailColorB.set(pSpec.trailSecondaryColor ?? pSpec.abilityColor);

      while (this.trailSpawnAcc >= 1) {
        this.trailSpawnAcc -= 1;
        const i = this.trailCursor;
        this.trailCursor = (this.trailCursor + 1) % this.TRAIL_COUNT;
        posArr[i * 3] = body.x + (Math.random() - 0.5) * 0.04;
        posArr[i * 3 + 1] = body.y + 0.008 + Math.random() * 0.025;
        posArr[i * 3 + 2] = body.z + (Math.random() - 0.5) * 0.04;

        if (pSpec.ability === 'rainbow') {
          this._trailColorA.setHSL((this.elapsed * 1.4 + i * 0.09) % 1, 0.95, 0.6);
          colArr[i * 3] = this._trailColorA.r;
          colArr[i * 3 + 1] = this._trailColorA.g;
          colArr[i * 3 + 2] = this._trailColorA.b;
        } else {
          const mix = Math.random();
          colArr[i * 3] = this._trailColorA.r * (1 - mix) + this._trailColorB.r * mix;
          colArr[i * 3 + 1] = this._trailColorA.g * (1 - mix) + this._trailColorB.g * mix;
          colArr[i * 3 + 2] = this._trailColorA.b * (1 - mix) + this._trailColorB.b * mix;
        }
        this.trailLife[i] = 0.58;
        anyChanged = true;
      }
    }

    for (let i = 0; i < this.TRAIL_COUNT; i++) {
      if (this.trailLife[i] > 0) {
        this.trailLife[i] -= dt;
        const f = Math.max(0, this.trailLife[i] / 0.58);
        if (f <= 0) {
          posArr[i * 3 + 1] = -10;
        } else {
          posArr[i * 3 + 1] += dt * (pSpec.ability === 'fire' || pSpec.ability === 'phoenix_flame' ? 0.14 : 0.04);
          colArr[i * 3] *= 0.96;
          colArr[i * 3 + 1] *= 0.96;
          colArr[i * 3 + 2] *= 0.96;
        }
        anyChanged = true;
      }
    }

    if (anyChanged) {
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }
  }

  private triggerLightningFlash(cx: number, cz: number): void {
    const posAttr = this.lightningLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < 7; i++) {
      const f = i / 6;
      arr[i * 3] = cx + (Math.random() - 0.5) * 0.24 * (1 - f * 0.4);
      arr[i * 3 + 1] = DESK_TOP_Y + 0.02 + (1 - f) * 0.72;
      arr[i * 3 + 2] = cz + (Math.random() - 0.5) * 0.22;
    }
    posAttr.needsUpdate = true;
    this.lightningTimer = 0.28;
    this.lightningLine.visible = true;
    (this.lightningLine.material as THREE.LineBasicMaterial).opacity = 1;
  }

  private smoothLerpCam(
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    tx1: number, ty1: number, tz1: number,
    tx2: number, ty2: number, tz2: number,
    u: number
  ): void {
    const s = u * u * (3 - 2 * u);
    this.camera.position.set(
      ax + (bx - ax) * s,
      ay + (by - ay) * s,
      az + (bz - az) * s
    );
    this.controls.target.set(
      tx1 + (tx2 - tx1) * s,
      ty1 + (ty2 - ty1) * s,
      tz1 + (tz2 - tz1) * s
    );
    this.controls.update();
  }

  private updateCinematicIntro(dt: number): void {
    this.introTime += dt;
    const t = this.introTime;
    const progress = Math.min(1, t / this.INTRO_DURATION);

    let phase: 0 | 1 | 2 | 3 | 4 = 0;
    if (t < 3.8) {
      // SCENE 1 – THE MYSTERY: Dark reveal, Indian school bell, dramatic classroom glide to wooden desk
      phase = 0;
      this.introShowcaseGroup.visible = false;
      if (!this.introBellPlayed && t > 0.22) {
        this.introBellPlayed = true;
        soundEngine.playSchoolBell();
      }
      this.smoothLerpCam(
        -2.55, 2.22, 2.65,
        -0.88, 1.38, 1.58,
        0.35, 1.32, -2.2,
        0.04, 0.82, -0.15,
        t / 3.8
      );
    } else if (t < 8.2) {
      // SCENE 2 – THE CHALLENGERS: Close-ups of both students placing their pens confidently on the desk
      phase = 1;
      const u = (t - 3.8) / 4.4;
      this.introShowcaseGroup.visible = u > 0.52;

      if (u < 0.28) {
        // Student 1 places pen down confidently
        const pLift = Math.max(0, 1 - u / 0.22);
        this.bodies.player.y = DESK_TOP_Y + 0.0155 + pLift * 0.14;
        if (!this.introP1Placed && u > 0.21) {
          this.introP1Placed = true;
          soundEngine.playPenPlace();
        }
        this.smoothLerpCam(
          0.35, 1.18, 0.72,
          0.02, 1.02, 0.78,
          -0.18, DESK_TOP_Y + 0.16, 0.34,
          -0.06, DESK_TOP_Y + 0.04, 0.28,
          u / 0.28
        );
      } else if (u < 0.56) {
        // Student 2 responds by placing opponent pen
        const su = (u - 0.28) / 0.28;
        const oLift = Math.max(0, 1 - su / 0.72);
        this.bodies.player.y = DESK_TOP_Y + 0.0155;
        this.bodies.opponent.y = DESK_TOP_Y + 0.0155 + oLift * 0.14;
        if (!this.introP2Placed && su > 0.7) {
          this.introP2Placed = true;
          soundEngine.playPenPlace();
        }
        this.smoothLerpCam(
          -0.32, 1.24, -0.02,
          0.42, 1.16, 0.26,
          0.3, DESK_TOP_Y + 0.36, -0.78,
          0.14, DESK_TOP_Y + 0.08, -0.28,
          su
        );
      } else {
        // Close-up rotating showcase of the stylish 3D pens
        this.bodies.opponent.y = DESK_TOP_Y + 0.0155;
        const su = (u - 0.56) / 0.44;
        this.introShowcasePens.forEach((p, idx) => {
          p.group.rotation.y = t * 1.55 + idx * 0.55;
          p.group.position.y = DESK_TOP_Y + 0.2 + Math.sin(t * 2.5 + idx * 0.9) * 0.018;
        });
        this.smoothLerpCam(
          -0.65, 1.04, 0.88,
          0.65, 1.04, 0.82,
          -0.2, DESK_TOP_Y + 0.18, -0.02,
          0.2, DESK_TOP_Y + 0.18, -0.02,
          su
        );
      }
    } else if (t < 12.6) {
      // SCENE 3 – THE EPIC PEN BATTLE: Real physics clash, slow-motion collision, camera shake, spinning pen!
      phase = 2;
      this.introShowcaseGroup.visible = false;
      const u = (t - 8.2) / 4.4;

      if (!this.introShotFired) {
        this.introShotFired = true;
        const pSpec = getPenSpec(this.playerPenId);
        this.bodies = createInitialPenBodies(pSpec.weight, 1.0);
        this.bodies.player.vx = 0.72;
        this.bodies.player.vz = -1.98;
        this.bodies.player.omega = 2.4;
        soundEngine.playFlick(0.92);
      }
      if (t > 9.9 && !this.introCounterFired) {
        this.introCounterFired = true;
        this.bodies.opponent.omega = 16.5; // dramatic spinning pen!
        this.bodies.opponent.vx *= 1.15;
        this.bodies.opponent.vz *= 1.15;
      }

      const simScale = this.introSlowMoTimer > 0 ? 0.22 : 1.0;
      if (this.introSlowMoTimer > 0) this.introSlowMoTimer -= dt;
      const ev = stepDeskPhysics(this.bodies.player, this.bodies.opponent, dt * simScale);
      if (ev.collided) {
        if (!this.introCollidedOnce) {
          this.introCollidedOnce = true;
          this.introSlowMoTimer = 1.25;
          this.introShakeIntensity = 0.055;
          soundEngine.playSlowMoImpact();
          this.triggerLightningFlash(ev.collisionX, ev.collisionZ);
        }
        soundEngine.playPenClack(Math.max(0.75, ev.collisionIntensity));
        this.triggerSparkBurst(ev.collisionX, DESK_TOP_Y + 0.04, ev.collisionZ, 0xfde047, 1.4);
      }

      this.smoothLerpCam(
        0.86, 1.06, 0.92,
        -0.56, 1.18, 1.48,
        0.04, DESK_TOP_Y + 0.02, -0.02,
        0.06, DESK_TOP_Y + 0.05, -0.1,
        u
      );
    } else if (t < this.INTRO_DURATION) {
      // SCENE 4 – THE GAME REVEAL (dark cinematic backdrop handled smoothly by overlay)
      phase = 3;
      this.introShowcaseGroup.visible = false;
      const u = (t - 12.6) / 3.4;
      this.smoothLerpCam(
        -0.56, 1.18, 1.48,
        -0.52, 1.36, 1.96,
        0.06, DESK_TOP_Y + 0.05, -0.1,
        0.1, 0.9, -0.35,
        u
      );
    } else {
      // SCENE 5 – START GAME
      phase = 4;
      this.introShowcaseGroup.visible = false;
      const swayX = Math.sin((t - this.INTRO_DURATION) * 0.35) * 0.14;
      const swayY = Math.sin((t - this.INTRO_DURATION) * 0.25) * 0.03;
      this.camera.position.set(
        -0.52 + swayX,
        1.36 + swayY,
        1.96 + Math.cos((t - this.INTRO_DURATION) * 0.28) * 0.05
      );
      this.controls.target.set(0.1, 0.9, -0.35);
      this.controls.update();
    }

    if (phase !== this.introLastPhase) {
      if (this.introLastPhase !== -1 && phase < 4) {
        soundEngine.playWhoosh();
      }
      this.introLastPhase = phase;
      this.callbacks.onIntroProgress?.({
        phase,
        progress,
        finished: phase === 4,
      });
    } else if (phase < 4 && this.elapsed - this.introLastEmit > 0.08) {
      this.introLastEmit = this.elapsed;
      this.callbacks.onIntroProgress?.({
        phase,
        progress,
        finished: false,
      });
    }
  }

  public endIntro(): void {
    this.introActive = false;
    this.introShowcaseGroup.visible = false;
    this.introSparkPoints.visible = false;
    this.lightningLine.visible = false;
    this.students.player.setExpression('focused');
    this.students.opponent.setExpression('focused');
    this.resetPens();
    this.showcaseMode = true;
    this.controls.enabled = false;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public retryCharacterLoad(): void {
    this.students.retry();
  }

  public setShowcaseMode(active: boolean, preset: CameraPreset = 'match'): void {
    this.showcaseMode = active;
    this.controls.enabled = !active;
    if (!active) {
      this.setCameraPreset(preset);
      this.updateAimScreenAnchor(this.getActivePenBody());
      this.emitLiveState(true);
    }
  }

  public setCameraPreset(preset: CameraPreset): void {
    const cfg = CAMERA_PRESETS[preset];
    if (!cfg) return;
    if (preset === 'match' && this.camera.aspect < 0.85) {
      this.desiredCamPos.set(-0.56, 1.54, 2.38);
      this.desiredCamTarget.set(-0.18, 0.94, -0.22);
    } else {
      this.desiredCamPos.copy(cfg.pos);
      this.desiredCamTarget.copy(cfg.target);
    }
    this.transitioningCam = true;
  }

  public setPlayerPen(penId: PenId, stats?: PenStats): void {
    const spec = getPenSpec(penId);
    if (stats) {
      this.playerStats = { ...stats };
    } else if (this.playerPenId !== penId) {
      this.playerStats = { ...spec.baseStats };
    }
    if (this.playerPenId === penId) {
      this.emitLiveState(true);
      return;
    }
    this.playerPenId = penId;
    this.scene.remove(this.playerPenMesh.group);
    this.playerPenMesh.dispose();
    this.playerPenMesh = buildPenMesh(spec);
    this.scene.add(this.playerPenMesh.group);
    this.bodies.player.mass = spec.weight;
    this.syncPenTransforms();
    this.pushToast(`Equipped ${spec.name}`);
    this.emitLiveState(true);
  }

  public setPlayerPenStats(stats: PenStats): void {
    this.playerStats = { ...stats };
  }

  public updateSettings(opts: {
    mode: GameMode;
    difficulty: Difficulty;
    soundEnabled: boolean;
    showGuide: boolean;
  }): void {
    this.mode = opts.mode;
    this.difficulty = opts.difficulty;
    this.showGuide = opts.showGuide;
    soundEngine.setEnabled(opts.soundEnabled);
    this.emitLiveState(true);
  }

  public resetPens(): void {
    const pSpec = getPenSpec(this.playerPenId);
    const oSpec = getPenSpec('classic');
    this.bodies = createInitialPenBodies(pSpec.weight, oSpec.weight);
    this.isSimulating = false;
    this.isAiming = false;
    this.settleTimer = 0;
    this.resetAfterFallTimer = 0;
    this.playerFellThisTurn = false;
    this.opponentFellThisTurn = false;
    this.activeHitThisTurn = false;
    this.syncPenTransforms();
    this.emitLiveState(true);
  }

  public resetMatch(): void {
    this.battleId += 1;
    this.playerScore = 0;
    this.opponentScore = 0;
    this.turn = 'player';
    this.hasInteracted = false;
    this.scorePopup = null;
    this.matchEnded = false;
    this.matchWinner = null;
    this.isSlowMoReplay = false;
    this.celebratingWinner = null;
    this.celebrateTimer = 0;
    this.hitReactTimer = 0;
    this.oppFlickTimer = 0;
    this.students.player.setExpression('focused');
    this.students.opponent.setExpression('focused');
    this.resetPens();
    this.pushToast('New match started');
    this.emitLiveState(true);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.controls.dispose();
    this.classroom.dispose();
    this.students.dispose();
    this.playerPenMesh.dispose();
    this.opponentPenMesh.dispose();
    this.introShowcasePens.forEach((p) => p.dispose());
    this.introSparkPoints.geometry.dispose();
    (this.introSparkPoints.material as THREE.Material).dispose();
    this.lightningLine.geometry.dispose();
    (this.lightningLine.material as THREE.Material).dispose();
    this.trailPoints.geometry.dispose();
    (this.trailPoints.material as THREE.Material).dispose();
    delete (window as unknown as Record<string, unknown>).__penBattleDebug;
    delete (window as unknown as Record<string, unknown>).__penBattleRenderPreview;
    if (this.previewPen) {
      this.previewScene.remove(this.previewPen.group);
      this.previewPen.dispose();
      this.previewPen = null;
    }
    this.previewDiscGeo.dispose();
    this.previewDiscMat.dispose();
    this.previewRingGeo.dispose();
    this.previewPedestalRingMat.dispose();
    this.envRT?.dispose();
    this.envRT = null;
    this.scene.environment = null;
    this.previewScene.environment = null;
    this.shadowTex.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
