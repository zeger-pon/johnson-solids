import * as THREE from 'three';
import { formatHex, converter } from 'culori';
import { describe, expect, it } from 'vitest';

import { solids } from '../src/lib/polyhedra';
import { buildPrimitivePalette, getComponentColor, getThemeBaseColor } from '../src/utils/colorUtils';
import { buildSvgPosterLayout, defaultPosterLayoutPresetId, svgPosterCardLayout } from '../src/utils/posterLayout';
import { generateSVG } from '../src/utils/svgExport';

const toHex = converter('rgb');

function getIdentityRotations() {
  return Object.fromEntries(
    solids.map((solid) => [solid.id, new THREE.Quaternion()]),
  );
}

function getNetGroup(svg: string, solidIndex: number) {
  const { cols, spacingX, spacingY } = buildSvgPosterLayout(solids.length, defaultPosterLayoutPresetId);
  const col = solidIndex % cols;
  const row = Math.floor(solidIndex / cols);
  const itemsInThisRow = Math.min(cols, solids.length - row * cols);
  const startX = ((cols - itemsInThisRow) * spacingX) / 2;
  const boxX = startX + col * spacingX;
  const boxY = row * spacingY;
  const netCx = boxX + svgPosterCardLayout.netCenterX;
  const netCy = boxY + svgPosterCardLayout.netCenterY;

  const match = svg.match(new RegExp(`<g transform="translate\\(${netCx}, ${netCy}\\)">(.*?)</g>`, 's'));
  expect(match).not.toBeNull();

  return match![1];
}

function getSolidById(id: string) {
  const solid = solids.find((entry) => entry.id === id);
  expect(solid).toBeDefined();
  return solid!;
}

function getKindCounts(id: string) {
  const solid = getSolidById(id);
  const counts = new Map<string, number>();

  for (const component of solid.components ?? []) {
    counts.set(component.kind, (counts.get(component.kind) ?? 0) + 1);
  }

  return { solid, counts };
}

function expectKindCounts(id: string, expected: Record<string, number>) {
  const { solid, counts } = getKindCounts(id);

  expect(solid.components).toHaveLength(Object.values(expected).reduce((sum, value) => sum + value, 0));
  for (const [kind, count] of Object.entries(expected)) {
    expect(counts.get(kind) ?? 0).toBe(count);
  }
}

describe('polyhedra dataset', () => {
  it('loads all Johnson solids in numeric order with geometry metadata', () => {
    expect(solids).toHaveLength(92);
    expect(solids[0].id).toBe('J1');
    expect(solids.at(-1)?.id).toBe('J92');

    for (const solid of solids) {
      const positions = solid.geometry.getAttribute('position');
      const faceIndex = solid.geometry.getAttribute('faceIndex');
      const linePositions = solid.lineGeometry.getAttribute('position');

      expect(solid.rawVertices).toHaveLength(solid.vertexCount);
      expect(solid.rawFaces).toHaveLength(solid.faceCount);
      expect(solid.symmetryGroup).toBeTruthy();
      expect(solid.symmetryOrder).toBeGreaterThan(0);
      expect(positions.count).toBeGreaterThan(0);
      expect(faceIndex.count).toBe(positions.count);
      expect(linePositions.count).toBeGreaterThan(0);
    }
  });

  it('includes expected symmetry group and order metadata for representative solids', () => {
    expect(getSolidById('J1').symmetryGroup).toBe('C4v');
    expect(getSolidById('J1').symmetryOrder).toBe(8);

    expect(getSolidById('J44').symmetryGroup).toBe('D3');
    expect(getSolidById('J44').symmetryOrder).toBe(6);

    expect(getSolidById('J78').symmetryGroup).toBe('Cs');
    expect(getSolidById('J78').symmetryOrder).toBe(2);
  });
});

describe('decomposition metadata', () => {
  it('assigns each face exactly once across components for every solid', () => {
    for (const solid of solids) {
      const assignedFaces = (solid.components ?? []).flatMap((component) => component.faces);
      const uniqueFaces = new Set(assignedFaces);

      expect(assignedFaces).toHaveLength(solid.faceCount);
      expect(uniqueFaces.size).toBe(solid.faceCount);
      expect([...uniqueFaces].sort((a, b) => a - b)).toEqual(
        Array.from({ length: solid.faceCount }, (_, index) => index),
      );
    }
  });

  it('keeps every decomposition component face-connected', () => {
    for (const solid of solids) {
      const faceAdj = solid.rawFaces.map(() => new Set<number>());
      const edgeToFaces = new Map<string, number[]>();

      solid.rawFaces.forEach((face, faceIdx) => {
        face.forEach((vertex, edgeIdx) => {
          const nextVertex = face[(edgeIdx + 1) % face.length];
          const edgeKey = vertex < nextVertex ? `${vertex}_${nextVertex}` : `${nextVertex}_${vertex}`;
          const adjacentFaces = edgeToFaces.get(edgeKey) ?? [];

          adjacentFaces.push(faceIdx);
          edgeToFaces.set(edgeKey, adjacentFaces);
        });
      });

      edgeToFaces.forEach((adjacentFaces) => {
        if (adjacentFaces.length !== 2) return;

        faceAdj[adjacentFaces[0]].add(adjacentFaces[1]);
        faceAdj[adjacentFaces[1]].add(adjacentFaces[0]);
      });

      for (const component of solid.components ?? []) {
        const componentFaces = new Set(component.faces);
        const queue = [component.faces[0]];
        const visited = new Set(queue);

        while (queue.length > 0) {
          const faceIdx = queue.shift()!;

          faceAdj[faceIdx].forEach((adjacentFace) => {
            if (!componentFaces.has(adjacentFace) || visited.has(adjacentFace)) return;

            visited.add(adjacentFace);
            queue.push(adjacentFace);
          });
        }

        expect(visited.size).toBe(component.faces.length);
      }
    }
  });

  it('captures the expected multi-part families for J41 through J44', () => {
    expectKindCounts('J41', { prism: 1, cupola: 1, rotunda: 1 });
    expectKindCounts('J42', { prism: 1, rotunda: 2 });
    expectKindCounts('J43', { prism: 1, rotunda: 2 });
    expectKindCounts('J44', { cupola: 2, antiprism: 1 });
  });

  it('splits composite cupola and rotunda solids into multiple components', () => {
    expectKindCounts('J29', { cupola: 2 });
    expectKindCounts('J31', { cupola: 2 });
    expectKindCounts('J32', { cupola: 1, rotunda: 1 });
    expectKindCounts('J33', { cupola: 1, rotunda: 1 });
    expectKindCounts('J34', { rotunda: 2 });
  });

  it('keeps hard naming cues aligned with primitive families', () => {
    expectKindCounts('J11', { pyramid: 1, antiprism: 1 });
    expectKindCounts('J40', { prism: 1, cupola: 1, rotunda: 1 });
    expectKindCounts('J41', { prism: 1, cupola: 1, rotunda: 1 });
    expectKindCounts('J47', { antiprism: 1, cupola: 1, rotunda: 1 });
    expectKindCounts('J50', { pyramid: 2, prism: 1 });
    expectKindCounts('J57', { pyramid: 3, prism: 1 });
  });

  it('extracts cupola caps from augmented and rhombicosidodecahedron families', () => {
    expectKindCounts('J65', { cupola: 1, core: 1 });
    expectKindCounts('J66', { cupola: 1, core: 1 });
    expectKindCounts('J68', { cupola: 1, core: 1 });
    expectKindCounts('J71', { cupola: 3, core: 1 });

    for (const id of ['J72', 'J76']) {
      const { solid, counts } = getKindCounts(id);

      expect(solid.components!.length).toBeGreaterThan(1);
      expect(counts.get('cupola') ?? 0).toBeGreaterThan(0);
      expect(counts.get('core') ?? 0).toBe(1);
    }
  });

  it('splits the hardest diminished rhombicosidodecahedra into multiple core regions', () => {
    expectKindCounts('J80', { core: 2 });
    expectKindCounts('J83', { core: 3 });
  });

  it('keeps diminished icosahedra split where there is a meaningful core partition', () => {
    expectKindCounts('J62', { core: 2 });
    expectKindCounts('J63', { core: 2 });
  });

  it('keeps elementary late solids as single-family bodies instead of forcing fake partitions', () => {
    expectKindCounts('J84', { core: 1 });
    expectKindCounts('J85', { antiprism: 1 });
    expectKindCounts('J86', { core: 1 });
    expectKindCounts('J88', { core: 1 });
    expectKindCounts('J89', { core: 1 });
    expectKindCounts('J90', { core: 1 });
  });

  it('keeps the expected antiprism and rotunda counts for later solids', () => {
    expect(getKindCounts('J85').counts.get('antiprism')).toBe(1);
    expect(getKindCounts('J91').counts.get('rotunda')).toBe(2);
  });
});

describe('generateSVG', () => {
  it('creates a full SVG document with custom output dimensions', { timeout: 30000 }, () => {
    const svg = generateSVG(
      '100mm',
      '200mm',
      '#3366ff',
      'balanced',
      'dark',
      true,
      true,
      0.85,
      getIdentityRotations(),
      new THREE.Quaternion(),
    );

    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('width="100mm"');
    expect(svg).toContain('height="200mm"');
    expect(svg).not.toContain('PRIMITIVE FAMILIES');
    expect(svg).toContain(solids[0].id);
    expect(svg).toContain(solids[0].name);
  });

  it('matches exported foldout colors to per-face component colors', { timeout: 30000 }, () => {
    const baseColor = '#3366ff';
    const palette = buildPrimitivePalette(baseColor, 'balanced');
    const pyramidHex = formatHex(toHex(getComponentColor(palette, 'pyramid', 0))) || '#000000';
    const coreHex = formatHex(toHex(getComponentColor(palette, 'core', 0))) || '#000000';

    const svg = generateSVG(
      undefined,
      undefined,
      baseColor,
      'balanced',
      'light',
      true,
      true,
      1,
      getIdentityRotations(),
      new THREE.Quaternion(),
    );

    const j1NetGroup = getNetGroup(svg, solids.findIndex((solid) => solid.id === 'J1'));

    expect(j1NetGroup).toContain(`fill="${pyramidHex}"`);
    expect(j1NetGroup).toContain(`fill="${coreHex}"`);
  });

  it('applies instance variants to exported foldout colors when enabled', { timeout: 30000 }, () => {
    const baseColor = '#3366ff';
    const palette = buildPrimitivePalette(baseColor, 'balanced');
    const pyramid0Hex = formatHex(toHex(getComponentColor(palette, 'pyramid', 0))) || '#000000';
    const pyramid1Hex = formatHex(toHex(getComponentColor(palette, 'pyramid', 1))) || '#000000';
    const j12Index = solids.findIndex((solid) => solid.id === 'J12');

    const svgWithVariants = generateSVG(
      undefined,
      undefined,
      baseColor,
      'balanced',
      'light',
      true,
      true,
      1,
      getIdentityRotations(),
      new THREE.Quaternion(),
    );
    const j12VariantNetGroup = getNetGroup(svgWithVariants, j12Index);

    expect(j12VariantNetGroup).toContain(`fill="${pyramid0Hex}"`);
    expect(j12VariantNetGroup).toContain(`fill="${pyramid1Hex}"`);

    const svgWithoutVariants = generateSVG(
      undefined,
      undefined,
      baseColor,
      'balanced',
      'light',
      true,
      false,
      1,
      getIdentityRotations(),
      new THREE.Quaternion(),
    );
    const j12FlatNetGroup = getNetGroup(svgWithoutVariants, j12Index);

    expect(j12FlatNetGroup).toContain(`fill="${pyramid0Hex}"`);
    expect(j12FlatNetGroup).not.toContain(`fill="${pyramid1Hex}"`);
  });

  it('exports solid and foldout inset backgrounds with the same styling cues as the poster cards', { timeout: 30000 }, () => {
    const svg = generateSVG(
      undefined,
      undefined,
      '#3366ff',
      'balanced',
      'light',
      true,
      true,
      1,
      getIdentityRotations(),
      new THREE.Quaternion(),
    );

    expect(svg).toContain('<path d="M0,232 h480 v456 h-480 z M40,232 H440 A16,16 0 0 1 456,248 V648 A16,16 0 0 1 440,664 H40 A16,16 0 0 1 24,648 V248 A16,16 0 0 1 40,232 Z" fill="#ffffff" fill-opacity="0.9" fill-rule="evenodd"/>');
    expect(svg).toContain(`<rect x="${svgPosterCardLayout.foldoutInsetX}" y="${svgPosterCardLayout.foldoutInsetY}" width="${svgPosterCardLayout.foldoutInsetSize}" height="${svgPosterCardLayout.foldoutInsetSize}" rx="16" fill="#fafafa" fill-opacity="0.55" stroke="#e5e5e5" stroke-opacity="0.5" stroke-width="2"/>`);
    expect(svg).toContain(`<rect x="0" y="0" width="${svgPosterCardLayout.cardWidth}" height="${svgPosterCardLayout.cardHeight}" rx="32" fill="none" stroke="#e5e5e5" stroke-width="2"/>`);
    expect(svg).not.toContain('<path d="M0,32 a32,32 0 0 1 32,-32 h416 a32,32 0 0 1 32,32 v200 h-480 v-200" fill="#ffffff" fill-opacity="0.9" stroke="#e5e5e5" stroke-width="2"/>');
    expect(svg).not.toContain('<path d="M0,712 h480 v448 a32,32 0 0 1 -32,32 h-416 a32,32 0 0 1 -32,-32 v-448" fill="#ffffff" fill-opacity="0.9" stroke="#e5e5e5" stroke-width="2"/>');
  });

  it('keeps same-kind core partitions visually distinct when variants are enabled', { timeout: 30000 }, () => {
    const baseColor = '#3366ff';
    const palette = buildPrimitivePalette(baseColor, 'balanced');
    const core0Hex = formatHex(toHex(getComponentColor(palette, 'core', 0))) || '#000000';
    const core1Hex = formatHex(toHex(getComponentColor(palette, 'core', 1))) || '#000000';
    const j62Index = solids.findIndex((solid) => solid.id === 'J62');

    const svgWithVariants = generateSVG(
      undefined,
      undefined,
      baseColor,
      'balanced',
      'light',
      true,
      true,
      1,
      getIdentityRotations(),
      new THREE.Quaternion(),
    );
    const j62VariantNetGroup = getNetGroup(svgWithVariants, j62Index);

    expect(j62VariantNetGroup).toContain(`fill="${core0Hex}"`);
    expect(j62VariantNetGroup).toContain(`fill="${core1Hex}"`);

    const svgWithoutVariants = generateSVG(
      undefined,
      undefined,
      baseColor,
      'balanced',
      'light',
      true,
      false,
      1,
      getIdentityRotations(),
      new THREE.Quaternion(),
    );
    const j62FlatNetGroup = getNetGroup(svgWithoutVariants, j62Index);

    expect(j62FlatNetGroup).toContain(`fill="${core0Hex}"`);
    expect(j62FlatNetGroup).not.toContain(`fill="${core1Hex}"`);
  });

  it('uses one family color when primitive colors are off', { timeout: 30000 }, () => {
    const baseColor = '#3366ff';
    const palette = buildPrimitivePalette(baseColor, 'balanced');
    const themeHex = formatHex(toHex(getThemeBaseColor(baseColor))) || '#000000';
    const pyramidHex = formatHex(toHex(getComponentColor(palette, 'pyramid', 0))) || '#000000';

    const svg = generateSVG(
      undefined,
      undefined,
      baseColor,
      'balanced',
      'light',
      false,
      true,
      1,
      getIdentityRotations(),
      new THREE.Quaternion(),
    );

    const j1NetGroup = getNetGroup(svg, solids.findIndex((solid) => solid.id === 'J1'));

    expect(j1NetGroup).toContain(`fill="${themeHex}"`);
    expect(j1NetGroup).not.toContain(`fill="${pyramidHex}"`);
  });

  it('includes symmetry metadata in the exported card header', { timeout: 30000 }, () => {
    const svg = generateSVG(
      undefined,
      undefined,
      '#3366ff',
      'balanced',
      'light',
      true,
      true,
      1,
      getIdentityRotations(),
      new THREE.Quaternion(),
    );

    expect(svg).toContain('>ID<');
    expect(svg).toContain('>Sym<');
    expect(svg).toContain('>Ord<');
    expect(svg).toContain('>C4v<');
    expect(svg).toContain('>D3<');
    expect(svg).toContain('>Cs<');
  });
});
