import { afterEach, describe, expect, it, vi } from 'vitest';

import { computePosterOrientation } from '../src/utils/orientation';
import { squarePyramidFaces, squarePyramidVertices } from './fixtures/squarePyramid';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('computePosterOrientation', () => {
  it('returns a normalized quaternion and matching visibility metadata', () => {
    const result = computePosterOrientation(squarePyramidVertices, squarePyramidFaces);
    const quaternionLength = Math.hypot(...result.quaternion);

    expect(result.viewDirection).toHaveLength(3);
    expect(result.rotationMatrix).toHaveLength(16);
    expect(quaternionLength).toBeCloseTo(1, 5);
    expect(result.score.visibleFaceCount).toBe(result.visibleFaceIds.length);
    expect(result.score.visibleFaceCount).toBeGreaterThan(0);
  });

  it('emits timing logs when a solid name is provided', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const timeSpy = vi.spyOn(console, 'time').mockImplementation(() => undefined);
    const timeEndSpy = vi.spyOn(console, 'timeEnd').mockImplementation(() => undefined);

    computePosterOrientation(squarePyramidVertices, squarePyramidFaces, {}, 'Test Solid');

    expect(logSpy).toHaveBeenCalledWith('Computing orientation for Test Solid...');
    expect(timeSpy).toHaveBeenCalledWith('Orientation: Test Solid');
    expect(timeEndSpy).toHaveBeenCalledWith('Orientation: Test Solid');
  });
});
