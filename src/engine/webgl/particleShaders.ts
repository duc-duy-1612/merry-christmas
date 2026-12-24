export const HERO_VERTEX_SHADER = /* glsl */ `
precision highp float;

attribute vec3 aTargetPos;
attribute vec3 aStartColor;
attribute vec3 aTargetColor;
attribute vec4 aStartMeta;   // x: size, y: alpha, z: sparkle, w: roleId
attribute vec4 aTargetMeta;  // x: size, y: alpha, z: sparkle, w: roleId
attribute vec4 aSeed;        // x: phase (0..1), y: aux1 (0..1), z: aux2 (0..1), w: aux3 (0..1)

uniform float uTime;
uniform float uSceneTime;
uniform float uMorph;
uniform float uSwirlStrength;
uniform float uPixelRatio;
uniform float uPointScale;
uniform float uIdleAmp;
uniform float uHoveredGift;    // -1 none, 0..3
uniform float uOpeningGift;    // -1 none, 0..3
uniform float uOpenProgress;   // 0..1
uniform float uSkipGiftDrop;   // 1.0 if returning to pick another gift
uniform float uGlobeDim;       // 1.0 full, 0.45 dimmed behind letter
uniform float uCoreMix;        // 0.0 full solid particles, 1.0 fine crystal stardust coating over solid 3D mesh core
uniform float uReducedMotion;

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

float easeInOutCubic(float t) {
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
}

float easeOutCubic(float t) {
  return 1.0 - pow(1.0 - clamp(t, 0.0, 1.0), 3.0);
}

vec3 rotX(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
}

vec3 rotY(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
}

vec3 rotZ(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z);
}

vec3 giftAnchorPos(float giftIdx) {
  if (giftIdx < 0.5) return vec3(sin(-0.96) * 2.52, -2.31, cos(-0.96) * 2.52);
  if (giftIdx < 1.5) return vec3(sin(-0.33) * 2.74, -2.31, cos(-0.33) * 2.74);
  if (giftIdx < 2.5) return vec3(sin(0.34) * 2.72, -2.31, cos(0.34) * 2.72);
  return vec3(sin(0.98) * 2.52, -2.31, cos(0.98) * 2.52);
}

// Compute Santa's circling 3D flight position around the tree in Act 2 at any time sT
vec3 santaCirclePos(float sT) {
  float u = clamp((sT - 1.2) / 4.6, 0.0, 1.0);
  // Swoops down from high upper-left, circles around the tree, then rises away
  float ang = -1.9 + u * 5.6;
  float rad = mix(6.8, 3.45, sin(u * PI)) + (1.0 - sin(u * PI)) * 1.8;
  float y = mix(4.8, 1.55, sin(clamp(u * 1.15, 0.0, 1.0) * PI)) + (u > 0.78 ? (u - 0.78) * 14.0 : 0.0);
  return vec3(cos(ang) * rad, y, sin(ang) * rad);
}

vec3 applyRoleMotion(vec3 p, float role, inout float alpha, inout float size, inout float sparkle) {
  float mScale = uReducedMotion > 0.5 ? 0.15 : 1.0;

  // Role 2.0: Orbiting Holographic Reindeer around the Christmas Tree (appears once gifts land!)
  if (role > 1.5 && role < 2.5) {
    float appear = uSkipGiftDrop > 0.5 ? 1.0 : clamp((uSceneTime - 4.7) / 0.9, 0.0, 1.0);
    alpha *= appear;
    float orbitAng = uTime * 0.75 * mScale;
    float gallop = sin(uTime * 9.0 * mScale) * 0.1;
    vec3 local = p;
    local.y += gallop;
    vec3 rotated = rotY(local, -orbitAng - PI * 0.5);
    float orbitR = 3.05;
    vec3 center = vec3(cos(orbitAng) * orbitR, -0.75 + sin(uTime * 2.5) * 0.2, sin(orbitAng) * orbitR);
    return center + rotated;
  }

  // Role 7.0: Orbiting Snowman running OPPOSITE (180° / +PI) to the Reindeer around the Christmas Tree!
  if (role > 6.5 && role < 7.5) {
    float appear = uSkipGiftDrop > 0.5 ? 1.0 : clamp((uSceneTime - 4.7) / 0.9, 0.0, 1.0);
    alpha *= appear;
    float orbitAng = uTime * 0.75 * mScale + PI;
    float hop = abs(sin(uTime * 5.4 * mScale)) * 0.24 * mScale;
    float waddle = sin(uTime * 5.4 * mScale) * 0.14 * mScale;
    vec3 local = rotX(p, waddle);
    local.y += hop;
    vec3 rotated = rotY(local, -orbitAng - PI * 0.5);
    float orbitR = 3.05;
    vec3 center = vec3(cos(orbitAng) * orbitR, -1.28, sin(orbitAng) * orbitR);
    return center + rotated;
  }

  // Role 3.0: Lively, brisk Santa Sleigh & Galloping Reindeer flight in Act 1!
  if (role > 2.5 && role < 3.5) {
    float ph = uTime * 5.6 * mScale - p.x * 0.55;
    vec3 shifted = p;
    shifted.y += (sin(uTime * 5.6 * mScale) * 0.16 + sin(ph) * 0.05) * mScale;
    // Brisk, confident flight across the moonlit sky then dipping down toward the tree
    float flyU = clamp(uSceneTime / 6.2, 0.0, 1.0);
    float swoop = clamp((uSceneTime - 4.6) / 1.8, 0.0, 1.0);
    shifted.x += mix(-3.6, 3.8, flyU) * mScale;
    shifted.y -= swoop * swoop * 1.65 * mScale;
    return shifted;
  }

  // Role 4.0: High-sparkle fairy light / apex star / skyscraper windows
  if (role > 3.5 && role < 4.5) {
    float tw = 0.55 + 0.45 * sin(uTime * (4.0 + aSeed.z * 4.5) + aSeed.x * TAU);
    alpha *= tw;
    size *= 0.88 + 0.34 * tw;
    sparkle = clamp(sparkle * (0.7 + 0.5 * tw), 0.0, 1.0);
    return p;
  }

  // Role 6.0: Interactive 4 Gift Boxes DROPPED BY SANTA from circling sleigh in Act 2!
  if (role > 5.5 && role < 6.5) {
    float giftIdx = floor(aSeed.w * 4.0);
    float dropStart = 2.0 + giftIdx * 0.62;
    float dropDur = 0.82;

    vec3 anchor = giftAnchorPos(giftIdx);
    vec3 localOffset = p - anchor;

    if (uSkipGiftDrop < 0.5) {
      if (uSceneTime < dropStart) {
        alpha = 0.0;
        return anchor;
      }
      float dropU = clamp((uSceneTime - dropStart) / dropDur, 0.0, 1.0);
      if (dropU < 1.0) {
        vec3 startWorld = santaCirclePos(dropStart);
        vec3 midPos = mix(startWorld, anchor, easeOutCubic(dropU));
        // Parabolic gravity fall + slight landing bounce
        midPos.y = mix(startWorld.y, anchor.y, dropU * dropU) + sin(dropU * PI) * 0.65;
        vec3 tumbled = rotZ(rotX(localOffset, (1.0 - dropU) * 5.8), (1.0 - dropU) * 4.2);
        return midPos + tumbled;
      }
    }

    float isHovered = 1.0 - step(0.25, abs(giftIdx - uHoveredGift));
    float isOpening = 1.0 - step(0.25, abs(giftIdx - uOpeningGift));
    vec3 outP = p;
    float breath = sin(uTime * 3.0 + giftIdx * 1.6) * 0.04 * mScale;
    outP.y += breath + isHovered * (0.25 + 0.06 * sin(uTime * 5.5));
    if (isHovered > 0.5) {
      size *= 1.18;
      sparkle = min(1.0, sparkle + 0.35);
    }
    if (isOpening > 0.5 && uOpenProgress > 0.001) {
      float burst = easeInOutCubic(uOpenProgress);
      vec3 dir = normalize(vec3(
        cos(aSeed.x * TAU) * (0.6 + aSeed.y),
        0.55 + aSeed.z * 1.45,
        sin(aSeed.x * TAU) * (0.6 + aSeed.y)
      ));
      outP += dir * burst * 3.8;
      alpha *= (1.0 - burst * 0.92);
      sparkle = 1.0;
    }
    return outP;
  }

  // Role 8.0: Spinning Ferris Wheel Rim & Spokes rotating smoothly around hub (-0.35, 0.68, 0.0) on GPU!
  if (role > 7.5 && role < 8.5) {
    vec3 hub = vec3(-0.35, 0.68, 0.0);
    float wheelAngle = uTime * 0.36 * mScale;
    vec3 rel = p - hub;
    vec3 spun = rotZ(rel, wheelAngle);
    return hub + spun;
  }

  // Role 9.0: 12 Upright Gravity-Hanging Glowing Ferris Wheel Cabins! (cabinIdx 0..11 in aSeed.w)
  if (role > 8.5 && role < 9.5) {
    vec3 hub = vec3(-0.35, 0.68, 0.0);
    float wheelR = 1.62;
    float cIdx = floor(aSeed.w * 12.0);
    float ang0 = cIdx * (TAU / 12.0);
    float angT = ang0 + uTime * 0.36 * mScale;
    vec3 c0 = hub + vec3(cos(ang0) * wheelR, sin(ang0) * wheelR, 0.0);
    vec3 cT = hub + vec3(cos(angT) * wheelR, sin(angT) * wheelR, 0.0);
    vec3 localCabin = p - c0;
    // Gentle pendulum sway while staying upright!
    float sway = sin(uTime * 1.8 + ang0) * 0.06 * mScale;
    localCabin = rotZ(localCabin, sway);
    return cT + localCabin;
  }

  // Role 0.0: Crisp solid micro-particle with subtle living breathing shimmer
  vec3 outP = p;
  float wave = sin(uTime * (1.2 + aSeed.z * 0.8) + aSeed.x * TAU);
  outP.x += cos(uTime * 0.95 + aSeed.y * TAU) * 0.012 * uIdleAmp * mScale;
  outP.y += wave * 0.015 * uIdleAmp * mScale;
  return outP;
}

void main() {
  float stagger = aSeed.x * 0.22;
  float localMorph = clamp((uMorph - stagger) / (1.0 - 0.22), 0.0, 1.0);
  float m = easeInOutCubic(localMorph);

  float startSize = aStartMeta.x;
  float targetSize = aTargetMeta.x;
  float startAlpha = aStartMeta.y;
  float targetAlpha = aTargetMeta.y;
  float startSparkle = aStartMeta.z;
  float targetSparkle = aTargetMeta.z;

  vec3 posStart = position;
  vec3 posTarget = aTargetPos;

  if (m < 0.999) {
    posStart = applyRoleMotion(posStart, aStartMeta.w, startAlpha, startSize, startSparkle);
  }
  if (m > 0.001) {
    posTarget = applyRoleMotion(posTarget, aTargetMeta.w, targetAlpha, targetSize, targetSparkle);
  }

  vec3 finalPos = mix(posStart, posTarget, m);

  // Swirling cosmic vortex arc mid-transition
  float arc = sin(m * PI);
  if (arc > 0.001 && uSwirlStrength > 0.001) {
    float swirlAngle = arc * uSwirlStrength * (1.8 + aSeed.y * 2.2);
    finalPos = rotY(finalPos, swirlAngle);
    float ringExpand = arc * (0.4 + aSeed.z * 1.05) * uSwirlStrength * 0.34;
    vec2 radial = normalize(finalPos.xz + vec2(0.0001));
    finalPos.xz += radial * ringExpand;
    finalPos.y += (aSeed.w - 0.5) * arc * 0.85;
  }

  vec3 col = mix(aStartColor, aTargetColor, m);
  float alpha = mix(startAlpha, targetAlpha, m) * uGlobeDim;
  float size = mix(startSize, targetSize, m);
  float sparkle = mix(startSparkle, targetSparkle, m);

  // When a real 3D solid mesh core sits inside (Act 1 Santa, Act 2 Tree & Gifts),
  // refine outer micro-particles into delicate shimmering diamond-dust coating (like roses-for-you!)
  float coated = uCoreMix * m;
  float coatSize = mix(1.0, 0.68, coated);
  float coatAlpha = mix(1.0, 0.86, coated);

  vColor = mix(col, min(col * 1.18 + vec3(0.12), vec3(1.0)), coated * 0.45);
  vAlpha = clamp(alpha * coatAlpha, 0.0, 1.0);
  vSparkle = clamp(sparkle + arc * 0.3 + coated * 0.38, 0.0, 1.0);

  vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
  float dist = max(1.5, -mvPosition.z);
  gl_Position = projectionMatrix * mvPosition;

  float ptSize = size * coatSize * uPointScale * uPixelRatio * (11.5 / dist);
  gl_PointSize = clamp(ptSize, 1.2 * uPixelRatio, 9.5 * uPixelRatio);
}
`;

/**
 * SOLID-CORE MICRO-PARTICLE FRAGMENT SHADER (NormalBlending + depthWrite: true!)
 * Produces razor-sharp, crisp, opaque circular light beads so front baubles, ribbons,
 * gifts, Santa, reindeer, and Landmark 81 NEVER look washed-out or see-through!
 */
export const HERO_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;

void main() {
  if (vAlpha <= 0.08) discard;

  vec2 uv = gl_PointCoord - vec2(0.5);
  float d = length(uv) * 2.0;
  if (d > 0.96) discard;

  // Crisp solid circular dot core with subtle glossy highlight center
  float edge = smoothstep(0.96, 0.58, d);
  float hotCore = exp(-d * d * 5.2);
  vec3 litColor = mix(vColor, vec3(1.0, 0.985, 0.94), hotCore * vSparkle * 0.55);

  gl_FragColor = vec4(litColor, clamp(vAlpha * edge, 0.0, 1.0));
}
`;

/**
 * ADDITIVE ATMOSPHERE & FX VERTEX SHADER:
 * Drives translucent Fresnel glass dome, spherical swirling snow, starlight sky,
 * Act 2 circling Santa stardust wake, and Act 4 multi-color stardust fireworks!
 */
export const FX_VERTEX_SHADER = /* glsl */ `
precision highp float;

attribute vec3 aColor;
attribute vec4 aMeta; // x: size, y: alpha, z: sparkle, w: fxKind (1=globeSnow, 2=fresnelGlass, 3=ambientStar, 4=firework, 5=santaTrail, 6=skySleighTrail)
attribute vec4 aSeed;

uniform float uTime;
uniform float uSceneTime;
uniform float uPixelRatio;
uniform float uPointScale;
uniform float uSwirlAccum;
uniform float uActiveScene;    // 0=sky, 1=tree, 2=globe, 3=letter
uniform float uSkipGiftDrop;
uniform float uReducedMotion;

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;
varying float vStarShape;

const float PI = 3.14159265359;
const float TAU = 6.28318530718;

vec3 santaCirclePos(float sT) {
  float u = clamp((sT - 1.2) / 4.6, 0.0, 1.0);
  float ang = -1.9 + u * 5.6;
  float rad = mix(6.8, 3.45, sin(u * PI)) + (1.0 - sin(u * PI)) * 1.8;
  float y = mix(4.8, 1.55, sin(clamp(u * 1.15, 0.0, 1.0) * PI)) + (u > 0.78 ? (u - 0.78) * 14.0 : 0.0);
  return vec3(cos(ang) * rad, y, sin(ang) * rad);
}

// Exact world position of Santa's sleigh rear runner tips during Act 1 flight (with live pitch banking!)
vec3 santaSkyRunnerPos(float sT, float gT, float mScale, float runnerZ) {
  float flyU = clamp(sT / 6.2, 0.0, 1.0);
  float swoop = clamp((sT - 4.6) / 1.8, 0.0, 1.0);
  float shiftX = mix(-3.6, 3.8, flyU) * mScale;
  float shiftY = sin(gT * 5.6 * mScale) * 0.16 * mScale - swoop * swoop * 1.65 * mScale;
  float pitch = cos(gT * 5.6 * mScale) * 0.032 * mScale - swoop * 0.22 * mScale;

  // Rear tip of antique-gold runner in squad local coords: (-1.32, -0.39, runnerZ), squad scale = 1.02 * 0.96 = 0.9792
  float cp = cos(pitch);
  float sp = sin(pitch);
  float lx = -1.32;
  float ly = -0.39;
  float rx = (lx * cp - ly * sp) * 0.9792;
  float ry = (lx * sp + ly * cp) * 0.9792;
  return vec3(-2.4 + shiftX + rx, 0.35 + shiftY + ry, 0.2 + runnerZ * 0.9792);
}

void main() {
  float kind = aMeta.w;
  float size = aMeta.x;
  float alpha = aMeta.y;
  float sparkle = aMeta.z;
  vec3 pos = position;
  vec3 col = aColor;
  float starShape = 0.0;
  float mScale = uReducedMotion > 0.5 ? 0.15 : 1.0;

  // Kind 1: Snow Globe Spherical Swirling Snowfall (active in Globe & Letter scenes)
  if (kind > 0.5 && kind < 1.5) {
    if (uActiveScene < 1.5) {
      alpha = 0.0;
    } else {
      float a = aSeed.x;
      float b = aSeed.y;
      float c = aSeed.z;
      float d = aSeed.w;
      float rad = 3.24 * sqrt(clamp(a, 0.01, 1.0));
      float snowT = uTime * (0.85 * mScale);
      float ang = TAU * b + 0.43 * snowT + 0.36 * sin(snowT) + uSwirlAccum * (0.65 + d * 0.55);
      float sx = rad * cos(ang);
      float sz = rad * sin(ang);
      float ceilY = 1.61 + sqrt(max(0.02, 3.34 * 3.34 - rad * rad));
      float fall = fract(c + snowT * (0.15 + 0.20 * d));
      float sy = ceilY - fall * (ceilY + 0.22);
      pos = vec3(sx, sy - 1.35, sz);
      alpha *= uActiveScene > 2.5 ? 0.55 : 0.92;
    }
  }
  // Kind 2: Translucent Fresnel Glass Snow Globe Shell (active in Globe & Letter scenes)
  else if (kind > 1.5 && kind < 2.5) {
    if (uActiveScene < 1.5) {
      alpha = 0.0;
    } else {
      vec3 domeCenter = vec3(0.0, 0.26, 0.0);
      vec3 norm = normalize(pos - domeCenter);
      vec3 viewDir = normalize(cameraPosition - pos);
      float ndotv = abs(dot(norm, viewDir));
      float fresnel = pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.9);
      float spec = pow(max(0.0, dot(norm, normalize(vec3(-0.45, 0.72, 0.52)))), 14.0);
      alpha *= clamp(fresnel * 0.86 + spec * 0.92, 0.03, 1.0) * (uActiveScene > 2.5 ? 0.5 : 1.0);
      size *= 0.8 + fresnel * 0.5 + spec * 0.75;
      sparkle = max(sparkle, spec);
    }
  }
  // Kind 3: Full 360° Ambient Cosmic Starfield (always visible from every rotation angle!)
  else if (kind > 2.5 && kind < 3.5) {
    float tw = 0.42 + 0.58 * sin(uTime * (1.4 + aSeed.z * 2.4) + aSeed.x * TAU);
    alpha *= tw;
  }
  // Kind 4: Celebratory Stardust Fireworks (active in Letter mode & Act 1 finale)
  else if (kind > 3.5 && kind < 4.5) {
    if (uActiveScene < 2.5 || uReducedMotion > 0.5) {
      alpha = 0.0;
    } else {
      float shellIdx = floor(aSeed.w * 4.0);
      float cycle = 3.0;
      float localT = mod(uTime + shellIdx * 0.78, cycle);
      float burstU = clamp((localT - 0.55) / 2.1, 0.0, 1.0);
      float side = mod(shellIdx, 2.0) < 0.5 ? -1.0 : 1.0;
      vec3 origin = vec3(
        side * (4.4 + mod(shellIdx * 1.37, 1.8)),
        1.1 + mod(shellIdx * 0.91, 1.8),
        -1.2
      );
      if (localT < 0.55) {
        float rise = localT / 0.55;
        pos = origin + vec3(sin(rise * 6.0 + shellIdx) * 0.14, (rise - 1.0) * 5.2, 0.0);
        alpha *= 0.85 * (1.0 - aSeed.y * 0.7);
      } else {
        float drag = 1.0 - exp(-burstU * 3.2);
        float phi = acos(1.0 - 2.0 * aSeed.y);
        float theta = aSeed.x * TAU;
        vec3 dir = vec3(sin(phi) * cos(theta), cos(phi), sin(phi) * sin(theta));
        float speed = 1.3 + aSeed.z * 1.7;
        pos = origin + dir * speed * drag;
        pos.y -= burstU * burstU * 1.45;
        float tw = 0.58 + 0.42 * sin(uTime * 16.0 + aSeed.x * 40.0);
        alpha *= (1.0 - burstU * burstU) * tw;
        size *= (1.35 - burstU * 0.55);
      }
    }
  }
  // Kind 5: Act 2 Circling Santa Golden Stardust Trail (true stationary-birth GPU wake!)
  else if (kind > 4.5 && kind < 5.5) {
    if (abs(uActiveScene - 1.0) > 0.25 || uSkipGiftDrop > 0.5 || uSceneTime < 1.2 || uSceneTime > 6.4) {
      alpha = 0.0;
    } else {
      float maxAge5 = 1.25;
      float ageLag = mod(uSceneTime + aSeed.x * maxAge5, maxAge5);
      float bornT = uSceneTime - ageLag;
      if (bornT < 1.2 || bornT > 5.75) {
        alpha = 0.0;
      } else {
        vec3 trailOrigin = santaCirclePos(bornT);
        float ageNorm5 = ageLag / maxAge5;
        float swirlA = aSeed.y * TAU + ageLag * 2.4;
        float spread = 0.06 + pow(ageLag, 1.15) * 0.44;
        pos = trailOrigin + vec3(
          cos(swirlA) * spread,
          (aSeed.z - 0.5) * spread - ageLag * 0.24,
          sin(swirlA) * spread
        );
        float fadeIn5 = smoothstep(0.0, 0.08, ageLag);
        float fadeOut5 = pow(clamp(1.0 - ageNorm5, 0.0, 1.0), 1.55);
        alpha *= fadeIn5 * fadeOut5 * (0.62 + 0.38 * sin(uTime * 13.0 + aSeed.z * TAU));
        size *= mix(1.08, 0.35, ageNorm5);
      }
    }
  }
  // Kind 6: Act 1 Intertwined Double-Helix Golden Ribbon + 4-Point Star Sparkle Trail (inspired by reference clip!)
  else if (kind > 5.5 && kind < 6.5) {
    if (uActiveScene > 0.5 || uSceneTime < 0.42) {
      alpha = 0.0;
    } else {
      float maxAge = 2.95;
      float ageLag = mod(uSceneTime + aSeed.x * maxAge, maxAge);
      float ageNorm = ageLag / maxAge;
      float bornST = uSceneTime - ageLag;
      float bornGT = uTime - ageLag;
      if (bornST < 0.42) {
        alpha = 0.0;
      } else {
        float runnerSign = aSeed.w > 0.5 ? 1.0 : -1.0;
        vec3 emitOrigin = santaSkyRunnerPos(bornST, bornGT, mScale, runnerSign * 0.42);

        if (aSeed.y < 0.56) {
          // Two silky luminous intertwined double-helix golden light threads weaving behind the sleigh!
          float helixAmp = (0.04 + sin(clamp(ageNorm * 1.15, 0.0, 1.0) * PI * 0.85) * 0.46) * mScale;
          float helixPhase = bornST * 4.4 + ageLag * 1.15 + (runnerSign > 0.0 ? 0.0 : PI);
          float tightJitter = 0.014 + ageNorm * 0.038;
          pos = emitOrigin + vec3(
            -ageLag * 0.12 * mScale + (aSeed.z - 0.5) * tightJitter,
            sin(helixPhase) * helixAmp - ageLag * 0.05 * mScale + (aSeed.y - 0.28) * tightJitter,
            -runnerSign * 0.40 * smoothstep(0.0, 0.65, ageLag) + cos(helixPhase) * helixAmp * 0.55 + (aSeed.w - 0.5) * tightJitter
          );
          alpha *= 0.94;
          size *= mix(0.88, 0.34, ageNorm);
        } else {
          // Crisp drifting 4-point golden & starlight sparkles (✦) floating gently around the golden ribbons!
          float swirlAng = aSeed.z * TAU + ageLag * (1.75 + aSeed.w * 1.35) * mScale;
          float swirlR = (0.06 + pow(ageLag, 1.1) * (0.34 + aSeed.w * 0.44)) * mScale;
          float windLag = -ageLag * (0.20 + aSeed.w * 0.18) * mScale;
          float buoyY = (aSeed.w - 0.42) * ageLag * 0.26 * mScale;
          pos = emitOrigin + vec3(
            windLag + cos(swirlAng * 0.7) * swirlR * 0.3,
            sin(swirlAng) * swirlR * 0.82 + buoyY,
            cos(swirlAng) * swirlR * 0.85
          );
          starShape = aSeed.y > 0.72 ? 1.0 : 0.45;
          alpha *= 0.88;
          size *= mix(1.38, 0.45, ageNorm);
        }

        // Smooth birth at sleigh runners, silky exponential dissolve at tail, individual star twinkle!
        float birthFade = smoothstep(0.42, 1.05, bornST);
        float nozzleFadeIn = smoothstep(0.0, 0.06, ageLag);
        float tailFadeOut = pow(clamp(1.0 - ageNorm, 0.0, 1.0), 1.55);
        float twinkle = 0.48 + 0.52 * sin(uTime * (7.5 + aSeed.w * 10.5) + aSeed.z * TAU);
        alpha *= birthFade * nozzleFadeIn * tailFadeOut * twinkle;
      }
    }
  }

  vColor = col;
  vAlpha = clamp(alpha, 0.0, 1.0);
  vSparkle = sparkle;
  vStarShape = starShape;

  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  float dist = max(1.5, -mvPosition.z);
  gl_Position = projectionMatrix * mvPosition;

  float ptSize = size * uPointScale * uPixelRatio * (11.5 / dist);
  gl_PointSize = clamp(ptSize, 1.2 * uPixelRatio, 15.0 * uPixelRatio);
}
`;

export const FX_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

varying vec3 vColor;
varying float vAlpha;
varying float vSparkle;
varying float vStarShape;

void main() {
  if (vAlpha <= 0.01) discard;
  vec2 uv = gl_PointCoord - vec2(0.5);
  float d = length(uv) * 2.0;
  if (d > 1.0) discard;

  float core = exp(-d * d * 7.5);
  float halo = exp(-d * d * 2.1) * 0.45;
  float shapeMask = clamp(core + halo, 0.0, 1.0);

  if (vStarShape > 0.01) {
    float ax = abs(uv.x) * 2.0;
    float ay = abs(uv.y) * 2.0;
    float spikeH = exp(-ay * 14.0) * exp(-ax * 2.6);
    float spikeV = exp(-ax * 14.0) * exp(-ay * 2.6);
    float starCore = exp(-d * d * 12.0);
    float starGlow = clamp(starCore + (spikeH + spikeV) * 0.92 + halo * 0.35, 0.0, 1.0);
    shapeMask = mix(shapeMask, starGlow, vStarShape);
  }

  vec3 finalCol = mix(vColor, vec3(1.0, 0.99, 0.96), core * vSparkle * 0.68);
  gl_FragColor = vec4(finalCol, vAlpha * shapeMask);
}
`;
