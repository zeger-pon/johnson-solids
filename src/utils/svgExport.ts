import { solids } from '../lib/polyhedra';
import { generateNet } from '../lib/netGenerator';
import { computePosterOrientation } from './orientation';
import { buildPrimitivePalette, getComponentColor, getFaceBaseColor, getNetLineColor, getThemeBaseColor, shadeFace, familyRules, PaletteMode, BackgroundMode } from './colorUtils';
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

export function generateSVG(
  physicalWidth?: string, 
  physicalHeight?: string, 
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

  const cols = 12;
  const cardWidth = 480;
  const cardHeight = 1192;
  const spacingX = cardWidth + 80;
  const spacingY = cardHeight + 120;
  
  const rows = Math.ceil(solids.length / cols);
  const width = cols * spacingX;
  const height = rows * spacingY;
  
  const outWidth = physicalWidth || `${width + 200}`;
  const outHeight = physicalHeight || `${height + 300}`;
  
  const bgColor = isBlueprintTheme ? '#0b2d4d' : backgroundMode === 'dark' ? '#050505' : '#f5f5f5';
  const textColor = isBlueprintTheme ? '#eef7ff' : backgroundMode === 'dark' ? '#ffffff' : '#171717';
  const mutedTextColor = isBlueprintTheme ? '#9fc7ea' : backgroundMode === 'dark' ? '#a3a3a3' : '#525252';
  const borderColor = isBlueprintTheme ? '#4f8fc5' : backgroundMode === 'dark' ? '#262626' : '#e5e5e5';
  const cardBg = isBlueprintTheme ? '#123e67' : backgroundMode === 'dark' ? '#171717' : '#ffffff';
  const cardBgOpacity = 0.9;
  const insetBorderColor = isBlueprintTheme ? '#5ea6da' : backgroundMode === 'dark' ? '#262626' : '#e5e5e5';
  const insetBorderOpacity = isBlueprintTheme ? 0.6 : 0.5;
  const foldoutInsetBg = isBlueprintTheme ? '#0d355d' : backgroundMode === 'dark' ? '#0a0a0a' : '#fafafa';
  const foldoutInsetOpacity = 0.55;
  const solidOverlayBg = isBlueprintTheme ? '#123e67' : backgroundMode === 'dark' ? '#171717' : '#ffffff';
  const solidOverlayOpacity = 0.9;
  
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 ${width + 200} ${height + 300}" width="${outWidth}" height="${outHeight}" preserveAspectRatio="xMidYMid meet" style="background-color: ${bgColor};">`;
  
  svg += `
    <defs>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&amp;display=swap');
        text { font-family: 'Inter', sans-serif; }
      </style>
    </defs>
    <rect x="-100" y="-100" width="${width + 200}" height="${height + 300}" fill="${bgColor}" />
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
    
    svg += `
      <g transform="translate(${boxX}, ${boxY})">
        <!-- Top part -->
        <path d="M0,32 a32,32 0 0 1 32,-32 h416 a32,32 0 0 1 32,32 v200 h-480 v-200" fill="${cardBg}" fill-opacity="${cardBgOpacity}" stroke="${cardBorder}" stroke-width="2"/>
        
        <text x="${cardWidth/2}" y="50" fill="${textColor}" font-size="16" font-family="monospace" font-weight="bold" text-anchor="middle">${solid.id}</text>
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
          svg += `<text x="${cardWidth/2}" y="110" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[0]}</text>`;
        } else if (lines.length === 2) {
          svg += `
            <text x="${cardWidth/2}" y="96" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[0]}</text>
            <text x="${cardWidth/2}" y="126" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[1]}</text>
          `;
        } else {
          svg += `
            <text x="${cardWidth/2}" y="82" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[0]}</text>
            <text x="${cardWidth/2}" y="112" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[1]}</text>
            <text x="${cardWidth/2}" y="142" fill="${textColor}" font-size="24" font-weight="bold" text-anchor="middle">${lines[2]}</text>
          `;
        }
        
        svg += `
        <line x1="40" y1="148" x2="${cardWidth - 40}" y2="148" stroke="${cardBorder}" stroke-width="2"/>
        
        <text x="${cardWidth*0.14}" y="184" fill="${mutedTextColor}" font-size="13" font-weight="600" text-anchor="middle">V</text>
        <text x="${cardWidth*0.14}" y="206" fill="${textColor}" font-size="18" font-family="monospace" font-weight="600" text-anchor="middle">${solid.vertexCount}</text>
        
        <text x="${cardWidth*0.31}" y="184" fill="${mutedTextColor}" font-size="13" font-weight="600" text-anchor="middle">E</text>
        <text x="${cardWidth*0.31}" y="206" fill="${textColor}" font-size="18" font-family="monospace" font-weight="600" text-anchor="middle">${solid.edgeCount}</text>
        
        <text x="${cardWidth*0.48}" y="184" fill="${mutedTextColor}" font-size="13" font-weight="600" text-anchor="middle">F</text>
        <text x="${cardWidth*0.48}" y="206" fill="${textColor}" font-size="18" font-family="monospace" font-weight="600" text-anchor="middle">${solid.faceCount}</text>

        <text x="${cardWidth*0.67}" y="184" fill="${mutedTextColor}" font-size="13" font-weight="600" text-anchor="middle">Sym</text>
        <text x="${cardWidth*0.67}" y="206" fill="${textColor}" font-size="16" font-family="monospace" font-weight="600" text-anchor="middle">${solid.symmetryGroup}</text>

        <text x="${cardWidth*0.85}" y="184" fill="${mutedTextColor}" font-size="13" font-weight="600" text-anchor="middle">Ord</text>
        <text x="${cardWidth*0.85}" y="206" fill="${textColor}" font-size="18" font-family="monospace" font-weight="600" text-anchor="middle">${solid.symmetryOrder}</text>
        
        <line x1="0" y1="232" x2="0" y2="712" stroke="${cardBorder}" stroke-width="2"/>
        <line x1="480" y1="232" x2="480" y2="712" stroke="${cardBorder}" stroke-width="2"/>
        <path d="M0,232 h480 v480 h-480 z M24,256 h432 v432 h-432 z" fill="${solidOverlayBg}" fill-opacity="${solidOverlayOpacity}" fill-rule="evenodd"/>
        <rect x="24" y="256" width="432" height="432" rx="16" fill="none" stroke="${insetBorderColor}" stroke-opacity="${insetBorderOpacity}" stroke-width="2"/>

        <!-- Bottom part -->
        <path d="M0,712 h480 v448 a32,32 0 0 1 -32,32 h-416 a32,32 0 0 1 -32,-32 v-448" fill="${cardBg}" fill-opacity="${cardBgOpacity}" stroke="${cardBorder}" stroke-width="2"/>
        <rect x="24" y="736" width="432" height="432" rx="16" fill="${foldoutInsetBg}" fill-opacity="${foldoutInsetOpacity}" stroke="${insetBorderColor}" stroke-opacity="${insetBorderOpacity}" stroke-width="2"/>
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

      const netCx = boxX + 240;
      const netCy = boxY + 952;
      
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
      
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      
      const len = Math.sqrt(nx*nx + ny*ny + nz*nz);
      if (len > 0) { nx /= len; ny /= len; nz /= len; }
      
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
  
  // Draw Legend
  if (usePrimitiveColors) {
    const legendY = height + 50;
    const legendX = width / 2;
    
    let legendSvg = `<g transform="translate(${legendX}, ${legendY})">`;
    legendSvg += `<text x="0" y="0" fill="${mutedTextColor}" font-size="24" font-weight="bold" text-anchor="middle" letter-spacing="2">PRIMITIVE FAMILIES</text>`;
    
    const kinds = Object.keys(familyRules);
    const swatchWidth = 180;
    const totalLegendWidth = kinds.length * swatchWidth;
    const startLegendX = -totalLegendWidth / 2 + swatchWidth / 2;
    
    kinds.forEach((kind, i) => {
      const colorOklch = getComponentColor(palette, kind, 0);
      const hex = formatHex(converter('rgb')(colorOklch)) || '#000';
      const x = startLegendX + i * swatchWidth;
      
      legendSvg += `
        <g transform="translate(${x}, 40)">
          <circle cx="-40" cy="-6" r="12" fill="${hex}" stroke="${borderColor}" stroke-width="2"/>
          <text x="-15" y="0" fill="${textColor}" font-size="20" font-weight="600" text-anchor="start" text-transform="capitalize">${kind}</text>
        </g>
      `;
    });
    legendSvg += `</g>`;
    svg += legendSvg;
  }

  svg += `</svg>`;
  return svg;
}
