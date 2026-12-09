export const TAU = Math.PI * 2;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Camera3D {
  eye: Vec3;
  target: Vec3;
  fov: number;
}

export interface Projected2D {
  sx: number;
  sy: number;
  depth: number;
  scale: number;
  visible: boolean;
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Exact span(t, start, end) choreography helper from ascii_christmas_hcmc.py */
export function span(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp((t - start) / (end - start), 0, 1);
}

export function smoothstep(t: number): number {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

export function easeOutCubic(t: number): number {
  const u = clamp(t, 0, 1);
  return 1 - (1 - u) ** 3;
}

export function easeOutBack(t: number): number {
  const u = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (u - 1) ** 3 + c1 * (u - 1) ** 2;
}

/** Deterministic Mulberry32 PRNG for reproducible point clouds & snowfields */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Exact tiered pine radius formula extracted from ascii_christmas_hcmc.py:
 *   tiers = 5 * height % 1
 *   profile = .62 + .38 * (1 - tiers)**2
 *   return 1.04 * (1 - height)**.76 * profile
 */
export function treeRadius(height: number): number {
  const h = clamp(height, 0, 1);
  const tiers = (5 * h) % 1;
  const profile = 0.62 + 0.38 * (1 - tiers) ** 2;
  return 1.04 * (1 - h) ** 0.76 * profile;
}

/**
 * Exact spherical-dome snowfall physics extracted from ascii_christmas_hcmc.py:
 *   radius = 3.26 * sqrt(a)
 *   angle = TAU * b + .43 * t + .36 * sin(t)
 *   ceiling = 1.61 + sqrt(3.34^2 - radius^2)
 *   fall = (c + t * (.14 + .20 * d)) % 1
 *   y = ceiling - fall * (ceiling + .22)
 */
export function snowfallPosition(
  a: number,
  b: number,
  c: number,
  d: number,
  t: number,
  swirlExtra = 0
): Vec3 {
  const radius = 3.26 * Math.sqrt(clamp(a, 0, 1));
  const angle = TAU * b + 0.43 * t + 0.36 * Math.sin(t) + swirlExtra;
  const x = radius * Math.cos(angle);
  const z = radius * Math.sin(angle);
  const ceiling = 1.61 + Math.sqrt(Math.max(0.01, 3.34 * 3.34 - radius * radius));
  const fall = (c + t * (0.14 + 0.2 * d)) % 1;
  const y = ceiling - fall * (ceiling + 0.22);
  return { x, y, z };
}

/** Catenary-sag interpolation from santa.py reins: p - sag * u * (1 - u) */
export function catenaryPoint(a: Vec3, b: Vec3, u: number, sag: number): Vec3 {
  return {
    x: lerp(a.x, b.x, u),
    y: lerp(a.y, b.y, u) - sag * u * (1 - u),
    z: lerp(a.z, b.z, u),
  };
}

export function rotateY(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c };
}

export function rotateX(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
}

export function rotateZ(p: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z };
}

export interface CameraBasis {
  eye: Vec3;
  right: Vec3;
  up: Vec3;
  fwd: Vec3;
  focal: number;
  cx: number;
  cy: number;
}

export function buildCameraBasis(
  camera: Camera3D,
  width: number,
  height: number,
  centerOffsetY = 0
): CameraBasis {
  const fx = camera.target.x - camera.eye.x;
  const fy = camera.target.y - camera.eye.y;
  const fz = camera.target.z - camera.eye.z;
  const fLen = Math.hypot(fx, fy, fz) || 1;
  const fwd: Vec3 = { x: fx / fLen, y: fy / fLen, z: fz / fLen };

  // Standard right-handed screen right: cross(worldUp(0,1,0), fwd) -> (+fwd.z, 0, -fwd.x)
  // For eye at (0, y, -13) looking toward (0, y, 0), fwd=(0,0,+1) => right=(+1,0,0), up=(0,+1,0)
  let rx = fwd.z;
  let rz = -fwd.x;
  const rLen = Math.hypot(rx, rz) || 1;
  rx /= rLen;
  rz /= rLen;
  const right: Vec3 = { x: rx, y: 0, z: rz };

  // up = cross(fwd, right)
  const up: Vec3 = {
    x: fwd.y * right.z - fwd.z * right.y,
    y: fwd.z * right.x - fwd.x * right.z,
    z: fwd.x * right.y - fwd.y * right.x,
  };

  const minDim = Math.min(width, height);
  const focal = (minDim * 0.5) / Math.tan((camera.fov * Math.PI) / 360);

  return {
    eye: camera.eye,
    right,
    up,
    fwd,
    focal,
    cx: width * 0.5,
    cy: height * 0.5 + centerOffsetY,
  };
}

export function projectPoint(p: Vec3, basis: CameraBasis): Projected2D {
  const dx = p.x - basis.eye.x;
  const dy = p.y - basis.eye.y;
  const dz = p.z - basis.eye.z;

  const cz = dx * basis.fwd.x + dy * basis.fwd.y + dz * basis.fwd.z;
  if (cz <= 0.35) {
    return { sx: 0, sy: 0, depth: cz, scale: 0, visible: false };
  }
  const cx = dx * basis.right.x + dy * basis.right.y + dz * basis.right.z;
  const cy = dx * basis.up.x + dy * basis.up.y + dz * basis.up.z;

  const scale = basis.focal / cz;
  return {
    sx: basis.cx + cx * scale,
    sy: basis.cy - cy * scale,
    depth: cz,
    scale,
    visible: true,
  };
}
