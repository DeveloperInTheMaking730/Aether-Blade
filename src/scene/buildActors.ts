import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { ShaderModeId } from '../types/prototype';

export interface PlayerRig {
  root: THREE.Group;
  visual: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  scarf: THREE.Mesh;
  swordGroup: THREE.Group;
  bladeGlow: THREE.Mesh;
  powerCore: THREE.Mesh;
  powerRing: THREE.Mesh;
  outlineMeshes: THREE.Mesh[];
  applyShaderMode: (mode: ShaderModeId) => void;
  setPowerColor: (hex: string, tier: number) => void;
}

export interface DummyEntity {
  id: string;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  capMesh: THREE.Mesh;
  outlineMesh: THREE.Mesh;
  basePos: THREE.Vector3;
  radius: number;
  hp: number;
  maxHp: number;
  flashTimer: number;
  wobbleTimer: number;
  respawning: boolean;
  respawnTimer: number;
  respawnDuration: number;
  applyShaderMode: (mode: ShaderModeId) => void;
  setFlash: (active: boolean) => void;
}

export interface WorldEnvironmentRig {
  group: THREE.Group;
  islandTopY: number;
  islandHalfSize: number;
  oceanMesh: THREE.Mesh;
  outlineMeshes: THREE.Mesh[];
  applyShaderMode: (mode: ShaderModeId) => void;
}

function addOutlineHull(
  parent: THREE.Mesh,
  thickness = 1.045,
  color = 0x11141c
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color,
    side: THREE.BackSide,
  });
  const hull = new THREE.Mesh(parent.geometry, mat);
  hull.scale.setScalar(thickness);
  hull.visible = false;
  hull.castShadow = false;
  hull.receiveShadow = false;
  parent.add(hull);
  return hull;
}

export function buildPlayerRig(textures: ProceduralTextureSet): PlayerRig {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

  const outlineMeshes: THREE.Mesh[] = [];

  // Shared style-swappable palettes
  const darkArmorPbr = new THREE.MeshStandardMaterial({ color: 0x242936, roughness: 0.42, metalness: 0.55 });
  const tunicPbr = new THREE.MeshStandardMaterial({ color: 0xe7ebf2, roughness: 0.82, metalness: 0.05 });
  const scarfPbr = new THREE.MeshStandardMaterial({ color: 0xd94e3b, roughness: 0.78, metalness: 0.0 });
  const skinPbr = new THREE.MeshStandardMaterial({ color: 0xf0cdb6, roughness: 0.68, metalness: 0.0 });
  const hairPbr = new THREE.MeshStandardMaterial({ color: 0x1c2130, roughness: 0.55, metalness: 0.15 });
  const trimPbr = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.3, metalness: 0.78 });

  const darkArmorToon = new THREE.MeshToonMaterial({ color: 0x272d40, gradientMap: textures.toonGradient });
  const tunicToon = new THREE.MeshToonMaterial({ color: 0xf4f7fc, gradientMap: textures.toonGradient });
  const scarfToon = new THREE.MeshToonMaterial({ color: 0xe84a36, gradientMap: textures.toonGradient });
  const skinToon = new THREE.MeshToonMaterial({ color: 0xf6d3ba, gradientMap: textures.toonGradient });
  const hairToon = new THREE.MeshToonMaterial({ color: 0x1b2238, gradientMap: textures.toonGradient });
  const trimToon = new THREE.MeshToonMaterial({ color: 0xf5b025, gradientMap: textures.toonGradient });

  const sketchLight = new THREE.MeshBasicMaterial({ color: 0xefeadf });
  const sketchMid = new THREE.MeshBasicMaterial({ color: 0xbcb5a6 });
  const sketchDark = new THREE.MeshBasicMaterial({ color: 0x24242a });

  const tracked: Array<{
    mesh: THREE.Mesh;
    pbr: THREE.Material;
    toon: THREE.Material;
    anim: THREE.Material;
    sketch: THREE.Material;
  }> = [];

  const animWarm = (hex: number, rough: number) =>
    new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.08 });

  const track = (
    mesh: THREE.Mesh,
    pbr: THREE.Material,
    toon: THREE.Material,
    animHex: number,
    sketch: THREE.Material,
    hullScale = 1.06
  ) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    tracked.push({
      mesh,
      pbr,
      toon,
      anim: animWarm(animHex, 0.65),
      sketch,
    });
    outlineMeshes.push(addOutlineHull(mesh, hullScale));
  };

  // Ground contact shadow plane directly beneath boots
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 64;
  shadowCanvas.height = 64;
  const sctx = shadowCanvas.getContext('2d')!;
  const grad = sctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(10, 12, 18, 0.45)');
  grad.addColorStop(1, 'rgba(10, 12, 18, 0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 64, 64);
  const contactTex = new THREE.CanvasTexture(shadowCanvas);
  const contactPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false })
  );
  contactPlane.rotation.x = -Math.PI / 2;
  contactPlane.position.y = 0.025;
  root.add(contactPlane);

  // Legs (pivoted at hip y = 0.78)
  const makeLeg = (xOffset: number): THREE.Group => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, 0.78, 0);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.24), darkArmorPbr);
    thigh.position.y = -0.21;
    track(thigh, darkArmorPbr, darkArmorToon, 0x3b3545, sketchMid, 1.07);
    legGroup.add(thigh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.3), darkArmorPbr);
    boot.position.set(0, -0.58, -0.03);
    track(boot, darkArmorPbr, darkArmorToon, 0x2c2530, sketchDark, 1.07);
    legGroup.add(boot);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.28), trimPbr);
    cuff.position.set(0, -0.4, -0.01);
    track(cuff, trimPbr, trimToon, 0xf2a52a, sketchDark, 1.05);
    legGroup.add(cuff);

    return legGroup;
  };

  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);
  visual.add(leftLeg, rightLeg);

  // Armored coat / tunic skirt
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 0.36, 6), tunicPbr);
  skirt.position.y = 0.78;
  track(skirt, tunicPbr, tunicToon, 0xf4e8d2, sketchLight, 1.06);
  visual.add(skirt);

  // Torso cuirass
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.54, 0.28), tunicPbr);
  torso.position.y = 1.12;
  track(torso, tunicPbr, tunicToon, 0xf7ecd8, sketchLight, 1.055);
  visual.add(torso);

  // Chest harness / breastplate
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.31), darkArmorPbr);
  chestPlate.position.y = 1.24;
  track(chestPlate, darkArmorPbr, darkArmorToon, 0x3b3545, sketchDark, 1.05);
  visual.add(chestPlate);

  // Shoulder pauldrons
  const pauldronGeo = new THREE.BoxGeometry(0.22, 0.16, 0.28);
  const leftPauldron = new THREE.Mesh(pauldronGeo, trimPbr);
  leftPauldron.position.set(-0.33, 1.36, 0);
  leftPauldron.rotation.z = 0.22;
  track(leftPauldron, trimPbr, trimToon, 0xf2a52a, sketchDark, 1.08);
  visual.add(leftPauldron);

  const rightPauldron = new THREE.Mesh(pauldronGeo, trimPbr);
  rightPauldron.position.set(0.33, 1.36, 0);
  rightPauldron.rotation.z = -0.22;
  track(rightPauldron, trimPbr, trimToon, 0xf2a52a, sketchDark, 1.08);
  visual.add(rightPauldron);

  // Neck scarf & dynamic trailing tail
  const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.065, 8, 16), scarfPbr);
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.y = 1.42;
  track(scarfCollar, scarfPbr, scarfToon, 0xe85a38, sketchMid, 1.08);
  visual.add(scarfCollar);

  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.68), scarfPbr);
  scarf.position.set(0, 1.34, 0.38);
  scarf.rotation.x = -0.28;
  track(scarf, scarfPbr, scarfToon, 0xe85a38, sketchMid, 1.07);
  visual.add(scarf);

  // Head + anime stylized hair crest + visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), skinPbr);
  head.position.y = 1.62;
  track(head, skinPbr, skinToon, 0xf6cfaf, sketchLight, 1.06);
  visual.add(head);

  const hairCrown = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.22, 0.39), hairPbr);
  hairCrown.position.set(0, 1.74, 0.02);
  track(hairCrown, hairPbr, hairToon, 0x26293d, sketchDark, 1.06);
  visual.add(hairCrown);

  const hairBack = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 5), hairPbr);
  hairBack.position.set(0, 1.68, 0.24);
  hairBack.rotation.x = Math.PI * 0.62;
  track(hairBack, hairPbr, hairToon, 0x26293d, sketchDark, 1.07);
  visual.add(hairBack);

  // Glowing visor facing -Z (forward in Godot convention!)
  const visorMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.06), visorMat);
  visor.position.set(0, 1.62, -0.17);
  visual.add(visor);

  // Arms
  const makeArm = (xOffset: number): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(xOffset, 1.32, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.52, 0.16), darkArmorPbr);
    arm.position.y = -0.24;
    track(arm, darkArmorPbr, darkArmorToon, 0x3b3545, sketchMid, 1.07);
    g.add(arm);
    return g;
  };
  const leftArm = makeArm(-0.34);
  const rightArm = makeArm(0.34);
  visual.add(leftArm, rightArm);

  // Stylized energy blade held in right arm
  const swordGroup = new THREE.Group();
  swordGroup.position.set(0.02, -0.46, -0.12);
  swordGroup.rotation.x = -Math.PI * 0.38;

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 6), trimPbr);
  track(hilt, trimPbr, trimToon, 0xf2a52a, sketchDark, 1.1);
  swordGroup.add(hilt);

  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.09), trimPbr);
  guard.position.y = 0.14;
  track(guard, trimPbr, trimToon, 0xf2a52a, sketchDark, 1.08);
  swordGroup.add(guard);

  const bladeGlowMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
  const bladeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.15, 0.12), bladeGlowMat);
  bladeGlow.position.y = 0.72;
  swordGroup.add(bladeGlow);

  rightArm.add(swordGroup);

  // Floating Power Core orb behind shoulder (scales & recolors with PowerTier!)
  const coreMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });
  const powerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), coreMat);
  powerCore.position.set(0.54, 1.56, 0.26);
  visual.add(powerCore);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
  });
  const powerRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 8, 24), ringMat);
  powerCore.add(powerRing);

  const applyShaderMode = (mode: ShaderModeId) => {
    const showOutlines = mode === 2 || mode === 3 || mode === 4;
    for (const h of outlineMeshes) h.visible = showOutlines;
    for (const item of tracked) {
      if (mode === 1) item.mesh.material = item.pbr;
      else if (mode === 2) item.mesh.material = item.toon;
      else if (mode === 3) item.mesh.material = item.toon;
      else item.mesh.material = item.sketch;
    }
  };

  const setPowerColor = (hex: string, tier: number) => {
    const col = new THREE.Color(hex);
    bladeGlowMat.color.copy(col);
    coreMat.color.copy(col);
    ringMat.color.copy(col);
    visorMat.color.copy(col);
    const scale = 0.75 + tier * 0.22;
    powerCore.scale.setScalar(scale);
    bladeGlow.scale.set(1 + (tier - 1) * 0.2, 1 + (tier - 1) * 0.14, 1 + (tier - 1) * 0.15);
  };

  return {
    root,
    visual,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    scarf,
    swordGroup,
    bladeGlow,
    powerCore,
    powerRing,
    outlineMeshes,
    applyShaderMode,
    setPowerColor,
  };
}

export function buildWorldEnvironment(textures: ProceduralTextureSet): WorldEnvironmentRig {
  const group = new THREE.Group();
  const outlineMeshes: THREE.Mesh[] = [];
  const islandHalfSize = 16;
  const islandTopY = 0;

  // Main gray-box island deck (32x32m)
  const islandGeo = new THREE.BoxGeometry(32, 2.2, 32);
  const islandPbr = new THREE.MeshStandardMaterial({
    map: textures.islandAlbedo,
    roughness: 0.84,
    metalness: 0.06,
  });
  const islandToon = new THREE.MeshToonMaterial({
    map: textures.islandAlbedo,
    color: 0xdce4ef,
    gradientMap: textures.toonGradient,
  });
  const islandAnim = new THREE.MeshStandardMaterial({
    map: textures.islandAlbedo,
    color: 0xecf1f7,
    roughness: 0.78,
    metalness: 0.02,
  });
  const islandSketch = new THREE.MeshBasicMaterial({
    map: textures.islandSketch,
  });

  const islandMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(islandGeo, islandPbr);
  islandMesh.position.y = -1.1;
  islandMesh.receiveShadow = true;
  islandMesh.castShadow = false;
  group.add(islandMesh);

  // Subtle chamfered rim curb along the island edge
  const curbGeo = new THREE.BoxGeometry(32.5, 0.35, 32.5);
  const curbPbr = new THREE.MeshStandardMaterial({ color: 0x5c6472, roughness: 0.72, metalness: 0.18 });
  const curbToon = new THREE.MeshToonMaterial({ color: 0x566178, gradientMap: textures.toonGradient });
  const curbAnim = new THREE.MeshStandardMaterial({ color: 0x52657d, roughness: 0.72 });
  const curbSketch = new THREE.MeshBasicMaterial({ color: 0x3b3a3e });

  const curbMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(curbGeo, curbPbr);
  curbMesh.position.y = -0.22;
  curbMesh.receiveShadow = true;
  group.add(curbMesh);
  outlineMeshes.push(addOutlineHull(curbMesh, 1.012, 0x161820));

  // Corner architectural bollards + stepped rock outcrops (visual grounding & scale landmarks)
  const bollardCoords: Array<[number, number]> = [
    [-14.8, -14.8],
    [14.8, -14.8],
    [-14.8, 14.8],
    [14.8, 14.8],
  ];
  const bollardGeo = new THREE.CylinderGeometry(0.42, 0.54, 1.6, 6);
  const bollardCapGeo = new THREE.BoxGeometry(0.92, 0.24, 0.92);
  const bollards: Array<THREE.Mesh<THREE.BufferGeometry, THREE.Material>> = [];

  for (const [bx, bz] of bollardCoords) {
    const pillar = new THREE.Mesh(bollardGeo, curbPbr);
    pillar.position.set(bx, 0.8, bz);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    group.add(pillar);
    bollards.push(pillar);
    outlineMeshes.push(addOutlineHull(pillar, 1.07, 0x131620));

    const cap = new THREE.Mesh(bollardCapGeo, curbPbr);
    cap.position.set(bx, 1.68, bz);
    cap.castShadow = true;
    group.add(cap);
    bollards.push(cap);
    outlineMeshes.push(addOutlineHull(cap, 1.06, 0x131620));
  }

  // Distant coastal rock spires rising from the ocean for horizon depth
  const rockGeo = new THREE.DodecahedronGeometry(3.2, 0);
  const rockPositions: Array<[number, number, number, number]> = [
    [-28, -0.6, -24, 1.3],
    [32, -0.9, -20, 1.5],
    [24, -1.2, 30, 1.1],
    [-34, -0.4, 18, 1.7],
    [0, -0.5, -42, 2.2],
  ];
  const rockMeshes: Array<THREE.Mesh<THREE.BufferGeometry, THREE.Material>> = [];
  for (const [rx, ry, rz, rs] of rockPositions) {
    const r = new THREE.Mesh(rockGeo, curbPbr);
    r.position.set(rx, ry, rz);
    r.scale.set(rs, rs * 1.4, rs * 0.9);
    r.rotation.set(0.2, rx * 0.1, 0.1);
    r.receiveShadow = true;
    group.add(r);
    rockMeshes.push(r);
    outlineMeshes.push(addOutlineHull(r, 1.035, 0x1b1e26));
  }

  // Flat stylized ocean plane extending to atmospheric fog
  const oceanGeo = new THREE.PlaneGeometry(340, 340, 24, 24);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanPbr = new THREE.MeshStandardMaterial({
    color: 0x1d4e72,
    roughness: 0.24,
    metalness: 0.18,
    bumpMap: textures.oceanBump,
    bumpScale: 0.08,
  });
  const oceanToon = new THREE.MeshToonMaterial({
    color: 0x2674ad,
    gradientMap: textures.toonGradient,
  });
  const oceanAnim = new THREE.MeshStandardMaterial({
    color: 0x2f7d99,
    roughness: 0.32,
    metalness: 0.08,
  });
  const oceanSketch = new THREE.MeshBasicMaterial({
    color: 0xd9d2c4,
  });

  const oceanMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(oceanGeo, oceanPbr);
  oceanMesh.position.y = -1.75;
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);

  // Subtle shoreline foam ring around the island base
  const foamRing = new THREE.Mesh(
    new THREE.RingGeometry(21.5, 23.2, 4),
    new THREE.MeshBasicMaterial({
      color: 0xe6f2fa,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  foamRing.rotation.x = -Math.PI / 2;
  foamRing.rotation.z = Math.PI / 4;
  foamRing.position.y = -1.72;
  group.add(foamRing);

  const applyShaderMode = (mode: ShaderModeId) => {
    const showOutlines = mode === 2 || mode === 3 || mode === 4;
    for (const h of outlineMeshes) h.visible = showOutlines;

    if (mode === 1) {
      islandMesh.material = islandPbr;
      curbMesh.material = curbPbr;
      oceanMesh.material = oceanPbr;
      for (const b of bollards) b.material = curbPbr;
      for (const r of rockMeshes) r.material = curbPbr;
      (foamRing.material as THREE.MeshBasicMaterial).color.setHex(0xe6f2fa);
      (foamRing.material as THREE.MeshBasicMaterial).opacity = 0.35;
    } else if (mode === 2) {
      islandMesh.material = islandToon;
      curbMesh.material = curbToon;
      oceanMesh.material = oceanToon;
      for (const b of bollards) b.material = curbToon;
      for (const r of rockMeshes) r.material = curbToon;
      (foamRing.material as THREE.MeshBasicMaterial).color.setHex(0xffffff);
      (foamRing.material as THREE.MeshBasicMaterial).opacity = 0.55;
    } else if (mode === 3) {
      islandMesh.material = islandAnim;
      curbMesh.material = curbAnim;
      oceanMesh.material = oceanAnim;
      for (const b of bollards) b.material = curbAnim;
      for (const r of rockMeshes) r.material = curbAnim;
      (foamRing.material as THREE.MeshBasicMaterial).color.setHex(0xeef6ff);
      (foamRing.material as THREE.MeshBasicMaterial).opacity = 0.48;
    } else {
      islandMesh.material = islandSketch;
      curbMesh.material = curbSketch;
      oceanMesh.material = oceanSketch;
      for (const b of bollards) b.material = curbSketch;
      for (const r of rockMeshes) r.material = curbSketch;
      (foamRing.material as THREE.MeshBasicMaterial).color.setHex(0x1f1f24);
      (foamRing.material as THREE.MeshBasicMaterial).opacity = 0.28;
    }
  };

  return {
    group,
    islandTopY,
    islandHalfSize,
    oceanMesh,
    outlineMeshes,
    applyShaderMode,
  };
}

export function buildDummyTargets(textures: ProceduralTextureSet): DummyEntity[] {
  const specs: Array<{ id: string; x: number; z: number }> = [
    { id: 'Dummy_Center', x: 0, z: -5.5 },
    { id: 'Dummy_Left', x: -6.5, z: -2.5 },
    { id: 'Dummy_Right', x: 6.5, z: -2.5 },
    { id: 'Dummy_FarLeft', x: -9.0, z: -8.5 },
    { id: 'Dummy_FarRight', x: 9.0, z: -8.5 },
  ];

  const cubeGeo = new THREE.BoxGeometry(1.45, 1.55, 1.45);
  const pedestalGeo = new THREE.BoxGeometry(1.75, 0.24, 1.75);
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const bodyPbr = new THREE.MeshStandardMaterial({ map: textures.dummyAlbedo, roughness: 0.56, metalness: 0.08 });
  const bodyToon = new THREE.MeshToonMaterial({ map: textures.dummyAlbedo, gradientMap: textures.toonGradient });
  const bodyAnim = new THREE.MeshStandardMaterial({ map: textures.dummyAlbedo, color: 0xf4f7fb, roughness: 0.48 });
  const bodySketch = new THREE.MeshBasicMaterial({ map: textures.dummySketch });

  const capPbr = new THREE.MeshStandardMaterial({ color: 0x3b404d, roughness: 0.48, metalness: 0.5 });
  const capToon = new THREE.MeshToonMaterial({ color: 0x323b52, gradientMap: textures.toonGradient });
  const capAnim = new THREE.MeshStandardMaterial({ color: 0x45566e, roughness: 0.50 });
  const capSketch = new THREE.MeshBasicMaterial({ color: 0x26262c });

  let currentMode: ShaderModeId = 1;

  return specs.map((spec) => {
    const group = new THREE.Group();
    group.position.set(spec.x, 0, spec.z);

    const capMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(pedestalGeo, capPbr);
    capMesh.position.y = 0.12;
    capMesh.receiveShadow = true;
    capMesh.castShadow = true;
    group.add(capMesh);

    const bodyMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(cubeGeo, bodyPbr);
    bodyMesh.position.y = 1.02;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    const outlineMesh = addOutlineHull(bodyMesh, 1.06, 0x11141c);

    const applyBodyMaterial = (mode: ShaderModeId) => {
      if (mode === 1) {
        bodyMesh.material = bodyPbr;
        capMesh.material = capPbr;
      } else if (mode === 2) {
        bodyMesh.material = bodyToon;
        capMesh.material = capToon;
      } else if (mode === 3) {
        bodyMesh.material = bodyAnim;
        capMesh.material = capAnim;
      } else {
        bodyMesh.material = bodySketch;
        capMesh.material = capSketch;
      }
      outlineMesh.visible = mode === 2 || mode === 3 || mode === 4;
    };

    const entity: DummyEntity = {
      id: spec.id,
      group,
      bodyMesh,
      capMesh,
      outlineMesh,
      basePos: new THREE.Vector3(spec.x, 0, spec.z),
      radius: 1.05,
      hp: 100,
      maxHp: 100,
      flashTimer: 0,
      wobbleTimer: 0,
      respawning: false,
      respawnTimer: 0,
      respawnDuration: 3.0,
      applyShaderMode: (mode: ShaderModeId) => {
        currentMode = mode;
        if (entity.flashTimer <= 0) applyBodyMaterial(mode);
        else outlineMesh.visible = mode === 2 || mode === 3 || mode === 4;
      },
      setFlash: (active: boolean) => {
        if (active) bodyMesh.material = flashMat;
        else applyBodyMaterial(currentMode);
      },
    };

    return entity;
  });
}
