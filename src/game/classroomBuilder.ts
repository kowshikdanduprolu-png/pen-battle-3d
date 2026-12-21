import * as THREE from 'three';
import {
  createBackpackTexture,
  createBenchWoodTexture,
  createChalkboardTexture,
  createContactShadowTexture,
  createDeskWoodTextures,
  createFloorTexture,
  createGlobeTexture,
  createWallTexture,
  createWindowSkyTexture,
} from './textures';

/** Shared desk play-surface constants (world units ≈ meters) */
export const DESK_WIDTH = 1.92;
export const DESK_DEPTH = 1.18;
export const DESK_THICKNESS = 0.055;
export const DESK_TOP_Y = 0.74;

export interface ClassroomRig {
  group: THREE.Group;
  globeSphere: THREE.Mesh;
  dustMotes: THREE.Points;
  dispose: () => void;
}

export function buildClassroom(maxAnisotropy: number, isSoftwareGl: boolean): ClassroomRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Textures
  const deskWood = createDeskWoodTextures(maxAnisotropy);
  disposables.push(deskWood);
  const benchTex = track(createBenchWoodTexture(maxAnisotropy));
  const chalkTex = track(createChalkboardTexture(maxAnisotropy));
  const floorTex = track(createFloorTexture(maxAnisotropy));
  const wallTex = track(createWallTexture(maxAnisotropy));
  const skyTex = track(createWindowSkyTexture());
  const bagTex = track(createBackpackTexture());
  const globeTex = track(createGlobeTexture());
  const shadowTex = track(createContactShadowTexture());

  // ------------------------------------------------------------------
  // 1. HERO WOODEN SCHOOL DESK (center at x=0, z=0, top face at y=DESK_TOP_Y)
  // ------------------------------------------------------------------
  const deskGroup = new THREE.Group();
  const deskTopMat = track(
    new THREE.MeshStandardMaterial({
      map: deskWood.map,
      roughnessMap: deskWood.roughnessMap,
      bumpMap: deskWood.bumpMap,
      bumpScale: 0.008,
      roughness: 1.0, // multiplied by roughnessMap (~0.32 glossy wood, ~0.82 scratches)
      metalness: 0.06,
      envMapIntensity: 0.9,
    })
  );
  const deskFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4f2c14,
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  const bracketMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2c3038,
      roughness: 0.45,
      metalness: 0.75,
    })
  );

  // Main wooden desk slab
  const slabGeo = track(new THREE.BoxGeometry(DESK_WIDTH, DESK_THICKNESS, DESK_DEPTH));
  const slab = new THREE.Mesh(slabGeo, deskTopMat);
  slab.position.set(0, DESK_TOP_Y - DESK_THICKNESS / 2, 0);
  slab.castShadow = true;
  slab.receiveShadow = true;
  deskGroup.add(slab);

  // Beveled edge trim strip (subtle darker edge frame around slab)
  const trimFrontBackGeo = track(new THREE.BoxGeometry(DESK_WIDTH + 0.015, DESK_THICKNESS + 0.006, 0.022));
  const frontTrim = new THREE.Mesh(trimFrontBackGeo, deskFrameMat);
  frontTrim.position.set(0, DESK_TOP_Y - DESK_THICKNESS / 2, DESK_DEPTH / 2 + 0.004);
  const backTrim = frontTrim.clone();
  backTrim.position.z = -DESK_DEPTH / 2 - 0.004;
  deskGroup.add(frontTrim, backTrim);

  // Under-desk apron rails & book shelf
  const legH = DESK_TOP_Y - DESK_THICKNESS;
  const legGeo = track(new THREE.BoxGeometry(0.065, legH, 0.065));
  const legOffsets: [number, number][] = [
    [-DESK_WIDTH / 2 + 0.1, -DESK_DEPTH / 2 + 0.1],
    [DESK_WIDTH / 2 - 0.1, -DESK_DEPTH / 2 + 0.1],
    [-DESK_WIDTH / 2 + 0.1, DESK_DEPTH / 2 - 0.1],
    [DESK_WIDTH / 2 - 0.1, DESK_DEPTH / 2 - 0.1],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, deskFrameMat);
    leg.position.set(lx, legH / 2, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    deskGroup.add(leg);

    const foot = new THREE.Mesh(track(new THREE.BoxGeometry(0.072, 0.025, 0.072)), bracketMat);
    foot.position.set(lx, 0.0125, lz);
    deskGroup.add(foot);
  });

  const apronZ = new THREE.Mesh(
    track(new THREE.BoxGeometry(DESK_WIDTH - 0.24, 0.1, 0.03)),
    deskFrameMat
  );
  apronZ.position.set(0, legH - 0.055, -DESK_DEPTH / 2 + 0.1);
  const apronZFront = apronZ.clone();
  apronZFront.position.z = DESK_DEPTH / 2 - 0.1;
  const shelf = new THREE.Mesh(
    track(new THREE.BoxGeometry(DESK_WIDTH - 0.26, 0.026, DESK_DEPTH - 0.24)),
    deskFrameMat
  );
  shelf.position.set(0, legH - 0.17, 0);
  deskGroup.add(apronZ, apronZFront, shelf);

  // Desk contact shadow on floor
  const deskShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(DESK_WIDTH + 0.5, DESK_DEPTH + 0.4)),
    track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.5 }))
  );
  deskShadow.rotation.x = -Math.PI / 2;
  deskShadow.position.set(0, 0.008, 0);
  deskGroup.add(deskShadow);

  group.add(deskGroup);

  // ------------------------------------------------------------------
  // 2. CLASSROOM ARCHITECTURE (Floor, Back Wall, Left Sunlit Windows, Right Wall, Ceiling)
  // ------------------------------------------------------------------
  const roomW = 9.4;
  const roomD = 9.8;
  const roomH = 3.8;

  // Floor
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.68,
      metalness: 0.02,
    })
  );
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -0.8);
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.92,
      metalness: 0.0,
    })
  );

  // Back wall (behind opponent & chalkboard)
  const backWall = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomH)), wallMat);
  backWall.position.set(0, roomH / 2, -4.6);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Right wall
  const rightWall = new THREE.Mesh(track(new THREE.PlaneGeometry(roomD, roomH)), wallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(roomW / 2, roomH / 2, -0.8);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Front wall behind camera (so reflections & enclosures feel complete)
  const frontWall = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomH)), wallMat);
  frontWall.rotation.y = Math.PI;
  frontWall.position.set(0, roomH / 2, 4.1);
  group.add(frontWall);

  // Ceiling
  const ceilingMat = track(new THREE.MeshStandardMaterial({ color: 0xede4d0, roughness: 0.95 }));
  const ceiling = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomD)), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, roomH, -0.8);
  group.add(ceiling);

  // Ceiling beams
  const beamMat = track(new THREE.MeshStandardMaterial({ color: 0xdccfb4, roughness: 0.9 }));
  [-2.6, -0.4, 1.8].forEach((bz) => {
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(roomW, 0.22, 0.28)), beamMat);
    beam.position.set(0, roomH - 0.11, bz);
    group.add(beam);
  });

  // ------------------------------------------------------------------
  // 3. LEFT WALL WITH LARGE SUNLIT INDIAN SCHOOL WINDOWS
  // ------------------------------------------------------------------
  const leftWallX = -roomW / 2;
  const winBottom = 0.95;
  const winTop = 3.05;
  const winFrameMat = track(new THREE.MeshStandardMaterial({ color: 0xaec4d4, roughness: 0.55, metalness: 0.1 }));

  // Lower wall under windows
  const lwBottom = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, winBottom, roomD)), wallMat);
  lwBottom.position.set(leftWallX, winBottom / 2, -0.8);
  // Header above windows
  const lwTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, roomH - winTop, roomD)), wallMat);
  lwTop.position.set(leftWallX, winTop + (roomH - winTop) / 2, -0.8);
  group.add(lwBottom, lwTop);

  // Wall piers between windows
  const pierPositions = [-4.5, -2.0, 0.6, 3.2];
  pierPositions.forEach((pz) => {
    const pier = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, winTop - winBottom, 0.65)), wallMat);
    pier.position.set(leftWallX, (winBottom + winTop) / 2, pz);
    group.add(pier);
  });

  // Glowing sunlit sky planes outside left windows
  const skyPlaneMat = track(
    new THREE.MeshBasicMaterial({
      map: skyTex,
      fog: false,
    })
  );
  const skyBackdrop = new THREE.Mesh(track(new THREE.PlaneGeometry(roomD, winTop - winBottom + 1.2)), skyPlaneMat);
  skyBackdrop.rotation.y = Math.PI / 2;
  skyBackdrop.position.set(leftWallX - 0.32, (winBottom + winTop) / 2, -0.8);
  group.add(skyBackdrop);

  // Window frames & vertical school grill bars
  const winCenters = [-3.25, -0.7, 1.9];
  winCenters.forEach((wz) => {
    const winW = 1.92;
    const winH = winTop - winBottom;
    // Sill
    const sill = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.06, winW + 0.14)), winFrameMat);
    sill.position.set(leftWallX + 0.05, winBottom, wz);
    group.add(sill);

    // Top bar & mid rail
    const topRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.07, winW)), winFrameMat);
    topRail.position.set(leftWallX + 0.02, winTop - 0.035, wz);
    const midRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.05, winW)), winFrameMat);
    midRail.position.set(leftWallX + 0.02, winBottom + winH * 0.48, wz);
    group.add(topRail, midRail);

    // Vertical mullions / bars
    for (let i = -2; i <= 2; i++) {
      const mullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, winH, 0.045)), winFrameMat);
      mullion.position.set(leftWallX + 0.02, (winBottom + winTop) / 2, wz + i * 0.38);
      group.add(mullion);
    }
  });

  // Subtle volumetric sunlight shafts slanting across the classroom
  const beamGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffeec2,
      transparent: true,
      opacity: 0.065,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  [-2.8, -0.5].forEach((sz) => {
    const shaft = new THREE.Mesh(track(new THREE.PlaneGeometry(3.8, 1.8)), beamGlowMat);
    shaft.position.set(-2.2, 1.75, sz);
    shaft.rotation.set(0.2, 0.25, -0.46);
    group.add(shaft);
  });

  // ------------------------------------------------------------------
  // 4. LARGE GREEN CHALKBOARD ("Dream Big... :)")
  // ------------------------------------------------------------------
  const boardW = 5.4;
  const boardH = 1.65;
  const boardY = 2.02;
  const boardZ = -4.52;

  const boardFrameMat = track(new THREE.MeshStandardMaterial({ color: 0x6b3e1f, roughness: 0.65 }));
  const boardMat = track(
    new THREE.MeshStandardMaterial({
      map: chalkTex,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const board = new THREE.Mesh(track(new THREE.PlaneGeometry(boardW, boardH)), boardMat);
  board.position.set(0.65, boardY, boardZ);
  board.receiveShadow = true;
  group.add(board);

  // Wooden frame around chalkboard
  const fThick = 0.09;
  const fDepth = 0.07;
  const topF = new THREE.Mesh(track(new THREE.BoxGeometry(boardW + fThick * 2, fThick, fDepth)), boardFrameMat);
  topF.position.set(0.65, boardY + boardH / 2 + fThick / 2, boardZ + 0.015);
  const botF = new THREE.Mesh(track(new THREE.BoxGeometry(boardW + fThick * 2 + 0.08, 0.08, 0.14)), boardFrameMat);
  botF.position.set(0.65, boardY - boardH / 2 - 0.04, boardZ + 0.05);
  const leftF = new THREE.Mesh(track(new THREE.BoxGeometry(fThick, boardH, fDepth)), boardFrameMat);
  leftF.position.set(0.65 - boardW / 2 - fThick / 2, boardY, boardZ + 0.015);
  const rightF = leftF.clone();
  rightF.position.x = 0.65 + boardW / 2 + fThick / 2;
  group.add(topF, botF, leftF, rightF);

  // Chalk sticks and wooden duster on tray
  const chalkMat = track(new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.95 }));
  for (let i = 0; i < 3; i++) {
    const stick = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.01, 0.09, 8)), chalkMat);
    stick.rotation.z = Math.PI / 2;
    stick.position.set(-0.6 + i * 0.12, boardY - boardH / 2 + 0.012, boardZ + 0.075);
    group.add(stick);
  }
  const duster = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.18, 0.045, 0.065)),
    track(new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.8 }))
  );
  duster.position.set(0.35, boardY - boardH / 2 + 0.025, boardZ + 0.08);
  group.add(duster);

  // ------------------------------------------------------------------
  // 5. BACKGROUND WOODEN SCHOOL BENCHES & DESKS
  // ------------------------------------------------------------------
  const benchMat = track(
    new THREE.MeshStandardMaterial({
      map: benchTex,
      roughness: 0.62,
      metalness: 0.04,
    })
  );
  const benchMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x4b515a, roughness: 0.55, metalness: 0.45 }));

  const createSchoolBench = (bx: number, bz: number, rotY = 0) => {
    const bg = new THREE.Group();
    const top = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.04, 0.55)), benchMat);
    top.position.set(0, 0.72, 0);
    top.castShadow = !isSoftwareGl;
    top.receiveShadow = true;
    bg.add(top);

    const seat = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.035, 0.34)), benchMat);
    seat.position.set(0, 0.44, 0.5);
    bg.add(seat);

    const back = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.18, 0.03)), benchMat);
    back.position.set(0, 0.76, 0.66);
    bg.add(back);

    [-0.64, 0.64].forEach((lx) => {
      const l1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.72, 0.045)), benchMetalMat);
      l1.position.set(lx, 0.36, -0.2);
      const l2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.72, 0.045)), benchMetalMat);
      l2.position.set(lx, 0.36, 0.2);
      const l3 = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.76, 0.045)), benchMetalMat);
      l3.position.set(lx, 0.38, 0.64);
      const tieBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.04, 0.86)), benchMetalMat);
      tieBar.position.set(lx, 0.16, 0.22);
      bg.add(l1, l2, l3, tieBar);
    });

    bg.position.set(bx, 0, bz);
    bg.rotation.y = rotY;
    group.add(bg);
  };

  // Rows behind the main battle desk matching Image 1
  createSchoolBench(-2.65, -1.65, 0.02);
  createSchoolBench(-2.65, -3.15, 0.0);
  createSchoolBench(-0.55, -2.95, 0.0);
  createSchoolBench(1.95, -2.45, -0.02);
  createSchoolBench(2.45, -1.05, -0.03);
  createSchoolBench(3.35, -2.95, -0.04);

  // Opponent's & player's wooden benches (aligned directly under both seated GLB students)
  const buildSeatBench = (bx: number, bz: number, rotY: number) => {
    const sg = new THREE.Group();
    const plank = new THREE.Mesh(track(new THREE.BoxGeometry(0.92, 0.045, 0.40)), benchMat);
    plank.position.set(0, 0.44, 0);
    plank.castShadow = !isSoftwareGl;
    plank.receiveShadow = true;
    sg.add(plank);
    [-0.36, 0.36].forEach((lx) => {
      const legF = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.43, 0.045)), benchMetalMat);
      legF.position.set(lx, 0.215, 0.14);
      const legB = new THREE.Mesh(track(new THREE.BoxGeometry(0.045, 0.43, 0.045)), benchMetalMat);
      legB.position.set(lx, 0.215, -0.14);
      sg.add(legF, legB);
    });
    sg.position.set(bx, 0, bz);
    sg.rotation.y = rotY;
    group.add(sg);
  };
  buildSeatBench(0.24, -0.92, -0.14);
  buildSeatBench(-0.74, 0.90, Math.PI - 0.36);

  // ------------------------------------------------------------------
  // 6. CLASSROOM PROPS: Potted Plant, Black Backpack, Blue Globe
  // ------------------------------------------------------------------
  // Potted green plant near left window/chalkboard (visible behind player in Image 1)
  const plantGroup = new THREE.Group();
  const stand = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.74, 0.45)), benchMat);
  stand.position.y = 0.37;
  plantGroup.add(stand);

  const potMat = track(new THREE.MeshStandardMaterial({ color: 0x2c4b7d, roughness: 0.45 }));
  const pot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.1, 0.24, 16)), potMat);
  pot.position.y = 0.86;
  plantGroup.add(pot);

  const soil = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 14)),
    track(new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.95 }))
  );
  soil.position.y = 0.97;
  plantGroup.add(soil);

  const leafMat1 = track(new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.65, side: THREE.DoubleSide }));
  const leafMat2 = track(new THREE.MeshStandardMaterial({ color: 0x43a047, roughness: 0.62, side: THREE.DoubleSide }));
  const leafGeo = track(new THREE.ConeGeometry(0.065, 0.34, 5));
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2;
    const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMat1 : leafMat2);
    leaf.position.set(Math.cos(angle) * 0.07, 1.07 + (i % 3) * 0.035, Math.sin(angle) * 0.07);
    leaf.rotation.z = Math.cos(angle) * 0.7;
    leaf.rotation.x = Math.sin(angle) * 0.7;
    plantGroup.add(leaf);
  }
  plantGroup.position.set(-1.35, 0, -3.55);
  group.add(plantGroup);

  // Black Nike-style school backpack sitting on right bench behind opponent (Image 1!)
  const bagGroup = new THREE.Group();
  const bagMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1d22,
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  const bagFrontMat = track(
    new THREE.MeshStandardMaterial({
      map: bagTex,
      roughness: 0.82,
      metalness: 0.05,
    })
  );
  const zipMat = track(new THREE.MeshStandardMaterial({ color: 0x8b95a5, roughness: 0.35, metalness: 0.72 }));

  const addBagDetails = (
    target: THREE.Group,
    primaryMat: THREE.Material,
    frontMat: THREE.Material
  ) => {
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.44, 0.2)), primaryMat);
    body.position.y = 0.22;
    body.castShadow = !isSoftwareGl;
    const pocket = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.24, 0.075)), frontMat);
    pocket.position.set(0, 0.18, 0.115);
    const dome = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.18, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
      primaryMat
    );
    dome.scale.set(1, 0.65, 0.56);
    dome.position.set(0, 0.42, 0);
    // Zipper strip across front pocket
    const zip = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.012, 0.012)), zipMat);
    zip.position.set(0, 0.265, 0.155);
    // Top carry loop handle
    const handle = new THREE.Mesh(track(new THREE.TorusGeometry(0.055, 0.012, 6, 14, Math.PI)), primaryMat);
    handle.position.set(0, 0.515, -0.02);
    // Shoulder straps on back
    const strapGeo = track(new THREE.BoxGeometry(0.058, 0.34, 0.028));
    const sL = new THREE.Mesh(strapGeo, primaryMat);
    sL.position.set(-0.09, 0.24, -0.11);
    const sR = sL.clone();
    sR.position.x = 0.09;
    target.add(body, pocket, dome, zip, handle, sL, sR);
  };

  addBagDetails(bagGroup, bagMat, bagFrontMat);
  bagGroup.position.set(1.92, 0.74, -2.35);
  bagGroup.rotation.y = -0.35;
  group.add(bagGroup);

  // Secondary blue school backpack on background desk left of chalkboard (matches reference!)
  const blueBagGroup = new THREE.Group();
  const blueBagMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e3f7a,
      roughness: 0.84,
      metalness: 0.04,
    })
  );
  const blueBagAccent = track(
    new THREE.MeshStandardMaterial({
      color: 0x173161,
      roughness: 0.8,
      metalness: 0.05,
    })
  );
  addBagDetails(blueBagGroup, blueBagMat, blueBagAccent);
  blueBagGroup.scale.setScalar(0.95);
  blueBagGroup.position.set(-0.62, 0.74, -2.92);
  blueBagGroup.rotation.y = 0.16;
  group.add(blueBagGroup);

  // Blue & cream school notebooks / textbooks resting on background desks for realism
  const nbPageMat = track(new THREE.MeshStandardMaterial({ color: 0xf4f1e6, roughness: 0.92 }));
  const nbCovers = [0x2462b8, 0x1c4a8e, 0xa83232, 0x2f7556];
  const placeNotebookStack = (
    nx: number,
    ny: number,
    nz: number,
    rotY: number,
    count: number
  ) => {
    for (let i = 0; i < count; i++) {
      const nb = new THREE.Group();
      const coverMat = track(
        new THREE.MeshStandardMaterial({
          color: nbCovers[(i + Math.round(Math.abs(nx * 3))) % nbCovers.length],
          roughness: 0.62,
        })
      );
      const pages = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.018, 0.18)), nbPageMat);
      const topC = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.005, 0.19)), coverMat);
      topC.position.y = 0.011;
      const botC = topC.clone();
      botC.position.y = -0.011;
      const spine = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.025, 0.19)), coverMat);
      spine.position.x = -0.123;
      nb.add(pages, topC, botC, spine);
      nb.position.set(nx + (i % 2) * 0.015, ny + i * 0.027, nz);
      nb.rotation.y = rotY + (i % 2 === 0 ? 0.05 : -0.08);
      group.add(nb);
    }
  };
  placeNotebookStack(2.26, 0.752, -0.96, -0.18, 2);
  placeNotebookStack(-2.4, 0.752, -1.62, 0.22, 2);
  placeNotebookStack(1.58, 0.752, -2.42, 0.12, 1);

  // Subtle grounded contact shadow beneath opponent's bench
  const oppSeatShadow = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.7, 0.65)),
    track(new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.35 }))
  );
  oppSeatShadow.rotation.x = -Math.PI / 2;
  oppSeatShadow.position.set(0.35, 0.006, -1.16);
  group.add(oppSeatShadow);

  // Blue classroom globe on wooden stand (far right matching Image 1!)
  const globeGroup = new THREE.Group();
  const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xc99c3c, metalness: 0.85, roughness: 0.28 }));
  const baseWoodMat = track(new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.5 }));
  const gBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.12, 0.04, 20)), baseWoodMat);
  gBase.position.y = 0.02;
  const gStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.015, 0.022, 0.14, 12)), brassMat);
  gStem.position.y = 0.09;
  const gArc = new THREE.Mesh(track(new THREE.TorusGeometry(0.205, 0.011, 8, 28, Math.PI)), brassMat);
  gArc.position.y = 0.34;
  gArc.rotation.z = -Math.PI / 2;
  const globeSphere = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.18, 24, 18)),
    track(new THREE.MeshStandardMaterial({ map: globeTex, roughness: 0.35, metalness: 0.06 }))
  );
  globeSphere.position.y = 0.34;
  globeSphere.rotation.z = 0.38;
  globeGroup.add(gBase, gStem, gArc, globeSphere);
  globeGroup.position.set(2.58, 0.74, -1.02);
  group.add(globeGroup);

  // ------------------------------------------------------------------
  // 7. SUBTLE GOLDEN MORNING DUST MOTES
  // ------------------------------------------------------------------
  const moteCount = 90;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = -4.2 + Math.random() * 7.6;
    motePos[i * 3 + 1] = 0.8 + Math.random() * 2.5;
    motePos[i * 3 + 2] = -3.8 + Math.random() * 5.2;
  }
  const moteGeo = track(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = track(
    new THREE.PointsMaterial({
      color: 0xfff3cc,
      size: 0.022,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  group.add(dustMotes);

  return {
    group,
    globeSphere,
    dustMotes,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
