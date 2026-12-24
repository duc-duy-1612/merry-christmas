import {
  catenaryPoint,
  clamp,
  createRng,
  rotateY,
  TAU,
  treeRadius,
  type Vec3,
} from '../math';
import { GIFT_ORDER, GIFT_THEMES, type GiftId, type GiftTheme } from '../../types/experience';

export const PARTICLE_COUNT = 56000;
export const FX_PARTICLE_COUNT = 18000;
export const FLYING_SANTA_COUNT = 11000;

export interface ParticleSceneBuffer {
  positions: Float32Array;
  colors: Float32Array;
  meta: Float32Array; // [size, alpha, sparkle, roleId]
  seeds: Float32Array; // [phase, aux1, aux2, aux3]
}

export interface GiftWorldAnchor {
  id: GiftId;
  x: number;
  y: number;
  z: number;
}

export const TREE_GIFT_ANCHORS: readonly GiftWorldAnchor[] = [
  { id: 'crimson', x: Math.sin(-0.96) * 2.52, y: -2.02, z: Math.cos(-0.96) * 2.52 },
  { id: 'sapphire', x: Math.sin(-0.33) * 2.74, y: -2.02, z: Math.cos(-0.33) * 2.74 },
  { id: 'amethyst', x: Math.sin(0.34) * 2.72, y: -2.02, z: Math.cos(0.34) * 2.72 },
  { id: 'emerald', x: Math.sin(0.98) * 2.52, y: -2.02, z: Math.cos(0.98) * 2.52 },
];

class BufferBuilder {
  readonly positions: Float32Array;
  readonly colors: Float32Array;
  readonly meta: Float32Array;
  readonly seeds: Float32Array;
  readonly capacity: number;
  private cursor = 0;
  private readonly rng: () => number;

  constructor(seed: number, capacity = PARTICLE_COUNT) {
    this.capacity = capacity;
    this.positions = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 3);
    this.meta = new Float32Array(capacity * 4);
    this.seeds = new Float32Array(capacity * 4);
    this.rng = createRng(seed);
  }

  get remaining(): number {
    return this.capacity - this.cursor;
  }

  add(
    x: number,
    y: number,
    z: number,
    r: number,
    g: number,
    b: number,
    size = 1.0,
    alpha = 0.96,
    sparkle = 0.25,
    roleId = 0,
    customSeeds?: [number, number, number, number]
  ): void {
    if (this.cursor >= this.capacity) return;
    const i3 = this.cursor * 3;
    const i4 = this.cursor * 4;
    this.positions[i3] = x;
    this.positions[i3 + 1] = y;
    this.positions[i3 + 2] = z;

    this.colors[i3] = r / 255;
    this.colors[i3 + 1] = g / 255;
    this.colors[i3 + 2] = b / 255;

    this.meta[i4] = size;
    this.meta[i4 + 1] = alpha;
    this.meta[i4 + 2] = sparkle;
    this.meta[i4 + 3] = roleId;

    if (customSeeds) {
      this.seeds[i4] = customSeeds[0];
      this.seeds[i4 + 1] = customSeeds[1];
      this.seeds[i4 + 2] = customSeeds[2];
      this.seeds[i4 + 3] = customSeeds[3];
    } else {
      this.seeds[i4] = this.rng();
      this.seeds[i4 + 1] = this.rng();
      this.seeds[i4 + 2] = this.rng();
      this.seeds[i4 + 3] = this.rng();
    }
    this.cursor++;
  }

  /** Helper: sample a dense 3D capsule segment between A and B (great for jointed limbs, antlers, sleeves!) */
  addCapsule(
    a: Vec3,
    bPt: Vec3,
    rA: number,
    rB: number,
    count: number,
    origin: Vec3,
    scale: number,
    colorFn: (u: number, ny: number) => [number, number, number],
    size: number,
    alpha: number,
    sparkle: number,
    roleId: number
  ): void {
    const dx = bPt.x - a.x;
    const dy = bPt.y - a.y;
    const dz = bPt.z - a.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;

    // Build orthonormal basis around segment axis
    let px = -uz;
    let py = 0;
    let pz = ux;
    if (Math.hypot(px, pz) < 0.05) {
      px = 1;
      py = 0;
      pz = 0;
    } else {
      const pLen = Math.hypot(px, pz);
      px /= pLen;
      pz /= pLen;
    }
    const qx = uy * pz - uz * py;
    const qy = uz * px - ux * pz;
    const qz = ux * py - uy * px;

    for (let i = 0; i < count; i++) {
      const u = this.rng();
      const ang = this.rng() * TAU;
      const rad = (rA + (rB - rA) * u) * (0.76 + 0.24 * Math.sqrt(this.rng()));
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const lx = a.x + dx * u + (px * ca + qx * sa) * rad;
      const ly = a.y + dy * u + (py * ca + qy * sa) * rad;
      const lz = a.z + dz * u + (pz * ca + qz * sa) * rad;
      const ny = py * ca + qy * sa;
      const [r, g, bl] = colorFn(u, ny);
      this.add(
        origin.x + lx * scale,
        origin.y + ly * scale,
        origin.z + lz * scale,
        r,
        g,
        bl,
        size,
        alpha,
        sparkle,
        roleId
      );
    }
  }

  /** Helper: sample a dense 3D shaded ellipsoid */
  addEllipsoid(
    center: Vec3,
    rx: number,
    ry: number,
    rz: number,
    count: number,
    origin: Vec3,
    scale: number,
    colorFn: (nx: number, ny: number, nz: number) => [number, number, number],
    size: number,
    alpha: number,
    sparkle: number,
    roleId: number
  ): void {
    for (let i = 0; i < count; i++) {
      const u = this.rng() * TAU;
      const v = Math.acos(2 * this.rng() - 1);
      const shell = 0.84 + 0.16 * this.rng();
      const nx = Math.sin(v) * Math.cos(u);
      const ny = Math.cos(v);
      const nz = Math.sin(v) * Math.sin(u);
      const [r, g, bl] = colorFn(nx, ny, nz);
      this.add(
        origin.x + (center.x + nx * rx * shell) * scale,
        origin.y + (center.y + ny * ry * shell) * scale,
        origin.z + (center.z + nz * rz * shell) * scale,
        r,
        g,
        bl,
        size,
        alpha,
        sparkle,
        roleId
      );
    }
  }

  fillHidden(): void {
    while (this.cursor < this.capacity) {
      this.add(0, -40, -40, 0, 0, 0, 0.01, 0, 0, 0);
    }
  }

  build(): ParticleSceneBuffer {
    return {
      positions: this.positions,
      colors: this.colors,
      meta: this.meta,
      seeds: this.seeds,
    };
  }
}

/**
 * Anatomically sculpted 3D Leaping Reindeer with:
 * muscular chest + waist + rump, jointed bent galloping legs & hooves,
 * arched neck, sculpted head + ears + glowing Rudolph nose, multi-tined golden antlers!
 */
function addSculptedReindeer(
  b: BufferBuilder,
  origin: Vec3,
  scale: number,
  isLead: boolean,
  holographic: boolean,
  roleId: number,
  density = 1
): void {
  const shadeCoat = (ny: number, nx = 0): [number, number, number] => {
    if (holographic) {
      const glow = clamp(0.7 + ny * 0.3, 0.45, 1.1);
      return [Math.round(135 * glow), Math.round(232 * glow), 255];
    }
    if (ny < -0.32) {
      // Creamy snowy underbelly & chest fur
      return [246, 224, 194];
    }
    const lit = clamp(0.76 + ny * 0.28 + nx * 0.1, 0.48, 1.12);
    return [
      Math.round(clamp(196 * lit, 0, 255)),
      Math.round(clamp(124 * lit, 0, 255)),
      Math.round(clamp(62 * lit, 0, 255)),
    ];
  };

  const aBase = holographic ? 0.85 : 0.98;
  const spBase = holographic ? 0.72 : 0.22;

  // 1. Muscular chest + slim waist + rounded hindquarters
  b.addEllipsoid(
    { x: 0.22, y: 0.48, z: 0 },
    0.34,
    0.26,
    0.21,
    Math.round(1150 * density),
    origin,
    scale,
    (nx, ny) => {
      if (!holographic && Math.abs(nx - 0.12) < 0.22) return [236, 42, 60]; // Crimson harness strap!
      return shadeCoat(ny, nx);
    },
    1.02,
    aBase,
    spBase,
    roleId
  );
  b.addEllipsoid(
    { x: -0.05, y: 0.44, z: 0 },
    0.34,
    0.21,
    0.19,
    Math.round(850 * density),
    origin,
    scale,
    (nx, ny) => shadeCoat(ny, nx),
    1.0,
    aBase,
    spBase,
    roleId
  );
  b.addEllipsoid(
    { x: -0.34, y: 0.48, z: 0 },
    0.29,
    0.24,
    0.2,
    Math.round(920 * density),
    origin,
    scale,
    (nx, ny) => shadeCoat(ny, nx),
    1.0,
    aBase,
    spBase,
    roleId
  );

  // Fluffy upturned white tail
  b.addEllipsoid(
    { x: -0.62, y: 0.62, z: 0 },
    0.11,
    0.08,
    0.07,
    Math.round(140 * density),
    origin,
    scale,
    () => (holographic ? [232, 252, 255] : [250, 244, 232]),
    1.0,
    aBase,
    0.45,
    roleId
  );

  // 2. Gracefully arched muscular neck + crimson & gold jingle-bell collar
  b.addCapsule(
    { x: 0.36, y: 0.54, z: 0 },
    { x: 0.68, y: 0.96, z: 0 },
    0.16,
    0.115,
    Math.round(780 * density),
    origin,
    scale,
    (u, ny) => {
      if (!holographic && u < 0.26) return u > 0.19 ? [255, 222, 114] : [238, 42, 58];
      return shadeCoat(ny, 0.2);
    },
    1.0,
    aBase,
    spBase,
    roleId
  );

  // 3. Sculpted deer head + tapered snout + two pointed alert ears
  b.addEllipsoid(
    { x: 0.74, y: 1.01, z: 0 },
    0.16,
    0.13,
    0.11,
    Math.round(440 * density),
    origin,
    scale,
    (nx, ny) => shadeCoat(ny, nx),
    0.98,
    aBase,
    spBase,
    roleId
  );
  b.addCapsule(
    { x: 0.78, y: 0.99, z: 0 },
    { x: 1.03, y: 0.95, z: 0 },
    0.1,
    0.058,
    Math.round(300 * density),
    origin,
    scale,
    (u, ny) => (u > 0.65 && !holographic ? [238, 210, 178] : shadeCoat(ny, 0.3)),
    0.96,
    aBase,
    spBase,
    roleId
  );
  // Two alert ears
  for (const side of [-1, 1]) {
    b.addCapsule(
      { x: 0.68, y: 1.1, z: side * 0.08 },
      { x: 0.6, y: 1.24, z: side * 0.16 },
      0.045,
      0.018,
      Math.round(80 * density),
      origin,
      scale,
      () => shadeCoat(0.4),
      0.92,
      aBase,
      spBase,
      roleId
    );
  }

  // Glowing Rudolph red nose on lead reindeer!
  if (isLead && !holographic) {
    b.addEllipsoid(
      { x: 1.06, y: 0.96, z: 0 },
      0.068,
      0.065,
      0.065,
      Math.round(140 * density),
      origin,
      scale,
      () => [255, 42, 62],
      1.25,
      1.0,
      1.0,
      roleId
    );
  }

  // 4. Sweeping Multi-Tined Golden Antlers (main beam + 3 sculpted fork tines per side!)
  const antlerCol = (): [number, number, number] => (holographic ? [238, 252, 255] : [255, 224, 146]);
  for (const side of [-1, 1]) {
    const base: Vec3 = { x: 0.7, y: 1.12, z: side * 0.07 };
    const mid: Vec3 = { x: 0.6, y: 1.38, z: side * 0.19 };
    const tip: Vec3 = { x: 0.56, y: 1.66, z: side * 0.28 };
    b.addCapsule(base, mid, 0.032, 0.024, Math.round(130 * density), origin, scale, antlerCol, 0.92, 0.98, 0.85, roleId);
    b.addCapsule(mid, tip, 0.024, 0.014, Math.round(120 * density), origin, scale, antlerCol, 0.9, 0.98, 0.9, roleId);
    // Forward brow tine
    b.addCapsule(
      { x: 0.65, y: 1.25, z: side * 0.13 },
      { x: 0.82, y: 1.39, z: side * 0.17 },
      0.022,
      0.012,
      Math.round(75 * density),
      origin,
      scale,
      antlerCol,
      0.88,
      0.98,
      0.88,
      roleId
    );
    // Upper fork tine
    b.addCapsule(
      { x: 0.58, y: 1.46, z: side * 0.23 },
      { x: 0.72, y: 1.62, z: side * 0.29 },
      0.02,
      0.011,
      Math.round(65 * density),
      origin,
      scale,
      antlerCol,
      0.88,
      0.98,
      0.92,
      roleId
    );
  }

  // 5. FOUR ANATOMICALLY JOINTED LEAPING LEGS + DARK HOOVES! (Mid-air heroic gallop pose!)
  for (const side of [-1, 1]) {
    const zOff = side * 0.13;
    const stride = side === 1 ? 0.1 : -0.08;
    // Front leg: shoulder -> bent forward knee -> tucked lower shin -> hoof
    const fShoulder: Vec3 = { x: 0.34, y: 0.36, z: zOff };
    const fKnee: Vec3 = { x: 0.58 + stride, y: 0.18, z: zOff };
    const fHoof: Vec3 = { x: 0.44 + stride * 1.4, y: -0.14, z: zOff };
    b.addCapsule(fShoulder, fKnee, 0.075, 0.048, Math.round(160 * density), origin, scale, (_, ny) => shadeCoat(ny), 0.94, aBase, spBase, roleId);
    b.addCapsule(
      fKnee,
      fHoof,
      0.045,
      0.032,
      Math.round(150 * density),
      origin,
      scale,
      (u, ny) => (u > 0.82 && !holographic ? [64, 48, 42] : shadeCoat(ny)),
      0.92,
      aBase,
      spBase,
      roleId
    );

    // Hind leg: hip -> extended hock -> trailing hind shin -> hoof
    const hHip: Vec3 = { x: -0.36, y: 0.36, z: zOff };
    const hHock: Vec3 = { x: -0.62 - stride, y: 0.12, z: zOff };
    const hHoof: Vec3 = { x: -0.84 - stride * 1.2, y: -0.16, z: zOff };
    b.addCapsule(hHip, hHock, 0.085, 0.05, Math.round(170 * density), origin, scale, (_, ny) => shadeCoat(ny), 0.94, aBase, spBase, roleId);
    b.addCapsule(
      hHock,
      hHoof,
      0.048,
      0.032,
      Math.round(150 * density),
      origin,
      scale,
      (u, ny) => (u > 0.82 && !holographic ? [64, 48, 42] : shadeCoat(ny)),
      0.92,
      aBase,
      spBase,
      roleId
    );
  }
}

/**
 * Anatomically sculpted 3D Santa Claus & Ornate Victorian Crimson-Gold Sleigh
 */
function addSculptedSantaSleigh(
  b: BufferBuilder,
  rng: () => number,
  origin: Vec3,
  scale: number,
  roleId: number,
  density = 1
): { handWorld: Vec3 } {
  // 1. Ornate Crimson Sleigh Side Walls + Curved High Backrest + Gold Trim & Filigree
  const sideN = Math.round(5200 * density);
  for (let i = 0; i < sideN; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const u = rng();
    const x = -1.32 + u * 2.64;
    // Classic sweeping Victorian sleigh silhouette
    const backCurve =
      x < -0.25 ? 0.62 + (-0.25 - x) ** 1.65 * 0.45 : 0.46 + (x + 0.25) * 0.2;
    const prowCurve = x > 0.58 ? 0.62 + (x - 0.58) * 0.58 : backCurve;
    const topY = clamp(prowCurve, 0.42, 1.06);
    const botY = 0.06 + 0.06 * Math.sin((x + 1.2) * 1.4);
    const v = rng();
    const y = botY + (topY - botY) * v;
    const z = side * (0.4 + (rng() - 0.5) * 0.035);
    const isTrim = v > 0.89 || v < 0.09;
    // Decorative golden flourish scroll mid-side
    const isScroll = !isTrim && Math.abs(v - (0.5 + 0.16 * Math.sin(x * 3.8))) < 0.055;
    const shade = 0.78 + 0.24 * v;
    b.add(
      origin.x + x * scale,
      origin.y + y * scale,
      origin.z + z * scale,
      isTrim || isScroll ? 255 : Math.round(224 * shade),
      isTrim || isScroll ? 220 : Math.round(30 * shade),
      isTrim || isScroll ? 106 : Math.round(48 * shade),
      isTrim ? 1.18 : 1.02,
      0.98,
      isTrim || isScroll ? 0.88 : 0.2,
      roleId
    );
  }

  // Sleigh backrest & floor board
  const floorN = Math.round(900 * density);
  for (let i = 0; i < floorN; i++) {
    const x = -1.2 + rng() * 2.35;
    const z = (rng() - 0.5) * 0.78;
    b.add(
      origin.x + x * scale,
      origin.y + 0.1 * scale,
      origin.z + z * scale,
      168,
      24,
      38,
      1.0,
      0.96,
      0.12,
      roleId
    );
  }

  // 2. Gleaming Gold Curved Runners + Ornate Front Scroll Curls + Struts
  for (const side of [-1, 1]) {
    const rz = side * 0.44;
    b.addCapsule(
      { x: -1.38, y: -0.22, z: rz },
      { x: 1.32, y: -0.22, z: rz },
      0.045,
      0.045,
      Math.round(520 * density),
      origin,
      scale,
      () => [255, 220, 112],
      1.1,
      0.99,
      0.86,
      roleId
    );
    // Front spiral curl
    const curlN = Math.round(280 * density);
    for (let s = 0; s < curlN; s++) {
      const th = rng() * 1.72 * Math.PI;
      const rr = 0.26 * (1 - th / (2.4 * Math.PI));
      b.add(
        origin.x + (1.32 + Math.sin(th) * rr * 1.15) * scale,
        origin.y + (-0.01 - Math.cos(th) * rr * 1.15) * scale,
        origin.z + (rz + (rng() - 0.5) * 0.03) * scale,
        255,
        226,
        122,
        1.1,
        0.99,
        0.92,
        roleId
      );
    }
    for (const sx of [-0.74, 0.52]) {
      b.addCapsule(
        { x: sx, y: -0.2, z: rz * 0.94 },
        { x: sx + 0.06, y: 0.12, z: rz * 0.94 },
        0.035,
        0.035,
        Math.round(110 * density),
        origin,
        scale,
        () => [248, 206, 98],
        1.0,
        0.98,
        0.72,
        roleId
      );
    }
  }

  // 3. Overflowing Gift Sack in Back of Sleigh
  b.addEllipsoid(
    { x: -0.72, y: 0.82, z: 0 },
    0.46,
    0.44,
    0.36,
    Math.round(1100 * density),
    origin,
    scale,
    (nx, ny) => {
      if (ny > 0.62 && Math.abs(nx) < 0.4) return [255, 222, 114];
      const lit = clamp(0.75 + ny * 0.28, 0.52, 1.1);
      return [Math.round(198 * lit), Math.round(138 * lit), Math.round(80 * lit)];
    },
    1.0,
    0.97,
    0.18,
    roleId
  );

  // 4. Anatomically Proportioned Santa Claus (Jolly Coat, Black Belt + Gold Buckle, White Fur Collar, Rosy Face, Flowing Beard, Slouching Cap & Two Sculpted Arms!)
  // Coat torso + broad shoulders + white fur vertical placket + black belt + golden buckle
  b.addEllipsoid(
    { x: 0.06, y: 0.84, z: 0 },
    0.34,
    0.4,
    0.31,
    Math.round(1800 * density),
    origin,
    scale,
    (nx, ny, nz) => {
      const isBelt = Math.abs(ny + 0.16) < 0.16;
      const isBuckle = isBelt && nx > 0.65 && Math.abs(nz) < 0.36;
      if (isBuckle) return [255, 224, 108];
      if (isBelt) return [36, 36, 44];
      if (ny > 0.66 || (nx > 0.68 && Math.abs(nz) < 0.22)) return [252, 250, 255]; // white fur collar & placket!
      const lit = clamp(0.78 + ny * 0.25 + nx * 0.15, 0.52, 1.15);
      return [Math.round(clamp(234 * lit, 0, 255)), Math.round(36 * lit), Math.round(52 * lit)];
    },
    1.04,
    0.99,
    0.24,
    roleId
  );

  // Rosy face
  b.addEllipsoid(
    { x: 0.12, y: 1.35, z: 0 },
    0.18,
    0.19,
    0.17,
    Math.round(520 * density),
    origin,
    scale,
    (nx, ny, nz) => {
      if (nx > 0.72 && Math.abs(ny - 0.12) < 0.18 && Math.abs(Math.abs(nz) - 0.34) < 0.16) {
        return [35, 38, 52]; // twinkling dark eyes
      }
      if (nx > 0.65 && ny < 0.08 && Math.abs(nz) > 0.28) return [255, 168, 164]; // rosy cheeks
      return [254, 212, 186];
    },
    1.02,
    0.99,
    0.2,
    roleId
  );

  // Flowing sculpted snowy-white beard & mustache (clearly tapered downward over chest!)
  b.addCapsule(
    { x: 0.24, y: 1.29, z: 0 },
    { x: 0.32, y: 0.96, z: 0 },
    0.16,
    0.075,
    Math.round(620 * density),
    origin,
    scale,
    () => [252, 252, 255],
    1.04,
    0.99,
    0.48,
    roleId
  );

  // Plush curved red velvet Santa cap + thick white fur band + drooping pom-pom
  b.addEllipsoid(
    { x: 0.11, y: 1.5, z: 0 },
    0.21,
    0.075,
    0.2,
    Math.round(320 * density),
    origin,
    scale,
    () => [255, 252, 255],
    1.05,
    0.99,
    0.52,
    roleId
  );
  b.addCapsule(
    { x: 0.1, y: 1.54, z: 0 },
    { x: -0.06, y: 1.84, z: 0 },
    0.19,
    0.09,
    Math.round(420 * density),
    origin,
    scale,
    () => [236, 36, 52],
    1.02,
    0.99,
    0.22,
    roleId
  );
  b.addCapsule(
    { x: -0.06, y: 1.84, z: 0 },
    { x: -0.3, y: 1.72, z: 0 },
    0.09,
    0.04,
    Math.round(220 * density),
    origin,
    scale,
    () => [236, 36, 52],
    1.0,
    0.99,
    0.22,
    roleId
  );
  b.addEllipsoid(
    { x: -0.33, y: 1.69, z: 0 },
    0.075,
    0.075,
    0.075,
    Math.round(140 * density),
    origin,
    scale,
    () => [255, 254, 255],
    1.12,
    1.0,
    0.82,
    roleId
  );

  // Two sculpted bent arms: Left arm forward holding reins + Right arm waving cheerfully!
  // Left arm (reins hand)
  b.addCapsule(
    { x: 0.14, y: 1.08, z: -0.22 },
    { x: 0.44, y: 1.02, z: -0.14 },
    0.09,
    0.075,
    Math.round(260 * density),
    origin,
    scale,
    (u) => (u > 0.8 ? [255, 252, 255] : [236, 38, 54]),
    1.0,
    0.99,
    0.22,
    roleId
  );
  b.addEllipsoid(
    { x: 0.5, y: 1.02, z: -0.12 },
    0.075,
    0.07,
    0.07,
    Math.round(100 * density),
    origin,
    scale,
    () => [244, 48, 64],
    1.0,
    0.99,
    0.3,
    roleId
  );

  // Right arm (bent joyful wave!)
  b.addCapsule(
    { x: 0.14, y: 1.08, z: 0.24 },
    { x: 0.32, y: 1.24, z: 0.34 },
    0.09,
    0.075,
    Math.round(220 * density),
    origin,
    scale,
    () => [236, 38, 54],
    1.0,
    0.99,
    0.22,
    roleId
  );
  b.addCapsule(
    { x: 0.32, y: 1.24, z: 0.34 },
    { x: 0.42, y: 1.56, z: 0.32 },
    0.075,
    0.068,
    Math.round(240 * density),
    origin,
    scale,
    (u) => (u > 0.78 ? [255, 252, 255] : [236, 38, 54]),
    1.0,
    0.99,
    0.25,
    roleId
  );
  b.addEllipsoid(
    { x: 0.44, y: 1.63, z: 0.32 },
    0.075,
    0.085,
    0.065,
    Math.round(120 * density),
    origin,
    scale,
    () => [246, 52, 68],
    1.04,
    0.99,
    0.35,
    roleId
  );

  return {
    handWorld: {
      x: origin.x + 0.5 * scale,
      y: origin.y + 1.02 * scale,
      z: origin.z - 0.12 * scale,
    },
  };
}

/** Iconic swirling stardust vortex torus for opening & scene transitions */
export function buildVortexBuffer(): ParticleSceneBuffer {
  const b = new BufferBuilder(202600);
  const rng = createRng(202601);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const a = rng() * TAU;
    const isCore = i < 42000;
    const rBand = isCore ? 1.55 + Math.pow(rng(), 1.65) * 3.4 : 1.0 + rng() * 6.5;
    const thickness = isCore
      ? (rng() - 0.5) * 0.55 * (1.2 - clamp((rBand - 1.5) / 3.5, 0, 1))
      : (rng() - 0.5) * 2.4;
    const innerHot = clamp(1 - (rBand - 1.5) / 2.2, 0, 1);

    b.add(
      Math.cos(a) * rBand,
      thickness * 0.55,
      Math.sin(a) * rBand,
      255,
      Math.round(190 + innerHot * 58),
      Math.round(115 + innerHot * 115),
      isCore ? 0.85 + innerHot * 0.55 : 0.65 + rng() * 0.4,
      isCore ? 0.6 + innerHot * 0.38 : 0.35 + rng() * 0.3,
      0.5 + innerHot * 0.5,
      0
    );
  }
  return b.build();
}

/**
 * ACT 1 (56,000 SOLID MICRO-PARTICLES):
 * Crisp luminous Cratered Full Moon, Dense Indigo Snowy Hills,
 * Anatomically Sculpted Santa Sleigh + 2 Majestic Leaping Reindeer + Reins + Golden Wake!
 */
export function buildSantaSkyBuffer(): ParticleSceneBuffer {
  const b = new BufferBuilder(120826);
  const rng = createRng(120827);

  // 1. Solid, Bright, Luminous Cratered Full Moon (upper-right, ~7,800 particles!)
  const moonCenter: Vec3 = { x: 4.55, y: 2.35, z: -2.6 };
  const moonR = 1.24;
  const craters = [
    { dx: -0.32, dy: 0.24, r: 0.24 },
    { dx: 0.25, dy: 0.15, r: 0.19 },
    { dx: -0.06, dy: -0.28, r: 0.26 },
    { dx: 0.34, dy: -0.3, r: 0.16 },
    { dx: -0.44, dy: -0.18, r: 0.14 },
  ];
  for (let i = 0; i < 7800; i++) {
    const rad = Math.sqrt(rng());
    const ang = rng() * TAU;
    const nx = Math.cos(ang) * rad;
    const ny = Math.sin(ang) * rad;
    let crater = 0;
    for (const cr of craters) {
      const cd = Math.hypot(nx - cr.dx, ny - cr.dy) / cr.r;
      if (cd < 1) crater = Math.max(crater, (1 - cd * cd) * 0.34);
    }
    const isRim = rad > 0.9;
    const lum = clamp(1 - rad * rad * 0.14 - crater, 0.54, 1.0);
    b.add(
      moonCenter.x + nx * moonR,
      moonCenter.y + ny * moonR,
      moonCenter.z + (rng() - 0.5) * 0.08,
      Math.round(255 * (0.93 + 0.07 * lum)),
      Math.round(244 * (0.89 + 0.11 * lum)),
      Math.round(206 * (0.82 + 0.18 * lum)),
      isRim ? 1.15 : 1.02,
      0.98,
      isRim ? 0.85 : 0.35,
      0
    );
  }

  // 2. Dense Layered Indigo Snowy Hills (~12,500 particles!)
  for (let i = 0; i < 12500; i++) {
    const front = i % 2 === 0;
    const u = rng();
    const x = (u - 0.5) * 17.5;
    const ridgeY = front
      ? -2.3 + Math.sin(u * 6.4 + 1.8) * 0.42 + Math.cos(u * 12.5) * 0.16
      : -1.85 + Math.sin(u * 4.8) * 0.52 + Math.sin(u * 10.2 + 1.3) * 0.22;
    const depth = Math.pow(rng(), 1.55);
    const y = ridgeY - depth * (front ? 2.2 : 1.8);
    const z = front ? -0.5 + (rng() - 0.5) * 0.35 : -2.6 + (rng() - 0.5) * 0.35;
    const isCrest = depth < 0.09;
    b.add(
      x,
      y,
      z,
      isCrest ? 222 : front ? Math.round(46 + 56 * (1 - depth)) : Math.round(30 + 40 * (1 - depth)),
      isCrest ? 238 : front ? Math.round(78 + 72 * (1 - depth)) : Math.round(52 + 56 * (1 - depth)),
      isCrest ? 255 : front ? Math.round(148 + 84 * (1 - depth)) : Math.round(114 + 74 * (1 - depth)),
      isCrest ? 1.08 : 0.88,
      isCrest ? 0.96 : (front ? 0.86 : 0.72) * (1 - depth * 0.55),
      isCrest ? 0.65 : 0.1,
      0
    );
  }

  // 3. Pure solid 3D Santa Sleigh + 2 Pulling Reindeer are rendered via solidSkySanta mesh,
  // and the fluid, dynamically curving stardust trail behind the sleigh runs in Pass 3 (FX Kind 6, AdditiveBlending)!
  b.fillHidden();
  return b.build();
}

/**
 * LIVE ACT 2 CIRCLING SANTA SQUAD (~11,000 solid particles):
 * Swoops down from high above, circles the Christmas Tree dropping the 4 gifts!
 */
export function buildFlyingSantaBuffer(): ParticleSceneBuffer {
  const b = new BufferBuilder(51515, FLYING_SANTA_COUNT);
  const rng = createRng(51516);
  const scale = 0.56;
  const { handWorld } = addSculptedSantaSleigh(b, rng, { x: -1.4, y: 0, z: 0 }, scale, 0, 0.42);
  addSculptedReindeer(b, { x: 0.12, y: 0.08, z: -0.1 }, scale, false, false, 0, 0.42);
  addSculptedReindeer(b, { x: 1.32, y: 0.1, z: 0.1 }, scale, true, false, 0, 0.44);

  for (const collar of [
    { x: 0.34, y: 0.44, z: -0.1 },
    { x: 1.54, y: 0.46, z: 0.1 },
  ]) {
    for (let k = 0; k < 120; k++) {
      const u = k / 120;
      const cp = catenaryPoint(handWorld, collar, u, 0.26);
      b.add(cp.x, cp.y, cp.z, 255, 224, 132, 0.85, 0.95, 0.85, 0);
    }
  }
  b.fillHidden();
  return b.build();
}

/**
 * ACT 2 (56,000 SOLID MICRO-PARTICLES):
 * Razor-sharp, lush, unmistakable Hero Christmas Tree matching the reference photo!
 * - 21,000 dense emerald pine particles
 * - 5,600 thick crimson satin ribbon particles with gold edges
 * - 12,000 glossy opaque 3D shaded spherical baubles (30 baubles x 400 particles!)
 * - 2,600 plump crossed 3D 5-pointed golden star
 * - 3,800 golden runic magic circle & frosty snowy base
 * - 7,600 solid 3D wrapped gift boxes (4 gifts x 1,900 particles, dropped by Santa!)
 * - 2,600 holographic cyan orbiting reindeer
 */
export function buildTreeBuffer(): ParticleSceneBuffer {
  const b = new BufferBuilder(251226);
  const rng = createRng(251227);
  const baseY = -2.35;
  const treeH = 5.15;
  const radiusScale = 2.24;

  // 1. Lush, Solid, Dense 5-Tier Emerald Pine Foliage (~18,800 particles!)
  const fairyPalette: [number, number, number][] = [
    [255, 236, 138],
    [255, 118, 186],
    [118, 240, 255],
    [255, 252, 232],
    [214, 142, 255],
  ];
  for (let i = 0; i < 18800; i++) {
    const u = i / 18800;
    const h = 1 - Math.sqrt(1 - u * 0.9994);
    const maxR = treeRadius(h) * radiusScale;
    const shell = 0.66 + 0.34 * Math.sqrt(rng());
    const rad = maxR * shell;
    const ang = i * 2.3999632 + (rng() - 0.5) * 0.2;
    const x = rad * Math.cos(ang);
    const z = rad * Math.sin(ang);
    const y = baseY + 0.52 + h * treeH;

    const tip = clamp((rad / (maxR + 0.001)) * 1.1, 0.28, 1.18);
    const isFairy = shell > 0.94 && rng() < 0.055 && h > 0.06 && h < 0.95;

    if (isFairy) {
      const col = fairyPalette[Math.floor(rng() * fairyPalette.length)] ?? [255, 236, 138];
      b.add(x, y, z, col[0], col[1], col[2], 1.38, 1.0, 1.0, 4);
    } else {
      // Rich dark forest interior -> crisp luminous emerald tips
      const tierLight = 0.8 + 0.25 * (1 - ((5 * h) % 1));
      b.add(
        x,
        y,
        z,
        Math.round(clamp((8 + 26 * tip) * tierLight, 0, 255)),
        Math.round(clamp((58 + 138 * tip) * tierLight, 0, 255)),
        Math.round(clamp((22 + 40 * tip) * tierLight, 0, 255)),
        0.92 + rng() * 0.26,
        0.98,
        0.16,
        0
      );
    }
  }

  // 2. Solid Wooden Trunk (~700 particles)
  for (let i = 0; i < 700; i++) {
    const h = rng();
    const ang = rng() * TAU;
    const rad = 0.28 * (0.85 + 0.15 * rng());
    b.add(
      rad * Math.cos(ang),
      baseY + h * 0.62,
      rad * Math.sin(ang),
      148,
      90,
      48,
      0.98,
      0.98,
      0.08,
      0
    );
  }

  // 3. BOLD, SOLID SATIN CRIMSON RIBBON GARLAND with Champagne-Gold Trim (~5,600 particles!)
  for (let i = 0; i < 5600; i++) {
    const u = i / 5600;
    const h = 0.965 - u * 0.905;
    const ang = u * TAU * 4.5;
    const rad = treeRadius(h) * radiusScale + 0.12;
    const ribbonOffset = (rng() - 0.5) * 0.28;
    const isGoldEdge = Math.abs(ribbonOffset) > 0.115;
    const x = rad * Math.cos(ang);
    const z = rad * Math.sin(ang);
    const y = baseY + 0.52 + h * treeH + ribbonOffset;
    const sheen = 0.86 + 0.16 * Math.sin(ang * 2);

    b.add(
      x,
      y,
      z,
      isGoldEdge ? 255 : Math.round(clamp(238 * sheen, 0, 255)),
      isGoldEdge ? 222 : Math.round(32 * sheen),
      isGoldEdge ? 114 : Math.round(48 * sheen),
      isGoldEdge ? 1.06 : 1.04,
      0.99,
      isGoldEdge ? 0.92 : 0.28,
      0
    );
  }

  // 4. 30 BIG, OPAQUE, GLOSSY 3D SHADED SPHERICAL BAUBLES (~12,000 particles = 400 solid micro-dots each!)
  const baubleColors: [number, number, number][] = [
    [244, 42, 60],   // vivid ruby red
    [255, 196, 48],  // golden amber
    [44, 146, 255],  // royal sapphire blue
    [255, 108, 170], // rose pink
    [255, 138, 38],  // warm tangerine
    [54, 224, 212],  // crystal turquoise
  ];
  const baubleCount = 30;
  for (let bi = 0; bi < baubleCount; bi++) {
    const h = 0.09 + (bi / (baubleCount - 1)) * 0.78;
    const ang = bi * 2.24 + 0.4;
    const rad = treeRadius(h) * radiusScale * 1.07;
    const cx = rad * Math.cos(ang);
    const cy = baseY + 0.52 + h * treeH;
    const cz = rad * Math.sin(ang);
    const br = 0.29 + (1 - h) * 0.11;
    const col = baubleColors[bi % baubleColors.length] ?? [255, 196, 48];

    for (let k = 0; k < 380; k++) {
      const phi = Math.acos(1 - (2 * (k + 0.5)) / 380);
      const theta = Math.PI * (1 + Math.sqrt(5)) * k;
      const nx = Math.sin(phi) * Math.cos(theta);
      const ny = Math.cos(phi);
      const nz = Math.sin(phi) * Math.sin(theta);

      // Crisp 3D directional shading + bright glossy specular spot
      const ndotl = nx * -0.4 + ny * 0.65 + nz * 0.64;
      const shade = clamp(0.48 + ndotl * 0.62, 0.28, 1.2);
      const isSpec = ndotl > 0.87;
      b.add(
        cx + nx * br,
        cy + ny * br,
        cz + nz * br,
        isSpec ? 255 : Math.round(clamp(col[0] * shade, 0, 255)),
        isSpec ? 252 : Math.round(clamp(col[1] * shade, 0, 255)),
        isSpec ? 245 : Math.round(clamp(col[2] * shade, 0, 255)),
        isSpec ? 1.25 : 1.04,
        1.0,
        isSpec ? 1.0 : 0.24,
        0
      );
    }
    // Golden ornament cap on top of each bauble (20 particles)
    for (let c = 0; c < 20; c++) {
      const ca = (c / 20) * TAU;
      b.add(
        cx + Math.cos(ca) * 0.06,
        cy + br + 0.02,
        cz + Math.sin(ca) * 0.06,
        255,
        224,
        122,
        0.95,
        0.99,
        0.8,
        0
      );
    }
  }

  // 5. PLUMP CROSSED 3D 5-POINTED GOLDEN STAR ON APEX (~2,600 particles!)
  const starY = baseY + 0.52 + treeH + 0.34;
  const outerR = 0.66;
  const innerR = 0.3;
  const verts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI * 0.5;
    const rr = i % 2 === 0 ? outerR : innerR;
    verts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  let starAdded = 0;
  let guard = 0;
  while (starAdded < 2600 && guard < 30000) {
    guard++;
    const sx = (rng() * 2 - 1) * outerR;
    const sy = (rng() * 2 - 1) * outerR;
    let inside = false;
    for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
      const [xi, yi] = verts[i]!;
      const [xj, yj] = verts[j]!;
      const hit = yi > sy !== yj > sy && sx < ((xj - xi) * (sy - yi)) / (yj - yi + 1e-6) + xi;
      if (hit) inside = !inside;
    }
    if (!inside) continue;
    const distFrac = clamp(Math.hypot(sx, sy) / outerR, 0, 1);
    const bulge = (1 - distFrac) * 0.19 * (rng() > 0.5 ? 1 : -1);
    const core = 1 - distFrac;
    b.add(
      sx,
      starY + sy,
      bulge,
      255,
      Math.round(202 + core * 48),
      Math.round(74 + core * 130),
      1.0 + core * 0.32,
      1.0,
      0.72 + core * 0.28,
      4
    );
    starAdded++;
  }

  // 6. Crisp Golden Runic Magic Circle + Frosty Snowy Inner Disc (~3,800 particles)
  const rings = [1.65, 2.58, 3.32, 3.68];
  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const rad = rings[rIdx]!;
    const cnt = 420 + rIdx * 120;
    for (let k = 0; k < cnt; k++) {
      const a = (k / cnt) * TAU;
      const isSpoke = k % 16 === 0;
      b.add(
        rad * Math.cos(a),
        baseY + (rng() - 0.5) * 0.02,
        rad * Math.sin(a),
        255,
        isSpoke ? 234 : 206,
        isSpoke ? 148 : 108,
        isSpoke ? 1.15 : 0.88,
        rIdx === 3 ? 0.94 : 0.82,
        isSpoke ? 0.85 : 0.35,
        0
      );
    }
  }
  for (let s = 0; s < 12; s++) {
    const a = (s / 12) * TAU;
    for (let k = 0; k < 36; k++) {
      const rad = 1.65 + (k / 35) * 2.02;
      b.add(rad * Math.cos(a), baseY, rad * Math.sin(a), 248, 208, 118, 0.88, 0.78, 0.4, 0);
    }
  }
  for (let i = 0; i < 1100; i++) {
    const rad = 2.38 * Math.sqrt(rng());
    const a = rng() * TAU;
    b.add(
      rad * Math.cos(a),
      baseY + 0.02,
      rad * Math.sin(a),
      210,
      235,
      255,
      0.86,
      0.75,
      0.24,
      0
    );
  }

  // 7. 4 BIG, SOLID, OPAQUE 3D WRAPPED GIFT BOXES (~7,600 particles = 1,900 per gift, roleId = 6!)
  for (let gIdx = 0; gIdx < TREE_GIFT_ANCHORS.length; gIdx++) {
    const anchor = TREE_GIFT_ANCHORS[gIdx]!;
    const theme = GIFT_THEMES[anchor.id];
    const [sx, sy, sz] = gIdx === 0 || gIdx === 3 ? [0.8, 0.66, 0.8] : [0.76, 0.62, 0.76];
    const yaw = -Math.atan2(anchor.x, anchor.z) * 0.45;
    const giftNorm = (gIdx + 0.5) / 4;

    // 1,640 dense particles across all 6 faces
    for (let k = 0; k < 1640; k++) {
      const face = k % 6;
      const u = rng() - 0.5;
      const v = rng() - 0.5;
      let lx = 0;
      let ly = 0;
      let lz = 0;
      let isRib = false;
      let faceShade = 1.0;
      if (face === 0 || face === 1) {
        lx = u * sx;
        ly = (v + 0.5) * sy;
        lz = (face === 0 ? 0.5 : -0.5) * sz;
        isRib = Math.abs(u) < 0.14 || Math.abs(v) < 0.14;
        faceShade = face === 0 ? 1.05 : 0.72;
      } else if (face === 2 || face === 3) {
        lx = (face === 2 ? 0.5 : -0.5) * sx;
        ly = (v + 0.5) * sy;
        lz = u * sz;
        isRib = Math.abs(u) < 0.14 || Math.abs(v) < 0.14;
        faceShade = face === 2 ? 0.92 : 0.78;
      } else {
        lx = u * sx;
        ly = face === 4 ? sy : 0;
        lz = v * sz;
        isRib = Math.abs(u) < 0.14 || Math.abs(v) < 0.14;
        faceShade = face === 4 ? 1.12 : 0.65;
      }
      const rot = rotateY({ x: lx, y: ly, z: lz }, yaw);
      const col = isRib ? theme.ribbonRgb : theme.boxRgb;
      b.add(
        anchor.x + rot.x,
        baseY + 0.04 + rot.y,
        anchor.z + rot.z,
        Math.round(clamp(col[0] * faceShade, 0, 255)),
        Math.round(clamp(col[1] * faceShade, 0, 255)),
        Math.round(clamp(col[2] * faceShade, 0, 255)),
        isRib ? 1.08 : 0.98,
        0.99,
        isRib ? 0.85 : 0.18,
        6,
        [rng(), rng(), rng(), giftNorm]
      );
    }

    // 260 particles for plump twin-loop golden bow on top
    for (let k = 0; k < 260; k++) {
      const side = k % 2 === 0 ? 1 : -1;
      const a = rng() * TAU;
      const rr = 0.085 + rng() * 0.06;
      const rot = rotateY(
        {
          x: side * 0.15 + Math.cos(a) * rr,
          y: sy + 0.11 + Math.sin(a) * rr * 0.75,
          z: Math.sin(a * 2) * 0.065,
        },
        yaw
      );
      b.add(
        anchor.x + rot.x,
        baseY + 0.04 + rot.y,
        anchor.z + rot.z,
        theme.ribbonRgb[0],
        theme.ribbonRgb[1],
        theme.ribbonRgb[2],
        1.14,
        1.0,
        0.9,
        6,
        [rng(), rng(), rng(), giftNorm]
      );
    }
  }

  // 8. Sculpted Holographic Cyan-White Leaping Reindeer (~2,500 particles, roleId = 2!)
  addSculptedReindeer(b, { x: 0, y: 0, z: 0 }, 0.76, false, true, 2, 0.36);

  // 9. Cheerful Running Snowman orbiting 180° opposite the Reindeer (~2,200 particles, facing +X, roleId = 7!)
  const smOrigin: Vec3 = { x: 0, y: 0, z: 0 };
  const smSnowCol = (_nx: number, ny: number, _nz: number): [number, number, number] => {
    const lit = clamp(0.72 + ny * 0.3, 0.52, 1.08);
    return [Math.round(clamp(202 + 52 * lit, 0, 255)), Math.round(clamp(228 + 27 * lit, 0, 255)), 255];
  };
  b.addEllipsoid({ x: 0, y: 0.0, z: 0 }, 0.31, 0.28, 0.3, 620, smOrigin, 1, smSnowCol, 0.96, 0.98, 0.42, 7);
  b.addEllipsoid({ x: 0, y: 0.42, z: 0 }, 0.23, 0.21, 0.22, 460, smOrigin, 1, smSnowCol, 0.96, 0.98, 0.45, 7);
  b.addEllipsoid({ x: 0, y: 0.74, z: 0 }, 0.165, 0.16, 0.165, 340, smOrigin, 1, smSnowCol, 0.96, 0.98, 0.5, 7);
  // Orange carrot nose pointing forward (+X)
  b.addCapsule({ x: 0.15, y: 0.75, z: 0 }, { x: 0.34, y: 0.74, z: 0 }, 0.032, 0.008, 120, smOrigin, 1, () => [255, 118, 28], 1.02, 1.0, 0.45, 7);
  // Red knitted scarf around neck + fluttering tail streaming backward (-X)
  for (let i = 0; i < 240; i++) {
    const a = rng() * TAU;
    const m = rng() * TAU;
    const gold = i % 5 === 0;
    b.add(
      (0.175 + 0.048 * Math.cos(m)) * Math.cos(a),
      0.6 + 0.048 * Math.sin(m),
      (0.175 + 0.048 * Math.cos(m)) * Math.sin(a),
      gold ? 255 : 242,
      gold ? 220 : 42,
      gold ? 114 : 64,
      1.0,
      0.99,
      0.65,
      7
    );
  }
  b.addCapsule({ x: -0.15, y: 0.58, z: 0.04 }, { x: -0.44, y: 0.54, z: 0.08 }, 0.055, 0.036, 120, smOrigin, 1, () => [242, 46, 68], 0.98, 0.99, 0.45, 7);
  // Top hat with crimson band
  for (let i = 0; i < 240; i++) {
    const u = rng();
    const a = rng() * TAU;
    const isBrim = i < 90;
    const r = isBrim ? 0.12 + rng() * 0.13 : 0.13 + u * 0.015;
    const ly = isBrim ? 0.88 : 0.89 + u * 0.24;
    const isBand = !isBrim && u < 0.28;
    b.add(Math.cos(a) * r, ly, Math.sin(a) * r, isBand ? 242 : 52, isBand ? 46 : 64, isBand ? 68 : 92, 0.98, 0.99, 0.45, 7);
  }

  b.fillHidden();
  return b.build();
}

/**
 * Shared solid tiered champagne-gold pedestal + crisp snowy mound floor (~15,500 particles)
 * used consistently across all 4 unique Snow Globes.
 */
function addGlobePedestalAndSnow(
  b: BufferBuilder,
  rng: () => number,
  yShift: number,
  snowTint: [number, number, number]
): void {
  const pedBands = [
    { y0: -0.34, y1: -0.18, r0: 2.86, r1: 2.88, n: 2200, gold: false },
    { y0: -0.62, y1: -0.35, r0: 2.68, r1: 2.8, n: 2800, gold: true },
    { y0: -0.96, y1: -0.63, r0: 2.86, r1: 2.68, n: 3200, gold: true },
    { y0: -1.38, y1: -0.97, r0: 3.18, r1: 2.88, n: 4000, gold: true },
  ];
  for (const band of pedBands) {
    for (let k = 0; k < band.n; k++) {
      const u = rng();
      const a = rng() * TAU;
      const rad = band.r0 + (band.r1 - band.r0) * u;
      const y = band.y0 + (band.y1 - band.y0) * u;
      const shade = 0.68 + 0.34 * Math.cos(a + 0.55);
      const isTrim = u < 0.1 || u > 0.9;
      b.add(
        rad * Math.cos(a),
        y + yShift,
        rad * Math.sin(a),
        band.gold ? Math.round(clamp((isTrim ? 255 : 226) * shade, 0, 255)) : 228,
        band.gold ? Math.round(clamp((isTrim ? 212 : 172) * shade, 0, 255)) : 242,
        band.gold ? Math.round(clamp((isTrim ? 114 : 92) * shade, 0, 255)) : 255,
        isTrim ? 1.05 : 0.96,
        0.98,
        isTrim ? 0.55 : 0.22,
        0
      );
    }
  }

  // Crisp snowy base mound inside dome (~3,300 particles, subtly kissed with each globe's snowTint)
  const floorSnowN = Math.min(3300, b.remaining);
  const sr = Math.round(224 * 0.72 + snowTint[0] * 0.28);
  const sg = Math.round(240 * 0.72 + snowTint[1] * 0.28);
  const sb = Math.round(255 * 0.72 + snowTint[2] * 0.28);
  for (let i = 0; i < floorSnowN; i++) {
    const rad = 2.8 * Math.sqrt(rng());
    const a = rng() * TAU;
    b.add(
      rad * Math.cos(a),
      -0.21 + yShift + Math.sin(rad * 1.6) * 0.05,
      rad * Math.sin(a),
      sr,
      sg,
      sb,
      0.92,
      0.95,
      0.26,
      0
    );
  }
}

/**
 * Shared lush 5-tier mini Christmas Tree with optional snowy frosted tips, red garland, baubles, and crossed 5-point star.
 */
function addMiniChristmasTree(
  b: BufferBuilder,
  rng: () => number,
  treeX: number,
  treeZ: number,
  yShift: number,
  miniTreeH: number,
  rScale: number,
  highlightCol: [number, number, number],
  opts: {
    foliageN: number;
    garlandN: number;
    baubleCount: number;
    starN: number;
    snowDusted?: boolean;
  }
): void {
  const { foliageN, garlandN, baubleCount, starN, snowDusted = false } = opts;

  for (let i = 0; i < foliageN; i++) {
    const u = i / foliageN;
    const h = 1 - Math.sqrt(1 - u * 0.9996);
    const maxR = treeRadius(h) * rScale;
    const shell = 0.68 + 0.32 * Math.sqrt(rng());
    const rad = maxR * shell;
    const ang = i * 2.3999632 + (rng() - 0.5) * 0.18;
    const isLight = shell > 0.93 && rng() < 0.1 && h > 0.06 && h < 0.95;
    const tierFrac = (5 * h) % 1;
    const isSnowTip = snowDusted && shell > 0.89 && tierFrac < 0.22 && h > 0.08;

    if (isLight) {
      const pick = i % 4;
      const col: [number, number, number] =
        pick === 0
          ? [255, 228, 128]
          : pick === 1
            ? [255, 76, 102]
            : pick === 2
              ? [248, 252, 255]
              : highlightCol;
      b.add(
        treeX + rad * Math.cos(ang),
        -0.14 + h * miniTreeH + yShift,
        treeZ + rad * Math.sin(ang),
        col[0],
        col[1],
        col[2],
        1.25,
        1.0,
        0.96,
        4
      );
    } else if (isSnowTip) {
      b.add(
        treeX + rad * Math.cos(ang),
        -0.14 + h * miniTreeH + yShift,
        treeZ + rad * Math.sin(ang),
        228,
        244,
        255,
        0.96,
        0.98,
        0.38,
        0
      );
    } else {
      b.add(
        treeX + rad * Math.cos(ang),
        -0.14 + h * miniTreeH + yShift,
        treeZ + rad * Math.sin(ang),
        Math.round(14 + 34 * shell),
        Math.round(98 + 124 * shell),
        Math.round(58 + 64 * shell),
        0.92,
        0.98,
        0.18,
        0
      );
    }
  }

  // Mini crimson garland
  for (let i = 0; i < garlandN; i++) {
    const u = i / Math.max(1, garlandN);
    const h = 0.95 - u * 0.89;
    const ang = u * TAU * 4.2;
    const rad = treeRadius(h) * rScale + 0.045;
    b.add(
      treeX + rad * Math.cos(ang),
      -0.14 + h * miniTreeH + yShift + (rng() - 0.5) * 0.08,
      treeZ + rad * Math.sin(ang),
      244,
      46,
      64,
      1.0,
      0.99,
      0.35,
      0
    );
  }

  // Glossy mini baubles
  const miniCols: [number, number, number][] = [
    [255, 206, 62],
    [244, 52, 72],
    [72, 180, 255],
    [255, 130, 188],
  ];
  const baubleR = 0.115 * (rScale / 0.98);
  for (let bi = 0; bi < baubleCount; bi++) {
    const h = 0.14 + (bi / Math.max(1, baubleCount - 1)) * 0.72;
    const ang = bi * 2.3 + 0.5;
    const rad = treeRadius(h) * rScale * 1.06;
    const col = miniCols[bi % miniCols.length] ?? [255, 206, 62];
    b.addEllipsoid(
      {
        x: treeX + rad * Math.cos(ang),
        y: -0.14 + h * miniTreeH + yShift,
        z: treeZ + rad * Math.sin(ang),
      },
      baubleR,
      baubleR,
      baubleR,
      90,
      { x: 0, y: 0, z: 0 },
      1,
      (_, ny) => {
        const s = clamp(0.65 + ny * 0.45, 0.4, 1.15);
        return [
          Math.round(clamp(col[0] * s, 0, 255)),
          Math.round(clamp(col[1] * s, 0, 255)),
          Math.round(clamp(col[2] * s, 0, 255)),
        ];
      },
      1.02,
      1.0,
      0.35,
      0
    );
  }

  // Crisp crossed solid golden star perched on mini tree tip
  const miniStarY = -0.14 + miniTreeH + 0.15 * (miniTreeH / 2.95) + yShift;
  const sOut = 0.27 * (rScale / 0.98);
  const sIn = 0.125 * (rScale / 0.98);
  const sVerts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI * 0.5;
    const rr = i % 2 === 0 ? sOut : sIn;
    sVerts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  let ms = 0;
  let mg = 0;
  while (ms < starN && mg < starN * 12) {
    mg++;
    const sx = (rng() * 2 - 1) * sOut;
    const sy = (rng() * 2 - 1) * sOut;
    let inside = false;
    for (let i = 0, j = sVerts.length - 1; i < sVerts.length; j = i++) {
      const [xi, yi] = sVerts[i]!;
      const [xj, yj] = sVerts[j]!;
      if (yi > sy !== yj > sy && sx < ((xj - xi) * (sy - yi)) / (yj - yi + 1e-6) + xi) {
        inside = !inside;
      }
    }
    if (!inside) continue;
    const cross90 = ms % 2 === 1;
    b.add(
      treeX + (cross90 ? 0 : sx),
      miniStarY + sy,
      treeZ + (cross90 ? sx : 0),
      255,
      226,
      118,
      1.08,
      1.0,
      0.92,
      4
    );
    ms++;
  }
}

/**
 * GLOBE 1 (crimson — "Only For You"):
 * Tightly Closed Plump 3D Crystal Pink-Rose Tulip Bud (exact closed egg-bud silhouette with overlapping
 * curved spoon petals hugging inward at top, clean V-sweeping tulip leaves, and 3 floating rose-gold hearts!)
 */
function buildTulipGlobe(b: BufferBuilder, rng: () => number, yShift: number): void {
  // 1. Clean slender gently leaning Emerald Stem (yLocal = -0.22 -> 1.72, ~3,800 particles)
  const stemCurveX = (u: number) => Math.sin(u * 1.45) * 0.055;
  const stemCurveZ = (u: number) => Math.sin(u * 1.2) * 0.025;
  for (let i = 0; i < 3800; i++) {
    const u = rng();
    const ang = rng() * TAU;
    const r = (0.078 - u * 0.012) * (0.76 + 0.24 * Math.sqrt(rng()));
    const cx = stemCurveX(u);
    const cz = stemCurveZ(u);
    const y = -0.22 + u * 1.94;
    const lit = clamp(0.72 + Math.cos(ang - 0.7) * 0.32, 0.45, 1.15);
    b.add(
      cx + Math.cos(ang) * r,
      y + yShift,
      cz + Math.sin(ang) * r,
      Math.round(clamp(58 * lit, 0, 255)),
      Math.round(clamp((178 + u * 34) * lit, 0, 255)),
      Math.round(clamp((78 + u * 20) * lit, 0, 255)),
      0.95,
      0.99,
      0.24,
      0
    );
  }

  // 2. Two Plump Smooth V-Sweeping Canoe Tulip Leaves (matching the reference photo!, ~7,600 particles)
  const leaves = [
    { side: -1, yaw: 0.16, maxH: 1.56, spread: 1.32, width: 0.34, count: 3900 },
    { side: 1, yaw: -0.2, maxH: 1.44, spread: 1.26, width: 0.33, count: 3700 },
  ];
  for (const lf of leaves) {
    for (let i = 0; i < lf.count; i++) {
      const v = Math.pow(rng(), 0.86);
      const u = rng() * 2 - 1;
      const halfW = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.78) * lf.width;
      const spineR = 0.04 + v * lf.spread;
      const ly = -0.2 + Math.sin(v * Math.PI * 0.56) * lf.maxH;
      const trough = (1 - u * u) * 0.085 * Math.sin(v * Math.PI);
      const localX = lf.side * spineR - lf.side * trough * 0.55;
      const localY = ly - trough * 0.65;
      const localZ = u * halfW;
      const rot = rotateY({ x: localX, y: localY, z: localZ }, lf.yaw);

      const isEdge = Math.abs(u) > 0.84;
      const isSpine = Math.abs(u) < 0.09;
      const shade = clamp(0.68 + v * 0.4 + (isEdge ? 0.22 : 0), 0.48, 1.2);
      b.add(
        rot.x,
        rot.y + yShift,
        rot.z,
        isEdge ? 176 : Math.round(clamp(56 * shade, 0, 255)),
        isEdge ? 252 : Math.round(clamp((isSpine ? 204 : 178) * shade, 0, 255)),
        isEdge ? 196 : Math.round(clamp((isSpine ? 104 : 80) * shade, 0, 255)),
        isEdge ? 1.0 : 0.93,
        0.98,
        isEdge ? 0.72 : 0.22,
        0
      );
    }
  }

  // 3. Tightly Closed Plump Crystal Pink-Rose Tulip Bud (~24,800 particles!)
  const cupBaseX = stemCurveX(1);
  const cupBaseZ = stemCurveZ(1);
  const cupBaseY = 1.64;

  const petalConfigs = [
    // 3 inner tightly closed egg-dome petals sealing cleanly at the top
    { angle: 0.35, inner: true, height: 1.56, maxR: 0.58, halfAng: 0.94, topCut: 0.96, tiltOut: 0.0 },
    { angle: 0.35 + TAU / 3, inner: true, height: 1.56, maxR: 0.58, halfAng: 0.94, topCut: 0.96, tiltOut: 0.0 },
    { angle: 0.35 + (2 * TAU) / 3, inner: true, height: 1.56, maxR: 0.58, halfAng: 0.94, topCut: 0.96, tiltOut: 0.0 },
    // 3 outer overlapping cupped petals hugging tightly inward around the closed bud!
    { angle: 0.35 + Math.PI / 3, inner: false, height: 1.62, maxR: 0.67, halfAng: 0.96, topCut: 0.91, tiltOut: 0.02 },
    { angle: 0.35 + Math.PI, inner: false, height: 1.62, maxR: 0.67, halfAng: 0.96, topCut: 0.91, tiltOut: 0.02 },
    { angle: 0.35 + (5 * Math.PI) / 3, inner: false, height: 1.62, maxR: 0.67, halfAng: 0.96, topCut: 0.91, tiltOut: 0.02 },
  ];

  for (const pt of petalConfigs) {
    const pCount = 4130;
    for (let i = 0; i < pCount; i++) {
      const v = Math.pow(rng(), 0.9);
      const u = rng() * 2 - 1;

      const theta = Math.pow(v, 0.9) * Math.PI * pt.topCut;
      const py = ((1 - Math.cos(theta)) * 0.5) * pt.height - u * u * 0.055 * Math.sin(v * Math.PI);
      const baseRad = Math.pow(Math.sin(theta), 0.78) * pt.maxR;
      const widthFrac = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.62);
      const localAng = pt.angle + u * pt.halfAng * widthFrac;
      const spoonBulge = (1 - u * u) * (pt.inner ? 0.042 : 0.086) * Math.sin(v * Math.PI);
      const rad =
        (pt.inner ? 0.025 : 0.055) +
        baseRad +
        spoonBulge +
        Math.pow(v, 3) * pt.tiltOut +
        (rng() - 0.5) * 0.014;

      const px = cupBaseX + Math.cos(localAng) * rad;
      const pz = cupBaseZ + Math.sin(localAng) * rad;

      const isRim = v > 0.89 || Math.abs(u) > 0.89;
      const isVein = !isRim && Math.abs(Math.sin(u * Math.PI * 3.5)) < 0.075 && v > 0.16 && v < 0.86;
      const dirShade = clamp(0.78 + Math.cos(localAng - 0.9) * 0.22 + v * 0.18, 0.58, 1.18);

      let r: number;
      let g: number;
      let bl: number;
      let sparkle = 0.34;
      let role = 0;

      if (isRim) {
        // Frosted diamond-crystal glowing petal rim!
        r = 255;
        g = Math.round(226 + v * 26);
        bl = Math.round(242 + v * 13);
        sparkle = 0.98;
        role = rng() < 0.36 ? 4 : 0;
      } else if (isVein) {
        r = 255;
        g = Math.round(192 + v * 46);
        bl = Math.round(222 + v * 26);
        sparkle = 0.78;
      } else {
        // Soft orchid-pink to vibrant rose-magenta satin gradient matching reference tulip!
        const baseR = pt.inner ? 226 + v * 29 : 210 + v * 45;
        const baseG = pt.inner ? 68 + Math.pow(v, 1.25) * 124 : 46 + Math.pow(v, 1.3) * 118;
        const baseB = pt.inner ? 148 + Math.pow(v, 1.15) * 86 : 124 + Math.pow(v, 1.2) * 92;
        r = Math.round(clamp(baseR * dirShade, 0, 255));
        g = Math.round(clamp(baseG * dirShade, 0, 255));
        bl = Math.round(clamp(baseB * dirShade, 0, 255));
      }

      b.add(px, cupBaseY + py + yShift, pz, r, g, bl, isRim ? 1.06 : 0.94, 0.99, sparkle, role);
    }
  }

  // 4. Three Floating Mini Crystal Tulip Buds framing the hero tulip (~3,200 particles!)
  const miniTulips = [
    { cx: -1.24, cy: 2.48, cz: 0.28, scale: 0.44, yaw: 0.35, tiltZ: 0.22 },
    { cx: 1.24, cy: 2.28, cz: -0.22, scale: 0.41, yaw: -0.45, tiltZ: -0.24 },
    { cx: 0.84, cy: 3.16, cz: 0.34, scale: 0.35, yaw: 0.2, tiltZ: -0.14 },
  ];
  for (const mt of miniTulips) {
    const cosZ = Math.cos(mt.tiltZ);
    const sinZ = Math.sin(mt.tiltZ);
    const placeMini = (lx: number, ly: number, lz: number): Vec3 => {
      const rx = (lx * cosZ - ly * sinZ) * mt.scale;
      const ry = (lx * sinZ + ly * cosZ) * mt.scale;
      const rot = rotateY({ x: rx, y: ry, z: lz * mt.scale }, mt.yaw);
      return { x: mt.cx + rot.x, y: mt.cy + rot.y + yShift, z: mt.cz + rot.z };
    };

    // Tiny emerald stem + 2 tiny V-leaves (~280 particles)
    for (let i = 0; i < 140; i++) {
      const u = rng();
      const a = rng() * TAU;
      const r = 0.06 * (0.7 + 0.3 * rng());
      const p = placeMini(Math.cos(a) * r, -1.02 + u * 1.02, Math.sin(a) * r);
      b.add(p.x, p.y, p.z, 54, 188, 92, 0.92, 0.96, 0.35, 0);
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 70; i++) {
        const u = rng();
        const spread = (rng() - 0.5) * 0.14 * Math.sin(u * Math.PI);
        const p = placeMini(side * (0.05 + u * 0.44), -0.68 + u * 0.44 + spread, (rng() - 0.5) * 0.08);
        b.add(p.x, p.y, p.z, 72, 212, 108, 0.9, 0.96, 0.42, 0);
      }
    }

    // Closed plump pink-rose mini tulip bud with frosted crystal rim (~760 particles)
    for (let i = 0; i < 760; i++) {
      const v = Math.pow(rng(), 0.88);
      const a = rng() * TAU;
      const theta = v * Math.PI * 0.92;
      const py = 0.0 + ((1 - Math.cos(theta)) * 0.5) * 0.84;
      const petalR = Math.pow(Math.sin(theta), 0.78) * 0.36 * (0.94 + 0.08 * Math.sin(a * 3));
      const p = placeMini(Math.cos(a) * petalR, py, Math.sin(a) * petalR);
      const isRim = v > 0.85;
      b.add(
        p.x,
        p.y,
        p.z,
        255,
        isRim ? 230 : Math.round(92 + v * 105),
        isRim ? 244 : Math.round(162 + v * 72),
        isRim ? 1.06 : 0.94,
        0.99,
        isRim ? 0.96 : 0.55,
        isRim && rng() < 0.4 ? 4 : 0
      );
    }
  }

  // Delicate diamond-pink fairy dust encircling the closed crystal tulip (~1,000 particles)
  for (let i = 0; i < 1000; i++) {
    const a = rng() * TAU;
    const rad = 0.85 + rng() * 1.25;
    const y = 0.65 + rng() * 2.85;
    const gold = rng() < 0.42;
    b.add(
      Math.cos(a) * rad,
      y + yShift,
      Math.sin(a) * rad,
      255,
      gold ? 228 : 186,
      gold ? 148 : 220,
      0.82 + rng() * 0.48,
      0.88,
      0.96,
      4
    );
  }
}

/**
 * GLOBE 2 (sapphire — "Peaceful Winter / Snowman Night"):
 * Adorable Snowman Couple Holding Hands!
 * - Left: Boy Snowman in charcoal-navy top hat, sapphire-gold striped scarf, holding a warm glowing lantern
 * - Right: Girl Snowman in rosy-pink pom-pom beanie with bow, ruby-pink scarf & festive fur-trimmed winter skirt
 * - Center: Gloved hands clasped together beneath a floating glowing rose-gold heart!
 * - Framed by a vintage glowing streetlamp on the left and snow-dusted mini pine tree on the right.
 */
function buildSnowmanGlobe(
  b: BufferBuilder,
  rng: () => number,
  theme: GiftTheme,
  yShift: number
): void {
  const snowColor = (
    nx: number,
    ny: number,
    nz: number,
    warmPinkTint = false
  ): [number, number, number] => {
    const ndotl = nx * -0.32 + ny * 0.62 + nz * 0.72;
    const lit = clamp(0.62 + ndotl * 0.44, 0.42, 1.08);
    const r = Math.round(clamp((warmPinkTint ? 174 : 162) + (warmPinkTint ? 81 : 93) * lit, 0, 255));
    const g = Math.round(clamp((warmPinkTint ? 194 : 198) + (warmPinkTint ? 58 : 56) * lit, 0, 255));
    const bl = Math.round(clamp(236 + 19 * lit, 0, 255));
    return [r, g, bl];
  };

  const twigCol = (_u: number, ny: number): [number, number, number] => {
    const lit = clamp(0.7 + ny * 0.3, 0.5, 1.1);
    return [Math.round(138 * lit), Math.round(92 * lit), Math.round(56 * lit)];
  };

  // =========================================================================
  // 1. BOY SNOWMAN (Left, x = -0.64, z = 0.16, ~13,200 particles!)
  // =========================================================================
  const bx = -0.64;
  const bz = 0.16;
  const bOrig: Vec3 = { x: bx, y: yShift, z: bz };

  // 3 stacked snowballs
  b.addEllipsoid({ x: 0, y: 0.34, z: 0 }, 0.65, 0.58, 0.63, 4000, bOrig, 1, (nx, ny, nz) => snowColor(nx, ny, nz, false), 0.98, 0.99, 0.24, 0);
  b.addEllipsoid({ x: 0, y: 1.2, z: 0 }, 0.49, 0.46, 0.48, 3000, bOrig, 1, (nx, ny, nz) => snowColor(nx, ny, nz, false), 0.98, 0.99, 0.24, 0);
  b.addEllipsoid({ x: 0, y: 1.9, z: 0 }, 0.36, 0.35, 0.35, 2200, bOrig, 1, (nx, ny, nz) => snowColor(nx, ny, nz, false), 0.98, 0.99, 0.28, 0);

  // Boy face: coal eyes + carrot nose + pebble smile + 3 coal buttons
  for (const es of [-1, 1]) {
    b.addEllipsoid(
      { x: es * 0.12, y: 1.99, z: 0.32 },
      0.042,
      0.044,
      0.036,
      75,
      bOrig,
      1,
      (nx, ny) => (nx < -0.2 && ny > 0.3 ? [255, 255, 255] : [26, 30, 44]),
      1.04,
      1.0,
      0.5,
      0
    );
  }
  b.addCapsule(
    { x: 0, y: 1.91, z: 0.33 },
    { x: 0.04, y: 1.89, z: 0.66 },
    0.056,
    0.013,
    300,
    bOrig,
    1,
    (u, ny) => {
      const lit = clamp(0.75 + ny * 0.3 + u * 0.12, 0.55, 1.15);
      return [Math.round(clamp(255 * lit, 0, 255)), Math.round(clamp(112 * lit, 0, 255)), Math.round(24 * lit)];
    },
    1.04,
    1.0,
    0.34,
    0
  );
  for (let m = -2; m <= 2; m++) {
    const ma = m * 0.24;
    b.addEllipsoid(
      { x: Math.sin(ma) * 0.19, y: 1.77 + m * m * 0.012, z: Math.cos(ma) * 0.32 },
      0.026,
      0.026,
      0.024,
      32,
      bOrig,
      1,
      () => [30, 34, 48],
      1.0,
      1.0,
      0.2,
      0
    );
  }
  for (const by of [1.38, 1.16, 0.94]) {
    const bzOff = Math.sqrt(Math.max(0.04, 0.48 * 0.48 - Math.pow(by - 1.2, 2))) + 0.02;
    b.addEllipsoid({ x: 0, y: by, z: bzOff }, 0.044, 0.044, 0.034, 65, bOrig, 1, () => [28, 34, 52], 1.02, 1.0, 0.3, 0);
  }

  // Boy knitted sapphire-navy & champagne-gold striped scarf + tail (~1,500 particles)
  const bNeckY = 1.6;
  for (let i = 0; i < 1050; i++) {
    const majorA = rng() * TAU;
    const minorA = rng() * TAU;
    const majR = 0.37;
    const minR = 0.105 * (0.78 + 0.22 * rng());
    const stripe = Math.floor(((majorA + Math.PI) / TAU) * 14) % 3 === 0;
    const lit = clamp(0.76 + Math.sin(minorA) * 0.24, 0.54, 1.12);
    b.add(
      bx + (majR + minR * Math.cos(minorA)) * Math.cos(majorA),
      bNeckY + minR * Math.sin(minorA) + yShift,
      bz + (majR + minR * Math.cos(minorA)) * Math.sin(majorA),
      stripe ? 255 : Math.round(38 * lit),
      stripe ? Math.round(218 * lit) : Math.round(124 * lit),
      stripe ? Math.round(108 * lit) : Math.round(248 * lit),
      1.02,
      0.99,
      stripe ? 0.65 : 0.28,
      0
    );
  }
  for (let i = 0; i < 450; i++) {
    const u = rng();
    const w = (rng() - 0.5) * (0.16 + u * 0.06);
    const isGold = u > 0.86 || Math.abs(u - 0.45) < 0.08;
    b.add(
      bx - 0.2 - u * 0.12 + w,
      bNeckY - 0.04 - u * 0.58 + yShift,
      bz + 0.35 + Math.sin(u * Math.PI) * 0.16,
      isGold ? 255 : 42,
      isGold ? 218 : 128,
      isGold ? 108 : 248,
      1.0,
      0.99,
      isGold ? 0.68 : 0.26,
      0
    );
  }

  // Boy classic charcoal top hat with royal-blue ribbon & gold buckle (~1,350 particles)
  const tiltBoyHat = (p: Vec3): Vec3 => {
    const c = Math.cos(0.11);
    const s = Math.sin(0.11);
    return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z };
  };
  for (let i = 0; i < 450; i++) {
    const a = rng() * TAU;
    const r = 0.2 + rng() * 0.28;
    const pt = tiltBoyHat({ x: Math.cos(a) * r, y: (rng() - 0.5) * 0.038, z: Math.sin(a) * r });
    b.add(bx + pt.x, 2.22 + pt.y + yShift, bz + pt.z, 46, 56, 78, 0.98, 0.99, 0.24, 0);
  }
  for (let i = 0; i < 900; i++) {
    const u = rng();
    const a = rng() * TAU;
    const isTop = i < 160;
    const r = isTop ? 0.29 * Math.sqrt(rng()) : 0.26 + u * 0.035;
    const ly = isTop ? 0.5 : u * 0.5;
    const pt = tiltBoyHat({ x: Math.cos(a) * r, y: ly, z: Math.sin(a) * r });
    const isBand = !isTop && u < 0.26;
    const isSnow = isTop && rng() < 0.42;
    const shade = 0.72 + 0.3 * Math.cos(a - 0.6);
    b.add(
      bx + pt.x,
      2.23 + pt.y + yShift,
      bz + pt.z,
      isSnow ? 236 : isBand ? 56 : Math.round(50 * shade),
      isSnow ? 248 : isBand ? 148 : Math.round(62 * shade),
      isSnow ? 255 : isBand ? 255 : Math.round(88 * shade),
      isBand ? 1.06 : 0.98,
      0.99,
      isBand ? 0.62 : 0.24,
      0
    );
  }

  // Boy left arm holding warm glowing golden lantern + right arm reaching center to hold Girl's hand!
  b.addCapsule({ x: -0.44, y: 1.32, z: 0.04 }, { x: -0.84, y: 1.48, z: 0.22 }, 0.038, 0.026, 260, bOrig, 1, twigCol, 0.96, 0.99, 0.16, 0);
  // Blue mitten on left hand + hanging lantern
  b.addEllipsoid({ x: -0.86, y: 1.49, z: 0.23 }, 0.068, 0.062, 0.062, 130, bOrig, 1, () => [58, 146, 255], 1.0, 0.99, 0.35, 0);
  b.addCapsule({ x: -0.86, y: 1.47, z: 0.23 }, { x: -0.86, y: 1.35, z: 0.23 }, 0.015, 0.015, 50, bOrig, 1, () => [248, 210, 120], 0.94, 0.99, 0.7, 0);
  b.addEllipsoid(
    { x: -0.86, y: 1.18, z: 0.23 },
    0.1,
    0.135,
    0.1,
    760,
    bOrig,
    1,
    (_nx, ny) => [255, Math.round(212 + (1 - Math.abs(ny)) * 40), Math.round(86 + (1 - Math.abs(ny)) * 108)],
    1.18,
    1.0,
    1.0,
    4
  );

  // Boy right arm reaching inward to clasp Girl's hand at world x = -0.04, yLocal = 1.24, z = 0.28!
  b.addCapsule(
    { x: 0.44, y: 1.3, z: 0.08 },
    { x: 0.56, y: 1.24, z: 0.12 },
    0.038,
    0.028,
    220,
    bOrig,
    1,
    twigCol,
    0.96,
    0.99,
    0.16,
    0
  );
  // Boy's royal-blue mitten holding hands at center
  b.addEllipsoid({ x: 0.58, y: 1.23, z: 0.12 }, 0.072, 0.062, 0.064, 180, bOrig, 1, () => [56, 148, 255], 1.04, 1.0, 0.45, 0);

  // =========================================================================
  // 2. GIRL SNOWMAN (Right, x = 0.56, z = 0.18, ~14,100 particles!)
  // =========================================================================
  const gx = 0.56;
  const gz = 0.18;
  const gOrig: Vec3 = { x: gx, y: yShift, z: gz };

  // Bottom snowball + festive flared rosy-crimson winter skirt with fluffy white fur hem! (~4,800 particles)
  b.addEllipsoid({ x: 0, y: 0.3, z: 0 }, 0.59, 0.53, 0.58, 2600, gOrig, 1, (nx, ny, nz) => snowColor(nx, ny, nz, true), 0.98, 0.99, 0.24, 0);
  // Flared Christmas velvet dress skirt wrapping lower belly (yLocal = 0.20 -> 0.88)
  for (let i = 0; i < 2200; i++) {
    const u = rng(); // 0 bottom hem -> 1 waist
    const a = rng() * TAU;
    const pleat = 0.045 * Math.sin(a * 9) * (1 - u);
    const rad = (0.72 - u * 0.26) + pleat;
    const ly = 0.18 + u * 0.72;
    const isFurHem = u < 0.17;
    const isGoldTrim = u >= 0.17 && u < 0.23;
    const lit = clamp(0.74 + Math.cos(a - 0.7) * 0.28, 0.52, 1.15);
    b.add(
      gx + Math.cos(a) * rad,
      ly + yShift,
      gz + Math.sin(a) * rad,
      isFurHem ? 252 : isGoldTrim ? 255 : Math.round(clamp(238 * lit, 0, 255)),
      isFurHem ? 248 : isGoldTrim ? 222 : Math.round(clamp(68 * lit, 0, 255)),
      isFurHem ? 255 : isGoldTrim ? 128 : Math.round(clamp(124 * lit, 0, 255)),
      isFurHem ? 1.04 : 0.98,
      0.99,
      isFurHem ? 0.52 : isGoldTrim ? 0.82 : 0.3,
      0
    );
  }
  // Girl torso & head spheres
  b.addEllipsoid({ x: 0, y: 1.14, z: 0 }, 0.44, 0.42, 0.43, 2700, gOrig, 1, (nx, ny, nz) => snowColor(nx, ny, nz, true), 0.98, 0.99, 0.24, 0);
  b.addEllipsoid({ x: 0, y: 1.8, z: 0 }, 0.34, 0.33, 0.33, 2100, gOrig, 1, (nx, ny, nz) => snowColor(nx, ny, nz, true), 0.98, 0.99, 0.28, 0);

  // Girl sweet face: coal eyes + curved eyelashes + rosy blush cheeks + cute carrot nose + sweet smile!
  for (const es of [-1, 1]) {
    b.addEllipsoid(
      { x: es * 0.115, y: 1.89, z: 0.3 },
      0.04,
      0.042,
      0.034,
      75,
      gOrig,
      1,
      (nx, ny) => (nx < -0.2 && ny > 0.3 ? [255, 255, 255] : [26, 28, 42]),
      1.04,
      1.0,
      0.52,
      0
    );
    // Cute eyelashes flicking outward
    b.addCapsule(
      { x: es * 0.145, y: 1.92, z: 0.29 },
      { x: es * 0.19, y: 1.95, z: 0.27 },
      0.012,
      0.008,
      36,
      gOrig,
      1,
      () => [32, 34, 48],
      0.96,
      1.0,
      0.2,
      0
    );
    // Warm rosy blush cheeks
    b.addEllipsoid({ x: es * 0.19, y: 1.79, z: 0.27 }, 0.068, 0.042, 0.03, 75, gOrig, 1, () => [255, 134, 174], 0.96, 0.96, 0.3, 0);
  }
  // Cute carrot nose
  b.addCapsule(
    { x: 0, y: 1.82, z: 0.31 },
    { x: -0.03, y: 1.81, z: 0.59 },
    0.048,
    0.012,
    240,
    gOrig,
    1,
    (u, ny) => {
      const lit = clamp(0.75 + ny * 0.3 + u * 0.12, 0.55, 1.15);
      return [Math.round(clamp(255 * lit, 0, 255)), Math.round(clamp(118 * lit, 0, 255)), Math.round(32 * lit)];
    },
    1.02,
    1.0,
    0.34,
    0
  );
  // Sweet curved smile
  for (let m = -2; m <= 2; m++) {
    const ma = m * 0.22;
    b.addEllipsoid(
      { x: Math.sin(ma) * 0.16, y: 1.69 + m * m * 0.012, z: Math.cos(ma) * 0.3 },
      0.023,
      0.023,
      0.022,
      28,
      gOrig,
      1,
      () => [36, 36, 52],
      0.98,
      1.0,
      0.22,
      0
    );
  }
  // 2 pearl-gold bodice buttons on Girl's chest
  for (const gyBtn of [1.26, 1.04]) {
    b.addEllipsoid({ x: 0, y: gyBtn, z: 0.43 }, 0.038, 0.038, 0.03, 55, gOrig, 1, () => [255, 224, 146], 1.04, 1.0, 0.72, 0);
  }

  // Girl cozy rose-pink & creamy-white knitted scarf + fluttering tail (~1,400 particles)
  const gNeckY = 1.52;
  for (let i = 0; i < 980; i++) {
    const majorA = rng() * TAU;
    const minorA = rng() * TAU;
    const majR = 0.34;
    const minR = 0.098 * (0.78 + 0.22 * rng());
    const stripe = Math.floor(((majorA + Math.PI) / TAU) * 12) % 3 === 0;
    const lit = clamp(0.76 + Math.sin(minorA) * 0.24, 0.55, 1.12);
    b.add(
      gx + (majR + minR * Math.cos(minorA)) * Math.cos(majorA),
      gNeckY + minR * Math.sin(minorA) + yShift,
      gz + (majR + minR * Math.cos(minorA)) * Math.sin(majorA),
      stripe ? 255 : Math.round(clamp(252 * lit, 0, 255)),
      stripe ? 242 : Math.round(clamp(92 * lit, 0, 255)),
      stripe ? 248 : Math.round(clamp(154 * lit, 0, 255)),
      1.02,
      0.99,
      stripe ? 0.58 : 0.32,
      0
    );
  }
  for (let i = 0; i < 420; i++) {
    const u = rng();
    const w = (rng() - 0.5) * (0.14 + u * 0.05);
    const isWhite = u > 0.85 || Math.abs(u - 0.46) < 0.08;
    b.add(
      gx + 0.18 + u * 0.12 + w,
      gNeckY - 0.04 - u * 0.52 + yShift,
      gz + 0.33 + Math.sin(u * Math.PI) * 0.14,
      255,
      isWhite ? 242 : 98,
      isWhite ? 248 : 158,
      1.0,
      0.99,
      isWhite ? 0.6 : 0.3,
      0
    );
  }

  // Girl adorable rosy-pink knitted Winter Beanie Hat + fluffy white fur cuff + top pom-pom + cute side bow (~1,650 particles!)
  const tiltGirlHat = (p: Vec3): Vec3 => {
    const c = Math.cos(-0.14);
    const s = Math.sin(-0.14);
    return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z };
  };
  // Fluffy white ribbed fur cuff around forehead (~500 particles)
  for (let i = 0; i < 500; i++) {
    const majorA = rng() * TAU;
    const minorA = rng() * TAU;
    const pt = tiltGirlHat({
      x: (0.31 + 0.075 * Math.cos(minorA)) * Math.cos(majorA),
      y: 0.05 + 0.075 * Math.sin(minorA),
      z: (0.31 + 0.075 * Math.cos(minorA)) * Math.sin(majorA),
    });
    b.add(gx + pt.x, 2.04 + pt.y + yShift, gz + pt.z, 252, 248, 255, 1.04, 0.99, 0.52, 0);
  }
  // Rosy-strawberry knitted dome beanie (~750 particles)
  for (let i = 0; i < 750; i++) {
    const u = rng(); // 0 cuff -> 1 crown
    const a = rng() * TAU;
    const r = 0.32 * Math.cos(u * Math.PI * 0.48);
    const ly = 0.08 + Math.sin(u * Math.PI * 0.5) * 0.36;
    const pt = tiltGirlHat({ x: Math.cos(a) * r, y: ly, z: Math.sin(a) * r });
    const rib = 0.84 + 0.16 * Math.sin(a * 12);
    b.add(
      gx + pt.x,
      2.04 + pt.y + yShift,
      gz + pt.z,
      Math.round(clamp(255 * rib, 0, 255)),
      Math.round(clamp(96 * rib, 0, 255)),
      Math.round(clamp(162 * rib, 0, 255)),
      1.0,
      0.99,
      0.34,
      0
    );
  }
  // Fluffy snowy-white pom-pom on top of beanie (~220 particles)
  const pomPt = tiltGirlHat({ x: 0, y: 0.5, z: 0 });
  b.addEllipsoid(
    { x: pomPt.x, y: 2.04 + pomPt.y, z: pomPt.z },
    0.115,
    0.115,
    0.115,
    220,
    gOrig,
    1,
    () => [255, 252, 255],
    1.08,
    1.0,
    0.72,
    0
  );
  // Cute twin-loop golden-rose ribbon bow pinned on the side of Girl's beanie (~180 particles)
  for (let i = 0; i < 180; i++) {
    const loop = i % 2 === 0 ? 1 : -1;
    const a = rng() * TAU;
    const r = 0.055 + rng() * 0.035;
    b.add(
      gx + 0.28 + loop * 0.065 + Math.cos(a) * r,
      2.1 + Math.sin(a) * r * 0.72 + yShift,
      gz + 0.22 + (rng() - 0.5) * 0.03,
      255,
      214,
      128,
      1.08,
      1.0,
      0.86,
      4
    );
  }

  // Girl arms: Left arm reaches inward to clasp Boy's hand + Right arm waves happily!
  b.addCapsule(
    { x: -0.4, y: 1.24, z: 0.06 },
    { x: -0.54, y: 1.22, z: 0.1 },
    0.034,
    0.025,
    210,
    gOrig,
    1,
    twigCol,
    0.96,
    0.99,
    0.16,
    0
  );
  // Girl's rosy-pink mitten clasped right next to Boy's blue mitten!
  b.addEllipsoid({ x: -0.56, y: 1.22, z: 0.1 }, 0.068, 0.06, 0.062, 180, gOrig, 1, () => [255, 112, 174], 1.04, 1.0, 0.48, 0);

  // Girl right arm raised cheerfully + rosy-pink mitten
  b.addCapsule({ x: 0.4, y: 1.24, z: 0.05 }, { x: 0.78, y: 1.56, z: 0.14 }, 0.034, 0.025, 220, gOrig, 1, twigCol, 0.96, 0.99, 0.16, 0);
  b.addEllipsoid({ x: 0.8, y: 1.58, z: 0.15 }, 0.064, 0.058, 0.058, 140, gOrig, 1, () => [255, 112, 174], 1.02, 1.0, 0.45, 0);

  // =========================================================================
  // 3. SOFT WINTER STARLIGHT MOTES DRIFTING ABOVE THE TWO SNOWMEN (~480 particles!)
  // =========================================================================
  for (let i = 0; i < 480; i++) {
    const a = rng() * TAU;
    const rad = 0.65 + rng() * 1.45;
    const ly = 0.9 + rng() * 2.1;
    const warm = rng() < 0.48;
    b.add(
      Math.cos(a) * rad,
      ly + yShift,
      Math.sin(a) * rad,
      warm ? 255 : 210,
      warm ? 232 : 238,
      warm ? 156 : 255,
      0.8 + rng() * 0.42,
      0.86,
      0.95,
      4
    );
  }

  // =========================================================================
  // 4. VINTAGE GLOWING STREETLAMP ON LEFT & SNOW-DUSTED MINI PINE ON RIGHT (~11,400 particles!)
  // =========================================================================
  const lampX = -1.84;
  const lampZ = -0.3;
  b.addCapsule(
    { x: lampX, y: -0.2 + yShift, z: lampZ },
    { x: lampX, y: 2.18 + yShift, z: lampZ },
    0.095,
    0.048,
    1800,
    { x: 0, y: 0, z: 0 },
    1,
    (u, ny) => {
      const lit = clamp((0.68 + ny * 0.28) * (u < 0.12 ? 1.2 : 0.85), 0.45, 1.15);
      return [Math.round(74 * lit), Math.round(92 * lit), Math.round(122 * lit)];
    },
    0.96,
    0.99,
    0.25,
    0
  );
  b.addCapsule(
    { x: lampX - 0.2, y: 1.96 + yShift, z: lampZ },
    { x: lampX + 0.2, y: 1.96 + yShift, z: lampZ },
    0.028,
    0.028,
    200,
    { x: 0, y: 0, z: 0 },
    1,
    () => [92, 110, 142],
    0.94,
    0.99,
    0.3,
    0
  );
  b.addEllipsoid(
    { x: lampX, y: 2.42 + yShift, z: lampZ },
    0.185,
    0.215,
    0.185,
    1400,
    { x: 0, y: 0, z: 0 },
    1,
    (_nx, ny) => [255, Math.round(218 + (1 - Math.abs(ny)) * 34), Math.round(108 + (1 - Math.abs(ny)) * 102)],
    1.16,
    1.0,
    0.98,
    4
  );
  for (let i = 0; i < 650; i++) {
    const u = rng();
    const a = rng() * TAU;
    const rad = (1 - u) * 0.26;
    const isSnow = u > 0.35;
    b.add(
      lampX + Math.cos(a) * rad,
      2.62 + u * 0.2 + yShift,
      lampZ + Math.sin(a) * rad,
      isSnow ? 236 : 64,
      isSnow ? 248 : 78,
      isSnow ? 255 : 104,
      0.98,
      0.99,
      isSnow ? 0.5 : 0.24,
      0
    );
  }

  // Snow-dusted mini Christmas pine on the right
  addMiniChristmasTree(b, rng, 1.76, -0.34, yShift, 2.26, 0.68, theme.globeHighlight, {
    foliageN: 5400,
    garlandN: 800,
    baubleCount: 8,
    starN: 500,
    snowDusted: true,
  });
}

/**
 * GLOBE 3 (amethyst — "Warmth In December / Winter Cabin"):
 * Cozy fairytale Christmas wooden cabin with thick snow-covered pitched roof,
 * honey-gold glowing windows & Christmas wreath door, brick chimney puffing stardust smoke,
 * mini red-hat snowman, vintage streetlamp, and two snow-dusted mini pine trees!
 */
function buildWinterCabinGlobe(
  b: BufferBuilder,
  rng: () => number,
  theme: GiftTheme,
  yShift: number
): void {
  const cx = -0.28;
  const cz = -0.18;
  const baseFloor = -0.2;
  const halfW = 0.94;
  const wallH = 1.24;
  const halfD = 0.74;
  const roofPeakH = 1.06;

  // 1. COZY HORIZONTAL-LOG WOODEN CABIN WALLS + HONEY-GOLD WINDOWS + WREATH DOOR (~12,800 particles!)
  for (let i = 0; i < 12800; i++) {
    const face = i % 4; // 0: front (+Z), 1: back (-Z), 2: right (+X), 3: left (-X)
    const u = rng() * 2 - 1;
    const v = rng(); // 0..1 along wall height
    let lx = 0;
    let lz = 0;
    let ly = baseFloor + v * wallH;
    let shade = 1.0;
    let isWindow = false;
    let isWindowFrame = false;
    let isDoor = false;
    let isWreath = false;
    let isWreathBow = false;

    if (face === 0 || face === 1) {
      lx = u * halfW;
      lz = (face === 0 ? 1 : -1) * halfD;
      shade = face === 0 ? 1.06 : 0.72;

      if (face === 0) {
        // Front arched wooden door in center-left (lx in [-0.26, 0.26], ly in [-0.20, 0.72])
        if (Math.abs(lx) < 0.25 && v < 0.74) {
          isDoor = true;
          const wrDist = Math.hypot(lx, v - 0.5);
          if (wrDist > 0.085 && wrDist < 0.145) isWreath = true;
          if (Math.abs(lx) < 0.05 && Math.abs(v - 0.37) < 0.045) isWreathBow = true;
        }
        // Two glowing honey-gold mullioned windows flanking the door!
        for (const wx of [-0.58, 0.58]) {
          const dx = Math.abs(lx - wx);
          const dy = Math.abs(v - 0.54);
          if (dx < 0.2 && dy < 0.22) {
            if (dx > 0.165 || dy > 0.185 || dx < 0.022 || dy < 0.022) {
              isWindowFrame = true;
            } else {
              isWindow = true;
            }
          }
        }
      } else {
        // Cozy glowing back window too (visible when rotating 360°!)
        const dx = Math.abs(lx);
        const dy = Math.abs(v - 0.54);
        if (dx < 0.28 && dy < 0.22) {
          if (dx > 0.24 || dy > 0.185 || dx < 0.022 || dy < 0.022) isWindowFrame = true;
          else isWindow = true;
        }
      }
    } else {
      lx = (face === 2 ? 1 : -1) * halfW;
      lz = u * halfD;
      shade = face === 2 ? 0.94 : 0.8;
      // Glowing side windows on both left & right walls!
      const dz = Math.abs(lz);
      const dy = Math.abs(v - 0.54);
      if (dz < 0.24 && dy < 0.21) {
        if (dz > 0.2 || dy > 0.175 || dz < 0.022 || dy < 0.022) isWindowFrame = true;
        else isWindow = true;
      }
    }

    // Horizontal log-cabin timber shading + corner notches
    const logGroove = 0.82 + 0.18 * Math.sin(v * Math.PI * 16);
    const isCornerPost = Math.abs(u) > 0.91;

    let r: number;
    let g: number;
    let bl: number;
    let size = 0.96;
    let sparkle = 0.22;
    let role = 0;

    if (isWreathBow) {
      r = 246;
      g = 44;
      bl = 68;
      size = 1.08;
      sparkle = 0.72;
    } else if (isWreath) {
      r = 38;
      g = 176;
      bl = 78;
      size = 1.04;
      sparkle = 0.45;
    } else if (isWindow) {
      // Warm glowing honey-amber interior candlelight!
      r = 255;
      g = Math.round(212 + rng() * 32);
      bl = Math.round(92 + rng() * 58);
      size = 1.18;
      sparkle = 0.98;
      role = 4;
    } else if (isWindowFrame) {
      r = 238;
      g = 216;
      bl = 192;
      size = 1.0;
      sparkle = 0.36;
    } else if (isDoor) {
      const isKnob = Math.abs(lx - 0.16) < 0.032 && Math.abs(v - 0.36) < 0.035;
      r = isKnob ? 255 : Math.round(112 * shade);
      g = isKnob ? 224 : Math.round(62 * shade);
      bl = isKnob ? 112 : Math.round(34 * shade);
      sparkle = isKnob ? 0.92 : 0.2;
    } else {
      const baseMul = shade * logGroove * (isCornerPost ? 0.82 : 1.0);
      r = Math.round(clamp(166 * baseMul, 0, 255));
      g = Math.round(clamp(104 * baseMul, 0, 255));
      bl = Math.round(clamp(62 * baseMul, 0, 255));
    }

    b.add(cx + lx, ly + yShift, cz + lz, r, g, bl, size, 0.99, sparkle, role);
  }

  // Triangular Wooden Gable Walls + Circular Glowing Attic Window on front & back (~2,400 particles)
  for (let i = 0; i < 2400; i++) {
    const front = i % 2 === 0;
    const v = 1 - Math.sqrt(rng()); // uniform over triangle height 0..1
    const maxHalf = halfW * (1 - v);
    const lx = (rng() * 2 - 1) * maxHalf;
    const ly = baseFloor + wallH + v * roofPeakH;
    const lz = (front ? 1 : -1) * halfD;
    const atticDist = Math.hypot(lx, ly - (baseFloor + wallH + 0.42));
    const isAtticWin = atticDist < 0.19;
    const isAtticRim = atticDist >= 0.19 && atticDist < 0.23;
    const shade = front ? 1.02 : 0.72;
    b.add(
      cx + lx,
      ly + yShift,
      cz + lz,
      isAtticWin ? 255 : isAtticRim ? 236 : Math.round(156 * shade),
      isAtticWin ? 220 : isAtticRim ? 218 : Math.round(98 * shade),
      isAtticWin ? 108 : isAtticRim ? 202 : Math.round(58 * shade),
      isAtticWin ? 1.18 : 0.96,
      0.99,
      isAtticWin ? 0.98 : 0.24,
      isAtticWin ? 4 : 0
    );
  }

  // 2. THICK SNOW-COVERED PITCHED ROOF + SPARKLING EAVE ICICLES (~8,200 particles!)
  const eaveW = halfW + 0.26;
  const eaveD = halfD + 0.22;
  const roofBaseY = baseFloor + wallH - 0.12;
  const roofRidgeY = baseFloor + wallH + roofPeakH + 0.08;

  for (let i = 0; i < 7400; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const s = rng(); // 0 ridge -> 1 eave edge
    const uZ = rng() * 2 - 1;
    const lx = side * s * eaveW;
    const lz = uZ * eaveD;
    // Soft puffy snow blanket thickness on top of dark timber roof boards
    const snowDrift = 0.07 + 0.06 * Math.sin(uZ * 5.2 + side) * Math.sin(s * Math.PI);
    const thickLayer = rng();
    const isUnderRoof = thickLayer < 0.16;
    const ly =
      roofRidgeY -
      s * (roofRidgeY - roofBaseY) +
      (isUnderRoof ? -0.05 : thickLayer * snowDrift);

    const lit = clamp(0.76 + (1 - s) * 0.24 + (side < 0 ? 0.08 : -0.04), 0.56, 1.12);
    const isAmethystRim = !isUnderRoof && (s > 0.88 || Math.abs(uZ) > 0.9);
    b.add(
      cx + lx,
      ly + yShift,
      cz + lz,
      isUnderRoof ? 92 : isAmethystRim ? 244 : Math.round(clamp(232 * lit, 0, 255)),
      isUnderRoof ? 58 : isAmethystRim ? 236 : Math.round(clamp(236 * lit, 0, 255)),
      isUnderRoof ? 42 : 255,
      isAmethystRim ? 1.06 : 0.98,
      0.99,
      isAmethystRim ? 0.72 : 0.34,
      0
    );
  }
  // Twinkling icicles & warm fairy lights strung along the front & side roof eaves (~800 particles!)
  for (let i = 0; i < 800; i++) {
    const isFairy = i < 360;
    const side = i % 2 === 0 ? 1 : -1;
    if (isFairy) {
      // Warm honey-gold & lavender fairy lights lining the front triangular gable eave!
      const s = rng();
      const lx = side * s * eaveW;
      const ly = roofRidgeY - s * (roofRidgeY - roofBaseY) - 0.06;
      const gold = i % 3 !== 0;
      b.add(
        cx + lx,
        ly + yShift,
        cz + eaveD + 0.02,
        gold ? 255 : 226,
        gold ? 224 : 168,
        gold ? 116 : 255,
        1.24,
        1.0,
        0.98,
        4
      );
    } else {
      // Crystal icicles hanging from left & right snow eaves
      const uZ = rng() * 2 - 1;
      const drop = Math.pow(rng(), 1.4) * 0.24;
      b.add(
        cx + side * eaveW,
        roofBaseY - drop + yShift,
        cz + uZ * eaveD,
        214,
        236,
        255,
        0.9,
        0.95,
        0.72,
        0
      );
    }
  }

  // 3. STONE-BRICK CHIMNEY + CURLING STARDUST SMOKE RISING TO THE DOME (~3,600 particles!)
  const chimX = cx + 0.48;
  const chimZ = cz - 0.22;
  for (let i = 0; i < 1600; i++) {
    const face = i % 4;
    const u = rng() * 2 - 1;
    const v = rng();
    const chW = 0.18;
    const px = face < 2 ? chimX + u * chW : chimX + (face === 2 ? chW : -chW);
    const pz = face < 2 ? chimZ + (face === 0 ? chW : -chW) : chimZ + u * chW;
    const py = baseFloor + wallH + 0.45 + v * 0.92;
    const isCapSnow = v > 0.89;
    const brickShade = 0.78 + 0.22 * ((Math.floor(v * 9) + Math.floor((u + 1) * 3)) % 2);
    b.add(
      px,
      py + yShift,
      pz,
      isCapSnow ? 242 : Math.round(176 * brickShade),
      isCapSnow ? 244 : Math.round(88 * brickShade),
      isCapSnow ? 255 : Math.round(78 * brickShade),
      isCapSnow ? 1.06 : 0.96,
      0.99,
      isCapSnow ? 0.55 : 0.22,
      0
    );
  }
  // Magical curling stardust smoke ribbon rising gracefully from the chimney (~2,000 particles!)
  for (let i = 0; i < 2000; i++) {
    const u = Math.pow(rng(), 0.92); // 0 chimney mouth -> 1 high dome cloud
    const puffR = 0.08 + u * 0.44;
    const swirlA = u * 7.2 + rng() * TAU;
    const sx = chimX + Math.sin(u * 4.2) * 0.26 + Math.cos(swirlA) * puffR * rng();
    const sy = baseFloor + wallH + 1.42 + u * 1.48;
    const sz = chimZ + Math.cos(u * 3.6) * 0.16 + Math.sin(swirlA) * puffR * rng();
    const isStarSpark = rng() < 0.34;
    const isGold = rng() < 0.45;
    b.add(
      sx,
      sy + yShift,
      sz,
      isStarSpark ? (isGold ? 255 : 226) : 234,
      isStarSpark ? (isGold ? 226 : 186) : 228,
      isStarSpark ? (isGold ? 132 : 255) : 255,
      isStarSpark ? 1.15 : 0.84 + u * 0.22,
      clamp(0.95 - u * 0.42, 0.38, 0.96),
      isStarSpark ? 0.98 : 0.5,
      isStarSpark ? 4 : 0
    );
  }

  // 4. MINI RED-HAT SNOWMAN STANDING CHEERFULLY IN FRONT OF THE CABIN (x = 0.96, z = 0.72, ~3,400 particles!)
  const smOrig: Vec3 = { x: 0.96, y: yShift, z: 0.72 };
  const miniSnow = (_nx: number, ny: number, nz: number): [number, number, number] => {
    const lit = clamp(0.66 + ny * 0.35 + nz * 0.32, 0.48, 1.08);
    return [Math.round(clamp(176 + 78 * lit, 0, 255)), Math.round(clamp(204 + 50 * lit, 0, 255)), 255];
  };
  b.addEllipsoid({ x: 0, y: 0.16, z: 0 }, 0.36, 0.32, 0.35, 1100, smOrig, 1, miniSnow, 0.96, 0.99, 0.26, 0);
  b.addEllipsoid({ x: 0, y: 0.64, z: 0 }, 0.26, 0.24, 0.25, 800, smOrig, 1, miniSnow, 0.96, 0.99, 0.26, 0);
  b.addEllipsoid({ x: 0, y: 1.02, z: 0 }, 0.19, 0.19, 0.19, 550, smOrig, 1, miniSnow, 0.96, 0.99, 0.28, 0);
  // Mini carrot nose & coal eyes
  b.addCapsule({ x: 0, y: 1.02, z: 0.18 }, { x: 0.02, y: 1.01, z: 0.35 }, 0.032, 0.008, 110, smOrig, 1, () => [255, 122, 28], 1.0, 1.0, 0.35, 0);
  for (const es of [-1, 1]) {
    b.addEllipsoid({ x: es * 0.07, y: 1.07, z: 0.17 }, 0.024, 0.024, 0.02, 30, smOrig, 1, () => [28, 30, 44], 1.0, 1.0, 0.3, 0);
  }
  // Red knitted scarf around mini snowman neck (~320 particles)
  for (let i = 0; i < 320; i++) {
    const a = rng() * TAU;
    const m = rng() * TAU;
    const gold = i % 5 === 0;
    b.add(
      smOrig.x + (0.2 + 0.055 * Math.cos(m)) * Math.cos(a),
      0.86 + 0.055 * Math.sin(m) + yShift,
      smOrig.z + (0.2 + 0.055 * Math.cos(m)) * Math.sin(a),
      gold ? 255 : 238,
      gold ? 216 : 42,
      gold ? 112 : 66,
      1.0,
      0.99,
      gold ? 0.7 : 0.3,
      0
    );
  }
  // Red Santa-style pointed hat with white fur brim & pom-pom (~460 particles)
  for (let i = 0; i < 360; i++) {
    const u = rng();
    const a = rng() * TAU;
    const r = 0.2 * (1 - u * 0.82);
    const isBrim = u < 0.24;
    b.add(
      smOrig.x + Math.cos(a) * r + u * 0.08,
      1.16 + u * 0.34 + yShift,
      smOrig.z + Math.sin(a) * r,
      isBrim ? 252 : 242,
      isBrim ? 250 : 38,
      isBrim ? 255 : 58,
      1.02,
      0.99,
      isBrim ? 0.55 : 0.32,
      0
    );
  }
  b.addEllipsoid({ x: 0.1, y: 1.51, z: 0 }, 0.055, 0.055, 0.055, 100, smOrig, 1, () => [255, 252, 255], 1.08, 1.0, 0.75, 0);

  // 5. VINTAGE GLOWING STREETLAMP (Left front, x = -1.68, z = 0.44, ~3,400 particles!)
  const lampX = -1.68;
  const lampZ = 0.44;
  b.addCapsule(
    { x: lampX, y: -0.2 + yShift, z: lampZ },
    { x: lampX, y: 1.98 + yShift, z: lampZ },
    0.085,
    0.044,
    1450,
    { x: 0, y: 0, z: 0 },
    1,
    (_u, ny) => {
      const lit = clamp(0.68 + ny * 0.28, 0.48, 1.1);
      return [Math.round(78 * lit), Math.round(74 * lit), Math.round(108 * lit)];
    },
    0.96,
    0.99,
    0.25,
    0
  );
  b.addEllipsoid(
    { x: lampX, y: 2.22 + yShift, z: lampZ },
    0.175,
    0.2,
    0.175,
    1350,
    { x: 0, y: 0, z: 0 },
    1,
    (_nx, ny) => [255, Math.round(216 + (1 - Math.abs(ny)) * 36), Math.round(98 + (1 - Math.abs(ny)) * 102)],
    1.18,
    1.0,
    0.98,
    4
  );
  for (let i = 0; i < 600; i++) {
    const u = rng();
    const a = rng() * TAU;
    const rad = (1 - u) * 0.24;
    const isSnow = u > 0.32;
    b.add(
      lampX + Math.cos(a) * rad,
      2.4 + u * 0.19 + yShift,
      lampZ + Math.sin(a) * rad,
      isSnow ? 242 : 70,
      isSnow ? 244 : 68,
      isSnow ? 255 : 98,
      0.98,
      0.99,
      isSnow ? 0.52 : 0.24,
      0
    );
  }

  // 6. TWO SNOW-DUSTED MINI PINE TREES FLANKING THE CABIN (~6,700 particles!)
  addMiniChristmasTree(b, rng, 1.56, -0.22, yShift, 2.2, 0.66, theme.globeHighlight, {
    foliageN: 3100,
    garlandN: 450,
    baubleCount: 6,
    starN: 320,
    snowDusted: true,
  });
  addMiniChristmasTree(b, rng, -1.66, -0.68, yShift, 1.9, 0.56, [224, 168, 255], {
    foliageN: 2200,
    garlandN: 300,
    baubleCount: 4,
    starN: 240,
    snowDusted: true,
  });
}

/**
 * GLOBE 4 (emerald — "Wish Upon 2026 / Starlit Ferris Wheel"):
 * 3D Starlit Ferris Wheel spinning smoothly on GPU (roleId 8.0 rim/spokes, roleId 9.0 12 upright glowing cabins!)
 * supported by champagne-steel A-frame towers beside a snow-dusted mini Christmas Tree!
 */
function buildFerrisWheelGlobe(
  b: BufferBuilder,
  rng: () => number,
  theme: GiftTheme,
  yShift: number
): void {
  // MUST match HERO_VERTEX_SHADER roleId 8.0 & 9.0 constants exactly!
  const hubX = -0.35;
  const hubY = 0.68; // Already in world Y (shifted)!
  const wheelR = 1.62;
  const floorY = -0.21 + yShift; // -1.56

  // 1. Solid Stationary A-Frame Steel-Champagne Support Towers + Glowing Central Hub (~5,800 particles!)
  const legCol = (_u: number, ny: number): [number, number, number] => {
    const lit = clamp(0.75 + ny * 0.25, 0.55, 1.12);
    return [Math.round(clamp(238 * lit, 0, 255)), Math.round(clamp(206 * lit, 0, 255)), Math.round(clamp(138 * lit, 0, 255))];
  };
  for (const zSide of [-0.36, 0.36]) {
    // Left & right A-frame diagonal legs
    b.addCapsule(
      { x: hubX - 1.02, y: floorY, z: zSide * 1.18 },
      { x: hubX, y: hubY, z: zSide },
      0.068,
      0.052,
      1050,
      { x: 0, y: 0, z: 0 },
      1,
      legCol,
      0.98,
      0.99,
      0.34,
      0
    );
    b.addCapsule(
      { x: hubX + 1.02, y: floorY, z: zSide * 1.18 },
      { x: hubX, y: hubY, z: zSide },
      0.068,
      0.052,
      1050,
      { x: 0, y: 0, z: 0 },
      1,
      legCol,
      0.98,
      0.99,
      0.34,
      0
    );
    // Horizontal cross-brace on A-frame
    b.addCapsule(
      { x: hubX - 0.68, y: floorY + 0.72, z: zSide * 1.1 },
      { x: hubX + 0.68, y: floorY + 0.72, z: zSide * 1.1 },
      0.036,
      0.036,
      360,
      { x: 0, y: 0, z: 0 },
      1,
      () => [130, 232, 212],
      0.94,
      0.99,
      0.48,
      0
    );
  }
  // Central Axle Cylinder + Glowing Emerald-Gold Starburst Hub Medallion (~880 particles)
  b.addCapsule(
    { x: hubX, y: hubY, z: -0.44 },
    { x: hubX, y: hubY, z: 0.44 },
    0.11,
    0.11,
    380,
    { x: 0, y: 0, z: 0 },
    1,
    () => [255, 224, 128],
    1.04,
    1.0,
    0.85,
    0
  );
  for (let i = 0; i < 500; i++) {
    const a = rng() * TAU;
    const rad = 0.26 * Math.sqrt(rng());
    const side = i % 2 === 0 ? 0.28 : -0.28;
    const isRing = rad > 0.19;
    b.add(
      hubX + Math.cos(a) * rad,
      hubY + Math.sin(a) * rad,
      side,
      isRing ? 98 : 255,
      isRing ? 248 : 234,
      isRing ? 226 : 148,
      1.16,
      1.0,
      0.96,
      4
    );
  }

  // 2. SPINNING DOUBLE WHEEL RIMS + INNER DECORATIVE RING + 12 RADIAL SPOKES (roleId = 8.0, ~12,600 particles!)
  // Front & Back outer main rims (r = 1.62, z = +/-0.20, ~5,000 particles)
  for (const zRim of [-0.2, 0.2]) {
    for (let i = 0; i < 2500; i++) {
      const a = (i / 2500) * TAU + (rng() - 0.5) * 0.01;
      const dr = (rng() - 0.5) * 0.075;
      const dz = (rng() - 0.5) * 0.045;
      const isBulb = i % 16 === 0;
      b.add(
        hubX + Math.cos(a) * (wheelR + dr),
        hubY + Math.sin(a) * (wheelR + dr),
        zRim + dz,
        isBulb ? 102 : 255,
        isBulb ? 252 : 222,
        isBulb ? 228 : 118,
        isBulb ? 1.24 : 0.98,
        1.0,
        isBulb ? 0.98 : 0.62,
        8
      );
    }
  }
  // Inner concentric turquoise-gold structural ring (r = 1.04, z = +/-0.16, ~2,400 particles)
  for (const zRim of [-0.16, 0.16]) {
    for (let i = 0; i < 1200; i++) {
      const a = (i / 1200) * TAU;
      const dr = (rng() - 0.5) * 0.055;
      b.add(
        hubX + Math.cos(a) * (1.04 + dr),
        hubY + Math.sin(a) * (1.04 + dr),
        zRim,
        92,
        242,
        214,
        0.96,
        0.99,
        0.72,
        8
      );
    }
  }
  // 12 Double Radial Spokes + Cross-Struts between front & back rims (~5,200 particles, roleId = 8.0!)
  for (let s = 0; s < 12; s++) {
    const ang = (s * TAU) / 12;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    for (const zSpoke of [-0.2, 0.2]) {
      for (let k = 0; k < 180; k++) {
        const u = 0.14 + (k / 179) * 0.86;
        const r = u * wheelR;
        const j = (rng() - 0.5) * 0.025;
        const isGold = k % 4 !== 0;
        b.add(
          hubX + ca * r - sa * j,
          hubY + sa * r + ca * j,
          zSpoke,
          isGold ? 255 : 112,
          isGold ? 224 : 246,
          isGold ? 132 : 222,
          0.94,
          0.98,
          0.6,
          8
        );
      }
    }
    // Cross-axle bar holding each cabin pivot at r = wheelR
    for (let k = 0; k < 70; k++) {
      const u = (k / 69) * 2 - 1;
      b.add(
        hubX + ca * wheelR,
        hubY + sa * wheelR,
        u * 0.21,
        255,
        232,
        156,
        0.96,
        0.99,
        0.78,
        8
      );
    }
  }

  // 3. 12 UPRIGHT GRAVITY-HANGING GLOWING GONDOLA CABINS (roleId = 9.0, 12 x 950 = 11,400 particles!)
  const cabinPalettes: [number, number, number][] = [
    [255, 204, 68],  // warm champagne gold
    [62, 236, 212],  // luminous turquoise
    [76, 228, 152],  // festive emerald mint
    [255, 134, 174], // romantic rose-coral
  ];
  for (let cIdx = 0; cIdx < 12; cIdx++) {
    const ang0 = (cIdx * TAU) / 12;
    const c0x = hubX + Math.cos(ang0) * wheelR;
    const c0y = hubY + Math.sin(ang0) * wheelR;
    const cabinNorm = (cIdx + 0.5) / 12;
    const hullCol = cabinPalettes[cIdx % cabinPalettes.length] ?? [255, 204, 68];

    // Suspension hanger rod (70 particles, y = 0 -> -0.09)
    for (let k = 0; k < 70; k++) {
      const u = k / 69;
      b.add(
        c0x + (rng() - 0.5) * 0.018,
        c0y - u * 0.095,
        (rng() - 0.5) * 0.018,
        255,
        232,
        152,
        0.94,
        0.99,
        0.72,
        9,
        [rng(), rng(), rng(), cabinNorm]
      );
    }

    // Rounded glowing carnival lantern-gondola cabin (880 particles, centered at c0y - 0.23)
    for (let k = 0; k < 880; k++) {
      const u = rng() * TAU;
      const v = Math.acos(2 * rng() - 1);
      const shell = 0.85 + 0.15 * rng();
      const nx = Math.sin(v) * Math.cos(u);
      const ny = Math.cos(v);
      const nz = Math.sin(v) * Math.sin(u);

      // Panoramic warm-lit glowing windows around the middle band!
      const isWindow = ny > -0.18 && ny < 0.36 && Math.abs(Math.sin(u * 2)) > 0.24;
      const isRoofTrim = Math.abs(ny - 0.42) < 0.1;
      const shade = clamp(0.68 + ny * 0.32 + nz * 0.2, 0.45, 1.15);

      const r = isWindow ? 255 : isRoofTrim ? 255 : Math.round(clamp(hullCol[0] * shade, 0, 255));
      const g = isWindow ? 244 : isRoofTrim ? 236 : Math.round(clamp(hullCol[1] * shade, 0, 255));
      const bl = isWindow ? 182 : isRoofTrim ? 168 : Math.round(clamp(hullCol[2] * shade, 0, 255));

      b.add(
        c0x + nx * 0.185 * shell,
        c0y - 0.25 + ny * 0.195 * shell,
        nz * 0.175 * shell,
        r,
        g,
        bl,
        isWindow ? 1.2 : 1.02,
        1.0,
        isWindow ? 0.98 : 0.48,
        9,
        [rng(), rng(), rng(), cabinNorm]
      );
    }
  }

  // 4. Festive Snow-Dusted Mini Christmas Tree beside the Ferris Wheel (x = 1.78, z = -0.40, ~10,400 particles!)
  addMiniChristmasTree(b, rng, 1.78, -0.4, yShift, 2.22, 0.72, theme.globeHighlight, {
    foliageN: 7700,
    garlandN: 1050,
    baubleCount: 10,
    starN: 650,
    snowDusted: true,
  });
}

/**
 * ACT 3 & 4 (56,000 SOLID MICRO-PARTICLES):
 * Dispatches to 4 completely unique 3D sculpted Snow Globes — one per gift box!
 * - crimson:  Only For You (Crystal Christmas Tulip + Floating Rose-Gold Hearts)
 * - sapphire: Peaceful Winter (Snowman Couple Holding Hands + Floating Heart + Streetlamp + Mini Pine)
 * - amethyst: Warmth In December (Winter Cabin with Snow Roof, Glowing Windows, Stardust Chimney, Mini Snowman & 2 Pines)
 * - emerald:  Wish Upon 2026 (GPU-Spinning 3D Starlit Ferris Wheel + 12 Upright Cabins + Mini Tree)
 */
export function buildGlobeBuffer(theme: GiftTheme): ParticleSceneBuffer {
  const seedBase =
    theme.id === 'crimson'
      ? 812100
      : theme.id === 'sapphire'
        ? 812200
        : theme.id === 'emerald'
          ? 812400
          : 812300;
  const b = new BufferBuilder(seedBase);
  const rng = createRng(seedBase + 1);
  const yShift = -1.35;

  if (theme.id === 'crimson') {
    buildTulipGlobe(b, rng, yShift);
  } else if (theme.id === 'sapphire') {
    buildSnowmanGlobe(b, rng, theme, yShift);
  } else if (theme.id === 'emerald') {
    buildFerrisWheelGlobe(b, rng, theme, yShift);
  } else {
    buildWinterCabinGlobe(b, rng, theme, yShift);
  }

  addGlobePedestalAndSnow(b, rng, yShift, theme.snowTint);
  b.fillHidden();
  return b.build();
}

/**
 * ADDITIVE FX LAYER (18,000 particles):
 * 1. Spherical Swirling Snowfall (2,400 — subtly tinted per gift theme!)
 * 2. Translucent Fresnel Glass Snow Globe Dome (5,500)
 * 3. Full 360° Spherical Ambient Starfield (2,000)
 * 4. Act 4 Celebratory Fireworks (2,400)
 * 5. Act 2 Circling Santa Golden Stardust Trail (1,200)
 * 6. Act 1 Intertwined Double-Helix Golden Ribbon + 4-Point Star Sparkle Trail (4,500)
 */
export function buildFxBuffer(theme: GiftTheme): ParticleSceneBuffer {
  const b = new BufferBuilder(998877, FX_PARTICLE_COUNT);
  const rng = createRng(998878);

  // Kind 1: Spherical Snowfall (2,400 — themed crystal tint!)
  for (let i = 0; i < 2400; i++) {
    const sA = rng();
    const sB = rng();
    const sC = rng();
    const sD = rng();
    const pureWhite = sD > 0.65;
    b.add(
      0,
      0,
      0,
      pureWhite ? 248 : theme.snowTint[0],
      pureWhite ? 251 : theme.snowTint[1],
      pureWhite ? 255 : theme.snowTint[2],
      0.78 + sD * 0.52,
      0.86,
      0.82,
      1,
      [sA, sB, sC, sD]
    );
  }

  // Kind 2: Translucent Fresnel Glass Dome Shell (5,500)
  const R = 3.38;
  const centerY = 1.61 - 1.35;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 5500; i++) {
    const ny = 1 - (i / 5499) * 1.56;
    if (ny < -0.55) continue;
    const ringR = Math.sqrt(Math.max(0, 1 - ny * ny));
    const theta = goldenAngle * i;
    b.add(
      Math.cos(theta) * ringR * R,
      centerY + ny * R,
      Math.sin(theta) * ringR * R,
      168,
      224,
      255,
      0.86,
      0.9,
      0.55,
      2
    );
  }

  // Kind 3: Full 360° Spherical Cosmic Starfield Dome (R = 24..46 in ALL directions — zero split when rotating 360°!)
  const starPalette: [number, number, number][] = [
    [245, 248, 255],
    [255, 232, 180],
    [178, 218, 255],
    [255, 198, 224],
  ];
  for (let i = 0; i < 2000; i++) {
    const col = starPalette[Math.floor(rng() * starPalette.length)] ?? [245, 248, 255];
    const isHero = rng() < 0.16;
    const u = rng() * 2 - 1;
    const theta = rng() * TAU;
    const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
    const dist = 24 + rng() * 22;
    b.add(
      dist * sinPhi * Math.cos(theta),
      dist * u,
      dist * sinPhi * Math.sin(theta),
      col[0],
      col[1],
      col[2],
      isHero ? 2.65 : 1.25 + rng() * 0.75,
      isHero ? 0.96 : 0.62 + rng() * 0.34,
      isHero ? 0.98 : 0.52,
      3
    );
  }

  // Kind 4: Celebratory Stardust Fireworks for Act 4 Letter Mode (2,400)
  for (let i = 0; i < 2400; i++) {
    const col = theme.fireworkColors[i % theme.fireworkColors.length] ?? [255, 217, 125];
    const shellSlot = ((i % 4) + 0.5) / 4;
    b.add(0, 0, 0, col[0], col[1], col[2], 1.22, 0.95, 1.0, 4, [rng(), rng(), rng(), shellSlot]);
  }

  // Kind 5: Act 2 Circling Santa Golden Stardust Trail (1,200)
  for (let i = 0; i < 1200; i++) {
    const gold = rng() > 0.25;
    b.add(
      0,
      0,
      0,
      gold ? 255 : 220,
      gold ? 226 : 244,
      gold ? 128 : 255,
      0.85 + rng() * 0.65,
      0.95,
      0.96,
      5
    );
  }

  // Kind 6: Act 1 Intertwined Double-Helix Golden Ribbon + 4-Point Star Sparkle Trail (remaining ~4,500!)
  while (b.remaining > 0) {
    const toneRoll = rng();
    const col: [number, number, number] =
      toneRoll < 0.64
        ? [255, 224, 130] // Warm luminous champagne gold ribbon & stars
        : toneRoll < 0.86
          ? [255, 246, 206] // Bright starlight cream-gold
          : [198, 232, 255]; // Subtle icy moonlit accent
    const isBigStar = rng() < 0.28;
    b.add(
      0,
      0,
      0,
      col[0],
      col[1],
      col[2],
      isBigStar ? 1.35 + rng() * 0.85 : 0.62 + rng() * 0.45,
      0.94,
      0.98,
      6
    );
  }

  return b.build();
}

export function getGiftOrder(): readonly GiftId[] {
  return GIFT_ORDER;
}
