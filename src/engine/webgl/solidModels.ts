import * as THREE from 'three';
import { catenaryPoint, clamp, TAU, treeRadius, type Vec3 } from '../math';
import { GIFT_THEMES, type GiftId } from '../../types/experience';
import { TREE_GIFT_ANCHORS } from './sceneBuffers';

export interface SolidModelHandle {
  group: THREE.Group;
  materials: THREE.Material[];
  setOpacity: (opacity: number) => void;
  dispose: () => void;
}

export interface SolidSantaHandle extends SolidModelHandle {
  /** Subtle living gallop/wave animation for reindeer legs & Santa's waving arm */
  updateMotion: (time: number, reducedMotion: boolean) => void;
}

export interface SolidTreeHandle extends SolidModelHandle {
  starMesh: THREE.Mesh;
  updateMotion: (time: number, reducedMotion: boolean) => void;
}

export interface SolidGiftItem {
  id: GiftId;
  index: number;
  anchor: THREE.Vector3;
  group: THREE.Group;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  ribbonMaterial: THREE.MeshStandardMaterial;
  setOpacity: (opacity: number) => void;
}

export interface SolidGiftsHandle {
  root: THREE.Group;
  items: SolidGiftItem[];
  dispose: () => void;
}

function collectMaterials(root: THREE.Object3D): THREE.Material[] {
  const set = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) set.add(m);
      } else if (obj.material) {
        set.add(obj.material);
      }
    }
  });
  return Array.from(set);
}

function makeOpacityController(materials: THREE.Material[]): (opacity: number) => void {
  const baseOpacities = materials.map((m) => m.opacity);
  return (opacity: number) => {
    const o = clamp(opacity, 0, 1);
    const isSolid = o >= 0.99;
    for (let i = 0; i < materials.length; i++) {
      const mat = materials[i]!;
      const nextTransparent = !isSolid;
      if (mat.transparent !== nextTransparent) {
        mat.transparent = nextTransparent;
        mat.needsUpdate = true;
      }
      mat.opacity = (baseOpacities[i] ?? 1) * o;
      mat.depthWrite = isSolid || o > 0.3;
    }
  };
}

function disposeObjectTree(root: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) geos.add(obj.geometry);
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) mats.add(m);
      } else if (obj.material) {
        mats.add(obj.material);
      }
    }
  });
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
}

/** Helper: create a smooth oriented tapered cylinder/capsule between 2 points */
function createLimbMesh(
  a: Vec3,
  b: Vec3,
  rA: number,
  rB: number,
  material: THREE.Material,
  radialSegments = 10
): THREE.Mesh {
  const vA = new THREE.Vector3(a.x, a.y, a.z);
  const vB = new THREE.Vector3(b.x, b.y, b.z);
  const dir = new THREE.Vector3().subVectors(vB, vA);
  const len = Math.max(0.001, dir.length());
  const geo = new THREE.CylinderGeometry(rB, rA, len, radialSegments, 1);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(vA).add(vB).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

/** Helper: create a smooth metallic/velvet tube along 3D points */
function createCurveTube(
  pts: Vec3[],
  radius: number,
  material: THREE.Material,
  tubularSegments = 28,
  radialSegments = 8
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  return new THREE.Mesh(geo, material);
}

/** Build a sculpted 3D leaping reindeer matching `addSculptedReindeer` coordinates exactly! */
function buildSolidReindeer(
  isLeader: boolean,
  coatMat: THREE.MeshPhysicalMaterial,
  bellyMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  antlerMat: THREE.MeshStandardMaterial,
  harnessMat: THREE.MeshPhysicalMaterial,
  goldMat: THREE.MeshStandardMaterial,
  rudolphNoseMat: THREE.MeshStandardMaterial
): { group: THREE.Group; legsGroup: THREE.Group } {
  const g = new THREE.Group();

  // 1. Sleek muscular torso (chest + barrel + hindquarters)
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 14), coatMat);
  chest.position.set(0.32, 0.42, 0);
  chest.scale.set(1.22, 0.94, 0.84);
  g.add(chest);

  const barrel = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), coatMat);
  barrel.position.set(-0.02, 0.37, 0);
  barrel.scale.set(1.65, 0.94, 0.86);
  g.add(barrel);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), bellyMat);
  belly.position.set(0.05, 0.24, 0);
  belly.scale.set(1.5, 0.56, 0.72);
  g.add(belly);

  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14), coatMat);
  rump.position.set(-0.46, 0.37, 0);
  rump.scale.set(1.18, 0.96, 0.86);
  g.add(rump);

  // Cute lifted snowy-white tail
  g.add(createLimbMesh({ x: -0.71, y: 0.44, z: 0 }, { x: -0.9, y: 0.6, z: 0 }, 0.065, 0.028, bellyMat, 8));

  // 2. Proud arched neck + cream chest ruff
  g.add(createLimbMesh({ x: 0.42, y: 0.46, z: 0 }, { x: 0.72, y: 0.93, z: 0 }, 0.165, 0.115, coatMat, 12));
  const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), bellyMat);
  ruff.position.set(0.56, 0.62, 0);
  ruff.scale.set(0.9, 1.35, 0.85);
  g.add(ruff);

  // 3. Sculpted deer head, tapered snout, dark glossy eyes & ears
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), coatMat);
  cranium.position.set(0.76, 1.0, 0);
  cranium.scale.set(1.12, 0.92, 0.88);
  g.add(cranium);

  g.add(createLimbMesh({ x: 0.82, y: 1.0, z: 0 }, { x: 1.07, y: 0.94, z: 0 }, 0.11, 0.064, coatMat, 12));

  // Glossy dark eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), darkMat);
    eye.position.set(0.84, 1.04, side * 0.115);
    g.add(eye);

    // Alert swept ears
    g.add(
      createLimbMesh(
        { x: 0.68, y: 1.09, z: side * 0.08 },
        { x: 0.54, y: 1.24, z: side * 0.17 },
        0.044,
        0.015,
        coatMat,
        8
      )
    );
  }

  // Rudolph blazing ruby-red nose or dark glossy deer nose
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(isLeader ? 0.072 : 0.042, 14, 12),
    isLeader ? rudolphNoseMat : darkMat
  );
  nose.position.set(1.1, 0.94, 0);
  g.add(nose);

  // 4. Sculpted branching 3D golden-ivory antlers
  for (const side of [-1, 1]) {
    g.add(
      createCurveTube(
        [
          { x: 0.72, y: 1.11, z: side * 0.05 },
          { x: 0.62, y: 1.35, z: side * 0.17 },
          { x: 0.45, y: 1.59, z: side * 0.25 },
        ],
        0.022,
        antlerMat,
        14,
        7
      )
    );
    // Forward brow tine
    g.add(
      createLimbMesh(
        { x: 0.66, y: 1.24, z: side * 0.12 },
        { x: 0.85, y: 1.4, z: side * 0.18 },
        0.018,
        0.009,
        antlerMat,
        6
      )
    );
    // Upper crown tines
    g.add(
      createLimbMesh(
        { x: 0.56, y: 1.42, z: side * 0.2 },
        { x: 0.72, y: 1.62, z: side * 0.24 },
        0.016,
        0.008,
        antlerMat,
        6
      )
    );
    g.add(
      createLimbMesh(
        { x: 0.48, y: 1.54, z: side * 0.23 },
        { x: 0.56, y: 1.72, z: side * 0.28 },
        0.014,
        0.007,
        antlerMat,
        6
      )
    );
  }

  // 5. Festive red velvet harness collar + shiny golden jingle bells
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.032, 10, 22), harnessMat);
  collar.position.set(0.51, 0.64, 0);
  collar.rotation.set(0, Math.PI * 0.5, 0.45);
  g.add(collar);

  for (let bIdx = 0; bIdx < 5; bIdx++) {
    const ba = (bIdx / 5) * TAU;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), goldMat);
    bell.position.set(0.54 + Math.cos(ba) * 0.04, 0.64 + Math.sin(ba) * 0.16, Math.cos(ba) * 0.16);
    g.add(bell);
  }

  // 6. Four jointed leaping legs + dark hooves (inside legsGroup for gentle gallop motion!)
  const legsGroup = new THREE.Group();
  const legSpecs = [
    { hip: { x: 0.34, y: 0.3, z: -0.13 }, knee: { x: 0.66, y: 0.06, z: -0.14 }, hoof: { x: 0.94, y: -0.26, z: -0.14 } },
    { hip: { x: 0.3, y: 0.28, z: 0.13 }, knee: { x: 0.56, y: -0.02, z: 0.14 }, hoof: { x: 0.84, y: -0.34, z: 0.14 } },
    { hip: { x: -0.44, y: 0.28, z: -0.14 }, knee: { x: -0.76, y: 0.01, z: -0.15 }, hoof: { x: -1.04, y: -0.32, z: -0.15 } },
    { hip: { x: -0.48, y: 0.26, z: 0.14 }, knee: { x: -0.69, y: -0.04, z: 0.15 }, hoof: { x: -0.94, y: -0.36, z: 0.15 } },
  ];
  for (const leg of legSpecs) {
    legsGroup.add(createLimbMesh(leg.hip, leg.knee, 0.068, 0.046, coatMat, 8));
    legsGroup.add(createLimbMesh(leg.knee, leg.hoof, 0.045, 0.03, coatMat, 8));
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.055, 8), darkMat);
    hoof.position.set(leg.hoof.x, leg.hoof.y - 0.02, leg.hoof.z);
    legsGroup.add(hoof);
  }
  g.add(legsGroup);

  return { group: g, legsGroup };
}

/**
 * SOLID 3D LIT MESH CORE FOR SANTA CLAUS + BAROQUE SLEIGH + 2 LEAPING REINDEER
 * Positioned at the exact same coordinates as `addSculptedSantaSleigh` & `addSculptedReindeer`
 * so the luminous outer micro-particles dust its surface like the crystal rose in `roses-for-you`!
 */
export function createSolidSantaSquad(
  sleighOrigin: Vec3,
  sScale: number,
  reindeerOffsets: readonly { x: number; y: number; z: number; isLeader: boolean }[]
): SolidSantaHandle {
  const root = new THREE.Group();
  const squad = new THREE.Group();
  squad.position.set(sleighOrigin.x, sleighOrigin.y, sleighOrigin.z);
  squad.scale.setScalar(sScale * 0.96);
  root.add(squad);

  // Shared rich PBR materials
  const crimsonVelvet = new THREE.MeshPhysicalMaterial({
    color: 0xd81b34,
    emissive: 0x3b040d,
    emissiveIntensity: 0.55,
    roughness: 0.38,
    metalness: 0.14,
    clearcoat: 0.45,
    clearcoatRoughness: 0.28,
  });
  const santaSuitMat = new THREE.MeshPhysicalMaterial({
    color: 0xe62038,
    emissive: 0x42050f,
    emissiveIntensity: 0.48,
    roughness: 0.48,
    metalness: 0.06,
    clearcoat: 0.2,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xffcf64,
    emissive: 0x6b470c,
    emissiveIntensity: 0.45,
    roughness: 0.24,
    metalness: 0.82,
  });
  const furWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfaf7ff,
    emissive: 0x3b3848,
    emissiveIntensity: 0.35,
    roughness: 0.72,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xffd0b5,
    emissive: 0x381d14,
    emissiveIntensity: 0.25,
    roughness: 0.58,
    metalness: 0.02,
  });
  const darkLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x222530,
    roughness: 0.42,
    metalness: 0.25,
  });
  const sackBurgundyMat = new THREE.MeshStandardMaterial({
    color: 0x7c1d30,
    emissive: 0x26060d,
    emissiveIntensity: 0.4,
    roughness: 0.68,
    metalness: 0.08,
  });
  const deerCoatMat = new THREE.MeshPhysicalMaterial({
    color: 0xb9773f,
    emissive: 0x2d1706,
    emissiveIntensity: 0.42,
    roughness: 0.52,
    metalness: 0.08,
    clearcoat: 0.18,
  });
  const deerBellyMat = new THREE.MeshStandardMaterial({
    color: 0xf4dfbe,
    emissive: 0x332617,
    emissiveIntensity: 0.3,
    roughness: 0.65,
  });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: 0xf5d694,
    emissive: 0x4b3510,
    emissiveIntensity: 0.38,
    roughness: 0.38,
    metalness: 0.35,
  });
  const rudolphNoseMat = new THREE.MeshStandardMaterial({
    color: 0xff2848,
    emissive: 0xff1e44,
    emissiveIntensity: 2.2,
    roughness: 0.18,
    metalness: 0.1,
  });

  // 1. Baroque Sculpted Sleigh Body (Extruded curved side profile!)
  const sleighShape = new THREE.Shape();
  sleighShape.moveTo(-1.12, -0.02);
  sleighShape.lineTo(0.86, -0.02);
  sleighShape.quadraticCurveTo(1.18, 0.14, 1.06, 0.44);
  sleighShape.quadraticCurveTo(0.88, 0.58, 0.72, 0.42);
  sleighShape.quadraticCurveTo(0.32, 0.26, -0.35, 0.42);
  sleighShape.quadraticCurveTo(-0.92, 0.58, -1.16, 0.86);
  sleighShape.quadraticCurveTo(-1.26, 0.42, -1.12, -0.02);

  const sleighGeo = new THREE.ExtrudeGeometry(sleighShape, {
    depth: 0.82,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  sleighGeo.translate(0, 0, -0.41);
  const sleighBody = new THREE.Mesh(sleighGeo, crimsonVelvet);
  squad.add(sleighBody);

  // Golden baroque top rim rails on both sides of sleigh
  for (const side of [-0.43, 0.43]) {
    squad.add(
      createCurveTube(
        [
          { x: -1.14, y: 0.86, z: side },
          { x: -0.68, y: 0.52, z: side },
          { x: 0.05, y: 0.36, z: side },
          { x: 0.78, y: 0.48, z: side },
          { x: 1.05, y: 0.42, z: side },
        ],
        0.032,
        goldTrimMat,
        24,
        8
      )
    );
  }

  // 2. Sweeping Curled Metallic Gold Sleigh Runners + Struts
  for (const rz of [-0.42, 0.42]) {
    squad.add(
      createCurveTube(
        [
          { x: -1.26, y: -0.4, z: rz },
          { x: -0.35, y: -0.42, z: rz },
          { x: 0.65, y: -0.42, z: rz },
          { x: 1.18, y: -0.34, z: rz },
          { x: 1.48, y: -0.1, z: rz },
          { x: 1.38, y: 0.16, z: rz },
          { x: 1.14, y: 0.12, z: rz },
        ],
        0.036,
        goldTrimMat,
        30,
        8
      )
    );
    for (const sx of [-0.74, 0.46]) {
      squad.add(
        createLimbMesh({ x: sx, y: -0.42, z: rz }, { x: sx + 0.06, y: 0.02, z: rz }, 0.028, 0.028, goldTrimMat, 8)
      );
    }
  }

  // 3. Overflowing Velvet Gift Sack + Mini Colored Gifts behind Santa
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 16), sackBurgundyMat);
  sack.position.set(-0.62, 0.72, 0);
  sack.scale.set(1.02, 1.06, 0.92);
  squad.add(sack);

  const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 8, 18), goldTrimMat);
  sackTie.position.set(-0.62, 1.12, 0);
  sackTie.rotation.x = Math.PI * 0.5;
  squad.add(sackTie);

  // 2 festive mini gifts peeking from the sack
  const miniGiftColors = [0x3894ff, 0x32cc86];
  for (let i = 0; i < 2; i++) {
    const mgMat = new THREE.MeshStandardMaterial({
      color: miniGiftColors[i]!,
      emissive: i === 0 ? 0x0b224a : 0x083320,
      emissiveIntensity: 0.4,
      roughness: 0.32,
      metalness: 0.2,
    });
    const mg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), mgMat);
    mg.position.set(-0.56 - i * 0.14, 1.2 + i * 0.04, (i === 0 ? 1 : -1) * 0.14);
    mg.rotation.set(0.2, 0.4 * (i + 1), -0.25);
    squad.add(mg);
  }

  // 4. Sculpted Santa Claus (Coat, Belt + Buckle, Collar, Rosy Face, Flowing Beard, Curved Cap & Waving Arm!)
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 16), santaSuitMat);
  torso.position.set(0.06, 0.84, 0);
  torso.scale.set(0.98, 1.14, 0.9);
  squad.add(torso);

  // Black leather belt + golden buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.11, 20), darkLeatherMat);
  belt.position.set(0.06, 0.77, 0);
  belt.scale.set(1, 1, 0.92);
  squad.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.15), goldTrimMat);
  buckle.position.set(0.39, 0.77, 0);
  squad.add(buckle);

  // Plush white fur collar & front trim
  const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.068, 10, 20), furWhiteMat);
  furCollar.position.set(0.08, 1.17, 0);
  furCollar.rotation.x = Math.PI * 0.5;
  squad.add(furCollar);

  // Head & rosy face
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 14), skinMat);
  head.position.set(0.12, 1.35, 0);
  squad.add(head);

  // Flowing sculpted snowy-white beard
  const beard = createLimbMesh({ x: 0.24, y: 1.3, z: 0 }, { x: 0.33, y: 0.95, z: 0 }, 0.165, 0.065, furWhiteMat, 12);
  squad.add(beard);

  // Curved Santa Cap + white fur brim + pom-pom
  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 10, 20), furWhiteMat);
  hatBrim.position.set(0.11, 1.5, 0);
  hatBrim.rotation.set(Math.PI * 0.5, 0, 0.12);
  squad.add(hatBrim);

  squad.add(
    createCurveTube(
      [
        { x: 0.1, y: 1.52, z: 0 },
        { x: -0.04, y: 1.82, z: 0 },
        { x: -0.31, y: 1.71, z: 0 },
      ],
      0.115,
      santaSuitMat,
      14,
      10
    )
  );
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), furWhiteMat);
  pom.position.set(-0.34, 1.69, 0);
  squad.add(pom);

  // Left arm holding reins
  squad.add(createLimbMesh({ x: 0.14, y: 1.08, z: -0.22 }, { x: 0.45, y: 1.02, z: -0.14 }, 0.088, 0.072, santaSuitMat, 10));
  const leftCuff = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.028, 8, 14), furWhiteMat);
  leftCuff.position.set(0.42, 1.03, -0.15);
  leftCuff.rotation.y = Math.PI * 0.5;
  squad.add(leftCuff);
  const leftMitten = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), crimsonVelvet);
  leftMitten.position.set(0.5, 1.02, -0.12);
  squad.add(leftMitten);

  // Right waving arm (pivoted at shoulder for joyful wave!)
  const wavingArm = new THREE.Group();
  wavingArm.position.set(0.14, 1.08, 0.24);
  wavingArm.add(createLimbMesh({ x: 0, y: 0, z: 0 }, { x: 0.18, y: 0.16, z: 0.1 }, 0.088, 0.072, santaSuitMat, 10));
  wavingArm.add(createLimbMesh({ x: 0.18, y: 0.16, z: 0.1 }, { x: 0.28, y: 0.48, z: 0.08 }, 0.072, 0.065, santaSuitMat, 10));
  const rightCuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.026, 8, 14), furWhiteMat);
  rightCuff.position.set(0.27, 0.44, 0.08);
  rightCuff.rotation.x = Math.PI * 0.5;
  wavingArm.add(rightCuff);
  const rightMitten = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), crimsonVelvet);
  rightMitten.position.set(0.3, 0.55, 0.08);
  wavingArm.add(rightMitten);
  squad.add(wavingArm);

  // 5. Two Sculpted Leaping Reindeer + Golden Catenary Reins!
  const reindeerLegGroups: THREE.Group[] = [];
  const handLocal: Vec3 = { x: 0.5, y: 1.02, z: -0.12 };

  for (const rOff of reindeerOffsets) {
    const { group: deerGroup, legsGroup } = buildSolidReindeer(
      rOff.isLeader,
      deerCoatMat,
      deerBellyMat,
      darkLeatherMat,
      antlerMat,
      crimsonVelvet,
      goldTrimMat,
      rudolphNoseMat
    );
    deerGroup.position.set(rOff.x, rOff.y, rOff.z);
    squad.add(deerGroup);
    reindeerLegGroups.push(legsGroup);

    // Golden catenary rein from Santa's hand to reindeer collar
    const collarPt: Vec3 = { x: rOff.x + 0.45, y: rOff.y + 0.64, z: rOff.z };
    const reinPts: Vec3[] = [];
    for (let k = 0; k <= 12; k++) {
      reinPts.push(catenaryPoint(handLocal, collarPt, k / 12, 0.44));
    }
    squad.add(createCurveTube(reinPts, 0.015, goldTrimMat, 18, 6));
  }

  const materials = collectMaterials(root);
  const setOpacity = makeOpacityController(materials);

  return {
    group: root,
    materials,
    setOpacity,
    updateMotion: (time: number, reducedMotion: boolean) => {
      const amp = reducedMotion ? 0.1 : 1.0;
      wavingArm.rotation.z = Math.sin(time * 4.8) * 0.14 * amp;
      for (let i = 0; i < reindeerLegGroups.length; i++) {
        reindeerLegGroups[i]!.rotation.z = Math.sin(time * 6.5 + i * 1.1) * 0.14 * amp;
      }
    },
    dispose: () => disposeObjectTree(root),
  };
}

/**
 * SOLID 3D LIT MESH CORE FOR THE HERO CHRISTMAS TREE (Act 2):
 * Exact spatial match to `buildTreeBuffer` — 5-tier velvety emerald pine cones,
 * warm wooden trunk, glossy crimson-gold spiral satin ribbon, 30 reflective 3D baubles with gold caps,
 * and a solid bevelled 3D 5-pointed golden star perched on top!
 */
export function createSolidTreeModel(): SolidTreeHandle {
  const root = new THREE.Group();
  const baseY = -2.35;
  const treeH = 5.15;
  const radiusScale = 2.24;

  // 1. Rich velvety deep-emerald 5-tier scalloped pine foliage (slightly inside outer particle shell!)
  const foliageMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d6b34,
    emissive: 0x042411,
    emissiveIntensity: 0.52,
    roughness: 0.62,
    metalness: 0.08,
    clearcoat: 0.15,
  });

  // Build exact continuous 5-tier scalloped profile via LatheGeometry matching `treeRadius(h)`!
  const lathePts: THREE.Vector2[] = [];
  const steps = 65;
  lathePts.push(new THREE.Vector2(0.01, baseY + 0.5));
  for (let i = 0; i <= steps; i++) {
    const h = i / steps;
    // Scale 0.925 so lush pine boughs form a 100% solid core while outer micro-particles sparkle cleanly on the tips!
    const r = Math.max(0.015, treeRadius(h) * radiusScale * 0.925);
    const y = baseY + 0.52 + h * treeH;
    lathePts.push(new THREE.Vector2(r, y));
  }
  lathePts.push(new THREE.Vector2(0.005, baseY + 0.52 + treeH + 0.02));
  const foliageGeo = new THREE.LatheGeometry(lathePts, 40);
  // Subtle organic bough scalloping around circumference so it feels hand-sculpted, never sterile plastic!
  const posAttr = foliageGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r > 0.1) {
      const ang = Math.atan2(vz, vx);
      const ripple = 1 + 0.045 * Math.sin(ang * 11 + vy * 3.4);
      posAttr.setX(i, vx * ripple);
      posAttr.setZ(i, vz * ripple);
    }
  }
  foliageGeo.computeVertexNormals();
  root.add(new THREE.Mesh(foliageGeo, foliageMat));

  // 2. Solid Wooden Trunk
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6e4120,
    emissive: 0x1e0e04,
    emissiveIntensity: 0.35,
    roughness: 0.85,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.66, 16), trunkMat);
  trunk.position.set(0, baseY + 0.32, 0);
  root.add(trunk);

  // 3. Glossy Satin Crimson Spiral Ribbon Garland with Metallic Gold Trim
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: 0xd91c34,
    emissive: 0x3b040c,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.16,
    clearcoat: 0.55,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0x6b480a,
    emissiveIntensity: 0.5,
    roughness: 0.22,
    metalness: 0.84,
  });

  const spiralPts: Vec3[] = [];
  const spiralTopTrim: Vec3[] = [];
  const spiralBotTrim: Vec3[] = [];
  const segs = 120;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const h = 0.965 - u * 0.905;
    const ang = u * TAU * 4.5;
    const rad = treeRadius(h) * radiusScale + 0.05;
    const x = rad * Math.cos(ang);
    const z = rad * Math.sin(ang);
    const y = baseY + 0.52 + h * treeH;
    spiralPts.push({ x, y, z });
    spiralTopTrim.push({ x: x * 1.01, y: y + 0.095, z: z * 1.01 });
    spiralBotTrim.push({ x: x * 1.01, y: y - 0.095, z: z * 1.01 });
  }
  root.add(createCurveTube(spiralPts, 0.088, ribbonMat, 140, 8));
  root.add(createCurveTube(spiralTopTrim, 0.018, goldMat, 120, 6));
  root.add(createCurveTube(spiralBotTrim, 0.018, goldMat, 120, 6));

  // 4. 30 Glossy Reflective PBR Spherical Baubles + Gold Ornament Caps (EXACT same 30 positions as `buildTreeBuffer`!)
  const baubleHexes = [0xe81e38, 0xffb824, 0x1e80f5, 0xf5589e, 0xf7781c, 0x24d4c8];
  const baubleMats = baubleHexes.map(
    (hex) =>
      new THREE.MeshPhysicalMaterial({
        color: hex,
        emissive: new THREE.Color(hex).multiplyScalar(0.24),
        roughness: 0.16,
        metalness: 0.52,
        clearcoat: 0.85,
        clearcoatRoughness: 0.12,
      })
  );
  const sphereGeo = new THREE.SphereGeometry(1, 18, 16);
  const capGeo = new THREE.CylinderGeometry(0.048, 0.058, 0.07, 10);

  const baubleCount = 30;
  for (let bi = 0; bi < baubleCount; bi++) {
    const h = 0.09 + (bi / (baubleCount - 1)) * 0.78;
    const ang = bi * 2.24 + 0.4;
    const rad = treeRadius(h) * radiusScale * 1.06;
    const cx = rad * Math.cos(ang);
    const cy = baseY + 0.52 + h * treeH;
    const cz = rad * Math.sin(ang);
    const br = (0.29 + (1 - h) * 0.11) * 0.93;

    const ball = new THREE.Mesh(sphereGeo, baubleMats[bi % baubleMats.length]!);
    ball.position.set(cx, cy, cz);
    ball.scale.setScalar(br);
    root.add(ball);

    const cap = new THREE.Mesh(capGeo, goldMat);
    cap.position.set(cx, cy + br + 0.015, cz);
    root.add(cap);
  }

  // 5. Solid Bevelled 3D 5-Pointed Golden Star perched on tree apex!
  const starY = baseY + 0.52 + treeH + 0.34;
  const starShape = new THREE.Shape();
  const outerR = 0.61;
  const innerR = 0.27;
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI * 0.5;
    const rr = i % 2 === 0 ? outerR : innerR;
    const sx = Math.cos(a) * rr;
    const sy = Math.sin(a) * rr;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.045,
    bevelSegments: 3,
  });
  starGeo.translate(0, 0, -0.07);

  const starMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd864,
    emissive: 0xffaa24,
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.78,
    clearcoat: 0.6,
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starMesh.position.set(0, starY, 0);
  root.add(starMesh);

  const materials = collectMaterials(root);
  const setOpacity = makeOpacityController(materials);

  return {
    group: root,
    starMesh,
    materials,
    setOpacity,
    updateMotion: (time: number, reducedMotion: boolean) => {
      if (reducedMotion) return;
      const pulse = 1 + Math.sin(time * 3.2) * 0.035;
      starMesh.scale.setScalar(pulse);
    },
    dispose: () => disposeObjectTree(root),
  };
}

/**
 * SOLID 3D LIT MESH CORES FOR THE 4 INTERACTIVE WRAPPED GIFT BOXES (Act 2):
 * Exact match to `TREE_GIFT_ANCHORS` and `HERO_VERTEX_SHADER` (`roleId = 6.0`)!
 * Each box has a glossy jewel-toned base + overhanging lid + metallic gold crossed satin ribbons + 3D twin-loop bow.
 */
export function createSolidGiftBoxes(): SolidGiftsHandle {
  const root = new THREE.Group();
  const baseY = -2.35;
  const items: SolidGiftItem[] = [];

  for (let gIdx = 0; gIdx < TREE_GIFT_ANCHORS.length; gIdx++) {
    const anchor = TREE_GIFT_ANCHORS[gIdx]!;
    const theme = GIFT_THEMES[anchor.id];
    const [sx, sy, sz] = gIdx === 0 || gIdx === 3 ? [0.76, 0.62, 0.76] : [0.72, 0.58, 0.72];
    const yaw = -Math.atan2(anchor.x, anchor.z) * 0.45;

    const giftGroup = new THREE.Group();
    const inner = new THREE.Group();
    inner.rotation.y = yaw;
    giftGroup.add(inner);

    const boxColor = new THREE.Color(
      theme.boxRgb[0] / 255,
      theme.boxRgb[1] / 255,
      theme.boxRgb[2] / 255
    );
    const ribColor = new THREE.Color(
      theme.ribbonRgb[0] / 255,
      theme.ribbonRgb[1] / 255,
      theme.ribbonRgb[2] / 255
    );

    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color: boxColor,
      emissive: boxColor.clone().multiplyScalar(0.24),
      emissiveIntensity: 0.75,
      roughness: 0.28,
      metalness: 0.18,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
    });
    const ribbonMaterial = new THREE.MeshStandardMaterial({
      color: ribColor,
      emissive: ribColor.clone().multiplyScalar(0.32),
      emissiveIntensity: 0.8,
      roughness: 0.22,
      metalness: 0.82,
    });

    // Main wrapped cube body (local origin sits at bottom-center `y = 0` to match shader `anchor.y = -2.31`!)
    const body = new THREE.Mesh(new THREE.BoxGeometry(sx, sy * 0.84, sz), bodyMaterial);
    body.position.set(0, sy * 0.42, 0);
    inner.add(body);

    // Slightly wider overhanging luxury lid
    const lid = new THREE.Mesh(new THREE.BoxGeometry(sx * 1.06, sy * 0.22, sz * 1.06), bodyMaterial);
    lid.position.set(0, sy * 0.89, 0);
    inner.add(lid);

    // Crossed metallic gold satin ribbon bands wrapping all 6 sides
    const ribW = sx * 0.22;
    const bandX = new THREE.Mesh(new THREE.BoxGeometry(sx * 1.08, sy * 1.03, ribW), ribbonMaterial);
    bandX.position.set(0, sy * 0.505, 0);
    inner.add(bandX);

    const bandZ = new THREE.Mesh(new THREE.BoxGeometry(ribW, sy * 1.03, sz * 1.08), ribbonMaterial);
    bandZ.position.set(0, sy * 0.505, 0);
    inner.add(bandZ);

    // Sculpted 3D twin-loop metallic golden bow on top of the lid
    const bowLoopGeo = new THREE.TorusGeometry(0.115, 0.032, 10, 20);
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(bowLoopGeo, ribbonMaterial);
      loop.position.set(side * 0.135, sy + 0.1, 0);
      loop.rotation.set(0.22, side * 0.35, -side * 0.35);
      loop.scale.set(1.15, 0.82, 0.72);
      inner.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), ribbonMaterial);
    knot.position.set(0, sy + 0.06, 0);
    inner.add(knot);

    // Anchor position matches `giftAnchorPos(giftIdx)` in `HERO_VERTEX_SHADER` (`y = -2.31`)!
    const anchorPos = new THREE.Vector3(anchor.x, baseY + 0.04, anchor.z);
    giftGroup.position.copy(anchorPos);
    root.add(giftGroup);

    const giftMats = collectMaterials(giftGroup);
    items.push({
      id: anchor.id,
      index: gIdx,
      anchor: anchorPos,
      group: giftGroup,
      bodyMaterial,
      ribbonMaterial,
      setOpacity: makeOpacityController(giftMats),
    });
  }

  return {
    root,
    items,
    dispose: () => disposeObjectTree(root),
  };
}

/**
 * SOLID 3D ORBITING SNOWMAN (Act 2):
 * Runs cheerfully 180° opposite the holographic Reindeer around the Christmas Tree!
 * Faces +X in local coordinates to match `roleId = 7.0` tangent orbit rotation.
 */
export function createSolidOrbitSnowman(): SolidSantaHandle {
  const root = new THREE.Group();

  const snowMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef7ff,
    emissive: 0x3b5882,
    emissiveIntensity: 0.4,
    roughness: 0.44,
    clearcoat: 0.28,
  });
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x1d2232, roughness: 0.35 });
  const carrotMat = new THREE.MeshStandardMaterial({
    color: 0xff6e1a,
    emissive: 0x5c2004,
    emissiveIntensity: 0.5,
    roughness: 0.38,
  });
  const scarfMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6243e,
    emissive: 0x4a0612,
    emissiveIntensity: 0.52,
    roughness: 0.36,
    clearcoat: 0.35,
  });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x283248, roughness: 0.48, metalness: 0.15 });
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x82522d, roughness: 0.85 });

  // 3 plump snowballs
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.295, 18, 16), snowMat);
  s1.scale.set(1, 0.92, 0.98);
  root.add(s1);

  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), snowMat);
  s2.position.y = 0.42;
  root.add(s2);

  const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.158, 16, 14), snowMat);
  s3.position.y = 0.74;
  root.add(s3);

  // Face pointing +X (coal eyes, carrot nose, chest buttons)
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), coalMat);
    eye.position.set(0.14, 0.78, side * 0.058);
    root.add(eye);
  }
  root.add(createLimbMesh({ x: 0.145, y: 0.74, z: 0 }, { x: 0.33, y: 0.73, z: 0 }, 0.028, 0.007, carrotMat, 8));
  for (const by of [0.49, 0.38, 0.27]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), coalMat);
    btn.position.set(0.21, by, 0);
    root.add(btn);
  }

  // Red scarf + trailing scarf tail blowing backward (-X)
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.044, 10, 20), scarfMat);
  scarf.position.y = 0.6;
  scarf.rotation.x = Math.PI * 0.5;
  root.add(scarf);
  const scarfTail = createLimbMesh({ x: -0.14, y: 0.58, z: 0.04 }, { x: -0.42, y: 0.54, z: 0.08 }, 0.048, 0.03, scarfMat, 8);
  root.add(scarfTail);

  // Classic Top Hat with red ribbon
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.026, 18), hatMat);
  brim.position.y = 0.88;
  root.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.125, 0.24, 16), hatMat);
  crown.position.y = 1.01;
  root.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.13, 0.055, 16), scarfMat);
  band.position.y = 0.92;
  root.add(band);

  // Two swinging twig arms (left & right in ±Z since snowman runs toward +X!)
  const leftArm = new THREE.Group();
  leftArm.position.set(0, 0.48, -0.2);
  leftArm.add(createLimbMesh({ x: 0, y: 0, z: 0 }, { x: 0.14, y: 0.12, z: -0.22 }, 0.02, 0.014, twigMat, 6));
  root.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0, 0.48, 0.2);
  rightArm.add(createLimbMesh({ x: 0, y: 0, z: 0 }, { x: 0.14, y: 0.12, z: 0.22 }, 0.02, 0.014, twigMat, 6));
  root.add(rightArm);

  const materials = collectMaterials(root);
  return {
    group: root,
    materials,
    setOpacity: makeOpacityController(materials),
    updateMotion: (time: number, reducedMotion: boolean) => {
      const amp = reducedMotion ? 0.1 : 1.0;
      leftArm.rotation.z = Math.sin(time * 5.4) * 0.35 * amp;
      rightArm.rotation.z = -Math.sin(time * 5.4) * 0.35 * amp;
      scarfTail.rotation.y = Math.sin(time * 7.0) * 0.16 * amp;
    },
    dispose: () => disposeObjectTree(root),
  };
}
