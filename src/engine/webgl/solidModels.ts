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

export interface SolidAnimatedHandle extends SolidModelHandle {
  updateMotion: (time: number, reducedMotion: boolean) => void;
}

export interface SolidSantaHandle extends SolidAnimatedHandle {
  /** Smooth flight pitch banking around the sleigh center (synced with stardust trail) */
  setPitch: (angle: number) => void;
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

/**
 * Helper: build a seamless organic lofted 3D body along a spine of elliptical cross-sections.
 * Eliminates toy-like sphere seams so reindeer torsos and necks read like smooth sculpted statues!
 */
function createLoftedBody(
  sections: readonly { x: number; y: number; rx: number; ry: number; rz: number }[],
  radialSegments = 22
): THREE.BufferGeometry {
  const rings = sections.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < rings; i++) {
    const s = sections[i]!;
    for (let j = 0; j <= radialSegments; j++) {
      const a = (j / radialSegments) * TAU;
      const cy = Math.cos(a);
      const sz = Math.sin(a);
      positions.push(s.x, s.y + cy * s.ry, sz * s.rz);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build an adorable, friendly Pixar-style 3D leaping reindeer (inspired by warm animated film aesthetics):
 * - Seamless lofted chestnut torso + plump cream belly & fluffy winter chest mane
 * - Expressive friendly Pixar head with soft cream muzzle blaze, big glossy dark eyes with bright catchlights,
 *   leaf-shaped ears with cream inner hollows, and warm rounded curving antlers
 * - Festive crimson leather harness studded with gold beads + gleaming golden jingle bell at the chest
 * - Dynamic tucked leaping forelegs & kicking hind legs galloping smoothly out-of-phase!
 */
function buildSolidReindeer(
  isLeader: boolean,
  coatMat: THREE.MeshStandardMaterial,
  darkCoatMat: THREE.MeshStandardMaterial,
  bellyMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  eyeWhiteMat: THREE.MeshStandardMaterial,
  antlerMat: THREE.MeshStandardMaterial,
  harnessMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  rudolphNoseMat: THREE.MeshStandardMaterial
): {
  group: THREE.Group;
  frontLegs: THREE.Group;
  backLegs: THREE.Group;
  headPivot: THREE.Group;
} {
  const g = new THREE.Group();

  // 1. Seamless sculpted friendly deer torso (plump chest, supple waist, rounded haunches)
  const torsoGeo = createLoftedBody(
    [
      { x: -0.74, y: 0.4, rx: 0, ry: 0.01, rz: 0.01 },
      { x: -0.66, y: 0.41, rx: 0, ry: 0.17, rz: 0.15 },
      { x: -0.48, y: 0.4, rx: 0, ry: 0.25, rz: 0.22 },
      { x: -0.2, y: 0.37, rx: 0, ry: 0.22, rz: 0.2 },
      { x: 0.1, y: 0.4, rx: 0, ry: 0.26, rz: 0.22 },
      { x: 0.38, y: 0.45, rx: 0, ry: 0.29, rz: 0.24 }, // warm broad chest
      { x: 0.57, y: 0.5, rx: 0, ry: 0.18, rz: 0.16 },
      { x: 0.65, y: 0.54, rx: 0, ry: 0.02, rz: 0.02 },
    ],
    24
  );
  g.add(new THREE.Mesh(torsoGeo, coatMat));

  // Soft warm cream belly & cute fluffy tail tuft
  const underbellyGeo = createLoftedBody(
    [
      { x: -0.5, y: 0.24, rx: 0, ry: 0.01, rz: 0.01 },
      { x: -0.2, y: 0.21, rx: 0, ry: 0.08, rz: 0.15 },
      { x: 0.15, y: 0.23, rx: 0, ry: 0.1, rz: 0.17 },
      { x: 0.43, y: 0.29, rx: 0, ry: 0.11, rz: 0.15 },
      { x: 0.56, y: 0.39, rx: 0, ry: 0.01, rz: 0.01 },
    ],
    16
  );
  g.add(new THREE.Mesh(underbellyGeo, bellyMat));

  // Cute perked fluffy tail (cream puff underside + chestnut top)
  const tailBase = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), bellyMat);
  tailBase.position.set(-0.74, 0.5, 0);
  tailBase.scale.set(1.35, 0.9, 0.78);
  tailBase.rotation.z = 0.55;
  g.add(tailBase);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), coatMat);
  tailTip.position.set(-0.72, 0.54, 0);
  tailTip.scale.set(1.2, 0.6, 0.7);
  tailTip.rotation.z = 0.55;
  g.add(tailTip);

  // 2. Proud arched neck + plush cream chest/neck mane ruff
  g.add(
    createCurveTube(
      [
        { x: 0.34, y: 0.48, z: 0 },
        { x: 0.52, y: 0.7, z: 0 },
        { x: 0.67, y: 0.96, z: 0 },
      ],
      0.135,
      coatMat,
      14,
      14
    )
  );
  // Warm cream front neck stripe & fluffy chest ruff
  g.add(
    createCurveTube(
      [
        { x: 0.46, y: 0.44, z: 0 },
        { x: 0.58, y: 0.66, z: 0 },
        { x: 0.68, y: 0.86, z: 0 },
      ],
      0.095,
      bellyMat,
      12,
      12
    )
  );
  const chestRuff = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), bellyMat);
  chestRuff.position.set(0.54, 0.53, 0);
  chestRuff.scale.set(0.95, 1.15, 1.05);
  g.add(chestRuff);

  // 3. Expressive Pixar-Style Friendly Head & Rounded Antlers inside headPivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0.67, 0.97, 0);
  g.add(headPivot);

  // Friendly rounded Pixar cranium + plump cheeks
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.175, 18, 16), coatMat);
  skull.position.set(0.05, 0.07, 0);
  skull.scale.set(1.14, 0.96, 0.94);
  headPivot.add(skull);

  // Warm smooth upper snout
  headPivot.add(createLimbMesh({ x: 0.1, y: 0.06, z: 0 }, { x: 0.38, y: 0.0, z: 0 }, 0.115, 0.068, coatMat, 14));

  // Signature Pixar soft cream lower muzzle, cheerful smiling cheek blaze & chin!
  const muzzleCream = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), bellyMat);
  muzzleCream.position.set(0.24, -0.025, 0);
  muzzleCream.scale.set(1.45, 0.72, 0.96);
  headPivot.add(muzzleCream);

  // Subtle cute happy smile shadow curve under muzzle
  for (const side of [-1, 1]) {
    headPivot.add(
      createCurveTube(
        [
          { x: 0.21, y: -0.045, z: side * 0.088 },
          { x: 0.28, y: -0.055, z: side * 0.076 },
          { x: 0.35, y: -0.038, z: side * 0.048 },
        ],
        0.007,
        darkCoatMat,
        8,
        6
      )
    );
  }

  // Big glossy Pixar eyes with pure-white catchlights + friendly arched eyebrows + expressive leaf ears!
  for (const side of [-1, 1]) {
    // Soft warm eye sclera rim
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 10), eyeWhiteMat);
    eyeWhite.position.set(0.15, 0.1, side * 0.118);
    eyeWhite.scale.set(0.95, 1.08, 0.65);
    headPivot.add(eyeWhite);

    // Big adorable glossy dark iris/pupil
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), darkMat);
    pupil.position.set(0.168, 0.1, side * 0.132);
    pupil.scale.set(0.92, 1.08, 0.65);
    headPivot.add(pupil);

    // Tiny bright white specular catchlight dot (instantly gives warm Pixar life!)
    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), eyeWhiteMat);
    catchlight.position.set(0.184, 0.116, side * 0.148);
    headPivot.add(catchlight);

    // Cute soft expressive arched brow
    const brow = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), bellyMat);
    brow.position.set(0.15, 0.155, side * 0.11);
    brow.scale.set(1.5, 0.45, 0.6);
    brow.rotation.z = -0.2;
    headPivot.add(brow);

    // Large friendly leaf-shaped deer ear (chestnut outer + warm cream inner hollow!)
    const earGroup = new THREE.Group();
    earGroup.position.set(-0.07, 0.18, side * 0.125);
    earGroup.rotation.set(side * 0.52, side * 0.18, 0.78);
    const outerEar = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), coatMat);
    outerEar.scale.set(0.75, 1.85, 0.45);
    earGroup.add(outerEar);
    const innerEar = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), bellyMat);
    innerEar.position.set(0.016, 0.005, 0);
    innerEar.scale.set(0.55, 1.48, 0.35);
    earGroup.add(innerEar);
    headPivot.add(earGroup);
  }

  // Cute plump glossy nose (warm ruby-coral glow for Rudolph leader, dark velvet for rear deer)
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(isLeader ? 0.068 : 0.052, 14, 12),
    isLeader ? rudolphNoseMat : darkMat
  );
  nose.position.set(0.41, 0.008, 0);
  nose.scale.set(1.08, 0.9, 1.05);
  headPivot.add(nose);

  // Stylized warm-tan curving Pixar antlers with friendly rounded tips!
  for (const side of [-1, 1]) {
    const mainTips: Vec3[] = [
      { x: -0.02, y: 0.18, z: side * 0.055 },
      { x: -0.1, y: 0.42, z: side * 0.17 },
      { x: -0.22, y: 0.65, z: side * 0.27 },
      { x: -0.13, y: 0.79, z: side * 0.3 },
    ];
    headPivot.add(createCurveTube(mainTips, 0.021, antlerMat, 18, 8));
    const mainCap = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), antlerMat);
    mainCap.position.set(-0.13, 0.79, side * 0.3);
    headPivot.add(mainCap);

    // Forward brow tine + rounded cap
    headPivot.add(
      createCurveTube(
        [
          { x: -0.05, y: 0.3, z: side * 0.11 },
          { x: 0.07, y: 0.38, z: side * 0.15 },
          { x: 0.17, y: 0.5, z: side * 0.17 },
        ],
        0.016,
        antlerMat,
        10,
        7
      )
    );
    const browCap = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), antlerMat);
    browCap.position.set(0.17, 0.5, side * 0.17);
    headPivot.add(browCap);

    // Mid & crown tines with rounded caps
    headPivot.add(
      createLimbMesh({ x: -0.14, y: 0.49, z: side * 0.2 }, { x: 0.03, y: 0.68, z: side * 0.24 }, 0.017, 0.012, antlerMat, 7)
    );
    const midCap = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), antlerMat);
    midCap.position.set(0.03, 0.68, side * 0.24);
    headPivot.add(midCap);

    headPivot.add(
      createLimbMesh({ x: -0.2, y: 0.61, z: side * 0.25 }, { x: -0.29, y: 0.74, z: side * 0.29 }, 0.015, 0.011, antlerMat, 7)
    );
    const rearCap = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), antlerMat);
    rearCap.position.set(-0.29, 0.74, side * 0.29);
    headPivot.add(rearCap);
  }

  // 4. Festive Crimson Leather Harness studded with Gold Beads + Big Gleaming Golden Chest Jingle Bell!
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.032, 10, 24), harnessMat);
  collar.position.set(0.49, 0.62, 0);
  collar.rotation.set(0, Math.PI * 0.5, 0.62);
  g.add(collar);

  const saddleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 8, 24), harnessMat);
  saddleStrap.position.set(0.06, 0.4, 0);
  saddleStrap.rotation.y = Math.PI * 0.5;
  saddleStrap.scale.set(0.95, 1.12, 1);
  g.add(saddleStrap);

  // Side crimson trace straps connecting collar to saddle
  for (const side of [-1, 1]) {
    g.add(
      createCurveTube(
        [
          { x: 0.44, y: 0.52, z: side * 0.21 },
          { x: 0.14, y: 0.44, z: side * 0.23 },
          { x: -0.28, y: 0.42, z: side * 0.22 },
        ],
        0.018,
        harnessMat,
        14,
        6
      )
    );
    // Golden decorative stud beads along the harness strap!
    for (let s = 0; s < 4; s++) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), goldMat);
      stud.position.set(0.36 - s * 0.18, 0.48 - s * 0.015, side * 0.235);
      g.add(stud);
    }
  }

  // Large gleaming golden jingle bell hanging prominently at the chest!
  const chestBell = new THREE.Group();
  chestBell.position.set(0.61, 0.52, 0);
  const bellDome = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), goldMat);
  bellDome.scale.set(1.0, 1.12, 1.0);
  chestBell.add(bellDome);
  const bellRim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 8, 16), goldMat);
  bellRim.position.y = -0.042;
  bellRim.rotation.x = Math.PI * 0.5;
  chestBell.add(bellRim);
  g.add(chestBell);

  // 5. Joyful Pixar Leaping Legs (Tucked/bent bounding forelegs + extended kicking hind legs!)
  const frontLegs = new THREE.Group();
  frontLegs.position.set(0.34, 0.34, 0);
  g.add(frontLegs);

  for (const [idx, side] of ([-1, 1] as const).entries()) {
    const z = side * 0.135;
    const lead = idx === 0 ? 0.1 : -0.04;
    // Playful bent bounding knee (upper leg forward-down -> tucked shin & cute dark hoof!)
    const knee: Vec3 = { x: 0.27 + lead, y: -0.18, z };
    const ankle: Vec3 = { x: 0.16 + lead, y: -0.46, z };
    frontLegs.add(createLimbMesh({ x: 0, y: 0, z }, knee, 0.078, 0.044, coatMat, 10));
    frontLegs.add(createLimbMesh(knee, ankle, 0.04, 0.028, darkCoatMat, 8));
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, 0.056, 10), darkMat);
    hoof.position.set(ankle.x - 0.02, ankle.y - 0.03, z);
    hoof.rotation.z = -0.35;
    frontLegs.add(hoof);
  }

  const backLegs = new THREE.Group();
  backLegs.position.set(-0.44, 0.34, 0);
  g.add(backLegs);

  for (const [idx, side] of ([-1, 1] as const).entries()) {
    const z = side * 0.145;
    const trail = idx === 0 ? -0.09 : 0.05;
    const hock: Vec3 = { x: -0.26 + trail, y: -0.24, z };
    const ankle: Vec3 = { x: -0.52 + trail, y: -0.5, z };
    backLegs.add(createLimbMesh({ x: 0, y: 0, z }, hock, 0.088, 0.046, coatMat, 10));
    backLegs.add(createLimbMesh(hock, ankle, 0.042, 0.028, darkCoatMat, 8));
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.038, 0.056, 10), darkMat);
    hoof.position.set(ankle.x - 0.02, ankle.y - 0.03, z);
    hoof.rotation.z = -0.58;
    backLegs.add(hoof);
  }

  return { group: g, frontLegs, backLegs, headPivot };
}

/**
 * FRIENDLY PIXAR-STYLE 3D SANTA CLAUS + GLOWING BAROQUE SLEIGH + 2 CUTE LEAPING REINDEER
 * Inspired by warm animated Christmas film aesthetics & tuned to our midnight-indigo starry sky:
 * - Royal crimson sleigh with glowing fairy bulbs along its golden scroll rails, twin pine wreaths & warm brass lantern
 * - Stacked colorful gift boxes (echoing our 4 hero gifts!) in the back of the sleigh
 * - Warm jolly Pixar Santa with rosy cheeks, sparkling eyes, curled handlebar mustache, plush cloud beard & crimson reins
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

  // Warm animated-film PBR material palette tailored for our midnight-navy starlit night
  const sleighLacquer = new THREE.MeshPhysicalMaterial({
    color: 0x9e1222,
    emissive: 0x2a0308,
    emissiveIntensity: 0.42,
    roughness: 0.3,
    metalness: 0.16,
    clearcoat: 0.58,
    clearcoatRoughness: 0.22,
  });
  const santaVelvetMat = new THREE.MeshStandardMaterial({
    color: 0xc21a2d,
    emissive: 0x34050c,
    emissiveIntensity: 0.44,
    roughness: 0.86,
    metalness: 0.02,
  });
  const antiqueGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c45c,
    emissive: 0x613e08,
    emissiveIntensity: 0.48,
    roughness: 0.24,
    metalness: 0.88,
  });
  const fairyBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffce54,
    emissiveIntensity: 2.6,
    roughness: 0.15,
    metalness: 0.0,
  });
  const furWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf7f5fb,
    emissive: 0x2e2b3c,
    emissiveIntensity: 0.32,
    roughness: 0.94,
    metalness: 0.0,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf9c8ac,
    emissive: 0x38190e,
    emissiveIntensity: 0.26,
    roughness: 0.72,
    metalness: 0.0,
  });
  const rosyCheekMat = new THREE.MeshStandardMaterial({
    color: 0xf48b84,
    emissive: 0x481414,
    emissiveIntensity: 0.35,
    roughness: 0.78,
    metalness: 0.0,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xdce6ff,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.0,
  });
  const darkLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x1b1c24,
    roughness: 0.48,
    metalness: 0.18,
  });
  const wreathPineMat = new THREE.MeshStandardMaterial({
    color: 0x166b38,
    emissive: 0x052412,
    emissiveIntensity: 0.45,
    roughness: 0.82,
    metalness: 0.02,
  });
  const deerCoatMat = new THREE.MeshStandardMaterial({
    color: 0x965a30,
    emissive: 0x281306,
    emissiveIntensity: 0.38,
    roughness: 0.84,
    metalness: 0.03,
  });
  const deerDarkCoatMat = new THREE.MeshStandardMaterial({
    color: 0x643a1d,
    emissive: 0x1a0c04,
    emissiveIntensity: 0.3,
    roughness: 0.86,
    metalness: 0.03,
  });
  const deerBellyMat = new THREE.MeshStandardMaterial({
    color: 0xf2dfc2,
    emissive: 0x342616,
    emissiveIntensity: 0.28,
    roughness: 0.88,
  });
  const antlerMat = new THREE.MeshStandardMaterial({
    color: 0xd8b47c,
    emissive: 0x36240c,
    emissiveIntensity: 0.32,
    roughness: 0.62,
    metalness: 0.12,
  });
  const harnessMat = new THREE.MeshStandardMaterial({
    color: 0x9e1628,
    emissive: 0x2e040a,
    emissiveIntensity: 0.4,
    roughness: 0.56,
    metalness: 0.1,
  });
  const rudolphNoseMat = new THREE.MeshStandardMaterial({
    color: 0xff2c4e,
    emissive: 0xff1e42,
    emissiveIntensity: 2.4,
    roughness: 0.2,
    metalness: 0.05,
  });

  // 1. Royal Carved Baroque Sleigh Body with Glowing Gold Trim, Fairy Lights, Wreaths & Lantern!
  const sleighShape = new THREE.Shape();
  sleighShape.moveTo(-1.18, -0.02);
  sleighShape.lineTo(0.88, -0.02);
  sleighShape.quadraticCurveTo(1.26, 0.16, 1.12, 0.5);
  sleighShape.quadraticCurveTo(0.95, 0.66, 0.74, 0.44);
  sleighShape.quadraticCurveTo(0.32, 0.22, -0.34, 0.38);
  sleighShape.quadraticCurveTo(-0.92, 0.56, -1.24, 0.96);
  sleighShape.quadraticCurveTo(-1.36, 0.46, -1.18, -0.02);

  const sleighGeo = new THREE.ExtrudeGeometry(sleighShape, {
    depth: 0.84,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 4,
  });
  sleighGeo.translate(0, 0, -0.42);
  squad.add(new THREE.Mesh(sleighGeo, sleighLacquer));

  // Ornate gold rails, warm glowing fairy-light bulbs & Christmas pine wreaths on BOTH sides!
  const railCurvePts = [
    new THREE.Vector3(-1.22, 0.95, 0),
    new THREE.Vector3(-0.72, 0.5, 0),
    new THREE.Vector3(0.05, 0.33, 0),
    new THREE.Vector3(0.8, 0.48, 0),
    new THREE.Vector3(1.12, 0.48, 0),
  ];
  const railCurve = new THREE.CatmullRomCurve3(railCurvePts);

  for (const side of [-0.455, 0.455]) {
    // Upper golden baroque rail
    squad.add(
      createCurveTube(
        railCurvePts.map((p) => ({ x: p.x, y: p.y, z: side })),
        0.032,
        antiqueGoldMat,
        30,
        8
      )
    );
    // Lower golden filigree trim rail
    squad.add(
      createCurveTube(
        [
          { x: -1.04, y: 0.16, z: side * 1.02 },
          { x: -0.35, y: 0.06, z: side * 1.02 },
          { x: 0.38, y: 0.06, z: side * 1.02 },
          { x: 0.96, y: 0.18, z: side * 1.02 },
        ],
        0.02,
        antiqueGoldMat,
        22,
        6
      )
    );

    // 8 warm glowing golden fairy-light bulbs studded along the upper sleigh curve!
    for (let k = 0; k < 8; k++) {
      const pt = railCurve.getPoint(0.06 + (k / 7) * 0.88);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), fairyBulbMat);
      bulb.position.set(pt.x, pt.y - 0.045, side * 1.03);
      squad.add(bulb);
    }

    // Lush 3D Christmas Pine Wreath mounted on the sleigh side panel with crimson bow & gold berries!
    const wreath = new THREE.Group();
    wreath.position.set(-0.72, 0.35, side * 1.04);
    wreath.add(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.048, 10, 22), wreathPineMat));
    // Cute 2-loop crimson satin ribbon bow at top-center of wreath
    for (const bSide of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), santaVelvetMat);
      loop.position.set(bSide * 0.052, 0.13, side > 0 ? 0.032 : -0.032);
      loop.scale.set(1.25, 0.72, 0.55);
      loop.rotation.z = bSide * 0.35;
      wreath.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), santaVelvetMat);
    knot.position.set(0, 0.125, side > 0 ? 0.04 : -0.04);
    wreath.add(knot);
    // Tiny gleaming gold berries around the wreath
    for (let gIdx = 0; gIdx < 6; gIdx++) {
      const ga = (gIdx / 6) * TAU + 0.4;
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), fairyBulbMat);
      berry.position.set(Math.cos(ga) * 0.165, Math.sin(ga) * 0.165, side > 0 ? 0.038 : -0.038);
      wreath.add(berry);
    }
    squad.add(wreath);
  }

  // Warm Glowing Brass-and-Glass Lantern hanging beside Santa (with real warm PointLight!)
  const lantern = new THREE.Group();
  lantern.position.set(0.42, 0.34, 0.51);
  const lanternCore = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.17, 12), fairyBulbMat);
  lantern.add(lanternCore);
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.08, 12), antiqueGoldMat);
  lanternCap.position.y = 0.115;
  lantern.add(lanternCap);
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.085, 0.036, 12), antiqueGoldMat);
  lanternBase.position.y = -0.095;
  lantern.add(lanternBase);
  const lanternLight = new THREE.PointLight(0xffca64, 2.0, 5.2, 1.7);
  lanternLight.position.set(0, 0.04, 0.08);
  lantern.add(lanternLight);
  squad.add(lantern);

  // 2. Graceful Sweeping Antique-Gold Baroque Runners + Curved Struts + Runner Fairy Accents
  for (const rz of [-0.42, 0.42]) {
    squad.add(
      createCurveTube(
        [
          { x: -1.32, y: -0.39, z: rz },
          { x: -0.36, y: -0.41, z: rz },
          { x: 0.68, y: -0.41, z: rz },
          { x: 1.24, y: -0.33, z: rz },
          { x: 1.54, y: -0.06, z: rz },
          { x: 1.43, y: 0.21, z: rz },
          { x: 1.18, y: 0.16, z: rz },
          { x: 1.27, y: 0.05, z: rz },
        ],
        0.032,
        antiqueGoldMat,
        34,
        8
      )
    );
    for (const sx of [-0.82, -0.1, 0.54]) {
      squad.add(
        createCurveTube(
          [
            { x: sx, y: -0.41, z: rz },
            { x: sx + 0.05, y: -0.2, z: rz },
            { x: sx + 0.09, y: 0.02, z: rz },
          ],
          0.024,
          antiqueGoldMat,
          10,
          8
        )
      );
    }
    // 5 subtle glowing golden accents along the sleigh runner
    for (let rb = 0; rb < 5; rb++) {
      const rBulb = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), fairyBulbMat);
      rBulb.position.set(-0.92 + rb * 0.52, -0.405, rz);
      squad.add(rBulb);
    }
  }

  // 3. Joyful Stacked Pile of Wrapped Christmas Gift Boxes (matching our 4 experience themes!)
  const stackedGifts: {
    pos: Vec3;
    rot: Vec3;
    size: Vec3;
    color: number;
    ribbon: number;
  }[] = [
    { pos: { x: -0.82, y: 0.72, z: 0.12 }, rot: { x: 0.08, y: 0.28, z: -0.1 }, size: { x: 0.34, y: 0.32, z: 0.32 }, color: 0x7b2cbf, ribbon: 0xf4c45c }, // Amethyst
    { pos: { x: -0.66, y: 0.74, z: -0.18 }, rot: { x: -0.06, y: -0.32, z: 0.08 }, size: { x: 0.32, y: 0.36, z: 0.3 }, color: 0x168aad, ribbon: 0xffe4a0 }, // Sapphire
    { pos: { x: -0.96, y: 0.98, z: -0.04 }, rot: { x: 0.1, y: 0.42, z: -0.18 }, size: { x: 0.28, y: 0.26, z: 0.28 }, color: 0x1b9963, ribbon: 0xf4c45c }, // Emerald
    { pos: { x: -0.64, y: 1.04, z: 0.08 }, rot: { x: -0.08, y: 0.18, z: 0.12 }, size: { x: 0.28, y: 0.26, z: 0.28 }, color: 0xd62238, ribbon: 0xffe28a }, // Crimson
    { pos: { x: -0.8, y: 1.24, z: -0.02 }, rot: { x: 0.06, y: -0.25, z: -0.06 }, size: { x: 0.22, y: 0.2, z: 0.22 }, color: 0xd99b26, ribbon: 0xd62238 }, // Gold topper
  ];

  for (const gSpec of stackedGifts) {
    const gBox = new THREE.Group();
    gBox.position.set(gSpec.pos.x, gSpec.pos.y, gSpec.pos.z);
    gBox.rotation.set(gSpec.rot.x, gSpec.rot.y, gSpec.rot.z);
    const boxMat = new THREE.MeshStandardMaterial({
      color: gSpec.color,
      emissive: gSpec.color,
      emissiveIntensity: 0.2,
      roughness: 0.42,
      metalness: 0.12,
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: gSpec.ribbon,
      emissive: gSpec.ribbon,
      emissiveIntensity: 0.28,
      roughness: 0.3,
      metalness: 0.55,
    });
    gBox.add(new THREE.Mesh(new THREE.BoxGeometry(gSpec.size.x, gSpec.size.y, gSpec.size.z), boxMat));
    gBox.add(new THREE.Mesh(new THREE.BoxGeometry(gSpec.size.x * 1.04, gSpec.size.y * 1.04, gSpec.size.z * 0.2), ribMat));
    gBox.add(new THREE.Mesh(new THREE.BoxGeometry(gSpec.size.x * 0.2, gSpec.size.y * 1.04, gSpec.size.z * 1.04), ribMat));
    // Cute double-loop satin bow on top
    for (const bSide of [-1, 1]) {
      const bowLoop = new THREE.Mesh(new THREE.SphereGeometry(gSpec.size.x * 0.19, 8, 8), ribMat);
      bowLoop.position.set(bSide * gSpec.size.x * 0.18, gSpec.size.y * 0.56, 0);
      bowLoop.scale.set(1.25, 0.72, 0.75);
      bowLoop.rotation.z = bSide * 0.4;
      gBox.add(bowLoop);
    }
    squad.add(gBox);
  }

  // 4. Friendly Pixar-Style Jolly Santa Claus (Cozy Velvet Coat, Rosy Cheeks, Sparkling Eyes, Cloud Beard!)
  const coatPts = [
    new THREE.Vector2(0.01, 0.38),
    new THREE.Vector2(0.4, 0.42),
    new THREE.Vector2(0.39, 0.62),
    new THREE.Vector2(0.34, 0.78), // clean waist inside belt
    new THREE.Vector2(0.35, 0.98),
    new THREE.Vector2(0.3, 1.16), // cozy broad shoulders
    new THREE.Vector2(0.17, 1.24),
  ];
  const santaCoat = new THREE.Mesh(new THREE.LatheGeometry(coatPts, 24), santaVelvetMat);
  santaCoat.position.set(0.14, 0, 0);
  squad.add(santaCoat);

  // Fluffy snow-white center coat fur strip
  const furStrip = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.56, 8, 12), furWhiteMat);
  furStrip.position.set(0.48, 0.82, 0);
  furStrip.scale.set(0.55, 1, 1.25);
  squad.add(furStrip);

  // Cozy seated crimson thighs + fluffy white boot cuffs peeking forward inside the sleigh!
  for (const side of [-1, 1]) {
    squad.add(createLimbMesh({ x: 0.24, y: 0.52, z: side * 0.16 }, { x: 0.64, y: 0.48, z: side * 0.17 }, 0.135, 0.115, santaVelvetMat, 12));
    const bootCuff = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.04, 8, 16), furWhiteMat);
    bootCuff.position.set(0.66, 0.47, side * 0.17);
    bootCuff.rotation.y = Math.PI * 0.5;
    squad.add(bootCuff);
    const boot = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), darkLeatherMat);
    boot.position.set(0.76, 0.46, side * 0.17);
    boot.scale.set(1.25, 0.88, 0.92);
    squad.add(boot);
  }

  // Clean fitted wide leather belt outside waist (r = 0.368 > coat waist 0.34 -> ZERO z-fighting!)
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.368, 0.372, 0.11, 24), darkLeatherMat);
  belt.position.set(0.14, 0.77, 0);
  squad.add(belt);

  // Sculpted 4-bar rounded golden square buckle (like reference Santa!)
  const buckleGrp = new THREE.Group();
  buckleGrp.position.set(0.515, 0.77, 0);
  const bTop = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 0.145), antiqueGoldMat);
  bTop.position.y = 0.056;
  const bBot = bTop.clone();
  bBot.position.y = -0.056;
  const bLeft = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.135, 0.024), antiqueGoldMat);
  bLeft.position.z = -0.062;
  const bRight = bLeft.clone();
  bRight.position.z = 0.062;
  buckleGrp.add(bTop, bBot, bLeft, bRight);
  squad.add(buckleGrp);

  // Thick plush snowy-white fur collar ruff
  const furCollar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.072, 10, 22), furWhiteMat);
  furCollar.position.set(0.15, 1.18, 0);
  furCollar.rotation.set(Math.PI * 0.5, 0, 0.08);
  squad.add(furCollar);

  // Friendly rounded Pixar Santa head with rosy cheeks, sparkling eyes & joyful smile!
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.195, 20, 18), skinMat);
  head.position.set(0.18, 1.38, 0);
  head.scale.set(1.02, 0.98, 1.0);
  squad.add(head);

  // Cute rounded plump rosy nose
  const santaNose = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), rosyCheekMat);
  santaNose.position.set(0.375, 1.37, 0);
  santaNose.scale.set(0.95, 0.85, 1.12);
  squad.add(santaNose);

  // Warm rosy cheeks, bright twinkling eyes with white catchlights & plush snowy eyebrows!
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), rosyCheekMat);
    cheek.position.set(0.325, 1.335, side * 0.105);
    cheek.scale.set(0.75, 0.68, 0.88);
    squad.add(cheek);

    const sEyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), eyeWhiteMat);
    sEyeWhite.position.set(0.34, 1.425, side * 0.068);
    squad.add(sEyeWhite);

    const sPupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), darkLeatherMat);
    sPupil.position.set(0.354, 1.425, side * 0.072);
    squad.add(sPupil);

    const sCatch = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), eyeWhiteMat);
    sCatch.position.set(0.368, 1.434, side * 0.078);
    squad.add(sCatch);

    // Friendly fluffy white arched eyebrows
    squad.add(
      createCurveTube(
        [
          { x: 0.345, y: 1.47, z: side * 0.032 },
          { x: 0.352, y: 1.486, z: side * 0.072 },
          { x: 0.332, y: 1.472, z: side * 0.11 },
        ],
        0.017,
        furWhiteMat,
        8,
        8
      )
    );

    // Cute soft ears peeking under hat brim
    const sEar = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), skinMat);
    sEar.position.set(0.16, 1.38, side * 0.19);
    sEar.scale.set(0.65, 1.0, 0.55);
    squad.add(sEar);
  }

  // Cheerful smiling mouth peeking beneath the sweeping mustache!
  const smileMouth = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), harnessMat);
  smileMouth.position.set(0.355, 1.29, 0);
  smileMouth.scale.set(0.65, 0.72, 1.15);
  squad.add(smileMouth);

  // Sweeping Pixar curled handlebar mustache (curving happily up at both tips!)
  for (const side of [-1, 1]) {
    squad.add(
      createCurveTube(
        [
          { x: 0.375, y: 1.32, z: side * 0.012 },
          { x: 0.382, y: 1.305, z: side * 0.085 },
          { x: 0.345, y: 1.318, z: side * 0.145 },
          { x: 0.315, y: 1.352, z: side * 0.168 },
        ],
        0.036,
        furWhiteMat,
        12,
        10
      )
    );
  }

  // Plush cloud-like multi-tuft snowy-white Santa beard (full, cuddly rounded Pixar volume!)
  const beardPuffs: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [
    { x: 0.31, y: 1.18, z: 0, sx: 0.155, sy: 0.175, sz: 0.175 },
    { x: 0.33, y: 1.03, z: 0, sx: 0.145, sy: 0.165, sz: 0.145 },
    { x: 0.31, y: 0.91, z: 0, sx: 0.115, sy: 0.135, sz: 0.11 },
    { x: 0.27, y: 1.22, z: 0.125, sx: 0.115, sy: 0.135, sz: 0.105 },
    { x: 0.27, y: 1.22, z: -0.125, sx: 0.115, sy: 0.135, sz: 0.105 },
    { x: 0.28, y: 1.08, z: 0.105, sx: 0.11, sy: 0.13, sz: 0.1 },
    { x: 0.28, y: 1.08, z: -0.105, sx: 0.11, sy: 0.13, sz: 0.1 },
  ];
  for (const puff of beardPuffs) {
    const bp = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), furWhiteMat);
    bp.position.set(puff.x, puff.y, puff.z);
    bp.scale.set(puff.sx, puff.sy, puff.sz);
    squad.add(bp);
  }

  // Cozy slouching velvet Santa hat with thick plush snowy fur brim & big round pom-pom
  const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.068, 12, 24), furWhiteMat);
  hatBrim.position.set(0.16, 1.54, 0);
  hatBrim.rotation.set(Math.PI * 0.5, 0, 0.18);
  squad.add(hatBrim);

  squad.add(
    createCurveTube(
      [
        { x: 0.16, y: 1.56, z: 0 },
        { x: 0.04, y: 1.84, z: 0 },
        { x: -0.18, y: 1.82, z: 0 },
        { x: -0.34, y: 1.7, z: 0 },
      ],
      0.112,
      santaVelvetMat,
      18,
      14
    )
  );
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), furWhiteMat);
  pom.position.set(-0.37, 1.67, 0);
  squad.add(pom);

  // Left arm holding the festive crimson reins
  squad.add(createLimbMesh({ x: 0.18, y: 1.1, z: -0.24 }, { x: 0.54, y: 1.0, z: -0.14 }, 0.095, 0.08, santaVelvetMat, 12));
  const leftCuff = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.032, 10, 16), furWhiteMat);
  leftCuff.position.set(0.51, 1.01, -0.15);
  leftCuff.rotation.y = Math.PI * 0.5;
  squad.add(leftCuff);
  const leftMitten = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), furWhiteMat);
  leftMitten.position.set(0.59, 1.0, -0.12);
  squad.add(leftMitten);

  // Right arm warmly raised waving!
  const wavingArm = new THREE.Group();
  wavingArm.position.set(0.18, 1.1, 0.25);
  wavingArm.add(createLimbMesh({ x: 0, y: 0, z: 0 }, { x: 0.18, y: 0.12, z: 0.11 }, 0.095, 0.08, santaVelvetMat, 12));
  wavingArm.add(createLimbMesh({ x: 0.18, y: 0.12, z: 0.11 }, { x: 0.28, y: 0.42, z: 0.09 }, 0.08, 0.07, santaVelvetMat, 12));
  const rightCuff = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.032, 10, 16), furWhiteMat);
  rightCuff.position.set(0.27, 0.38, 0.09);
  rightCuff.rotation.x = Math.PI * 0.5;
  wavingArm.add(rightCuff);
  const rightMitten = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), furWhiteMat);
  rightMitten.position.set(0.29, 0.48, 0.09);
  wavingArm.add(rightMitten);
  squad.add(wavingArm);

  // 5. Two Adorable Pixar-Style Leaping Reindeer + Festive Crimson Reins!
  const reindeerRigs: { frontLegs: THREE.Group; backLegs: THREE.Group; headPivot: THREE.Group }[] = [];
  const handLocal: Vec3 = { x: 0.59, y: 1.0, z: -0.12 };

  for (const rOff of reindeerOffsets) {
    const rig = buildSolidReindeer(
      rOff.isLeader,
      deerCoatMat,
      deerDarkCoatMat,
      deerBellyMat,
      darkLeatherMat,
      eyeWhiteMat,
      antlerMat,
      harnessMat,
      antiqueGoldMat,
      rudolphNoseMat
    );
    rig.group.position.set(rOff.x, rOff.y, rOff.z);
    squad.add(rig.group);
    reindeerRigs.push(rig);

    // Rich festive crimson leather rein draped gracefully from Santa's hand to reindeer collar!
    const collarPt: Vec3 = { x: rOff.x + 0.48, y: rOff.y + 0.64, z: rOff.z };
    const reinPts: Vec3[] = [];
    for (let k = 0; k <= 14; k++) {
      reinPts.push(catenaryPoint(handLocal, collarPt, k / 14, 0.42));
    }
    squad.add(createCurveTube(reinPts, 0.015, harnessMat, 18, 6));
  }

  const materials = collectMaterials(root);
  const baseSetOpacity = makeOpacityController(materials);
  const setOpacity = (opacity: number) => {
    baseSetOpacity(opacity);
    lanternLight.intensity = 2.0 * clamp(opacity, 0, 1);
  };

  return {
    group: root,
    materials,
    setOpacity,
    setPitch: (angle: number) => {
      squad.rotation.z = angle;
    },
    updateMotion: (time: number, reducedMotion: boolean) => {
      const amp = reducedMotion ? 0.1 : 1.0;
      wavingArm.rotation.z = Math.sin(time * 4.5) * 0.16 * amp;
      for (let i = 0; i < reindeerRigs.length; i++) {
        const rig = reindeerRigs[i]!;
        const phase = time * 6.4 + i * 1.35;
        // Joyful out-of-phase bounding gallop!
        rig.frontLegs.rotation.z = Math.sin(phase) * 0.36 * amp;
        rig.backLegs.rotation.z = -Math.sin(phase - 0.55) * 0.4 * amp;
        rig.headPivot.rotation.z = Math.sin(phase - 0.3) * 0.09 * amp;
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
export function createSolidOrbitSnowman(): SolidAnimatedHandle {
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
