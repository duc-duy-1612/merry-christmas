import { describe, expect, it } from 'vitest';
import {
  catenaryPoint,
  snowfallPosition,
  span,
  treeRadius,
} from '../engine/math';
import {
  buildFlyingSantaBuffer,
  buildFxBuffer,
  buildGlobeBuffer,
  buildSantaSkyBuffer,
  buildTreeBuffer,
  buildVortexBuffer,
  FLYING_SANTA_COUNT,
  FX_PARTICLE_COUNT,
  PARTICLE_COUNT,
  TREE_GIFT_ANCHORS,
} from '../engine/webgl/sceneBuffers';
import {
  formatLetterText,
  GIFT_ORDER,
  GIFT_THEMES,
  parsePersonalization,
} from '../types/experience';

function assertFiniteBuffer(arr: Float32Array) {
  for (let i = 0; i < arr.length; i += 29) {
    expect(Number.isFinite(arr[i])).toBe(true);
  }
}

describe('Extracted reference video math formulas', () => {
  it('computes span(t, start, end) clamped to [0, 1]', () => {
    expect(span(0, 0.13, 0.86)).toBe(0);
    expect(span(0.86, 0.13, 0.86)).toBe(1);
    expect(span(5, 0.13, 0.86)).toBe(1);
    expect(span(0.495, 0.13, 0.86)).toBeCloseTo(0.5, 4);
  });

  it('reproduces 5-tier scalloped pine profile from ascii_christmas_hcmc.py', () => {
    expect(treeRadius(0)).toBeCloseTo(1.04, 4);
    expect(treeRadius(1)).toBe(0);
    expect(treeRadius(0.201)).toBeGreaterThan(treeRadius(0.199));
  });

  it('keeps snowfall strictly inside the spherical glass dome ceiling and above snow floor', () => {
    for (let i = 0; i < 60; i++) {
      const a = (i + 0.5) / 60;
      const b = (i * 0.37) % 1;
      const c = (i * 0.61) % 1;
      const d = (i * 0.19) % 1;
      const pos = snowfallPosition(a, b, c, d, 4.2, 0.5);
      const radial = Math.hypot(pos.x, pos.z);
      const maxCeiling = 1.61 + Math.sqrt(3.34 * 3.34 - radial * radial);
      expect(radial).toBeLessThanOrEqual(3.261);
      expect(pos.y).toBeLessThanOrEqual(maxCeiling + 1e-4);
      expect(pos.y).toBeGreaterThanOrEqual(-0.221);
    }
  });

  it('produces symmetrical catenary sag at midpoint u=0.5', () => {
    const mid = catenaryPoint({ x: 0, y: 2, z: 0 }, { x: 4, y: 2, z: 0 }, 0.5, 0.8);
    expect(mid.x).toBe(2);
    expect(mid.y).toBeCloseTo(1.8, 5);
    expect(mid.z).toBe(0);
  });
});

describe('56,000-Particle Dual-Pass Three.js WebGL Scene Buffers', () => {
  it('builds finite 56k solid hero buffers, flying Santa squad, and additive FX layer', () => {
    const vortex = buildVortexBuffer();
    const sky = buildSantaSkyBuffer();
    const tree = buildTreeBuffer();
    const flyingSanta = buildFlyingSantaBuffer();
    const fx = buildFxBuffer(GIFT_THEMES.crimson);

    for (const buf of [vortex, sky, tree]) {
      expect(buf.positions.length).toBe(PARTICLE_COUNT * 3);
      expect(buf.colors.length).toBe(PARTICLE_COUNT * 3);
      expect(buf.meta.length).toBe(PARTICLE_COUNT * 4);
      expect(buf.seeds.length).toBe(PARTICLE_COUNT * 4);
      assertFiniteBuffer(buf.positions);
      assertFiniteBuffer(buf.colors);
      assertFiniteBuffer(buf.meta);
    }

    // Verify all 4 unique Snow Globes build finite 56k buffers and produce distinct 3D sculptures
    const signatures = new Set<string>();
    for (const id of GIFT_ORDER) {
      const globe = buildGlobeBuffer(GIFT_THEMES[id]);
      expect(globe.positions.length).toBe(PARTICLE_COUNT * 3);
      expect(globe.colors.length).toBe(PARTICLE_COUNT * 3);
      expect(globe.meta.length).toBe(PARTICLE_COUNT * 4);
      expect(globe.seeds.length).toBe(PARTICLE_COUNT * 4);
      assertFiniteBuffer(globe.positions);
      assertFiniteBuffer(globe.colors);
      assertFiniteBuffer(globe.meta);
      signatures.add(
        `${globe.positions[0]?.toFixed(3)},${globe.positions[1]?.toFixed(3)},${globe.positions[300]?.toFixed(3)}`
      );

      if (id === 'emerald') {
        let hasWheelRim = false;
        let hasCabins = false;
        for (let i = 3; i < globe.meta.length; i += 4) {
          if (globe.meta[i] === 8) hasWheelRim = true;
          if (globe.meta[i] === 9) hasCabins = true;
        }
        expect(hasWheelRim).toBe(true);
        expect(hasCabins).toBe(true);
      }
    }
    expect(signatures.size).toBe(4);

    expect(flyingSanta.positions.length).toBe(FLYING_SANTA_COUNT * 3);
    expect(fx.positions.length).toBe(FX_PARTICLE_COUNT * 3);
    assertFiniteBuffer(flyingSanta.positions);
    assertFiniteBuffer(fx.positions);
  });

  it('exposes exactly 4 distinct gift anchors matching GIFT_ORDER', () => {
    expect(TREE_GIFT_ANCHORS).toHaveLength(4);
    expect(TREE_GIFT_ANCHORS.map((g) => g.id)).toEqual([...GIFT_ORDER]);
  });
});

describe('Crush personalization & 4 gift themes', () => {
  it('sanitizes query params and falls back cleanly when omitted', () => {
    expect(parsePersonalization('')).toEqual({
      recipient: 'Hiền',
      sender: 'Người luôn nghĩ về Hiền',
      hasCustomRecipient: false,
    });

    const custom = parsePersonalization('?to=%3CLinh%3E&from=Minh');
    expect(custom.recipient).toBe('Linh');
    expect(custom.sender).toBe('Minh');
    expect(custom.hasCustomRecipient).toBe(true);
  });

  it('replaces {recipient} placeholders across all 4 themed crush letters', () => {
    for (const id of GIFT_ORDER) {
      const theme = GIFT_THEMES[id];
      expect(theme.paragraphs.length).toBe(3);
      for (const p of theme.paragraphs) {
        expect(formatLetterText(p, 'Thảo')).not.toContain('{recipient}');
      }
    }
  });
});
