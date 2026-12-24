import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  buildFxBuffer,
  buildGlobeBuffer,
  buildSantaSkyBuffer,
  buildTreeBuffer,
  buildVortexBuffer,
  TREE_GIFT_ANCHORS,
  type ParticleSceneBuffer,
} from '../engine/webgl/sceneBuffers';
import {
  FX_FRAGMENT_SHADER,
  FX_VERTEX_SHADER,
  HERO_FRAGMENT_SHADER,
  HERO_VERTEX_SHADER,
} from '../engine/webgl/particleShaders';
import {
  createSolidGiftBoxes,
  createSolidOrbitSnowman,
  createSolidSantaSquad,
  createSolidTreeModel,
} from '../engine/webgl/solidModels';
import {
  createSolidGlobeModel,
  type SolidGlobeHandle,
} from '../engine/webgl/solidGlobes';
import { soundEngine } from '../engine/audio';
import {
  GIFT_ORDER,
  GIFT_THEMES,
  type GiftId,
  type ProjectedGiftHitbox,
  type SceneId,
} from '../types/experience';
import { clamp } from '../engine/math';

interface ExperienceCanvasProps {
  introOpen: boolean;
  scene: SceneId;
  selectedGift: GiftId;
  hoveredGift: GiftId | null;
  openingGift: { id: GiftId; startedAt: number } | null;
  shakeSignal: number;
  replaySignal: number;
  reducedMotion: boolean;
  onSkyComplete: () => void;
  onGiftHitboxes: (hitboxes: ProjectedGiftHitbox[], interactive: boolean) => void;
  onHoverGift: (gift: GiftId | null) => void;
  onOpenGift: (gift: GiftId) => void;
  onGiftOpenComplete: () => void;
  onGlobeReady: (ready: boolean) => void;
}

function getCameraTargetForScene(scene: SceneId, width: number, height: number): {
  distance: number;
  y: number;
  lookY: number;
} {
  const aspect = width / Math.max(1, height);
  const isPortrait = aspect < 0.92;
  const isWideShort = aspect > 1.72;

  if (scene === 'sky') {
    return {
      distance: isPortrait ? 14.5 : 11.4,
      y: 0.35,
      lookY: 0.15,
    };
  }
  if (scene === 'tree') {
    return {
      distance: isPortrait ? 16.6 : isWideShort ? 13.0 : 12.0,
      y: 0.55,
      lookY: isWideShort ? -0.35 : -0.15,
    };
  }
  return {
    distance: isPortrait ? 19.2 : isWideShort ? 14.8 : 13.8,
    y: 1.5,
    lookY: scene === 'letter' ? 0.15 : 0.05,
  };
}

/** Exact mirror of GLSL santaCirclePos(sT) so the 3D flying Santa squad circles the tree dropping gifts! */
function computeSantaCirclePosition(sT: number, out: THREE.Vector3): THREE.Vector3 {
  const u = clamp((sT - 1.2) / 4.6, 0, 1);
  const ang = -1.9 + u * 5.6;
  const sinPi = Math.sin(u * Math.PI);
  const rad = 6.8 + (3.45 - 6.8) * sinPi + (1 - sinPi) * 1.8;
  const y =
    4.8 +
    (1.55 - 4.8) * Math.sin(clamp(u * 1.15, 0, 1) * Math.PI) +
    (u > 0.78 ? (u - 0.78) * 14.0 : 0);
  return out.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
}

const SCENE_TO_INDEX: Record<SceneId, number> = {
  sky: 0,
  tree: 1,
  globe: 2,
  letter: 3,
};

export function ExperienceCanvas({
  introOpen,
  scene,
  selectedGift,
  hoveredGift,
  openingGift,
  shakeSignal,
  replaySignal,
  reducedMotion,
  onSkyComplete,
  onGiftHitboxes,
  onHoverGift,
  onOpenGift,
  onGiftOpenComplete,
  onGlobeReady,
}: ExperienceCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const introOpenRef = useRef<boolean>(introOpen);
  const sceneRef = useRef<SceneId>(scene);
  const giftRef = useRef<GiftId>(selectedGift);
  const hoveredGiftRef = useRef<GiftId | null>(hoveredGift);
  const openingGiftRef = useRef<{ id: GiftId; startedAt: number } | null>(openingGift);
  const reducedMotionRef = useRef<boolean>(reducedMotion);

  const engineApiRef = useRef<{
    transitionTo: (
      nextScene: SceneId,
      giftId: GiftId,
      swirlStrength?: number,
      duration?: number,
      skipGiftDrop?: boolean
    ) => void;
    updateFxTheme: (giftId: GiftId) => void;
    triggerShake: () => void;
    triggerReplay: () => void;
  } | null>(null);

  useEffect(() => {
    const wasIntro = introOpenRef.current;
    introOpenRef.current = introOpen;
    if (wasIntro && !introOpen) {
      engineApiRef.current?.triggerReplay();
    }
  }, [introOpen]);

  useEffect(() => {
    const prev = sceneRef.current;
    sceneRef.current = scene;
    const stayInGlobe =
      (prev === 'globe' && scene === 'letter') || (prev === 'letter' && scene === 'globe');

    if (!stayInGlobe) {
      const returningToGifts = (prev === 'globe' || prev === 'letter') && scene === 'tree';
      const swirl = prev === 'sky' && scene === 'tree' ? 1.65 : 1.45;
      const duration = reducedMotionRef.current ? 0.45 : returningToGifts ? 1.15 : 1.7;
      engineApiRef.current?.transitionTo(scene, giftRef.current, swirl, duration, returningToGifts);
    }
  }, [scene]);

  useEffect(() => {
    giftRef.current = selectedGift;
    engineApiRef.current?.updateFxTheme(selectedGift);
    if (sceneRef.current === 'globe' || sceneRef.current === 'letter') {
      engineApiRef.current?.transitionTo(sceneRef.current, selectedGift, 0.85, 1.0, false);
    }
  }, [selectedGift]);

  useEffect(() => {
    hoveredGiftRef.current = hoveredGift;
  }, [hoveredGift]);

  useEffect(() => {
    openingGiftRef.current = openingGift;
  }, [openingGift]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    if (shakeSignal > 0) {
      engineApiRef.current?.triggerShake();
    }
  }, [shakeSignal]);

  useEffect(() => {
    if (replaySignal > 0) {
      engineApiRef.current?.triggerReplay();
    }
  }, [replaySignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    const canvas = renderer.domElement;
    canvas.className = 'experience-canvas experience-canvas--interactive';
    canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(canvas);

    const threeScene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / Math.max(1, height), 0.2, 120);

    // === CINEMATIC LIGHTING RIG FOR SOLID 3D MESH CORES (Santa, Christmas Tree, Gift Boxes) ===
    const hemiLight = new THREE.HemisphereLight(0xa8d0ff, 0x2a1838, 1.05);
    threeScene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffefd2, 2.45);
    keyLight.position.set(6.5, 9.5, 9.5);
    threeScene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x88ccff, 1.75);
    rimLight.position.set(-7.5, 5.5, -6.5);
    threeScene.add(rimLight);

    const warmGlowLight = new THREE.PointLight(0xffcf70, 2.4, 18, 1.4);
    warmGlowLight.position.set(0.0, 3.6, 2.4);
    threeScene.add(warmGlowLight);

    // Solid 3D lit mesh cores sitting right inside the glowing outer micro-particle shells!
    const solidSkySanta = createSolidSantaSquad(
      { x: -2.4, y: 0.35, z: 0.2 },
      1.02,
      [
        { x: 2.65, y: 0.14, z: -0.22 / 1.02, isLeader: false },
        { x: 4.75, y: 0.18, z: 0.22 / 1.02, isLeader: true },
      ]
    );
    solidSkySanta.group.visible = false;
    solidSkySanta.setOpacity(0);
    threeScene.add(solidSkySanta.group);

    const solidTree = createSolidTreeModel();
    solidTree.group.visible = false;
    solidTree.setOpacity(0);
    threeScene.add(solidTree.group);

    const solidGifts = createSolidGiftBoxes();
    solidGifts.root.visible = false;
    threeScene.add(solidGifts.root);

    const solidOrbitSnowman = createSolidOrbitSnowman();
    solidOrbitSnowman.group.visible = false;
    solidOrbitSnowman.setOpacity(0);
    solidOrbitSnowman.group.rotation.order = 'YXZ';
    threeScene.add(solidOrbitSnowman.group);

    // Lazily cached solid 3D Snow Globe mesh cores (pedestal + snow mound + unique interior sculpture for each of the 4 gifts!)
    const solidGlobeCache = new Map<GiftId, SolidGlobeHandle>();
    const getSolidGlobe = (id: GiftId): SolidGlobeHandle => {
      let cached = solidGlobeCache.get(id);
      if (!cached) {
        cached = createSolidGlobeModel(id);
        cached.group.visible = false;
        cached.setOpacity(0);
        threeScene.add(cached.group);
        solidGlobeCache.set(id, cached);
      }
      return cached;
    };

    // Pre-build high-density 56,000-particle solid hero buffers
    const vortexBuf = buildVortexBuffer();
    const skyBuf = buildSantaSkyBuffer();
    const treeBuf = buildTreeBuffer();
    const globeCache = new Map<GiftId, ParticleSceneBuffer>();
    const getGlobeBuf = (id: GiftId): ParticleSceneBuffer => {
      let cached = globeCache.get(id);
      if (!cached) {
        cached = buildGlobeBuffer(GIFT_THEMES[id]);
        globeCache.set(id, cached);
      }
      return cached;
    };

    const getBufferForScene = (id: SceneId, gift: GiftId): ParticleSceneBuffer => {
      if (id === 'sky') return skyBuf;
      if (id === 'tree') return treeBuf;
      return getGlobeBuf(gift);
    };

    // === PASS 1: 56,000 SOLID-CORE DEPTH-OCCLUDED HERO MICRO-PARTICLES ===
    const heroGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(new Float32Array(vortexBuf.positions), 3);
    const targetPosAttr = new THREE.BufferAttribute(new Float32Array(skyBuf.positions), 3);
    const startColorAttr = new THREE.BufferAttribute(new Float32Array(vortexBuf.colors), 3);
    const targetColorAttr = new THREE.BufferAttribute(new Float32Array(skyBuf.colors), 3);
    const startMetaAttr = new THREE.BufferAttribute(new Float32Array(vortexBuf.meta), 4);
    const targetMetaAttr = new THREE.BufferAttribute(new Float32Array(skyBuf.meta), 4);
    const seedAttr = new THREE.BufferAttribute(new Float32Array(skyBuf.seeds), 4);

    heroGeo.setAttribute('position', posAttr);
    heroGeo.setAttribute('aTargetPos', targetPosAttr);
    heroGeo.setAttribute('aStartColor', startColorAttr);
    heroGeo.setAttribute('aTargetColor', targetColorAttr);
    heroGeo.setAttribute('aStartMeta', startMetaAttr);
    heroGeo.setAttribute('aTargetMeta', targetMetaAttr);
    heroGeo.setAttribute('aSeed', seedAttr);
    heroGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 35);

    const calcPointScale = (w: number, h: number) =>
      Math.max(2.35, Math.min(3.5, Math.min(w, h) * 0.0041));

    const heroUniforms = {
      uTime: { value: 0 },
      uSceneTime: { value: 0 },
      uMorph: { value: 0 },
      uSwirlStrength: { value: 1.45 },
      uPixelRatio: { value: dpr },
      uPointScale: { value: calcPointScale(width, height) },
      uIdleAmp: { value: 1.0 },
      uHoveredGift: { value: -1 },
      uOpeningGift: { value: -1 },
      uOpenProgress: { value: 0 },
      uSkipGiftDrop: { value: 0 },
      uGlobeDim: { value: 1.0 },
      uCoreMix: { value: 0.0 },
      uReducedMotion: { value: reducedMotionRef.current ? 1 : 0 },
    };

    const heroMat = new THREE.ShaderMaterial({
      vertexShader: HERO_VERTEX_SHADER,
      fragmentShader: HERO_FRAGMENT_SHADER,
      uniforms: heroUniforms,
      transparent: true,
      depthTest: true,
      depthWrite: true,
      blending: THREE.NormalBlending,
    });

    const heroPoints = new THREE.Points(heroGeo, heroMat);
    heroPoints.frustumCulled = false;
    heroPoints.renderOrder = 2;
    threeScene.add(heroPoints);

    // === PASS 2: LIVE SOLID 3D FLYING SANTA SQUAD CIRCLING THE TREE IN ACT 2 (clean 3D mesh, no particle shell!) ===
    const flyingSantaPivot = new THREE.Group();
    flyingSantaPivot.visible = false;
    threeScene.add(flyingSantaPivot);

    const solidFlyingSanta = createSolidSantaSquad(
      { x: -1.4, y: 0, z: 0 },
      0.56,
      [
        { x: (0.12 + 1.4) / 0.56, y: 0.08 / 0.56, z: -0.1 / 0.56, isLeader: false },
        { x: (1.32 + 1.4) / 0.56, y: 0.1 / 0.56, z: 0.1 / 0.56, isLeader: true },
      ]
    );
    solidFlyingSanta.setOpacity(1);
    flyingSantaPivot.add(solidFlyingSanta.group);

    // === PASS 3: ADDITIVE TRANSLUCENT GLASS DOME, SNOWFALL, STARFIELD, SANTA TRAIL & FIREWORKS ===
    const initialFx = buildFxBuffer(GIFT_THEMES[giftRef.current]);
    const fxGeo = new THREE.BufferGeometry();
    fxGeo.setAttribute('position', new THREE.BufferAttribute(initialFx.positions, 3));
    const fxColorAttr = new THREE.BufferAttribute(new Float32Array(initialFx.colors), 3);
    fxGeo.setAttribute('aColor', fxColorAttr);
    fxGeo.setAttribute('aMeta', new THREE.BufferAttribute(initialFx.meta, 4));
    fxGeo.setAttribute('aSeed', new THREE.BufferAttribute(initialFx.seeds, 4));
    fxGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 60);

    const fxUniforms = {
      uTime: { value: 0 },
      uSceneTime: { value: 0 },
      uPixelRatio: { value: dpr },
      uPointScale: { value: calcPointScale(width, height) },
      uSwirlAccum: { value: 0 },
      uActiveScene: { value: 0 },
      uSkipGiftDrop: { value: 0 },
      uReducedMotion: { value: reducedMotionRef.current ? 1 : 0 },
    };

    const fxMat = new THREE.ShaderMaterial({
      vertexShader: FX_VERTEX_SHADER,
      fragmentShader: FX_FRAGMENT_SHADER,
      uniforms: fxUniforms,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const fxPoints = new THREE.Points(fxGeo, fxMat);
    fxPoints.frustumCulled = false;
    fxPoints.renderOrder = 4;
    threeScene.add(fxPoints);

    // Runtime animation state
    let currentBuf: ParticleSceneBuffer = skyBuf;
    let morphProgress = 0;
    let morphDuration = reducedMotionRef.current ? 0.45 : 1.5;
    let sceneElapsed = 0;
    let globalElapsed = 0;
    let skipGiftDrop = false;
    let skyDoneFired = false;
    let globeReadyFired = false;
    let openStartTime = -1;
    let openDoneFired = false;
    let giftDropSoundIdx = 0;

    let swirlEnergy = 0;
    let swirlAccum = 0;

    const orbit = {
      dragging: false,
      moved: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      yaw: 0,
      targetYaw: 0,
      pitch: 0.08,
      targetPitch: 0.08,
      zoom: 1.0,
      targetZoom: 1.0,
      lastTapAt: 0,
    };

    const uploadMorphTarget = (
      fromBuf: ParticleSceneBuffer,
      toBuf: ParticleSceneBuffer,
      swirl: number,
      duration: number,
      skipDrop: boolean
    ) => {
      (posAttr.array as Float32Array).set(fromBuf.positions);
      (startColorAttr.array as Float32Array).set(fromBuf.colors);
      (startMetaAttr.array as Float32Array).set(fromBuf.meta);

      (targetPosAttr.array as Float32Array).set(toBuf.positions);
      (targetColorAttr.array as Float32Array).set(toBuf.colors);
      (targetMetaAttr.array as Float32Array).set(toBuf.meta);
      (seedAttr.array as Float32Array).set(toBuf.seeds);

      posAttr.needsUpdate = true;
      startColorAttr.needsUpdate = true;
      startMetaAttr.needsUpdate = true;
      targetPosAttr.needsUpdate = true;
      targetColorAttr.needsUpdate = true;
      targetMetaAttr.needsUpdate = true;
      seedAttr.needsUpdate = true;

      currentBuf = toBuf;
      morphProgress = 0;
      morphDuration = Math.max(0.25, duration);
      skipGiftDrop = skipDrop;
      heroUniforms.uMorph.value = 0;
      heroUniforms.uSwirlStrength.value = reducedMotionRef.current ? 0.25 : swirl;
      heroUniforms.uSkipGiftDrop.value = skipDrop ? 1 : 0;
      fxUniforms.uSkipGiftDrop.value = skipDrop ? 1 : 0;
      sceneElapsed = 0;
      skyDoneFired = false;
      globeReadyFired = false;
      openStartTime = -1;
      openDoneFired = false;
      giftDropSoundIdx = skipDrop ? 4 : 0;
      orbit.targetYaw = 0;
      orbit.targetPitch = 0.08;
      orbit.targetZoom = 1.0;
    };

    engineApiRef.current = {
      transitionTo: (nextScene, giftId, swirl = 1.5, duration = 1.7, skipDrop = false) => {
        const nextBuf = getBufferForScene(nextScene, giftId);
        uploadMorphTarget(currentBuf, nextBuf, swirl, duration, skipDrop);
        if (nextScene === 'tree') {
          window.setTimeout(() => soundEngine.playStarDing(), 1100);
        }
      },
      updateFxTheme: (giftId) => {
        const nextFx = buildFxBuffer(GIFT_THEMES[giftId]);
        (fxColorAttr.array as Float32Array).set(nextFx.colors);
        fxColorAttr.needsUpdate = true;
      },
      triggerShake: () => {
        swirlEnergy = Math.min(swirlEnergy + 3.2, 5.2);
      },
      triggerReplay: () => {
        uploadMorphTarget(vortexBuf, skyBuf, 1.55, reducedMotionRef.current ? 0.45 : 1.5, false);
      },
    };

    const onContextLost = (e: Event) => e.preventDefault();
    canvas.addEventListener('webglcontextlost', onContextLost);

    const onResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      const ps = calcPointScale(width, height);
      heroUniforms.uPixelRatio.value = dpr;
      heroUniforms.uPointScale.value = ps;
      fxUniforms.uPixelRatio.value = dpr;
      fxUniforms.uPointScale.value = ps;
    };
    window.addEventListener('resize', onResize);

    const tmpVec = new THREE.Vector3();
    const santaPosNow = new THREE.Vector3();
    const santaPosNext = new THREE.Vector3();
    let latestHitboxes: ProjectedGiftHitbox[] = [];
    let lastHitboxPush = 0;

    const onPointerDown = (e: PointerEvent) => {
      soundEngine.enableIfFirstGesture();
      orbit.dragging = true;
      orbit.moved = false;
      orbit.startX = e.clientX;
      orbit.startY = e.clientY;
      orbit.lastX = e.clientX;
      orbit.lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (orbit.dragging) {
        const dx = e.clientX - orbit.lastX;
        const dy = e.clientY - orbit.lastY;
        orbit.lastX = e.clientX;
        orbit.lastY = e.clientY;
        if (Math.hypot(e.clientX - orbit.startX, e.clientY - orbit.startY) > 6) {
          orbit.moved = true;
        }
        if (sceneRef.current === 'tree' || sceneRef.current === 'globe') {
          orbit.targetYaw -= dx * 0.0075;
          orbit.targetPitch = clamp(orbit.targetPitch + dy * 0.0045, -0.35, 0.55);
        }
      } else if (sceneRef.current === 'tree' && !openingGiftRef.current) {
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        let hit: GiftId | null = null;
        for (const hb of latestHitboxes) {
          if (Math.hypot(px - hb.x, py - hb.y) <= hb.radius) {
            hit = hb.id;
            break;
          }
        }
        if (hit !== hoveredGiftRef.current) {
          if (hit) soundEngine.playGiftHover();
          onHoverGift(hit);
        }
        canvas.className = hit
          ? 'experience-canvas experience-canvas--pointer'
          : 'experience-canvas experience-canvas--interactive';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!orbit.dragging) return;
      const wasClick = !orbit.moved;
      orbit.dragging = false;
      if (!wasClick) return;

      const now = performance.now();
      const isDoubleTap = now - orbit.lastTapAt < 300;
      orbit.lastTapAt = now;

      if (sceneRef.current === 'tree' && !openingGiftRef.current) {
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        for (const hb of latestHitboxes) {
          if (Math.hypot(px - hb.x, py - hb.y) <= hb.radius) {
            onOpenGift(hb.id);
            return;
          }
        }
        if (isDoubleTap) {
          orbit.targetZoom = orbit.targetZoom > 1.15 ? 1.0 : 1.32;
        }
      } else if (sceneRef.current === 'globe') {
        if (isDoubleTap) {
          orbit.targetZoom = orbit.targetZoom > 1.15 ? 1.0 : 1.32;
        } else {
          swirlEnergy = Math.min(swirlEnergy + 3.0, 5.0);
          soundEngine.playSnowShake();
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (sceneRef.current !== 'tree' && sceneRef.current !== 'globe') return;
      orbit.targetZoom = clamp(orbit.targetZoom - e.deltaY * 0.0008, 0.78, 1.45);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: true });

    let rafId = 0;
    let lastTs = performance.now();

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);
      if (document.hidden) {
        lastTs = now;
        return;
      }

      const dt = Math.min(Math.max((now - lastTs) / 1000, 0.001), 0.05);
      lastTs = now;
      globalElapsed += dt;

      const isIntro = introOpenRef.current;
      if (isIntro) {
        // Hold the cosmic stardust vortex gently spinning behind the Intro Gate!
        sceneElapsed = 0;
        morphProgress = 0;
        heroUniforms.uMorph.value = 0;
      } else {
        sceneElapsed += dt;
        if (morphProgress < 1) {
          morphProgress = Math.min(1, morphProgress + dt / morphDuration);
          heroUniforms.uMorph.value = morphProgress;
        }
      }

      if (swirlEnergy > 0.001) {
        swirlAccum += swirlEnergy * dt;
        swirlEnergy *= Math.exp(-dt * 1.15);
      }

      const damp = 1 - Math.exp(-dt * 6.5);
      orbit.yaw += (orbit.targetYaw - orbit.yaw) * damp;
      orbit.pitch += (orbit.targetPitch - orbit.pitch) * damp;
      orbit.zoom += (orbit.targetZoom - orbit.zoom) * damp;

      const activeScene = sceneRef.current;

      let autoYaw = 0;
      if (!reducedMotionRef.current) {
        if (isIntro) autoYaw = globalElapsed * 0.22;
        else if (activeScene === 'tree') autoYaw = Math.sin(sceneElapsed * 0.34) * 0.36;
        else if (activeScene === 'globe') autoYaw = -0.26 + Math.sin(sceneElapsed * 0.28) * 0.34;
        else if (activeScene === 'letter') autoYaw = globalElapsed * 0.12;
      }

      const camCfg = getCameraTargetForScene(activeScene, width, height);
      const dist = camCfg.distance / orbit.zoom;
      const totalYaw = orbit.yaw + autoYaw;
      const totalPitch = activeScene === 'sky' ? 0.03 : orbit.pitch;

      camera.position.set(
        Math.sin(totalYaw) * Math.cos(totalPitch) * dist,
        camCfg.y + Math.sin(totalPitch) * dist * 0.65,
        Math.cos(totalYaw) * Math.cos(totalPitch) * dist
      );
      camera.lookAt(0, camCfg.lookY, 0);

      // Update uniforms
      heroUniforms.uTime.value = globalElapsed;
      heroUniforms.uSceneTime.value = sceneElapsed;
      heroUniforms.uReducedMotion.value = reducedMotionRef.current ? 1 : 0;
      heroUniforms.uGlobeDim.value = activeScene === 'letter' ? 0.45 : 1.0;

      // Smooth fade-in of real 3D solid mesh cores
      const coreFade = clamp((morphProgress - 0.52) / 0.44, 0, 1);
      const coreSmooth = coreFade * coreFade * (3 - 2 * coreFade);
      const skySantaFade = clamp((morphProgress - 0.28) / 0.48, 0, 1);
      const skySantaSmooth = skySantaFade * skySantaFade * (3 - 2 * skySantaFade);
      const isGlobeScene = activeScene === 'globe' || activeScene === 'letter';
      heroUniforms.uCoreMix.value =
        activeScene === 'tree' || isGlobeScene ? coreSmooth : 0.0;

      fxUniforms.uTime.value = globalElapsed;
      fxUniforms.uSceneTime.value = sceneElapsed;
      fxUniforms.uSwirlAccum.value = swirlAccum;
      fxUniforms.uActiveScene.value = SCENE_TO_INDEX[activeScene];
      fxUniforms.uReducedMotion.value = reducedMotionRef.current ? 1 : 0;

      const mScale = reducedMotionRef.current ? 0.15 : 1.0;

      // === ACT 1: PURE SOLID 3D SANTA SQUAD & 2 PULLING REINDEER (no particle coating!) ===
      const showSkySanta = activeScene === 'sky' && skySantaSmooth > 0.01;
      solidSkySanta.group.visible = showSkySanta;
      if (showSkySanta) {
        const flyU = clamp(sceneElapsed / 6.2, 0, 1);
        const swoop = clamp((sceneElapsed - 4.6) / 1.8, 0, 1);
        const shiftX = (-3.6 + (3.8 - -3.6) * flyU) * mScale;
        const shiftY =
          Math.sin(globalElapsed * 5.6 * mScale) * 0.16 * mScale - swoop * swoop * 1.65 * mScale;
        const pitch =
          Math.cos(globalElapsed * 5.6 * mScale) * 0.032 * mScale - swoop * 0.22 * mScale;
        solidSkySanta.group.position.set(shiftX, shiftY, 0);
        solidSkySanta.setPitch(pitch);
        solidSkySanta.setOpacity(skySantaSmooth);
        solidSkySanta.updateMotion(globalElapsed, reducedMotionRef.current);
      }

      // === ACT 2: SOLID 3D CHRISTMAS TREE, 4 GIFTS & OPPOSITE ORBITING SNOWMAN ===
      const showSolidTree = activeScene === 'tree' && coreSmooth > 0.01;
      solidTree.group.visible = showSolidTree;
      solidGifts.root.visible = showSolidTree;
      if (showSolidTree) {
        solidTree.setOpacity(coreSmooth);
        solidTree.updateMotion(globalElapsed, reducedMotionRef.current);
        warmGlowLight.position.set(Math.sin(globalElapsed * 0.7) * 1.8, 3.6, 2.6);

        // Orbiting Snowman running 180° opposite the holographic Reindeer (matches GLSL roleId = 7.0!)
        const smAppear = skipGiftDrop ? 1.0 : clamp((sceneElapsed - 4.7) / 0.9, 0, 1);
        const smOpacity = coreSmooth * smAppear;
        solidOrbitSnowman.group.visible = smOpacity > 0.01;
        if (smOpacity > 0.01) {
          const orbitAng = globalElapsed * 0.75 * mScale + Math.PI;
          const hop = Math.abs(Math.sin(globalElapsed * 5.4 * mScale)) * 0.24 * mScale;
          const waddle = Math.sin(globalElapsed * 5.4 * mScale) * 0.14 * mScale;
          const orbitR = 3.05;
          solidOrbitSnowman.group.position.set(
            Math.cos(orbitAng) * orbitR,
            -1.28 + hop,
            Math.sin(orbitAng) * orbitR
          );
          solidOrbitSnowman.group.rotation.set(waddle, -orbitAng - Math.PI * 0.5, 0);
          solidOrbitSnowman.setOpacity(smOpacity);
          solidOrbitSnowman.updateMotion(globalElapsed, reducedMotionRef.current);
        }

        const hoveredIdx = hoveredGiftRef.current ? GIFT_ORDER.indexOf(hoveredGiftRef.current) : -1;
        const openingIdx = openingGiftRef.current ? GIFT_ORDER.indexOf(openingGiftRef.current.id) : -1;
        const openProg =
          openingGiftRef.current && openStartTime >= 0
            ? clamp((globalElapsed - openStartTime) / 0.85, 0, 1)
            : 0;

        for (const item of solidGifts.items) {
          const dropStart = 2.0 + item.index * 0.62;
          const dropDur = 0.82;

          if (!skipGiftDrop && sceneElapsed < dropStart) {
            item.group.visible = false;
            continue;
          }

          item.group.visible = true;
          item.group.rotation.order = 'ZYX';

          if (!skipGiftDrop && sceneElapsed < dropStart + dropDur) {
            const dropU = clamp((sceneElapsed - dropStart) / dropDur, 0, 1);
            const easeOut = 1 - Math.pow(1 - dropU, 3);
            computeSantaCirclePosition(dropStart, santaPosNow);
            const px = santaPosNow.x + (item.anchor.x - santaPosNow.x) * easeOut;
            const pz = santaPosNow.z + (item.anchor.z - santaPosNow.z) * easeOut;
            const py =
              santaPosNow.y +
              (item.anchor.y - santaPosNow.y) * (dropU * dropU) +
              Math.sin(dropU * Math.PI) * 0.65;
            item.group.position.set(px, py, pz);
            item.group.rotation.set((1 - dropU) * 5.8, 0, (1 - dropU) * 4.2);
            item.group.scale.setScalar(1);
            item.setOpacity(coreSmooth);
          } else {
            const isHov = item.index === hoveredIdx;
            const isOpen = item.index === openingIdx && openProg > 0.001;
            const breath = Math.sin(globalElapsed * 3.0 + item.index * 1.6) * 0.04 * mScale;
            const hoverLift = isHov ? 0.25 + 0.06 * Math.sin(globalElapsed * 5.5) : 0;
            item.group.position.set(item.anchor.x, item.anchor.y + breath + hoverLift, item.anchor.z);
            item.group.rotation.set(0, isHov ? Math.sin(globalElapsed * 3.2) * 0.14 : 0, 0);
            item.bodyMaterial.emissiveIntensity = isHov ? 1.55 : 0.75;
            item.ribbonMaterial.emissiveIntensity = isHov ? 1.6 : 0.8;

            if (isOpen) {
              const burst = openProg < 0.5 ? 4 * openProg * openProg * openProg : 1 - Math.pow(-2 * openProg + 2, 3) * 0.5;
              item.group.scale.setScalar(1 + burst * 0.35);
              item.setOpacity(coreSmooth * Math.max(0, 1 - burst * 1.35));
            } else {
              item.group.scale.setScalar(isHov ? 1.07 : 1.0);
              item.setOpacity(coreSmooth);
            }
          }
        }
      } else {
        solidOrbitSnowman.group.visible = false;
      }

      // === ACT 3 & 4: SOLID 3D SNOW GLOBE CORES (Pedestal + Snow + Unique Sculpture for all 4 gifts!) ===
      const showSolidGlobe = !isIntro && isGlobeScene && coreSmooth > 0.01;
      const activeGiftId = giftRef.current;
      if (showSolidGlobe) {
        const activeSolidGlobe = getSolidGlobe(activeGiftId);
        const globeOpacity = coreSmooth * (activeScene === 'letter' ? 0.42 : 1.0);
        for (const [id, handle] of solidGlobeCache.entries()) {
          handle.group.visible = id === activeGiftId;
        }
        activeSolidGlobe.setOpacity(globeOpacity);
        activeSolidGlobe.updateMotion(globalElapsed, reducedMotionRef.current);
      } else {
        for (const handle of solidGlobeCache.values()) {
          handle.group.visible = false;
        }
      }

      // === LIVE ACT 2 FLYING SANTA CIRCLING THE TREE & DROPPING 4 GIFTS ===
      const showCirclingSanta =
        activeScene === 'tree' && !skipGiftDrop && sceneElapsed >= 1.2 && sceneElapsed <= 5.85;
      flyingSantaPivot.visible = showCirclingSanta;
      if (showCirclingSanta) {
        computeSantaCirclePosition(sceneElapsed, santaPosNow);
        computeSantaCirclePosition(sceneElapsed + 0.08, santaPosNext);
        flyingSantaPivot.position.copy(santaPosNow);
        // Orient Santa sleigh along the 3D flight tangent!
        const dx = santaPosNext.x - santaPosNow.x;
        const dy = santaPosNext.y - santaPosNow.y;
        const dz = santaPosNext.z - santaPosNow.z;
        const horiz = Math.hypot(dx, dz) || 1;
        flyingSantaPivot.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, horiz) * 0.65);
        solidFlyingSanta.updateMotion(globalElapsed, reducedMotionRef.current);

        // Soft chime each time Santa releases one of the 4 gift boxes!
        const dropTimes = [2.0, 2.62, 3.24, 3.86];
        if (giftDropSoundIdx < 4 && sceneElapsed >= (dropTimes[giftDropSoundIdx] ?? 99)) {
          giftDropSoundIdx++;
          soundEngine.playChime(987.77 + giftDropSoundIdx * 110, 0.055, 0.55);
        }
      }

      heroUniforms.uHoveredGift.value = hoveredGiftRef.current
        ? GIFT_ORDER.indexOf(hoveredGiftRef.current)
        : -1;

      if (openingGiftRef.current) {
        if (openStartTime < 0) openStartTime = globalElapsed;
        const op = clamp((globalElapsed - openStartTime) / 0.85, 0, 1);
        heroUniforms.uOpeningGift.value = GIFT_ORDER.indexOf(openingGiftRef.current.id);
        heroUniforms.uOpenProgress.value = op;
        if (op >= 1 && !openDoneFired) {
          openDoneFired = true;
          onGiftOpenComplete();
        }
      } else {
        openStartTime = -1;
        heroUniforms.uOpeningGift.value = -1;
        heroUniforms.uOpenProgress.value = 0;
      }

      // Act 1 brisk flight finishes at 6.3s -> morphs smoothly into Act 2 Tree where Santa circles & drops gifts!
      if (!isIntro && activeScene === 'sky' && sceneElapsed >= 6.3 && !skyDoneFired) {
        skyDoneFired = true;
        onSkyComplete();
      }

      if (activeScene === 'globe' && morphProgress >= 0.72 && !globeReadyFired) {
        globeReadyFired = true;
        onGlobeReady(true);
      }

      // Gift boxes unlock for clicking ONLY after Santa has circled the tree and dropped all 4 gifts (t >= 4.75s, or immediately on revisit)!
      const giftsLanded = skipGiftDrop ? morphProgress >= 0.85 : sceneElapsed >= 4.75;
      if (activeScene === 'tree' && giftsLanded && !openingGiftRef.current) {
        if (now - lastHitboxPush > 80) {
          lastHitboxPush = now;
          const hbs: ProjectedGiftHitbox[] = [];
          for (const anchor of TREE_GIFT_ANCHORS) {
            tmpVec.set(anchor.x, anchor.y, anchor.z).project(camera);
            if (tmpVec.z < 1) {
              hbs.push({
                id: anchor.id,
                x: (tmpVec.x * 0.5 + 0.5) * width,
                y: (-tmpVec.y * 0.5 + 0.5) * height,
                radius: clamp(Math.min(width, height) * 0.058 * orbit.zoom, 30, 62),
                visible: true,
              });
            }
          }
          latestHitboxes = hbs;
          onGiftHitboxes(hbs, true);
        }
      }

      renderer.render(threeScene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      heroGeo.dispose();
      heroMat.dispose();
      fxGeo.dispose();
      fxMat.dispose();
      solidSkySanta.dispose();
      solidFlyingSanta.dispose();
      solidTree.dispose();
      solidGifts.dispose();
      solidOrbitSnowman.dispose();
      for (const handle of solidGlobeCache.values()) {
        handle.dispose();
      }
      solidGlobeCache.clear();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, [onSkyComplete, onGiftHitboxes, onHoverGift, onOpenGift, onGiftOpenComplete, onGlobeReady]);

  return <div ref={mountRef} className="experience-webgl-host" />;
}
