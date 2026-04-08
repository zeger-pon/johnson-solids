import { describe, expect, it } from 'vitest';

import { generateNet } from '../src/lib/netGenerator';
import { squarePyramidFaces, squarePyramidVertices } from './fixtures/squarePyramid';

function edgeLengths(points: { x: number; y: number }[]) {
  return points.map((point, index) => {
    const next = points[(index + 1) % points.length];
    return Math.hypot(next.x - point.x, next.y - point.y);
  });
}

function faceEdgeLengths(vertices: [number, number, number][], face: number[]) {
  return face.map((vertexIndex, index) => {
    const nextIndex = face[(index + 1) % face.length];
    const current = vertices[vertexIndex];
    const next = vertices[nextIndex];
    return Math.hypot(next[0] - current[0], next[1] - current[1], next[2] - current[2]);
  });
}

describe('generateNet', () => {
  it('returns one polygon per face while preserving local edge lengths', () => {
    const polygons = generateNet(squarePyramidVertices, squarePyramidFaces);

    expect(polygons).toHaveLength(squarePyramidFaces.length);

    polygons.forEach((polygon, faceIndex) => {
      expect(polygon).toHaveLength(squarePyramidFaces[faceIndex].length);

      const unfolded = edgeLengths(polygon);
      const original = faceEdgeLengths(squarePyramidVertices, squarePyramidFaces[faceIndex]);

      unfolded.forEach((length, edgeIndex) => {
        expect(length).toBeCloseTo(original[edgeIndex], 5);
      });
    });
  });
});
