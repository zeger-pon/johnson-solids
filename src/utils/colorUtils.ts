import { oklch, formatHex, converter } from 'culori';

export type PaletteMode = 'soft' | 'balanced' | 'vivid';
export type BackgroundMode = 'light' | 'dark';

export interface PaletteRule {
  h: number;
  dL: number;
  cMul: number;
}

export const familyRules: Record<string, PaletteRule> = {
  core:       { h:   0, dL:  0.00, cMul: 0.92 },
  prism:      { h: +58, dL: +0.10, cMul: 0.82 },
  antiprism:  { h: -40, dL: -0.06, cMul: 1.02 },
  pyramid:    { h: +88, dL: +0.12, cMul: 0.82 },
  cupola:     { h: -96, dL: -0.02, cMul: 1.12 },
  rotunda:    { h:+165, dL: -0.10, cMul: 0.94 },
  other:      { h:-165, dL: +0.10, cMul: 0.78 }
};

const toRgb = converter('rgb');

export function getThemeBaseColor(baseColorHex: string) {
  const base = oklch(baseColorHex);

  if (base) {
    return {
      l: base.l,
      c: base.c,
      h: base.h ?? 0,
      mode: 'oklch' as const,
    };
  }

  return {
    l: 0.72,
    c: 0.16,
    h: 60,
    mode: 'oklch' as const,
  };
}

export function buildPrimitivePalette(baseColorHex: string, mode: PaletteMode) {
  const base = oklch(baseColorHex) || { l: 0.7, c: 0.1, h: 0, mode: 'oklch' };
  
  const L = Math.max(0.66, Math.min(0.80, base.l));
  
  const targetC = mode === 'soft' ? [0.08, 0.12] : mode === 'vivid' ? [0.14, 0.20] : [0.10, 0.16];
  const minimumBaseChroma = targetC[0] / familyRules.core.cMul;
  const C = Math.max(minimumBaseChroma, Math.min(targetC[1], base.c));
  
  const H = base.c < 0.03 ? 220 : (base.h || 0);

  const palette: Record<string, { l: number, c: number, h: number }> = {};

  for (const [kind, rule] of Object.entries(familyRules)) {
    palette[kind] = {
      l: Math.max(0.38, Math.min(0.92, L + rule.dL)),
      c: Math.max(0.04, Math.min(0.20, C * rule.cMul)),
      h: (H + rule.h + 360) % 360
    };
  }

  return palette;
}

export function getComponentColor(palette: Record<string, { l: number, c: number, h: number }>, kind: string, instanceIndex: number) {
  const lightnessOffsets = [0.00, +0.08, -0.08, +0.14, -0.14];
  const hueOffsets = [0, +18, -18, +36, -36];
  const chromaMultipliers = [1.00, 1.15, 0.85, 1.20, 0.78];
  const base = palette[kind] || palette['other'];
  const offsetIdx = instanceIndex % lightnessOffsets.length;
  
  return {
    l: Math.max(0.38, Math.min(0.94, base.l + lightnessOffsets[offsetIdx])),
    c: Math.max(0.03, Math.min(0.24, base.c * chromaMultipliers[offsetIdx])),
    h: (base.h + hueOffsets[offsetIdx] + 360) % 360,
    mode: 'oklch' as const
  };
}

export function getFaceBaseColor(
  palette: Record<string, { l: number, c: number, h: number }>,
  baseColor: { l: number, c: number, h: number },
  kind: string | undefined,
  instanceIndex: number,
  usePrimitiveColors: boolean
) {
  if (!usePrimitiveColors || !kind) {
    return baseColor;
  }

  return getComponentColor(palette, kind, instanceIndex);
}

export function shadeFace(componentColor: { l: number, c: number, h: number }, faceNormal: [number, number, number], lightDir: [number, number, number]) {
  const dot = faceNormal[0] * lightDir[0] + faceNormal[1] * lightDir[1] + faceNormal[2] * lightDir[2];
  const t = Math.max(0, Math.min(1, 0.5 + 0.5 * dot));
  
  const shaded = {
    mode: 'oklch' as const,
    l: Math.max(0.25, Math.min(0.95, componentColor.l + (t - 0.5) * 0.25)),
    c: Math.max(0.02, Math.min(0.25, componentColor.c * (0.90 + (t - 0.5) * 0.20))),
    h: componentColor.h
  };
  
  return formatHex(toRgb(shaded)) || '#000000';
}

export function getLineColors(componentColor: { l: number, c: number, h: number }, isDarkBg: boolean) {
  const silhouette = formatHex(toRgb({ mode: 'oklch', l: isDarkBg ? 0.9 : 0.2, c: 0.02, h: componentColor.h })) || '#000';
  const boundary = formatHex(toRgb({ mode: 'oklch', l: Math.max(0.2, componentColor.l - 0.2), c: componentColor.c, h: componentColor.h })) || '#000';
  const internal = formatHex(toRgb({ mode: 'oklch', l: Math.max(0.2, componentColor.l - 0.1), c: componentColor.c, h: componentColor.h })) || '#000';
  
  return { silhouette, boundary, internal };
}

export function getNetLineColor(componentColor: { l: number, c: number, h: number }, isDarkBg: boolean) {
  return formatHex(toRgb({
    mode: 'oklch',
    l: isDarkBg ? 0.86 : 0.22,
    c: Math.min(0.03, componentColor.c * 0.2),
    h: componentColor.h
  })) || (isDarkBg ? '#f2f2f2' : '#1f1f1f');
}
