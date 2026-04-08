import { describe, expect, it } from 'vitest';

import {
  buildPrimitivePalette,
  familyRules,
  getComponentColor,
  getLineColors,
  getNetLineColor,
  shadeFace,
} from '../src/utils/colorUtils';

function circularHueDistance(a: number, b: number) {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
}

describe('colorUtils', () => {
  it('builds a palette entry for every primitive family', () => {
    const palette = buildPrimitivePalette('#ff9900', 'balanced');

    expect(Object.keys(palette).sort()).toEqual(Object.keys(familyRules).sort());
    expect(palette.core.l).toBeGreaterThanOrEqual(0.68);
    expect(palette.core.l).toBeLessThanOrEqual(0.8);
  });

  it('falls back to a stable hue for near-neutral colors', () => {
    const palette = buildPrimitivePalette('#808080', 'soft');

    expect(palette.core.h).toBe(220);
    expect(palette.core.c).toBeGreaterThanOrEqual(0.08);
  });

  it('keeps primitive families clearly separated in the palette', () => {
    const palette = buildPrimitivePalette('#ff9900', 'balanced');

    expect(palette.prism.l - palette.core.l).toBeGreaterThanOrEqual(0.08);
    expect(palette.pyramid.l).toBeGreaterThan(palette.core.l);
    expect(palette.rotunda.l).toBeLessThan(palette.core.l);
    expect(circularHueDistance(palette.core.h, palette.prism.h)).toBeGreaterThanOrEqual(50);
    expect(circularHueDistance(palette.core.h, palette.cupola.h)).toBeGreaterThanOrEqual(90);
    expect(circularHueDistance(palette.core.h, palette.rotunda.h)).toBeGreaterThanOrEqual(150);
  });

  it('offsets component variants by instance index and falls back to other', () => {
    const palette = buildPrimitivePalette('#ff9900', 'vivid');

    const first = getComponentColor(palette, 'core', 0);
    const second = getComponentColor(palette, 'core', 1);
    const fallback = getComponentColor(palette, 'missing-kind', 0);

    expect(second.l).toBeCloseTo(first.l + 0.08, 5);
    expect(circularHueDistance(first.h, second.h)).toBeGreaterThanOrEqual(18);
    expect(second.c).toBeGreaterThan(first.c);
    expect(fallback.h).toBe(palette.other.h);
  });

  it('returns valid hex colors for shaded faces and line work', () => {
    const palette = buildPrimitivePalette('#ff9900', 'balanced');
    const component = getComponentColor(palette, 'cupola', 2);

    const shaded = shadeFace(component, [0, 0, 1], [0, 0, 1]);
    const lineColors = getLineColors(component, false);
    const netLine = getNetLineColor(component, true);

    expect(shaded).toMatch(/^#[0-9a-f]{6}$/i);
    expect(lineColors.silhouette).toMatch(/^#[0-9a-f]{6}$/i);
    expect(lineColors.boundary).toMatch(/^#[0-9a-f]{6}$/i);
    expect(lineColors.internal).toMatch(/^#[0-9a-f]{6}$/i);
    expect(netLine).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
