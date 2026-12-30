import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { ShaderModeId } from '../types/prototype';

export interface BoatEntity {
  group: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  isMounted: boolean;
  applyShaderMode: (mode: ShaderModeId) => void;
}

export interface InvisibleIslandEntity {
  group: THREE.Group;
  pos: THREE.Vector3;
  isMaterialized: boolean;
  essenceHp: number;
  essenceMaxHp: number;
  essenceMesh: THREE.Mesh;
  chestGroup: THREE.Group;
  skulls: THREE.Group[];
  applyShaderMode: (mode: ShaderModeId) => void;
  materialize: () => void;
}

export function buildBoat(textures: ProceduralTextureSet): BoatEntity {
  const group = new THREE.Group();
  group.position.set(16.5, -0.65, 0); // At island edge over ocean

  const hullMatPbr = new THREE.MeshStandardMaterial({ color: 0x544033, roughness: 0.72, metalness: 0.1 });
  const hullMatToon = new THREE.MeshToonMaterial({ color: 0x5a4435, gradientMap: textures.toonGradient });
  const hullMatSketch = new THREE.MeshBasicMaterial({ color: 0x222226 });

  const hullGeo = new THREE.BoxGeometry(2.4, 1.1, 4.2);
  const hullMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(hullGeo, hullMatPbr);
  hullMesh.position.y = 0.55;
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  group.add(hullMesh);

  // Boat bench / seat
  const seatGeo = new THREE.BoxGeometry(1.8, 0.22, 0.7);
  const seatMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(seatGeo, hullMatPbr);
  seatMesh.position.set(0, 0.95, -0.2);
  seatMesh.castShadow = true;
  group.add(seatMesh);

  // Interaction prompt ring
  const ringGeo = new THREE.RingGeometry(1.4, 1.6, 16);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.05;
  group.add(ringMesh);

  const applyShaderMode = (mode: ShaderModeId) => {
    if (mode === 1) {
      hullMesh.material = hullMatPbr;
      seatMesh.material = hullMatPbr;
    } else if (mode === 2 || mode === 3) {
      hullMesh.material = hullMatToon;
      seatMesh.material = hullMatToon;
    } else {
      hullMesh.material = hullMatSketch;
      seatMesh.material = hullMatSketch;
    }
  };

  return {
    group,
    pos: group.position,
    yaw: 0,
    isMounted: false,
    applyShaderMode,
  };
}

export function buildInvisibleIsland(textures: ProceduralTextureSet): InvisibleIslandEntity {
  const group = new THREE.Group();
  group.position.set(45, -1.0, -35); // Hidden far out in the ocean

  const terrainGeo = new THREE.BoxGeometry(24, 2.0, 24);
  const mythicMatPbr = new THREE.MeshStandardMaterial({ color: 0x3b4c68, roughness: 0.72, metalness: 0.1 });
  const mythicMatToon = new THREE.MeshToonMaterial({ color: 0x425475, gradientMap: textures.toonGradient });
  const mythicMatSketch = new THREE.MeshBasicMaterial({ color: 0x2b2b30 });

  const terrainMesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(terrainGeo, mythicMatPbr);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  // Hidden Island Essence target cube (HP = 200)
  const essenceGeo = new THREE.BoxGeometry(1.6, 1.8, 1.6);
  const essenceMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
  const essenceMesh = new THREE.Mesh(essenceGeo, essenceMat);
  essenceMesh.position.set(0, 1.9, 0);
  group.add(essenceMesh);

  // Floating Mythical Chest revealed upon materialization
  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 1.2, -6.0);
  chestGroup.visible = false;

  const chestBaseGeo = new THREE.BoxGeometry(1.4, 0.8, 1.0);
  const chestMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.6 });
  const chestBase = new THREE.Mesh(chestBaseGeo, chestMat);
  chestBase.castShadow = true;
  chestGroup.add(chestBase);

  const chestLidGeo = new THREE.BoxGeometry(1.4, 0.35, 1.0);
  const chestLid = new THREE.Mesh(chestLidGeo, chestMat);
  chestLid.position.set(0, 0.52, 0);
  chestGroup.add(chestLid);
  group.add(chestGroup);

  // Floating skull perimeter markers
  const skulls: THREE.Group[] = [];
  const skullGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const skullMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
  const skullCoords = [
    [-11, 1.2, -11],
    [11, 1.2, -11],
    [-11, 1.2, 11],
    [11, 1.2, 11],
  ];
  for (const [sx, sy, sz] of skullCoords) {
    const sg = new THREE.Group();
    sg.position.set(sx, sy, sz);
    const sm = new THREE.Mesh(skullGeo, skullMat);
    sg.add(sm);
    group.add(sg);
    skulls.push(sg);
  }

  const applyShaderMode = (mode: ShaderModeId) => {
    if (mode === 1) terrainMesh.material = mythicMatPbr;
    else if (mode === 2 || mode === 3) terrainMesh.material = mythicMatToon;
    else terrainMesh.material = mythicMatSketch;
  };

  const entity: InvisibleIslandEntity = {
    group,
    pos: group.position,
    isMaterialized: false,
    essenceHp: 200,
    essenceMaxHp: 200,
    essenceMesh,
    chestGroup,
    skulls,
    applyShaderMode,
    materialize: () => {
      entity.isMaterialized = true;
      group.visible = true;
      essenceMesh.visible = false;
      chestGroup.visible = true;
      for (const sk of skulls) sk.visible = false;
    },
  };

  group.visible = false; // Hidden initially
  return entity;
}
