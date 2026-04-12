import { solids } from '../lib/polyhedra';
import { generateNet } from '../lib/netGenerator';
import { computePosterOrientation } from './orientation';
import { buildPrimitivePalette, getComponentColor, getFaceBaseColor, getNetLineColor, getThemeBaseColor, shadeFace, PaletteMode, BackgroundMode } from './colorUtils';
import { buildSvgPosterLayout, defaultPosterLayoutPresetId, svgPosterCardLayout } from './posterLayout';
import { formatHex, converter } from 'culori';
import * as THREE from 'three';

function buildFaceComponentMap(components?: { kind: string; faces: number[] }[]) {
  const faceToKind = new Map<number, { kind: string; instanceIdx: number }>();

  if (!components) {
    return faceToKind;
  }

  const kindCounts = new Map<string, number>();
  for (const comp of components) {
    const instanceIdx = kindCounts.get(comp.kind) || 0;
    kindCounts.set(comp.kind, instanceIdx + 1);

    for (const faceIdx of comp.faces) {
      faceToKind.set(faceIdx, { kind: comp.kind, instanceIdx });
    }
  }

  return faceToKind;
}

function buildRoundedRectPath(x: number, y: number, width: number, height: number, radius: number) {
  const right = x + width;
  const bottom = y + height;

  return [
    `M${x + radius},${y}`,
    `H${right - radius}`,
    `A${radius},${radius} 0 0 1 ${right},${y + radius}`,
    `V${bottom - radius}`,
    `A${radius},${radius} 0 0 1 ${right - radius},${bottom}`,
    `H${x + radius}`,
    `A${radius},${radius} 0 0 1 ${x},${bottom - radius}`,
    `V${y + radius}`,
    `A${radius},${radius} 0 0 1 ${x + radius},${y}`,
    'Z',
  ].join(' ');
}

export function generateSVG(
  outputWidth?: string, 
  outputHeight?: string, 
  baseColorHex: string = '#ff9900', 
  paletteMode: PaletteMode = 'balanced',
  backgroundMode: BackgroundMode = 'light',
  usePrimitiveColors: boolean = true,
  instanceVariants: boolean = true,
  faceOpacity: number = 1.0,
  rotations?: Record<string, THREE.Quaternion>,
  cameraQuat?: THREE.Quaternion
) {
  return generateSVGForLayout(
    defaultPosterLayoutPresetId,
    outputWidth,
    outputHeight,
    baseColorHex,
    paletteMode,
    backgroundMode,
    usePrimitiveColors,
    instanceVariants,
    faceOpacity,
    rotations,
    cameraQuat,
  );
}

export function generateSVGForLayout(
  layoutPresetId: string = defaultPosterLayoutPresetId,
  outputWidth?: string,
  outputHeight?: string,
  baseColorHex: string = '#ff9900',
  paletteMode: PaletteMode = 'balanced',
  backgroundMode: BackgroundMode = 'light',
  usePrimitiveColors: boolean = true,
  instanceVariants: boolean = true,
  faceOpacity: number = 1.0,
  rotations?: Record<string, THREE.Quaternion>,
  cameraQuat?: THREE.Quaternion
) {
  const isBlueprintTheme = backgroundMode === 'dark' && !usePrimitiveColors && baseColorHex.toLowerCase() === '#8fd3ff';
  const palette = buildPrimitivePalette(baseColorHex, paletteMode);
  const themeBaseColor = getThemeBaseColor(baseColorHex);
  const coreColorOklch = getComponentColor(palette, 'core', 0);
  const edgeReferenceColor = usePrimitiveColors ? coreColorOklch : themeBaseColor;
  const solidEdgeColor = getNetLineColor(edgeReferenceColor, backgroundMode === 'dark');
  const netEdgeColor = getNetLineColor(edgeReferenceColor, backgroundMode === 'dark');
  const posterLayout = buildSvgPosterLayout(solids.length, layoutPresetId);
  const { cols, cardWidth, cardHeight, spacingX, spacingY, width, height } = posterLayout;
  
  // The poster composition stays fixed; outputWidth/outputHeight only size the outer SVG.
  const outWidth = outputWidth || `${width + 200}`;
  const outHeight = outputHeight || `${height + 200}`;
  
  const bgColor = isBlueprintTheme ? '#0b2d4d' : backgroundMode === 'dark' ? '#050505' : '#f5f5f5';
  const textColor = isBlueprintTheme ? '#eef7ff' : backgroundMode === 'dark' ? '#ffffff' : '#171717';
  const mutedTextColor = isBlueprintTheme ? '#9fc7ea' : backgroundMode === 'dark' ? '#a3a3a3' : '#525252';
  const cardBg = isBlueprintTheme ? '#123e67' : backgroundMode === 'dark' ? '#171717' : '#ffffff';
  const cardBgOpacity = 0.9;
  const insetBorderColor = isBlueprintTheme ? '#5ea6da' : backgroundMode === 'dark' ? '#262626' : '#e5e5e5';
  const insetBorderOpacity = isBlueprintTheme ? 0.6 : 0.5;
  const foldoutInsetBg = isBlueprintTheme ? '#0d355d' : backgroundMode === 'dark' ? '#0a0a0a' : '#fafafa';
  const foldoutInsetOpacity = 0.55;
  const solidOverlayBg = isBlueprintTheme ? '#123e67' : backgroundMode === 'dark' ? '#171717' : '#ffffff';
  const solidOverlayOpacity = 0.9;
  
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 ${width + 200} ${height + 200}" width="${outWidth}" height="${outHeight}" preserveAspectRatio="xMidYMid meet" style="background-color: ${bgColor};">`;
  
  svg += `
    <defs>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&amp;display=swap');
        text { font-family: 'Inter', sans-serif; }
      </style>
    </defs>
    <rect x="-100" y="-100" width="${width + 200}" height="${height + 200}" fill="${bgColor}" />
  `;

  solids.forEach((solid, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const itemsInThisRow = Math.min(cols, solids.length - row * cols);
    
    const startX = (cols - itemsInThisRow) * spacingX / 2;
    const boxX = startX + col * spacingX;
    const boxY = row * spacingY;
    
    // 1. Draw Infobox
    const cardBorder = backgroundMode === 'dark' ? '#262626' : '#e5e5e5';
    const headerStats = [
      { x: cardWidth * 0.10, label: 'ID', value: solid.id, valueSize: 16 },
      { x: cardWidth * 0.24, label: 'V', value: `${solid.vertexCount}`, valueSize: 18 },
      { x: cardWidth * 0.38, label: 'E', value: `${solid.edgeCount}`, valueSize: 18 },
      { x: cardWidth * 0.52, label: 'F', value: `${solid.faceCount}`, valueSize: 18 },
      { x: cardWidth * 0.69, label: 'Sym', value: solid.symmetryGroup, valueSize: 16 },
      { x: cardWidth * 0.85, label: 'Ord', value: `${solid.symmetryOrder}`, valueSize: 18 },
    ];
    
    svg += `
      <g transform="translate(${boxX}, ${boxY})">
        <rect x="0" y="0" width="${cardWidth}" height="${cardHeight}" rx="32" fill="${cardBg}" fill-opacity="${cardBgOpacity}"/>
        `;
        
        const maxCharsPerLine = 24;
        const words = solid.name.split(' ');
        const lines: string[] = [];
        let currentLine = '';
        for (const word of words) {
          if ((currentLine + word).length > maxCharsPerLine) {
            if (currentLine) lines.push(currentLine.trim());
            currentLine = word + ' ';
          } else {
            currentLine += word + ' ';
          }
        }
        if (currentLine) lines.push(currentLine.trim());

        if (lines.length === 1) {
          svg += `<text x="${cardWidth/2}" y="92" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[0]}</text>`;
        } else if (lines.length === 2) {
          svg += `
            <text x="${cardWidth/2}" y="78" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[0]}</text>
            <text x="${cardWidth/2}" y="108" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[1]}</text>
          `;
        } else {
          svg += `
            <text x="${cardWidth/2}" y="64" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[0]}</text>
            <text x="${cardWidth/2}" y="94" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[1]}</text>
            <text x="${cardWidth/2}" y="124" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[2]}</text>
          `;
        }
        
        svg += `
        <line x1="40" y1="136" x2="${cardWidth - 40}" y2="136" stroke="${cardBorder}" stroke-width="2"/>
        ${headerStats.map((entry) => `
        <text x="${entry.x}" y="166" fill="${mutedTextColor}" font-size="13" font-weight="600" text-anchor="middle">${entry.label}</text>
        <text x="${entry.x}" y="188" fill="${textColor}" font-size="${entry.valueSize}" font-family="monospace" font-weight="600" text-anchor="middle">${entry.value}</text>`).join('')}
        
        <path d="M0,${svgPosterCardLayout.solidInsetY} h${cardWidth} v456 h-${cardWidth} z ${buildRoundedRectPath(svgPosterCardLayout.solidInsetX, svgPosterCardLayout.solidInsetY, svgPosterCardLayout.solidInsetSize, svgPosterCardLayout.solidInsetSize, 16)}" fill="${solidOverlayBg}" fill-opacity="${solidOverlayOpacity}" fill-rule="evenodd"/>
        <rect x="${svgPosterCardLayout.solidInsetX}" y="${svgPosterCardLayout.solidInsetY}" width="${svgPosterCardLayout.solidInsetSize}" height="${svgPosterCardLayout.solidInsetSize}" rx="16" fill="none" stroke="${insetBorderColor}" stroke-opacity="${insetBorderOpacity}" stroke-width="2"/>

        <rect x="${svgPosterCardLayout.foldoutInsetX}" y="${svgPosterCardLayout.foldoutInsetY}" width="${svgPosterCardLayout.foldoutInsetSize}" height="${svgPosterCardLayout.foldoutInsetSize}" rx="16" fill="${foldoutInsetBg}" fill-opacity="${foldoutInsetOpacity}" stroke="${insetBorderColor}" stroke-opacity="${insetBorderOpacity}" stroke-width="2"/>
        <rect x="0" y="0" width="${cardWidth}" height="${cardHeight}" rx="32" fill="none" stroke="${cardBorder}" stroke-width="2"/>
      </g>
    `;
    
    // 2. Draw 2D Net
    const faceToKind = buildFaceComponentMap(solid.components);
    const netPolygons = generateNet(solid.rawVertices, solid.rawFaces);
    if (netPolygons && netPolygons.length > 0) {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      netPolygons.forEach(poly => {
        poly.forEach(p => {
          if (p.x < minX) minX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.x > maxX) maxX = p.x;
          if (p.y > maxY) maxY = p.y;
        });
      });
      const netWidth = maxX - minX;
      const netHeight = maxY - minY;
      const scale = Math.min(380 / netWidth, 380 / netHeight);
      const offsetX = -(minX + maxX) / 2;
      const offsetY = -(minY + maxY) / 2;

      const netCx = boxX + svgPosterCardLayout.netCenterX;
      const netCy = boxY + svgPosterCardLayout.netCenterY;
      
      let netSvg = `<g transform="translate(${netCx}, ${netCy})">`;
      netPolygons.forEach((poly, faceIdx) => {
        const compInfo = faceToKind.get(faceIdx);
        const baseOklch = getFaceBaseColor(
          palette,
          themeBaseColor,
          compInfo?.kind,
          instanceVariants ? (compInfo?.instanceIdx ?? 0) : 0,
          usePrimitiveColors,
        );
        const netFaceColor = formatHex(converter('rgb')(baseOklch)) || '#ff9900';

        const pts = poly.map(p => {
          return `${(p.x + offsetX) * scale},${(p.y + offsetY) * scale}`;
        });
        netSvg += `<polygon points="${pts.join(' ')}" fill="${netFaceColor}" fill-opacity="0.8" stroke="${netEdgeColor}" stroke-width="3" stroke-linejoin="round"/>`;
      });
      netSvg += `</g>`;
      svg += netSvg;
    }

    // 3. Draw 3D Solid
    const solidScale = 100 * 1.52; // Match App.tsx scale (1.52)
    const quat = new THREE.Quaternion();
    if (rotations && rotations[solid.id]) {
      quat.copy(rotations[solid.id]);
    } else {
      const orientation = computePosterOrientation(solid.rawVertices, solid.rawFaces);
      quat.fromArray(orientation.quaternion);
    }
    
    if (cameraQuat) {
      const camInv = cameraQuat.clone().invert();
      quat.premultiply(camInv);
    }
    
    const projected3D = solid.rawVertices.map(v => {
      const vec = new THREE.Vector3(v[0], v[1], v[2]);
      vec.applyQuaternion(quat);
      return { x: vec.x, y: vec.y, z: vec.z };
    });
    
    const facesWithDepth = solid.rawFaces.map((face, faceIdx) => {
      const pts3D = face.map(idx => projected3D[idx]);
      const depth = pts3D.reduce((sum, p) => sum + p.z, 0) / pts3D.length;
      
      const v0 = pts3D[0], v1 = pts3D[1], v2 = pts3D[2];
      const ux = v1.x - v0.x, uy = v1.y - v0.y, uz = v1.z - v0.z;
      const vx = v2.x - v0.x, vy = v2.y - v0.y, vz = v2.z - v0.z;
      
      const rawNx = uy * vz - uz * vy;
      const rawNy = uz * vx - ux * vz;
      const rawNz = ux * vy - uy * vx;
      
      const len = Math.sqrt(rawNx * rawNx + rawNy * rawNy + rawNz * rawNz);
      const nx = len > 0 ? rawNx / len : rawNx;
      const ny = len > 0 ? rawNy / len : rawNy;
      const nz = len > 0 ? rawNz / len : rawNz;
      
      const pts2D = pts3D.map(p => ({ x: p.x * solidScale, y: -p.y * solidScale }));
      return { pts2D, depth, nx, ny, nz, faceIdx };
    });
    
    facesWithDepth.sort((a, b) => a.depth - b.depth);
    
    const solidCx = boxX + 240;
    const solidCy = boxY + 472;
    let solidSvg = `<g transform="translate(${solidCx}, ${solidCy})">`;
    const lx = 0.5, ly = 0.5, lz = 1.0;
    const llen = Math.sqrt(lx*lx + ly*ly + lz*lz);
    const lDir = [lx/llen, ly/llen, lz/llen];
    
    // 1. Back Fills
    facesWithDepth.forEach(face => {
      if (face.nz >= 0) return; // Skip front faces
      if (faceOpacity >= 1.0) return; // Skip back fills if opaque
      
      const nx = -face.nx;
      const ny = -face.ny;
      const nz = -face.nz;
      
      const compInfo = faceToKind.get(face.faceIdx);
      const baseOklch = getFaceBaseColor(
        palette,
        themeBaseColor,
        compInfo?.kind,
        instanceVariants ? (compInfo?.instanceIdx ?? 0) : 0,
        usePrimitiveColors,
      );
      
      const hexColor = shadeFace(baseOklch, [nx, ny, nz], [lDir[0], lDir[1], lDir[2]]);
      
      const pointsStr = face.pts2D.map(p => `${p.x},${p.y}`).join(' ');
      solidSvg += `<polygon points="${pointsStr}" fill="${hexColor}" fill-opacity="${faceOpacity}" stroke="none"/>`;
    });

    // 2. Back Strokes
    if (faceOpacity < 1.0) {
      facesWithDepth.forEach(face => {
        if (face.nz >= 0) return; // Skip front faces
        const pointsStr = face.pts2D.map(p => `${p.x},${p.y}`).join(' ');
        solidSvg += `<polygon points="${pointsStr}" fill="none" stroke="${solidEdgeColor}" stroke-opacity="0.3" stroke-width="3" stroke-linejoin="round"/>`;
      });
    }

    // 3. Front Fills
    facesWithDepth.forEach(face => {
      if (face.nz < 0) return; // Skip back faces
      
      const nx = face.nx;
      const ny = face.ny;
      const nz = face.nz;
      
      const compInfo = faceToKind.get(face.faceIdx);
      const baseOklch = getFaceBaseColor(
        palette,
        themeBaseColor,
        compInfo?.kind,
        instanceVariants ? (compInfo?.instanceIdx ?? 0) : 0,
        usePrimitiveColors,
      );
      
      const hexColor = shadeFace(baseOklch, [nx, ny, nz], [lDir[0], lDir[1], lDir[2]]);
      
      const pointsStr = face.pts2D.map(p => `${p.x},${p.y}`).join(' ');
      solidSvg += `<polygon points="${pointsStr}" fill="${hexColor}" fill-opacity="${faceOpacity}" stroke="none"/>`;
    });

    // 4. Front Strokes
    facesWithDepth.forEach(face => {
      if (face.nz < 0) return; // Skip back faces
      const pointsStr = face.pts2D.map(p => `${p.x},${p.y}`).join(' ');
      solidSvg += `<polygon points="${pointsStr}" fill="none" stroke="${solidEdgeColor}" stroke-opacity="1.0" stroke-width="3" stroke-linejoin="round"/>`;
    });
    
    solidSvg += `</g>`;
    svg += solidSvg;
  });
  svg += `</svg>`;
  return svg;
}
