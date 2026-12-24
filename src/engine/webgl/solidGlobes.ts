import * as THREE from 'three';
import { clamp, TAU, treeRadius, type Vec3 } from '../math';
import { GIFT_THEMES, type GiftId, type GiftTheme } from '../../types/experience';

export interface SolidGlobeHandle {
  group: THREE.Group;
  setOpacity: (opacity: number) => void;
  updateMotion: (time: number, reducedMotion: boolean) => void;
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

function createLimb(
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

/** Create a cute miniature closed 3D tulip bud with tiny stem & two V-leaves! */
function createMiniTulipGroup(
  scale: number,
  innerMat: THREE.Material,
  outerMat: THREE.Material,
  jadeMat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // Tiny slender curved stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 1.05, 10), jadeMat);
  stem.position.y = -0.52;
  g.add(stem);

  // Two cute miniature V-leaves flanking the tiny stem
  for (const side of [-1, 1]) {
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), jadeMat);
    lf.position.set(side * 0.24, -0.45, 0);
    lf.scale.set(1.65, 0.42, 0.55);
    lf.rotation.z = side * 0.72;
    g.add(lf);
  }

  // Plump closed mini tulip bud core + 3 overlapping mini cupped petals
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), innerMat);
  core.position.y = 0.28;
  core.scale.set(0.92, 1.32, 0.92);
  g.add(core);

  for (let i = 0; i < 3; i++) {
    const ang = (i * TAU) / 3 + 0.4;
    const pet = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 12), outerMat);
    pet.position.set(Math.cos(ang) * 0.1, 0.26, Math.sin(ang) * 0.1);
    pet.scale.set(0.84, 1.28, 0.76);
    pet.rotation.y = -ang;
    g.add(pet);
  }

  return g;
}

/** Shared Solid 3D Tiered Champagne-Gold Pedestal + Crisp Snowy Floor Mound */
function addSolidPedestalAndSnow(
  root: THREE.Group,
  yShift: number,
  snowTint: [number, number, number]
): void {
  const bronzeGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9a74e,
    emissive: 0x3b2606,
    emissiveIntensity: 0.42,
    roughness: 0.28,
    metalness: 0.78,
    clearcoat: 0.45,
  });
  const brightGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffe08a,
    emissive: 0x61420c,
    emissiveIntensity: 0.5,
    roughness: 0.2,
    metalness: 0.88,
  });

  const snowCol = new THREE.Color(
    (224 * 0.72 + snowTint[0] * 0.28) / 255,
    (240 * 0.72 + snowTint[1] * 0.28) / 255,
    (255 * 0.72 + snowTint[2] * 0.28) / 255
  );
  const snowMat = new THREE.MeshPhysicalMaterial({
    color: snowCol,
    emissive: snowCol.clone().multiplyScalar(0.18),
    roughness: 0.65,
    metalness: 0.04,
    clearcoat: 0.18,
  });

  // Sculpted Lathe Pedestal matching the exact 4 bands in `addGlobePedestalAndSnow` (slightly inset 0.97x)
  const pedPts = [
    new THREE.Vector2(0.01, -1.38 + yShift),
    new THREE.Vector2(3.1, -1.38 + yShift),
    new THREE.Vector2(3.02, -1.2 + yShift),
    new THREE.Vector2(2.82, -0.97 + yShift),
    new THREE.Vector2(2.74, -0.78 + yShift),
    new THREE.Vector2(2.62, -0.63 + yShift),
    new THREE.Vector2(2.68, -0.48 + yShift),
    new THREE.Vector2(2.74, -0.35 + yShift),
    new THREE.Vector2(0.01, -0.35 + yShift),
  ];
  const pedGeo = new THREE.LatheGeometry(pedPts, 48);
  root.add(new THREE.Mesh(pedGeo, bronzeGoldMat));

  // Glossy champagne-gold decorative rings on pedestal ledges
  for (const [ry, rr] of [
    [-1.36 + yShift, 3.1],
    [-0.97 + yShift, 2.83],
    [-0.63 + yShift, 2.64],
    [-0.35 + yShift, 2.77],
  ] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.036, 10, 48), brightGoldMat);
    ring.position.y = ry;
    ring.rotation.x = Math.PI * 0.5;
    root.add(ring);
  }

  // Smooth snowy mound disc inside dome (y = -0.34 -> -0.20 + yShift)
  const moundPts = [
    new THREE.Vector2(0.01, -0.34 + yShift),
    new THREE.Vector2(2.8, -0.34 + yShift),
    new THREE.Vector2(2.82, -0.22 + yShift),
    new THREE.Vector2(2.35, -0.19 + yShift),
    new THREE.Vector2(1.4, -0.18 + yShift),
    new THREE.Vector2(0.01, -0.19 + yShift),
  ];
  const moundGeo = new THREE.LatheGeometry(moundPts, 44);
  root.add(new THREE.Mesh(moundGeo, snowMat));
}

/** Shared Solid 3D 5-Tier Mini Christmas Tree (used by Snowman, Winter Cabin, and Ferris Wheel globes) */
function addSolidMiniTree(
  root: THREE.Group,
  treeX: number,
  treeZ: number,
  yShift: number,
  miniTreeH: number,
  rScale: number,
  baubleCount: number,
  snowDusted = false
): void {
  const g = new THREE.Group();
  g.position.set(treeX, yShift, treeZ);
  root.add(g);

  const pineMat = new THREE.MeshPhysicalMaterial({
    color: snowDusted ? 0x167d46 : 0x0f7238,
    emissive: 0x052814,
    emissiveIntensity: 0.48,
    roughness: 0.58,
    metalness: 0.06,
    clearcoat: 0.16,
  });

  const lathePts: THREE.Vector2[] = [new THREE.Vector2(0.01, -0.14)];
  const steps = 42;
  for (let i = 0; i <= steps; i++) {
    const h = i / steps;
    const r = Math.max(0.012, treeRadius(h) * rScale * 0.92);
    lathePts.push(new THREE.Vector2(r, -0.14 + h * miniTreeH));
  }
  const treeGeo = new THREE.LatheGeometry(lathePts, 28);
  g.add(new THREE.Mesh(treeGeo, pineMat));

  // Mini crimson satin spiral ribbon
  const ribMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6243e,
    emissive: 0x3b050d,
    emissiveIntensity: 0.4,
    roughness: 0.28,
    clearcoat: 0.5,
  });
  const ribPts: Vec3[] = [];
  for (let i = 0; i <= 52; i++) {
    const u = i / 52;
    const h = 0.94 - u * 0.87;
    const ang = u * TAU * 4.2;
    const rad = treeRadius(h) * rScale + 0.025;
    ribPts.push({ x: rad * Math.cos(ang), y: -0.14 + h * miniTreeH, z: rad * Math.sin(ang) });
  }
  g.add(createCurveTube(ribPts, 0.028 * (rScale / 0.85), ribMat, 60, 6));

  // Glossy mini baubles
  const cols = [0xffc436, 0xf22e48, 0x38a6ff, 0xff7ab8];
  const baubleMats = cols.map(
    (c) =>
      new THREE.MeshPhysicalMaterial({
        color: c,
        emissive: new THREE.Color(c).multiplyScalar(0.25),
        roughness: 0.18,
        metalness: 0.48,
        clearcoat: 0.8,
      })
  );
  const bGeo = new THREE.SphereGeometry(0.105 * (rScale / 0.98), 12, 10);
  for (let bi = 0; bi < baubleCount; bi++) {
    const h = 0.14 + (bi / Math.max(1, baubleCount - 1)) * 0.72;
    const ang = bi * 2.3 + 0.5;
    const rad = treeRadius(h) * rScale * 1.03;
    const ball = new THREE.Mesh(bGeo, baubleMats[bi % baubleMats.length]!);
    ball.position.set(rad * Math.cos(ang), -0.14 + h * miniTreeH, rad * Math.sin(ang));
    g.add(ball);
  }

  // Single crisp bevelled 3D 5-point golden star perched on tip
  const sOut = 0.25 * (rScale / 0.98);
  const sIn = 0.115 * (rScale / 0.98);
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI * 0.5;
    const rr = i % 2 === 0 ? sOut : sIn;
    if (i === 0) starShape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else starShape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  starGeo.translate(0, 0, -0.03);
  const starMat = new THREE.MeshPhysicalMaterial({
    color: 0xffdc68,
    emissive: 0xffa822,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.8,
  });
  const star = new THREE.Mesh(starGeo, starMat);
  star.position.set(0, -0.14 + miniTreeH + 0.15 * (miniTreeH / 2.95), 0);
  g.add(star);
}

/** Shared Solid 3D Vintage Glowing Iron Streetlamp */
function addSolidStreetlamp(
  root: THREE.Group,
  lampX: number,
  lampZ: number,
  yShift: number,
  postH: number
): void {
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3b4866,
    emissive: 0x101626,
    emissiveIntensity: 0.35,
    roughness: 0.42,
    metalness: 0.72,
  });
  const glassGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe49c,
    emissive: 0xffbb38,
    emissiveIntensity: 1.85,
    roughness: 0.15,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xf0f7ff,
    emissive: 0x344664,
    emissiveIntensity: 0.25,
    roughness: 0.65,
  });

  root.add(
    createLimb(
      { x: lampX, y: -0.2 + yShift, z: lampZ },
      { x: lampX, y: postH + yShift, z: lampZ },
      0.088,
      0.044,
      ironMat,
      12
    )
  );
  root.add(
    createLimb(
      { x: lampX - 0.19, y: postH - 0.22 + yShift, z: lampZ },
      { x: lampX + 0.19, y: postH - 0.22 + yShift, z: lampZ },
      0.025,
      0.025,
      ironMat,
      8
    )
  );

  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), glassGlowMat);
  globe.position.set(lampX, postH + 0.22 + yShift, lampZ);
  globe.scale.set(0.95, 1.12, 0.95);
  root.add(globe);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.2, 16), ironMat);
  roof.position.set(lampX, postH + 0.48 + yShift, lampZ);
  root.add(roof);

  const snowCap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 16), snowCapMat);
  snowCap.position.set(lampX, postH + 0.53 + yShift, lampZ);
  root.add(snowCap);
}

/** Build a tightly closed, plump cupped 3D tulip petal matching the reference closed-bud tulip! */
function createTulipPetalGeometry(pt: {
  angle: number;
  inner: boolean;
  height: number;
  maxR: number;
  halfAng: number;
  topCut: number;
  tiltOut: number;
}): THREE.BufferGeometry {
  const segU = 20;
  const segV = 26;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    // Closed egg-dome vertical profile: plump rounded base, closing smoothly inward at top!
    const theta = Math.pow(v, 0.9) * Math.PI * pt.topCut;
    const py = ((1 - Math.cos(theta)) * 0.5) * pt.height;
    const baseRad = Math.pow(Math.sin(theta), 0.78) * pt.maxR;
    // Wide overlapping spoon-shaped petal width tapering softly to a neat tulip tip at crown
    const widthFrac = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.62);

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1;
      const localAng = pt.angle + u * pt.halfAng * widthFrac;
      // Gentle outward belly & tucked-in edges so overlapping seams look crisp and plump!
      const spoonBulge = (1 - u * u) * (pt.inner ? 0.04 : 0.082) * Math.sin(v * Math.PI);
      const rad = ((pt.inner ? 0.02 : 0.05) + baseRad + spoonBulge + Math.pow(v, 3) * pt.tiltOut) * 0.965;
      // Slight rounded crest arch
      const archY = py - u * u * 0.055 * Math.sin(v * Math.PI);
      positions.push(Math.cos(localAng) * rad, archY, Math.sin(localAng) * rad);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Build a smooth, plump, clean V-sweeping boat-shaped tulip leaf matching the reference photo! */
function createTulipLeafGeometry(lf: {
  side: number;
  yaw: number;
  maxH: number;
  spread: number;
  width: number;
}): THREE.BufferGeometry {
  const segU = 12;
  const segV = 22;
  const positions: number[] = [];
  const indices: number[] = [];
  const cosY = Math.cos(lf.yaw);
  const sinY = Math.sin(lf.yaw);

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    // Plump canoe/lanceolate leaf blade: narrow at stem base, lush in middle, smoothly pointed tip
    const halfW = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.78) * lf.width * 0.95;
    // Clean ~44 deg outward diagonal curve with subtle graceful upward arch
    const spineR = (0.04 + v * lf.spread) * 0.96;
    const ly = -0.2 + Math.sin(v * Math.PI * 0.56) * lf.maxH;
    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * 2 - 1;
      // Smooth concave canoe channel along the leaf blade
      const trough = (1 - u * u) * 0.085 * Math.sin(v * Math.PI);
      const localX = lf.side * spineR - lf.side * trough * 0.55;
      const localY = ly - trough * 0.65;
      const localZ = u * halfW;
      const rx = localX * cosY + localZ * sinY;
      const rz = -localX * sinY + localZ * cosY;
      positions.push(rx, localY, rz);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * SOLID 3D GLOBE 1 (crimson): Tightly Closed Plump 3D Crystal Pink-Rose Tulip Bud + Clean V-Leaves + 3 Floating Mini Tulips!
 */
function createSolidTulipGlobe(theme: GiftTheme, yShift: number): SolidGlobeHandle {
  const root = new THREE.Group();
  addSolidPedestalAndSnow(root, yShift, theme.snowTint);

  const jadeMat = new THREE.MeshPhysicalMaterial({
    color: 0x3ec456,
    emissive: 0x0d3816,
    emissiveIntensity: 0.42,
    roughness: 0.3,
    metalness: 0.06,
    clearcoat: 0.68,
    side: THREE.DoubleSide,
  });

  // 1. Clean slender gently leaning Emerald Stem (yLocal = -0.22 -> 1.72)
  const stemCurveX = (u: number) => Math.sin(u * 1.45) * 0.055;
  const stemCurveZ = (u: number) => Math.sin(u * 1.2) * 0.025;
  const stemPts: Vec3[] = [];
  for (let i = 0; i <= 18; i++) {
    const u = i / 18;
    stemPts.push({ x: stemCurveX(u), y: -0.22 + u * 1.94 + yShift, z: stemCurveZ(u) });
  }
  root.add(createCurveTube(stemPts, 0.068, jadeMat, 26, 14));

  // 2. Two Plump Smooth V-Sweeping Tulip Leaves (matching the reference photo!)
  for (const lf of [
    { side: -1, yaw: 0.16, maxH: 1.56, spread: 1.32, width: 0.34 },
    { side: 1, yaw: -0.2, maxH: 1.44, spread: 1.26, width: 0.33 },
  ]) {
    const leaf = new THREE.Mesh(createTulipLeafGeometry(lf), jadeMat);
    leaf.position.y = yShift;
    root.add(leaf);
  }

  // 3. Tightly Closed Plump Tulip Bud (Closed Inner Egg Core + 3 Tightly Hugging Inner Petals + 3 Overlapping Outer Spoon Petals!)
  const cupBaseX = stemCurveX(1);
  const cupBaseZ = stemCurveZ(1);
  const cupBaseY = 1.64 + yShift;

  const innerPetalMat = new THREE.MeshPhysicalMaterial({
    color: 0xf462ae,
    emissive: 0x5c0e3a,
    emissiveIntensity: 0.56,
    roughness: 0.24,
    metalness: 0.1,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
    side: THREE.DoubleSide,
  });
  const outerPetalMat = new THREE.MeshPhysicalMaterial({
    color: 0xe23c8e,
    emissive: 0x4c092c,
    emissiveIntensity: 0.5,
    roughness: 0.26,
    metalness: 0.12,
    clearcoat: 0.82,
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide,
  });

  // Plump closed inner tulip bud core so the crown is 100% smoothly sealed like the reference photo!
  const budCore = new THREE.Mesh(new THREE.SphereGeometry(0.56, 26, 22), innerPetalMat);
  budCore.position.set(cupBaseX, cupBaseY + 0.78, cupBaseZ);
  budCore.scale.set(0.96, 1.32, 0.96);
  root.add(budCore);

  // 3 inner tightly closed hugging petals + 3 outer overlapping cupped petals curving snugly inward at top!
  const petalConfigs = [
    { angle: 0.35, inner: true, height: 1.56, maxR: 0.58, halfAng: 0.94, topCut: 0.96, tiltOut: 0.0 },
    { angle: 0.35 + TAU / 3, inner: true, height: 1.56, maxR: 0.58, halfAng: 0.94, topCut: 0.96, tiltOut: 0.0 },
    { angle: 0.35 + (2 * TAU) / 3, inner: true, height: 1.56, maxR: 0.58, halfAng: 0.94, topCut: 0.96, tiltOut: 0.0 },
    // 3 outer spoon-shaped petals wrapping tightly around the bud with adorable slightly-pointed inward-curving tips!
    { angle: 0.35 + Math.PI / 3, inner: false, height: 1.62, maxR: 0.67, halfAng: 0.96, topCut: 0.91, tiltOut: 0.02 },
    { angle: 0.35 + Math.PI, inner: false, height: 1.62, maxR: 0.67, halfAng: 0.96, topCut: 0.91, tiltOut: 0.02 },
    { angle: 0.35 + (5 * Math.PI) / 3, inner: false, height: 1.62, maxR: 0.67, halfAng: 0.96, topCut: 0.91, tiltOut: 0.02 },
  ];
  for (const pt of petalConfigs) {
    const mesh = new THREE.Mesh(
      createTulipPetalGeometry(pt),
      pt.inner ? innerPetalMat : outerPetalMat
    );
    mesh.position.set(cupBaseX, cupBaseY, cupBaseZ);
    root.add(mesh);
  }

  // 4. Three Adorable Floating Mini Crystal Tulip Buds framing the hero tulip!
  const miniTulips: { group: THREE.Group; baseY: number; baseRotZ: number; phase: number }[] = [];
  for (const [idx, mt] of [
    { cx: -1.24, cy: 2.48, cz: 0.28, scale: 0.44, yaw: 0.35, tiltZ: 0.22 },
    { cx: 1.24, cy: 2.28, cz: -0.22, scale: 0.41, yaw: -0.45, tiltZ: -0.24 },
    { cx: 0.84, cy: 3.16, cz: 0.34, scale: 0.35, yaw: 0.2, tiltZ: -0.14 },
  ].entries()) {
    const grp = createMiniTulipGroup(mt.scale, innerPetalMat, outerPetalMat, jadeMat);
    grp.position.set(mt.cx, mt.cy + yShift, mt.cz);
    grp.rotation.set(0.08, mt.yaw, mt.tiltZ);
    root.add(grp);
    miniTulips.push({ group: grp, baseY: mt.cy + yShift, baseRotZ: mt.tiltZ, phase: idx * 2.1 });
  }

  const materials = collectMaterials(root);
  return {
    group: root,
    setOpacity: makeOpacityController(materials),
    updateMotion: (time, reducedMotion) => {
      if (reducedMotion) return;
      for (const t of miniTulips) {
        t.group.position.y = t.baseY + Math.sin(time * 2.1 + t.phase) * 0.055;
        t.group.rotation.z = t.baseRotZ + Math.sin(time * 1.45 + t.phase) * 0.06;
      }
    },
    dispose: () => disposeObjectTree(root),
  };
}

/**
 * SOLID 3D GLOBE 2 (sapphire): Cheerful Winter Snowman Friends + Glowing Lantern + Streetlamp + Mini Pine!
 */
function createSolidSnowmanGlobe(theme: GiftTheme, yShift: number): SolidGlobeHandle {
  const root = new THREE.Group();
  addSolidPedestalAndSnow(root, yShift, theme.snowTint);

  const boySnowMat = new THREE.MeshPhysicalMaterial({
    color: 0xecf6ff,
    emissive: 0x2c4268,
    emissiveIntensity: 0.3,
    roughness: 0.52,
    clearcoat: 0.2,
  });
  const girlSnowMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff2f7,
    emissive: 0x422a40,
    emissiveIntensity: 0.28,
    roughness: 0.52,
    clearcoat: 0.2,
  });
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x1c2030, roughness: 0.35, metalness: 0.2 });
  const carrotMat = new THREE.MeshStandardMaterial({
    color: 0xff6e18,
    emissive: 0x521d04,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x7c4e2a, roughness: 0.85 });
  const royalBlueMat = new THREE.MeshPhysicalMaterial({
    color: 0x2884f5,
    emissive: 0x0b2c66,
    emissiveIntensity: 0.5,
    roughness: 0.38,
    clearcoat: 0.35,
  });
  const charcoalHatMat = new THREE.MeshStandardMaterial({ color: 0x2a3248, roughness: 0.48, metalness: 0.15 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd268,
    emissive: 0x61420c,
    emissiveIntensity: 0.55,
    roughness: 0.24,
    metalness: 0.8,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe494,
    emissive: 0xffb832,
    emissiveIntensity: 1.95,
    roughness: 0.15,
  });
  const rosePinkMat = new THREE.MeshPhysicalMaterial({
    color: 0xff5a9c,
    emissive: 0x5c1134,
    emissiveIntensity: 0.48,
    roughness: 0.36,
    clearcoat: 0.35,
  });
  const dressRedPinkMat = new THREE.MeshPhysicalMaterial({
    color: 0xe63670,
    emissive: 0x4a0b22,
    emissiveIntensity: 0.48,
    roughness: 0.42,
    clearcoat: 0.28,
    side: THREE.DoubleSide,
  });
  const blushMat = new THREE.MeshStandardMaterial({ color: 0xff82ae, emissive: 0x591830, emissiveIntensity: 0.35, roughness: 0.6 });
  const furWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfff8ff, emissive: 0x3b3648, emissiveIntensity: 0.32, roughness: 0.68 });

  // === 1. BOY SNOWMAN (Left, bx = -0.64, bz = 0.16) ===
  const boy = new THREE.Group();
  boy.position.set(-0.64, yShift, 0.16);
  root.add(boy);

  const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.62, 22, 18), boySnowMat);
  b1.position.y = 0.34;
  b1.scale.set(1, 0.89, 0.97);
  boy.add(b1);

  const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.47, 20, 16), boySnowMat);
  b2.position.y = 1.2;
  b2.scale.set(1, 0.94, 0.98);
  boy.add(b2);

  const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 18, 16), boySnowMat);
  b3.position.y = 1.9;
  boy.add(b3);

  // Boy face & buttons
  for (const es of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), coalMat);
    eye.position.set(es * 0.12, 1.99, 0.31);
    boy.add(eye);
  }
  boy.add(createLimb({ x: 0, y: 1.91, z: 0.32 }, { x: 0.04, y: 1.89, z: 0.64 }, 0.052, 0.012, carrotMat, 10));
  for (const by of [1.38, 1.16, 0.94]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), coalMat);
    btn.position.set(0, by, 0.45);
    boy.add(btn);
  }

  // Boy scarf + tail
  const bScarf = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.095, 12, 26), royalBlueMat);
  bScarf.position.y = 1.6;
  bScarf.rotation.x = Math.PI * 0.5;
  boy.add(bScarf);
  boy.add(createLimb({ x: -0.2, y: 1.54, z: 0.34 }, { x: -0.32, y: 1.0, z: 0.4 }, 0.075, 0.09, royalBlueMat, 8));

  // Boy Top Hat (tilted 0.11 rad)
  const boyHat = new THREE.Group();
  boyHat.position.set(0, 2.22, 0);
  boyHat.rotation.z = 0.11;
  boyHat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.045, 24), charcoalHatMat));
  const bCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.48, 22), charcoalHatMat);
  bCrown.position.y = 0.25;
  boyHat.add(bCrown);
  const bBand = new THREE.Mesh(new THREE.CylinderGeometry(0.268, 0.262, 0.11, 22), royalBlueMat);
  bBand.position.y = 0.08;
  boyHat.add(bBand);
  boy.add(boyHat);

  // Boy arms + mittens + hanging golden lantern
  boy.add(createLimb({ x: -0.44, y: 1.32, z: 0.04 }, { x: -0.84, y: 1.48, z: 0.22 }, 0.036, 0.025, twigMat, 8));
  const bLeftMit = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), royalBlueMat);
  bLeftMit.position.set(-0.86, 1.49, 0.23);
  boy.add(bLeftMit);
  boy.add(createLimb({ x: -0.86, y: 1.47, z: 0.23 }, { x: -0.86, y: 1.32, z: 0.23 }, 0.014, 0.014, goldMat, 6));
  const lan = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), lanternGlowMat);
  lan.position.set(-0.86, 1.18, 0.23);
  lan.scale.set(0.95, 1.25, 0.95);
  boy.add(lan);

  // Boy right arm clasping Girl's hand
  boy.add(createLimb({ x: 0.44, y: 1.3, z: 0.08 }, { x: 0.56, y: 1.24, z: 0.12 }, 0.036, 0.026, twigMat, 8));
  const bRightMit = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), royalBlueMat);
  bRightMit.position.set(0.58, 1.23, 0.12);
  boy.add(bRightMit);

  // === 2. GIRL SNOWMAN (Right, gx = 0.56, gz = 0.18) ===
  const girl = new THREE.Group();
  girl.position.set(0.56, yShift, 0.18);
  root.add(girl);

  const g1 = new THREE.Mesh(new THREE.SphereGeometry(0.56, 20, 16), girlSnowMat);
  g1.position.y = 0.3;
  g1.scale.set(1, 0.9, 0.98);
  girl.add(g1);

  // Flared festive velvet skirt + fluffy white fur hem
  const skirtPts = [
    new THREE.Vector2(0.7, 0.2),
    new THREE.Vector2(0.58, 0.52),
    new THREE.Vector2(0.44, 0.88),
  ];
  girl.add(new THREE.Mesh(new THREE.LatheGeometry(skirtPts, 28), dressRedPinkMat));
  const furHem = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.055, 10, 28), furWhiteMat);
  furHem.position.y = 0.21;
  furHem.rotation.x = Math.PI * 0.5;
  girl.add(furHem);

  const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 16), girlSnowMat);
  g2.position.y = 1.14;
  girl.add(g2);

  const g3 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), girlSnowMat);
  g3.position.y = 1.8;
  girl.add(g3);

  // Girl sweet face: coal eyes + blush cheeks + carrot nose + pearl buttons
  for (const es of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), coalMat);
    eye.position.set(es * 0.115, 1.89, 0.29);
    girl.add(eye);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), blushMat);
    cheek.position.set(es * 0.185, 1.79, 0.26);
    cheek.scale.set(1.15, 0.72, 0.5);
    girl.add(cheek);
  }
  girl.add(createLimb({ x: 0, y: 1.82, z: 0.3 }, { x: -0.03, y: 1.81, z: 0.57 }, 0.044, 0.011, carrotMat, 10));
  for (const gyBtn of [1.26, 1.04]) {
    const pb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), goldMat);
    pb.position.set(0, gyBtn, 0.41);
    girl.add(pb);
  }

  // Girl rosy-pink scarf + tail
  const gScarf = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.088, 12, 24), rosePinkMat);
  gScarf.position.y = 1.52;
  gScarf.rotation.x = Math.PI * 0.5;
  girl.add(gScarf);
  girl.add(createLimb({ x: 0.18, y: 1.46, z: 0.32 }, { x: 0.3, y: 0.98, z: 0.38 }, 0.068, 0.08, rosePinkMat, 8));

  // Girl Beanie Hat + fluffy white fur cuff + pom-pom + golden side bow
  const girlHat = new THREE.Group();
  girlHat.position.set(0, 2.04, 0);
  girlHat.rotation.z = -0.14;
  const gCuff = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.068, 10, 24), furWhiteMat);
  gCuff.position.y = 0.05;
  gCuff.rotation.x = Math.PI * 0.5;
  girlHat.add(gCuff);
  const gDome = new THREE.Mesh(new THREE.SphereGeometry(0.31, 18, 14, 0, TAU, 0, Math.PI * 0.55), rosePinkMat);
  gDome.position.y = 0.08;
  gDome.scale.set(1, 1.15, 1);
  girlHat.add(gDome);
  const gPom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), furWhiteMat);
  gPom.position.y = 0.49;
  girlHat.add(gPom);
  for (const lp of [-1, 1]) {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.022, 8, 14), goldMat);
    bow.position.set(0.27 + lp * 0.055, 0.08, 0.21);
    bow.rotation.z = -lp * 0.3;
    girlHat.add(bow);
  }
  girl.add(girlHat);

  // Girl arms + rosy-pink mittens (left hand clasped to Boy!)
  girl.add(createLimb({ x: -0.4, y: 1.24, z: 0.06 }, { x: -0.54, y: 1.22, z: 0.1 }, 0.032, 0.024, twigMat, 8));
  const gLeftMit = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), rosePinkMat);
  gLeftMit.position.set(-0.56, 1.22, 0.1);
  girl.add(gLeftMit);

  girl.add(createLimb({ x: 0.4, y: 1.24, z: 0.05 }, { x: 0.78, y: 1.56, z: 0.14 }, 0.032, 0.024, twigMat, 8));
  const gRightMit = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), rosePinkMat);
  gRightMit.position.set(0.8, 1.58, 0.15);
  girl.add(gRightMit);

  // === 3. VINTAGE STREETLAMP & SNOW-DUSTED MINI PINE (peaceful winter night, no hearts!) ===
  addSolidStreetlamp(root, -1.84, -0.3, yShift, 2.18);
  addSolidMiniTree(root, 1.76, -0.34, yShift, 2.26, 0.68, 8, true);

  const materials = collectMaterials(root);
  return {
    group: root,
    setOpacity: makeOpacityController(materials),
    updateMotion: (time, reducedMotion) => {
      if (reducedMotion) return;
      // Gentle cozy lantern shimmer in the boy snowman's hand
      lanternGlowMat.emissiveIntensity = 1.85 + Math.sin(time * 3.0) * 0.22;
    },
    dispose: () => disposeObjectTree(root),
  };
}

/**
 * SOLID 3D GLOBE 3 (amethyst): Cozy Snow-Roofed Winter Wooden Cabin + Honey-Gold Windows + Chimney + Mini Snowman + Streetlamp + 2 Pines!
 */
function createSolidWinterCabinGlobe(theme: GiftTheme, yShift: number): SolidGlobeHandle {
  const root = new THREE.Group();
  addSolidPedestalAndSnow(root, yShift, theme.snowTint);

  const cx = -0.28;
  const cz = -0.18;
  const baseFloor = -0.2;
  const halfW = 0.94;
  const wallH = 1.24;
  const halfD = 0.74;
  const roofPeakH = 1.06;

  const cabin = new THREE.Group();
  cabin.position.set(cx, yShift, cz);
  root.add(cabin);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x8f5630,
    emissive: 0x261206,
    emissiveIntensity: 0.42,
    roughness: 0.76,
    metalness: 0.05,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x5c331a,
    emissive: 0x1a0b04,
    emissiveIntensity: 0.35,
    roughness: 0.82,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe48c,
    emissive: 0xffb62e,
    emissiveIntensity: 1.85,
    roughness: 0.14,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xecd8be,
    roughness: 0.55,
  });
  const snowRoofMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef1ff,
    emissive: 0x3b3662,
    emissiveIntensity: 0.34,
    roughness: 0.58,
    clearcoat: 0.22,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xa64d42,
    emissive: 0x2d0e0b,
    emissiveIntensity: 0.38,
    roughness: 0.78,
  });
  const wreathMat = new THREE.MeshStandardMaterial({ color: 0x1f9c4b, emissive: 0x073317, emissiveIntensity: 0.4, roughness: 0.55 });
  const redBowMat = new THREE.MeshStandardMaterial({ color: 0xee2440, emissive: 0x450610, emissiveIntensity: 0.5, roughness: 0.35 });

  // 1. Main Wooden Cabin Body (slightly inset 0.96x)
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(halfW * 1.94, wallH, halfD * 1.94),
    woodMat
  );
  body.position.y = baseFloor + wallH * 0.5;
  cabin.add(body);

  // Corner timber posts for authentic log-cabin silhouette
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, wallH + 0.04, 10), darkWoodMat);
      post.position.set(sx * halfW * 0.96, baseFloor + wallH * 0.5, sz * halfD * 0.96);
      cabin.add(post);
    }
  }

  // Triangular Wooden Gable Roof Block
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-halfW * 0.97, 0);
  gableShape.lineTo(halfW * 0.97, 0);
  gableShape.lineTo(0, roofPeakH);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: halfD * 1.94, bevelEnabled: false });
  gableGeo.translate(0, baseFloor + wallH, -halfD * 0.97);
  cabin.add(new THREE.Mesh(gableGeo, woodMat));

  // Front Wooden Door + Christmas Wreath + Red Bow
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.88, 0.06), darkWoodMat);
  door.position.set(0, baseFloor + 0.44, halfD * 0.97);
  cabin.add(door);

  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.034, 8, 18), wreathMat);
  wreath.position.set(0, baseFloor + 0.62, halfD * 1.01);
  cabin.add(wreath);
  const wBow = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), redBowMat);
  wBow.position.set(0, baseFloor + 0.48, halfD * 1.02);
  cabin.add(wBow);

  // Helper: Add glowing mullioned window with cross frame
  const addWindow = (wx: number, wy: number, wz: number, rotY: number, w: number, h: number) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), windowGlowMat));
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.036, 0.055), frameMat)).position.y = h * 0.5;
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.036, 0.055), frameMat)).position.y = -h * 0.5;
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(0.032, h, 0.055), frameMat));
    wg.add(new THREE.Mesh(new THREE.BoxGeometry(w, 0.032, 0.055), frameMat));
    cabin.add(wg);
  };
  const winY = baseFloor + wallH * 0.54;
  addWindow(-0.56, winY, halfD * 0.98, 0, 0.34, 0.44);
  addWindow(0.56, winY, halfD * 0.98, 0, 0.34, 0.44);
  addWindow(0, winY, -halfD * 0.98, Math.PI, 0.48, 0.44);
  addWindow(halfW * 0.98, winY, 0, Math.PI * 0.5, 0.42, 0.42);
  addWindow(-halfW * 0.98, winY, 0, -Math.PI * 0.5, 0.42, 0.42);

  // Circular Glowing Attic Windows on front & back gables
  for (const sz of [1, -1]) {
    const attic = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 18), windowGlowMat);
    attic.position.set(0, baseFloor + wallH + 0.42, sz * halfD * 0.98);
    attic.rotation.x = Math.PI * 0.5;
    cabin.add(attic);
    const aRim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 8, 20), frameMat);
    aRim.position.set(0, baseFloor + wallH + 0.42, sz * halfD * 1.0);
    cabin.add(aRim);
  }

  // 2. Thick Puffy Snow-Covered Pitched Roof Slopes
  const eaveW = halfW + 0.25;
  const eaveD = halfD + 0.21;
  const roofBaseY = baseFloor + wallH - 0.12;
  const roofRidgeY = baseFloor + wallH + roofPeakH + 0.09;
  const slopeLen = Math.hypot(eaveW, roofRidgeY - roofBaseY);
  const slopeAng = Math.atan2(roofRidgeY - roofBaseY, eaveW);

  for (const side of [-1, 1]) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.07, eaveD * 2), darkWoodMat);
    board.position.set(side * eaveW * 0.5, (roofRidgeY + roofBaseY) * 0.5 - 0.02, 0);
    board.rotation.z = -side * slopeAng;
    cabin.add(board);

    const snowSlab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen + 0.04, 0.11, eaveD * 2.02), snowRoofMat);
    snowSlab.position.set(side * eaveW * 0.5, (roofRidgeY + roofBaseY) * 0.5 + 0.055, 0);
    snowSlab.rotation.z = -side * slopeAng;
    cabin.add(snowSlab);
  }
  // Rounded snowy ridge cap along top peak
  const ridgeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, eaveD * 2.02, 12), snowRoofMat);
  ridgeCap.position.set(0, roofRidgeY + 0.05, 0);
  ridgeCap.rotation.x = Math.PI * 0.5;
  cabin.add(ridgeCap);

  // 3. Stone-Brick Chimney + Snow Cap
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.92, 0.34), brickMat);
  chim.position.set(0.48, baseFloor + wallH + 0.9, -0.22);
  cabin.add(chim);
  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.1, 0.4), snowRoofMat);
  chimCap.position.set(0.48, baseFloor + wallH + 1.38, -0.22);
  cabin.add(chimCap);

  // 4. Mini Red-Hat Snowman standing in front of cabin (x = 0.96, z = 0.72)
  const sm = new THREE.Group();
  sm.position.set(0.96, yShift, 0.72);
  root.add(sm);
  const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), snowRoofMat);
  s1.position.y = 0.16;
  sm.add(s1);
  const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), snowRoofMat);
  s2.position.y = 0.64;
  sm.add(s2);
  const s3 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), snowRoofMat);
  s3.position.y = 1.02;
  sm.add(s3);
  const smScarf = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.048, 8, 18), redBowMat);
  smScarf.position.y = 0.86;
  smScarf.rotation.x = Math.PI * 0.5;
  sm.add(smScarf);
  const smHat = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.36, 14), redBowMat);
  smHat.position.set(0.04, 1.32, 0);
  smHat.rotation.z = -0.18;
  sm.add(smHat);
  const smPom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), snowRoofMat);
  smPom.position.set(0.1, 1.5, 0);
  sm.add(smPom);

  // 5. Vintage Glowing Streetlamp + Two Snow-Dusted Mini Pines
  addSolidStreetlamp(root, -1.68, 0.44, yShift, 1.98);
  addSolidMiniTree(root, 1.56, -0.22, yShift, 2.2, 0.66, 6, true);
  addSolidMiniTree(root, -1.66, -0.68, yShift, 1.9, 0.56, 4, true);

  const materials = collectMaterials(root);
  return {
    group: root,
    setOpacity: makeOpacityController(materials),
    updateMotion: () => undefined,
    dispose: () => disposeObjectTree(root),
  };
}

/**
 * SOLID 3D GLOBE 4 (emerald): GPU-Synced Spinning Starlit Ferris Wheel + 12 Upright Glowing Cabins + Mini Tree!
 */
function createSolidFerrisWheelGlobe(theme: GiftTheme, yShift: number): SolidGlobeHandle {
  const root = new THREE.Group();
  addSolidPedestalAndSnow(root, yShift, theme.snowTint);

  // MUST match HERO_VERTEX_SHADER roleId 8.0 & 9.0 constants!
  const hubX = -0.35;
  const hubY = 0.68;
  const wheelR = 1.62;
  const floorY = -0.21 + yShift;

  const goldSteelMat = new THREE.MeshStandardMaterial({
    color: 0xf7cf74,
    emissive: 0x54390b,
    emissiveIntensity: 0.45,
    roughness: 0.24,
    metalness: 0.82,
  });
  const turquoiseMat = new THREE.MeshPhysicalMaterial({
    color: 0x42ebd0,
    emissive: 0x0d5c50,
    emissiveIntensity: 0.65,
    roughness: 0.24,
    metalness: 0.45,
    clearcoat: 0.6,
  });
  const hubGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe496,
    emissive: 0xffba38,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    metalness: 0.65,
  });

  // 1. Stationary A-Frame Support Towers + Center Axle
  for (const zSide of [-0.36, 0.36]) {
    root.add(
      createLimb(
        { x: hubX - 1.02, y: floorY, z: zSide * 1.18 },
        { x: hubX, y: hubY, z: zSide },
        0.058,
        0.044,
        goldSteelMat,
        10
      )
    );
    root.add(
      createLimb(
        { x: hubX + 1.02, y: floorY, z: zSide * 1.18 },
        { x: hubX, y: hubY, z: zSide },
        0.058,
        0.044,
        goldSteelMat,
        10
      )
    );
    root.add(
      createLimb(
        { x: hubX - 0.68, y: floorY + 0.72, z: zSide * 1.1 },
        { x: hubX + 0.68, y: floorY + 0.72, z: zSide * 1.1 },
        0.032,
        0.032,
        turquoiseMat,
        8
      )
    );
  }
  root.add(
    createLimb({ x: hubX, y: hubY, z: -0.44 }, { x: hubX, y: hubY, z: 0.44 }, 0.095, 0.095, goldSteelMat, 14)
  );
  for (const side of [-0.28, 0.28]) {
    const med = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 20), hubGlowMat);
    med.position.set(hubX, hubY, side);
    med.rotation.x = Math.PI * 0.5;
    root.add(med);
  }

  // 2. SPINNING WHEEL GROUP (Double Rims + Turquoise Inner Ring + 12 Spokes + Cross-Axles!)
  const wheelSpinGroup = new THREE.Group();
  wheelSpinGroup.position.set(hubX, hubY, 0);
  root.add(wheelSpinGroup);

  for (const zRim of [-0.2, 0.2]) {
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(wheelR, 0.038, 10, 56), goldSteelMat);
    outerRim.position.z = zRim;
    wheelSpinGroup.add(outerRim);
  }
  for (const zRim of [-0.16, 0.16]) {
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.028, 8, 44), turquoiseMat);
    innerRim.position.z = zRim;
    wheelSpinGroup.add(innerRim);
  }
  for (let s = 0; s < 12; s++) {
    const ang = (s * TAU) / 12;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    for (const zSpoke of [-0.2, 0.2]) {
      wheelSpinGroup.add(
        createLimb(
          { x: ca * 0.2, y: sa * 0.2, z: zSpoke },
          { x: ca * wheelR, y: sa * wheelR, z: zSpoke },
          0.018,
          0.018,
          goldSteelMat,
          6
        )
      );
    }
    wheelSpinGroup.add(
      createLimb(
        { x: ca * wheelR, y: sa * wheelR, z: -0.21 },
        { x: ca * wheelR, y: sa * wheelR, z: 0.21 },
        0.02,
        0.02,
        goldSteelMat,
        6
      )
    );
  }

  // 3. 12 UPRIGHT GRAVITY-HANGING GLOWING CABINS (exact sync with GLSL roleId = 9.0!)
  const cabinHexes = [0xffc83e, 0x38e8ce, 0x42e296, 0xff7eab];
  const cabinMats = cabinHexes.map(
    (c) =>
      new THREE.MeshPhysicalMaterial({
        color: c,
        emissive: new THREE.Color(c).multiplyScalar(0.32),
        roughness: 0.24,
        metalness: 0.38,
        clearcoat: 0.72,
      })
  );
  const cabinWinMat = new THREE.MeshStandardMaterial({
    color: 0xfff0b2,
    emissive: 0xffc94d,
    emissiveIntensity: 1.55,
    roughness: 0.16,
  });

  const cabinNodes: { group: THREE.Group; ang0: number }[] = [];
  for (let cIdx = 0; cIdx < 12; cIdx++) {
    const ang0 = (cIdx * TAU) / 12;
    const cg = new THREE.Group();
    cg.position.set(hubX + Math.cos(ang0) * wheelR, hubY + Math.sin(ang0) * wheelR, 0);

    // Hanger rod
    cg.add(createLimb({ x: 0, y: 0, z: 0 }, { x: 0, y: -0.1, z: 0 }, 0.014, 0.014, goldSteelMat, 6));

    // Gondola hull & roof
    const hullMat = cabinMats[cIdx % cabinMats.length]!;
    const pod = new THREE.Mesh(new THREE.SphereGeometry(0.172, 16, 12), hullMat);
    pod.position.y = -0.25;
    pod.scale.set(1.0, 1.08, 0.94);
    cg.add(pod);

    // Warm glowing panoramic window band
    const winBand = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.095, 16), cabinWinMat);
    winBand.position.y = -0.23;
    cg.add(winBand);

    root.add(cg);
    cabinNodes.push({ group: cg, ang0 });
  }

  // 4. Festive Snow-Dusted Mini Christmas Tree beside the wheel
  addSolidMiniTree(root, 1.78, -0.4, yShift, 2.22, 0.72, 10, true);

  const materials = collectMaterials(root);
  return {
    group: root,
    setOpacity: makeOpacityController(materials),
    updateMotion: (time, reducedMotion) => {
      const mScale = reducedMotion ? 0.15 : 1.0;
      const wheelAngle = time * 0.36 * mScale;
      wheelSpinGroup.rotation.z = wheelAngle;
      for (const c of cabinNodes) {
        const angT = c.ang0 + wheelAngle;
        c.group.position.set(hubX + Math.cos(angT) * wheelR, hubY + Math.sin(angT) * wheelR, 0);
        c.group.rotation.z = Math.sin(time * 1.8 + c.ang0) * 0.06 * mScale;
      }
    },
    dispose: () => disposeObjectTree(root),
  };
}

/** Factory dispatching to the solid 3D lit PBR mesh core matching any of the 4 Snow Globes! */
export function createSolidGlobeModel(giftId: GiftId): SolidGlobeHandle {
  const theme = GIFT_THEMES[giftId];
  const yShift = -1.35;
  if (giftId === 'crimson') return createSolidTulipGlobe(theme, yShift);
  if (giftId === 'sapphire') return createSolidSnowmanGlobe(theme, yShift);
  if (giftId === 'emerald') return createSolidFerrisWheelGlobe(theme, yShift);
  return createSolidWinterCabinGlobe(theme, yShift);
}
