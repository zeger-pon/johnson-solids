import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, CameraControls, Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { solids, SolidData } from './lib/polyhedra';
import { generateNet } from './lib/netGenerator';
import { ZoomOut, Info } from 'lucide-react';
import { generateSVGForLayout } from './utils/svgExport';
import { buildPrimitivePalette, getComponentColor, getFaceBaseColor, getNetLineColor, getThemeBaseColor, shadeFace, PaletteMode, BackgroundMode, familyRules } from './utils/colorUtils';
import { formatHex, converter } from 'culori';
import { computePosterOrientation } from './utils/orientation';
import { buildScreenPosterLayout, defaultPosterLayoutPresetId, getExportPaperGroupsForLayout, getPosterLayoutPreset, posterLayoutPresets, SvgPaperPreset, SvgPaperPresetGroup } from './utils/posterLayout';

const themePresets = [
  { id: 'poster-amber', label: 'Poster Amber', baseColor: '#ff9900', paletteMode: 'balanced' as PaletteMode, backgroundMode: 'light' as BackgroundMode, usePrimitiveColors: true },
  { id: 'atlas-blue', label: 'Atlas Blue', baseColor: '#3b82f6', paletteMode: 'vivid' as PaletteMode, backgroundMode: 'light' as BackgroundMode, usePrimitiveColors: true },
  { id: 'sage-study', label: 'Sage Study', baseColor: '#22a06b', paletteMode: 'soft' as PaletteMode, backgroundMode: 'light' as BackgroundMode, usePrimitiveColors: true },
  { id: 'midnight-violet', label: 'Midnight Violet', baseColor: '#a855f7', paletteMode: 'vivid' as PaletteMode, backgroundMode: 'dark' as BackgroundMode, usePrimitiveColors: true },
  { id: 'black-white', label: 'Black & White', baseColor: '#111111', paletteMode: 'soft' as PaletteMode, backgroundMode: 'dark' as BackgroundMode, usePrimitiveColors: false },
  { id: 'blueprint', label: 'Blueprint', baseColor: '#8fd3ff', paletteMode: 'soft' as PaletteMode, backgroundMode: 'dark' as BackgroundMode, usePrimitiveColors: false },
] as const;

function formatBuildTimestamp(isoString: string) {
  const [datePart, timePart] = isoString.split('T');
  if (!datePart || !timePart) {
    return isoString;
  }

  return `${datePart} ${timePart.slice(0, 5)} UTC`;
}

const buildTimestampLabel = `Updated: ${formatBuildTimestamp(__BUILD_TIME__)}`;

function NetViewer({ 
  solid, 
  compact = false, 
  baseColor = "#ff9900", 
  paletteMode = "balanced",
  backgroundMode = "light",
  instanceVariants = false,
  usePrimitiveColors = true
}: { 
  solid: SolidData, 
  compact?: boolean, 
  baseColor?: string, 
  paletteMode?: PaletteMode,
  backgroundMode?: BackgroundMode,
  instanceVariants?: boolean,
  usePrimitiveColors?: boolean
}) {
  const palette = useMemo(() => buildPrimitivePalette(baseColor, paletteMode), [baseColor, paletteMode]);
  const themeBaseColor = useMemo(() => getThemeBaseColor(baseColor), [baseColor]);
  const coreColorOklch = useMemo(() => getComponentColor(palette, 'core', 0), [palette]);
  const netReferenceColor = usePrimitiveColors ? coreColorOklch : themeBaseColor;
  const netEdgeColor = useMemo(() => getNetLineColor(netReferenceColor, backgroundMode === 'dark'), [netReferenceColor, backgroundMode]);

  const faceToKind = useMemo(() => {
    const map = new Map<number, { kind: string, instanceIdx: number }>();
    if (solid.components) {
      const kindCounts = new Map<string, number>();
      for (const comp of solid.components) {
        const instanceIdx = kindCounts.get(comp.kind) || 0;
        kindCounts.set(comp.kind, instanceIdx + 1);
        for (const faceIdx of comp.faces) {
          map.set(faceIdx, { kind: comp.kind, instanceIdx });
        }
      }
    }
    return map;
  }, [solid.components]);

  const polygons = useMemo(() => generateNet(solid.rawVertices, solid.rawFaces), [solid]);
  
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  polygons.forEach(poly => {
    if (!poly) return;
    poly.forEach(p => {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    });
  });

  const padding = 0.5;
  const width = maxX - minX + padding * 2;
  const height = maxY - minY + padding * 2;
  const viewBox = `${minX - padding} ${minY - padding} ${width} ${height}`;

  return (
    <div className={compact ? "w-full h-full flex items-center justify-center" : "mt-6"}>
      {!compact && <h3 className="text-sm font-semibold text-neutral-400 uppercase tracking-wider mb-3">Unfolded Net</h3>}
      <div className={compact ? "w-full h-full" : "bg-neutral-950/50 rounded-xl p-4 border border-neutral-800/50 flex items-center justify-center"}>
        <svg viewBox={viewBox} className="w-full h-full drop-shadow-md overflow-visible">
          {polygons.map((poly, i) => {
            if (!poly) return null;
            const compInfo = faceToKind.get(i);
            const baseOklch = getFaceBaseColor(
              palette,
              themeBaseColor,
              compInfo?.kind,
              instanceVariants ? (compInfo?.instanceIdx ?? 0) : 0,
              usePrimitiveColors,
            );
            const faceColor = formatHex(converter('rgb')(baseOklch)) || '#ff9900';
            
            return (
              <polygon 
                key={i}
                points={poly.map(p => `${p.x},${p.y}`).join(' ')}
                fill={faceColor}
                stroke={netEdgeColor}
                strokeWidth={0.05}
                strokeLinejoin="round"
                className="opacity-80 hover:opacity-100 transition-opacity"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function Solid({ 
  data, 
  position, 
  onClick, 
  onRotationCommit,
  isHovered, 
  isSelected,
  isDraggingActive,
  onHover,
  onDragChange,
  baseColor,
  paletteMode,
  backgroundMode,
  isBlueprintTheme,
  usePrimitiveColors,
  instanceVariants,
  faceOpacity,
  isAnimating,
  storedQuaternion,
  rotationsRef
}: { 
  data: SolidData; 
  position: [number, number, number]; 
  onClick: () => void; 
  onRotationCommit: (quaternion: THREE.Quaternion) => void;
  isHovered: boolean; 
  isSelected: boolean;
  isDraggingActive: boolean;
  onHover: (hovered: boolean) => void; 
  onDragChange?: (active: boolean) => void;
  baseColor: string;
  paletteMode: PaletteMode;
  backgroundMode: BackgroundMode;
  isBlueprintTheme: boolean;
  usePrimitiveColors: boolean;
  instanceVariants: boolean;
  faceOpacity: number;
  isAnimating: boolean;
  storedQuaternion?: THREE.Quaternion;
  rotationsRef?: React.MutableRefObject<Record<string, THREE.Quaternion>>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const [isDragging, setIsDragging] = useState(false);
  const previousPointer = useRef({ x: 0, y: 0 });
  const dragDistance = useRef(0);
  const ignoreRaycast = useMemo<THREE.Object3D['raycast']>(() => () => {}, []);

  // Derive colors from palette
  const palette = useMemo(() => buildPrimitivePalette(baseColor, paletteMode), [baseColor, paletteMode]);
  const themeBaseColor = useMemo(() => getThemeBaseColor(baseColor), [baseColor]);
  const coreColorOklch = useMemo(() => getComponentColor(palette, 'core', 0), [palette]);
  const edgeReferenceColor = usePrimitiveColors ? coreColorOklch : themeBaseColor;
  const solidEdgeColor = useMemo(() => getNetLineColor(edgeReferenceColor, backgroundMode === 'dark'), [edgeReferenceColor, backgroundMode]);
  const foldoutInsetPanelClass = isBlueprintTheme
    ? 'bg-[#0d355d]/70 border-[#5ea6da]/60'
    : backgroundMode === 'dark'
    ? 'bg-neutral-950/55 border-neutral-800/50'
    : 'bg-neutral-50/55 border-neutral-200/50';
  const solidInsetPanelClass = isBlueprintTheme
    ? 'bg-transparent border-[#5ea6da]/60'
    : backgroundMode === 'dark'
    ? 'bg-transparent border-neutral-800/50'
    : 'bg-transparent border-neutral-200/50';
  const cardShellClass = isBlueprintTheme
    ? 'bg-[#123e67]/92 border-[#4f8fc5]'
    : backgroundMode === 'dark'
    ? 'bg-neutral-900/90 border-neutral-800'
    : 'bg-white/90 border-neutral-200';
  const middleShellClass = isBlueprintTheme
    ? 'bg-transparent border-[#4f8fc5]'
    : backgroundMode === 'dark'
    ? 'bg-transparent border-neutral-800'
    : 'bg-transparent border-neutral-200';
  const titleClass = isBlueprintTheme
    ? 'text-sky-50'
    : backgroundMode === 'dark'
    ? 'text-white'
    : 'text-neutral-900';
  const labelClass = isBlueprintTheme
    ? 'text-sky-200/70'
    : backgroundMode === 'dark'
    ? 'text-neutral-500'
    : 'text-neutral-400';
  const edgeSegments = useMemo<[number, number, number][]>(() => {
    const positions = data.lineGeometry.getAttribute('position');
    const points: [number, number, number][] = [];

    for (let i = 0; i < positions.count; i++) {
      points.push([
        positions.getX(i),
        positions.getY(i),
        positions.getZ(i),
      ]);
    }

    return points;
  }, [data.lineGeometry]);

  const coloredGeometry = useMemo(() => {
    const geom = data.geometry.clone();
    const positions = geom.attributes.position.array;
    const normals = geom.attributes.normal.array;
    const faceIndices = geom.attributes.faceIndex.array;
    const colors = new Float32Array(positions.length);
    const lightDir: [number, number, number] = [0.4, 0.3, 0.85];
    const len = Math.sqrt(lightDir[0]*lightDir[0] + lightDir[1]*lightDir[1] + lightDir[2]*lightDir[2]);
    lightDir[0] /= len; lightDir[1] /= len; lightDir[2] /= len;

    // Map face index to component kind
    const faceToKind = new Map<number, { kind: string, instanceIdx: number }>();
    if (data.components) {
      // Group components by kind to assign instance indices
      const kindCounts = new Map<string, number>();
      for (const comp of data.components) {
        const instanceIdx = kindCounts.get(comp.kind) || 0;
        kindCounts.set(comp.kind, instanceIdx + 1);
        for (const faceIdx of comp.faces) {
          faceToKind.set(faceIdx, { kind: comp.kind, instanceIdx });
        }
      }
    }

    for (let i = 0; i < positions.length; i += 9) {
      // Each face is a triangle (9 floats, 3 vertices)
      const nx = normals[i];
      const ny = normals[i+1];
      const nz = normals[i+2];
      
      const faceIdx = faceIndices[i / 3];
      const compInfo = faceToKind.get(faceIdx);

      const baseOklch = getFaceBaseColor(
        palette,
        themeBaseColor,
        compInfo?.kind,
        instanceVariants ? (compInfo?.instanceIdx ?? 0) : 0,
        usePrimitiveColors,
      );

      const hexColor = shadeFace(baseOklch, [nx, ny, nz], lightDir);
      const color = new THREE.Color(hexColor);

      for (let j = 0; j < 3; j++) {
        colors[i + j*3] = color.r;
        colors[i + j*3 + 1] = color.g;
        colors[i + j*3 + 2] = color.b;
      }
    }
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geom;
  }, [data.geometry, data.components, palette, themeBaseColor, instanceVariants, usePrimitiveColors]);

  const targetQuat = useMemo(() => {
    const orientation = computePosterOrientation(data.rawVertices, data.rawFaces);
    return new THREE.Quaternion().fromArray(orientation.quaternion);
  }, [data]);

  useEffect(() => {
    if (!groupRef.current) {
      return;
    }

    if (storedQuaternion) {
      groupRef.current.quaternion.copy(storedQuaternion);
      return;
    }

    groupRef.current.quaternion.copy(targetQuat);
  }, [storedQuaternion, targetQuat]);

  const handlePointerDown = (e: any) => {
    if (e.button !== 0) {
      return;
    }

    onClick();
    e.stopPropagation();
    e.target.setPointerCapture(e.pointerId);
    setIsDragging(true);
    onDragChange?.(true);
    previousPointer.current = { x: e.clientX, y: e.clientY };
    dragDistance.current = 0;
  };

  const handlePointerMove = (e: any) => {
    if (isDragging && groupRef.current) {
      e.stopPropagation();
      const deltaX = e.clientX - previousPointer.current.x;
      const deltaY = e.clientY - previousPointer.current.y;
      dragDistance.current += Math.abs(deltaX) + Math.abs(deltaY);
      
      // Rotate around world axes for more intuitive dragging
      const rotateQuat = new THREE.Quaternion();
      rotateQuat.setFromEuler(new THREE.Euler(deltaY * 0.01, deltaX * 0.01, 0, 'XYZ'));
      groupRef.current.quaternion.premultiply(rotateQuat);
      
      previousPointer.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handlePointerUp = (e: any) => {
    e.stopPropagation();
    try {
      e.target.releasePointerCapture(e.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
    setIsDragging(false);
    onDragChange?.(false);
    if (groupRef.current) {
      onRotationCommit(groupRef.current.quaternion.clone());
    }
  };

  const handleSolidClick = (e: any) => {
    e.stopPropagation();
  };

  useFrame((_state, delta) => {
    if (groupRef.current && !isDragging) {
      if (storedQuaternion) {
        groupRef.current.quaternion.copy(storedQuaternion);
      } else if (!isSelected && isAnimating) {
        const rotateQuat = new THREE.Quaternion();
        rotateQuat.setFromEuler(new THREE.Euler(delta * 0.2, delta * 0.3, 0, 'XYZ'));
        groupRef.current.quaternion.multiply(rotateQuat);
      } else if (!isSelected) {
        groupRef.current.quaternion.slerp(targetQuat, 0.1);
      }
    }
    if (groupRef.current && rotationsRef) {
      rotationsRef.current[data.id] = groupRef.current.quaternion.clone();
    }
  });

  return (
    <group position={position}>
      <group 
        ref={groupRef}
        scale={1.52}
      >
        <mesh
          geometry={coloredGeometry}
          renderOrder={0}
          onPointerEnter={(e) => { e.stopPropagation(); onHover(true); }}
          onPointerLeave={(e) => { e.stopPropagation(); onHover(false); }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onClick={handleSolidClick}
        >
          <meshBasicMaterial 
            color="#ffffff" 
            vertexColors={true}
            transparent={true}
            opacity={faceOpacity}
            depthWrite={faceOpacity >= 1.0}
            polygonOffset={true}
            polygonOffsetFactor={1}
            polygonOffsetUnits={1}
            side={THREE.DoubleSide}
          />
        </mesh>
        {faceOpacity < 1.0 && (
          <mesh geometry={data.geometry} renderOrder={1} raycast={ignoreRaycast}>
            <meshBasicMaterial colorWrite={false} depthWrite={true} side={THREE.FrontSide} transparent={true} />
          </mesh>
        )}
        {faceOpacity < 1.0 && (
          <Line
            points={edgeSegments}
            segments
            color={solidEdgeColor}
            lineWidth={1.4}
            transparent
            opacity={0.15}
            depthFunc={THREE.GreaterDepth}
            depthWrite={false}
            renderOrder={2}
            raycast={ignoreRaycast}
          />
        )}
        <Line
          points={edgeSegments}
          segments
          color={isDraggingActive ? "#ffdd44" : isHovered ? "#ffffff" : solidEdgeColor}
          lineWidth={1.8}
          transparent
          opacity={1}
          depthFunc={THREE.LessEqualDepth}
          depthWrite={false}
          renderOrder={3}
          raycast={ignoreRaycast}
        />
      </group>

      <Html transform center position={[0, 0, 0]} scale={0.5} style={{ pointerEvents: 'none' }}>
        <div 
          className="w-[480px] flex flex-col pointer-events-none rounded-[2rem] overflow-hidden shadow-2xl"
          style={{ transform: 'translateY(122px)' }}
        >
          <div className={`backdrop-blur-md border border-b-0 p-6 rounded-t-[2rem] ${cardShellClass}`}>
            <div className="text-center mb-3">
              <div className={`font-bold text-2xl leading-tight h-16 flex items-center justify-center ${titleClass}`}>{data.name}</div>
            </div>
            
            <div className={`border-t pt-4 pb-1 ${isBlueprintTheme ? 'border-[#4f8fc5]/70' : backgroundMode === 'dark' ? 'border-neutral-800/80' : 'border-neutral-200'}`}>
              <div className="grid grid-cols-6 gap-1 text-center text-[15px] leading-tight">
                <div><div className={`text-sm mb-1 ${labelClass}`}>ID</div><div className={`font-mono ${titleClass}`}>{data.id}</div></div>
                <div><div className={`text-sm mb-1 ${labelClass}`}>V</div><div className={`font-mono ${titleClass}`}>{data.vertexCount}</div></div>
                <div><div className={`text-sm mb-1 ${labelClass}`}>E</div><div className={`font-mono ${titleClass}`}>{data.edgeCount}</div></div>
                <div><div className={`text-sm mb-1 ${labelClass}`}>F</div><div className={`font-mono ${titleClass}`}>{data.faceCount}</div></div>
                <div><div className={`text-sm mb-1 ${labelClass}`}>Sym</div><div className={`font-mono ${titleClass}`}>{data.symmetryGroup}</div></div>
                <div><div className={`text-sm mb-1 ${labelClass}`}>Ord</div><div className={`font-mono ${titleClass}`}>{data.symmetryOrder}</div></div>
              </div>
            </div>
          </div>
          
          <div className={`h-[456px] w-full border-x relative overflow-hidden ${middleShellClass}`}>
            <div className="absolute inset-0 flex items-start justify-center px-6 pt-0 pb-6">
              <div
                className={`aspect-square w-full rounded-2xl border border-t-0 ${solidInsetPanelClass}`}
                style={{
                  boxShadow: isBlueprintTheme
                    ? '0 0 0 9999px rgba(18, 62, 103, 0.92)'
                    : backgroundMode === 'dark'
                    ? '0 0 0 9999px rgba(23, 23, 23, 0.9)'
                    : '0 0 0 9999px rgba(255, 255, 255, 0.9)'
                }}
              />
            </div>
          </div>
          
          <div className={`backdrop-blur-md border border-t-0 px-6 pt-0 pb-6 rounded-b-[2rem] ${cardShellClass}`}>
            <div className={`aspect-square w-full rounded-2xl p-5 border border-t-0 ${foldoutInsetPanelClass}`}>
              <NetViewer 
                solid={data} 
                compact 
                baseColor={baseColor} 
                paletteMode={paletteMode} 
                backgroundMode={backgroundMode} 
                usePrimitiveColors={usePrimitiveColors}
                instanceVariants={instanceVariants}
              />
            </div>
          </div>
        </div>
      </Html>
    </group>
  );
}

function CameraTracker({ cameraQuatRef }: { cameraQuatRef: React.MutableRefObject<THREE.Quaternion> }) {
  useFrame(({ camera }) => {
    camera.getWorldQuaternion(cameraQuatRef.current);
  });
  return null;
}

function SceneReadySignal({ onReady }: { onReady: () => void }) {
  const hasNotifiedRef = useRef(false);

  useFrame(() => {
    if (!hasNotifiedRef.current) {
      hasNotifiedRef.current = true;
      onReady();
    }
  });

  return null;
}

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const [hoveredSolidId, setHoveredSolidId] = useState<string | null>(null);
  const [selectedSolidId, setSelectedSolidId] = useState<string | null>(null);
  const [draggingSolidId, setDraggingSolidId] = useState<string | null>(null);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [isAutoRotateInfoOpen, setIsAutoRotateInfoOpen] = useState(false);
  const [isVariantsInfoOpen, setIsVariantsInfoOpen] = useState(false);
  const [baseColor, setBaseColor] = useState('#ff9900');
  const [paletteMode, setPaletteMode] = useState<'soft' | 'balanced' | 'vivid'>('balanced');
  const [backgroundMode, setBackgroundMode] = useState<'light' | 'dark'>('light');
  const [selectedLayoutPresetId, setSelectedLayoutPresetId] = useState(defaultPosterLayoutPresetId);
  const [usePrimitiveColors, setUsePrimitiveColors] = useState(true);
  const [instanceVariants, setInstanceVariants] = useState(true);
  const [showScene, setShowScene] = useState(false);
  const [isSceneReady, setIsSceneReady] = useState(false);
  
  const [faceOpacity, setFaceOpacity] = useState(1.0);
  const [isAnimating, setIsAnimating] = useState(true);
  const [storedRotations, setStoredRotations] = useState<Record<string, THREE.Quaternion>>({});
  const cameraControlsRef = useRef<CameraControls>(null);
  const isDraggingCanvasRef = useRef(false);
  const rotationsRef = useRef<Record<string, THREE.Quaternion>>({});
  const cameraQuatRef = useRef<THREE.Quaternion>(new THREE.Quaternion());

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      setShowScene(true);
    });

    return () => cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    const controls = cameraControlsRef.current;
    if (controls) {
      const handleStart = () => { isDraggingCanvasRef.current = true; };
      const handleEnd = () => { isDraggingCanvasRef.current = false; };
      
      controls.addEventListener('controlstart', handleStart);
      controls.addEventListener('controlend', handleEnd);
      
      return () => {
        controls.removeEventListener('controlstart', handleStart);
        controls.removeEventListener('controlend', handleEnd);
      };
    }
  }, []);

  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) {
      return;
    }

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();

      const controls = cameraControlsRef.current;
      if (!controls) {
        return;
      }

      const zoomStep = event.deltaY > 0 ? -6 : 6;
      controls.dolly(zoomStep, true);
    };

    container.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, []);

  const activeThemePresetId = useMemo(() => {
    const preset = themePresets.find((entry) => (
      entry.baseColor.toLowerCase() === baseColor.toLowerCase()
      && entry.paletteMode === paletteMode
      && entry.backgroundMode === backgroundMode
      && entry.usePrimitiveColors === usePrimitiveColors
    ));

    return preset?.id ?? 'custom';
  }, [baseColor, paletteMode, backgroundMode, usePrimitiveColors]);

  const isBlueprintTheme = activeThemePresetId === 'blueprint';
  const selectedLayoutPreset = useMemo(() => getPosterLayoutPreset(selectedLayoutPresetId), [selectedLayoutPresetId]);
  const layoutPresetOptions = useMemo(
    () => [...posterLayoutPresets].sort((left, right) => left.label.localeCompare(right.label, undefined, { numeric: true, sensitivity: 'base' })),
    []
  );
  const screenPosterLayout = useMemo(() => buildScreenPosterLayout(solids.length, selectedLayoutPresetId), [selectedLayoutPresetId]);
  const exportPaperPresetGroups = useMemo(() => getExportPaperGroupsForLayout(selectedLayoutPresetId), [selectedLayoutPresetId]);
  const hasMatchingPaperPresets = selectedLayoutPreset.paperPresets.length > 0;
  const homeCameraDistance = 110 + Math.max(0, screenPosterLayout.cols - 19) * 10 + Math.max(0, screenPosterLayout.rows - 8) * 30;

  const legendPalette = useMemo(() => buildPrimitivePalette(baseColor, paletteMode), [baseColor, paletteMode]);
  const { cols, spacingX, spacingY, offsetY } = screenPosterLayout;

  useEffect(() => {
    cameraControlsRef.current?.setLookAt(
      0, 0, homeCameraDistance,
      0, 0, 0,
      true
    );
  }, [homeCameraDistance]);

  const handleReset = () => {
    cameraControlsRef.current?.setLookAt(
      0, 0, homeCameraDistance,
      0, 0, 0,
      true
    );
  };

  const handleExportSVG = (preset: SvgPaperPreset) => {
    const cameraQuat = cameraQuatRef.current.clone();
    const svgString = generateSVGForLayout(selectedLayoutPreset.id, preset.outputWidth, preset.outputHeight, baseColor, paletteMode, backgroundMode, usePrimitiveColors, instanceVariants, faceOpacity, rotationsRef.current, cameraQuat);
    const blob = new Blob([svgString], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `johnson-solids-${selectedLayoutPreset.id}-${preset.fileSuffix}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setIsExportMenuOpen(false);
  };

  const pageShellClass = isBlueprintTheme
    ? 'bg-[#0b2d4d] text-sky-50'
    : backgroundMode === 'dark'
    ? 'bg-neutral-950 text-neutral-100'
    : 'bg-neutral-50 text-neutral-900';
  const topBarClass = isBlueprintTheme
    ? 'bg-[#123e67]/92 border-[#4f8fc5]'
    : backgroundMode === 'dark'
    ? 'bg-neutral-900/90 border-neutral-800'
    : 'bg-white/90 border-neutral-200';
  const popoverClass = isBlueprintTheme
    ? 'bg-[#123e67]/95 border-[#4f8fc5]'
    : backgroundMode === 'dark'
    ? 'bg-neutral-900/95 border-neutral-700'
    : 'bg-white/95 border-neutral-200';
  const overlayTextClass = isBlueprintTheme
    ? 'text-sky-50'
    : backgroundMode === 'dark'
    ? 'text-white'
    : 'text-neutral-900';
  const overlayMutedClass = isBlueprintTheme
    ? 'text-sky-200/75'
    : backgroundMode === 'dark'
    ? 'text-neutral-400'
    : 'text-neutral-500';
  const overlaySoftTextClass = isBlueprintTheme
    ? 'text-sky-100/80'
    : backgroundMode === 'dark'
    ? 'text-neutral-300'
    : 'text-neutral-700';
  const canvasBgColor = isBlueprintTheme ? '#0b2d4d' : backgroundMode === 'dark' ? '#050505' : '#f5f5f5';
  const exportMenuPanelClass = isBlueprintTheme
    ? 'bg-[#123e67] border-[#4f8fc5]'
    : backgroundMode === 'dark'
    ? 'bg-neutral-800 border-neutral-700'
    : 'bg-white border-neutral-200';
  const exportMenuIntroClass = isBlueprintTheme
    ? 'text-sky-100/75'
    : backgroundMode === 'dark'
    ? 'text-neutral-400'
    : 'text-neutral-600';
  const exportSectionHeaderClass = isBlueprintTheme
    ? 'text-sky-200/80 border-[#4f8fc5] bg-[#0d355d]'
    : backgroundMode === 'dark'
    ? 'text-neutral-400 border-neutral-700 bg-neutral-900/50'
    : 'text-neutral-500 border-neutral-200 bg-neutral-50';
  const exportGroupHeaderClass = isBlueprintTheme
    ? 'text-sky-100/80 border-[#4f8fc5]/60 bg-[#0d355d]/60'
    : backgroundMode === 'dark'
    ? 'text-neutral-300 border-neutral-700/70 bg-neutral-900/30'
    : 'text-neutral-500 border-neutral-200 bg-neutral-50/80';
  const popoverDividerClass = isBlueprintTheme
    ? 'border-[#4f8fc5]/60'
    : backgroundMode === 'dark'
    ? 'border-neutral-700'
    : 'border-neutral-200';
  const exportButtonClass = isBlueprintTheme
    ? 'text-sky-50 hover:bg-[#184b7c] border-[#4f8fc5]/60'
    : backgroundMode === 'dark'
    ? 'text-white hover:bg-neutral-700 border-neutral-700/50'
    : 'text-neutral-900 hover:bg-neutral-50 border-neutral-200';
  const infoLinkClass = isBlueprintTheme
    ? 'text-sky-100 hover:text-sky-50'
    : backgroundMode === 'dark'
    ? 'text-neutral-200 hover:text-white'
    : 'text-neutral-700 hover:text-neutral-900';

  return (
    <div className={`w-full h-screen font-sans overflow-hidden relative ${pageShellClass}`}>
      {/* UI Overlay */}
      <div className={`absolute top-0 left-0 w-full h-16 backdrop-blur-md border-b z-[99999] flex items-center justify-between px-6 pointer-events-auto ${topBarClass}`}>
        <div className="flex items-center gap-4 relative">
          <h1 className={`text-xl font-bold tracking-tight ${overlayTextClass}`}>Johnson Solids</h1>
          <button 
            onClick={() => setIsInfoOpen(!isInfoOpen)}
            className={`transition-colors ${isBlueprintTheme ? 'text-sky-200/70 hover:text-sky-50' : backgroundMode === 'dark' ? 'text-neutral-400 hover:text-white' : 'text-neutral-500 hover:text-neutral-900'}`}
          >
            <Info size={18} />
          </button>
          
          {isInfoOpen && (
            <div className={`absolute top-full left-0 mt-4 w-80 backdrop-blur-xl border p-5 rounded-2xl shadow-2xl z-[100000] ${popoverClass}`}>
              <p className={`leading-relaxed text-sm ${overlaySoftTextClass}`}>
                In 1966, Norman Johnson found 92 convex polyhedra made only of regular polygons that didn't belong to any known family. He guessed that was all of them. In 1969, Victor Zalgaller proved that there are exactly 92.
              </p>
              <p className={`mt-3 text-xs ${overlayMutedClass}`}>
                Source and project repo:{' '}
                <a
                  href="https://github.com/zeger-pon/johnson-solids/"
                  target="_blank"
                  rel="noreferrer"
                  className={`underline decoration-current underline-offset-2 transition-colors ${infoLinkClass}`}
                >
                  github.com/zeger-pon/johnson-solids
                </a>
              </p>
              <p className={`mt-3 border-t pt-3 text-xs font-medium tracking-wide ${overlayMutedClass} ${popoverDividerClass}`}>
                {buildTimestampLabel}
              </p>
            </div>
          )}
        </div>
        
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2 relative">
            <label className="flex items-center gap-2 cursor-pointer">
              <input 
                type="checkbox" 
                checked={isAnimating} 
                onChange={(e) => setIsAnimating(e.target.checked)}
                className={`w-4 h-4 text-orange-500 rounded focus:ring-orange-500 focus:ring-2 ${isBlueprintTheme ? 'bg-[#0d355d] border-[#5ea6da]' : backgroundMode === 'dark' ? 'bg-neutral-800 border-neutral-700' : 'bg-white border-neutral-300'}`}
              />
              <span className={`text-xs font-bold uppercase tracking-wider ${overlayMutedClass}`}>Auto-rotate</span>
            </label>
            <button
              type="button"
              aria-label="Explain auto-rotate"
              onClick={() => setIsAutoRotateInfoOpen((open) => !open)}
              className={`transition-colors ${isBlueprintTheme ? 'text-sky-200/70 hover:text-sky-50' : backgroundMode === 'dark' ? 'text-neutral-500 hover:text-white' : 'text-neutral-400 hover:text-neutral-900'}`}
            >
              <Info size={14} />
            </button>

            {isAutoRotateInfoOpen && (
              <div className={`absolute top-full right-0 mt-3 w-72 backdrop-blur-xl border p-4 rounded-2xl shadow-2xl z-[100000] ${popoverClass}`}>
                <p className={`leading-relaxed text-xs ${overlaySoftTextClass}`}>
                  When auto-rotate is off, solids settle into their stable poster orientation for an optimal poster view.
                </p>
              </div>
            )}
          </div>
          <div className={`w-px h-4 ${isBlueprintTheme ? 'bg-[#4f8fc5]' : backgroundMode === 'dark' ? 'bg-neutral-800' : 'bg-neutral-300'}`}></div>
          <div className="flex items-center gap-2">
            <label className={`text-xs font-bold uppercase tracking-wider ${overlayMutedClass}`}>Theme</label>
            <select 
              value={activeThemePresetId}
              onChange={e => {
                const preset = themePresets.find((entry) => entry.id === e.target.value);
                if (!preset) {
                  return;
                }

                setBaseColor(preset.baseColor);
                setPaletteMode(preset.paletteMode);
                setBackgroundMode(preset.backgroundMode);
                setUsePrimitiveColors(preset.usePrimitiveColors);
              }}
              className={`text-xs font-bold uppercase tracking-wider border rounded px-2 py-1 outline-none focus:ring-2 focus:ring-orange-500 ${isBlueprintTheme ? 'bg-[#0d355d] text-sky-50 border-[#5ea6da]' : backgroundMode === 'dark' ? 'bg-neutral-800 text-neutral-300 border-neutral-700' : 'bg-white text-neutral-700 border-neutral-300'}`}
            >
              {themePresets.map((preset) => (
                <option key={preset.id} value={preset.id}>{preset.label}</option>
              ))}
              <option value="custom">Custom</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className={`text-xs font-bold uppercase tracking-wider ${overlayMutedClass}`}>Layout</label>
            <select
              value={selectedLayoutPresetId}
              onChange={e => setSelectedLayoutPresetId(e.target.value)}
              className={`text-xs font-bold uppercase tracking-wider border rounded px-2 py-1 outline-none focus:ring-2 focus:ring-orange-500 ${isBlueprintTheme ? 'bg-[#0d355d] text-sky-50 border-[#5ea6da]' : backgroundMode === 'dark' ? 'bg-neutral-800 text-neutral-300 border-neutral-700' : 'bg-white text-neutral-700 border-neutral-300'}`}
            >
              {layoutPresetOptions.map((preset) => (
                <option key={preset.id} value={preset.id}>{preset.label}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <label className={`text-xs font-bold uppercase tracking-wider ${overlayMutedClass}`}>Base Color</label>
            <input 
              type="color" 
              value={baseColor} 
              onChange={e => setBaseColor(e.target.value)} 
              className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0 [&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:border-none [&::-webkit-color-swatch]:rounded" 
            />
          </div>
          <div className="flex items-center gap-2">
            <select 
              value={paletteMode} 
              onChange={e => setPaletteMode(e.target.value as any)}
              className={`text-xs font-bold uppercase tracking-wider border rounded px-2 py-1 outline-none focus:ring-2 focus:ring-orange-500 ${isBlueprintTheme ? 'bg-[#0d355d] text-sky-50 border-[#5ea6da]' : backgroundMode === 'dark' ? 'bg-neutral-800 text-neutral-300 border-neutral-700' : 'bg-white text-neutral-700 border-neutral-300'}`}
            >
              <option value="soft">Soft</option>
              <option value="balanced">Balanced</option>
              <option value="vivid">Vivid</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <select 
              value={backgroundMode} 
              onChange={e => setBackgroundMode(e.target.value as any)}
              className={`text-xs font-bold uppercase tracking-wider border rounded px-2 py-1 outline-none focus:ring-2 focus:ring-orange-500 ${isBlueprintTheme ? 'bg-[#0d355d] text-sky-50 border-[#5ea6da]' : backgroundMode === 'dark' ? 'bg-neutral-800 text-neutral-300 border-neutral-700' : 'bg-white text-neutral-700 border-neutral-300'}`}
            >
              <option value="light">Light Bg</option>
              <option value="dark">Dark Bg</option>
            </select>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input 
              type="checkbox" 
              checked={usePrimitiveColors} 
              onChange={(e) => setUsePrimitiveColors(e.target.checked)}
              className={`w-4 h-4 text-orange-500 rounded focus:ring-orange-500 focus:ring-2 ${isBlueprintTheme ? 'bg-[#0d355d] border-[#5ea6da]' : backgroundMode === 'dark' ? 'bg-neutral-800 border-neutral-700' : 'bg-white border-neutral-300'}`}
            />
            <span className={`text-xs font-bold uppercase tracking-wider ${overlayMutedClass}`}>Primitive Colors</span>
          </label>
          <div className="flex items-center gap-2 relative">
            <label className={`flex items-center gap-2 ${usePrimitiveColors ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}>
              <input 
                type="checkbox" 
                checked={instanceVariants} 
                onChange={(e) => setInstanceVariants(e.target.checked)}
                disabled={!usePrimitiveColors}
                className={`w-4 h-4 text-orange-500 rounded focus:ring-orange-500 focus:ring-2 ${isBlueprintTheme ? 'bg-[#0d355d] border-[#5ea6da]' : backgroundMode === 'dark' ? 'bg-neutral-800 border-neutral-700' : 'bg-white border-neutral-300'}`}
              />
              <span className={`text-xs font-bold uppercase tracking-wider ${overlayMutedClass}`}>Variants</span>
            </label>
            <button
              type="button"
              aria-label="Explain variants"
              onClick={() => setIsVariantsInfoOpen((open) => !open)}
              className={`transition-colors ${isBlueprintTheme ? 'text-sky-200/70 hover:text-sky-50' : backgroundMode === 'dark' ? 'text-neutral-500 hover:text-white' : 'text-neutral-400 hover:text-neutral-900'}`}
            >
              <Info size={14} />
            </button>

            {isVariantsInfoOpen && (
              <div className={`absolute top-full right-0 mt-3 w-72 backdrop-blur-xl border p-4 rounded-2xl shadow-2xl z-[100000] ${popoverClass}`}>
                <p className={`leading-relaxed text-xs ${overlaySoftTextClass}`}>
                  Variants gives repeated parts of the same primitive family slightly different colors. Turn it on to emphasize decomposition details; turn it off for cleaner family-only coloring.
                </p>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <label className={`text-xs font-bold uppercase tracking-wider ${overlayMutedClass}`}>Opacity</label>
            <input 
              type="range" 
              min="0" 
              max="1" 
              step="0.05"
              value={faceOpacity} 
              onChange={e => setFaceOpacity(parseFloat(e.target.value))} 
              className="w-20 accent-orange-500" 
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={handleReset}
            className={`flex items-center gap-2 px-4 py-2 rounded-full transition-colors text-sm font-bold shadow-xl border ${isBlueprintTheme ? 'bg-[#123e67] hover:bg-[#184b7c] border-[#5ea6da] text-sky-50' : backgroundMode === 'dark' ? 'bg-neutral-800 hover:bg-neutral-700 border-neutral-700 text-white' : 'bg-white hover:bg-neutral-50 border-neutral-200 text-neutral-900'}`}
          >
            <ZoomOut size={16} />
            Reset View
          </button>
          <div className="relative">
            <button 
              onClick={() => setIsExportMenuOpen(!isExportMenuOpen)}
              className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white rounded-full transition-colors text-sm font-bold shadow-xl border border-orange-500"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              Export SVG
            </button>
            
            {isExportMenuOpen && (
              <div className={`absolute top-full right-0 mt-2 w-80 max-h-[72vh] overflow-y-auto border rounded-2xl shadow-2xl pointer-events-auto z-[100000] ${exportMenuPanelClass}`}>
                <div className={`px-4 py-3 border-b ${exportSectionHeaderClass}`}>
                  <div className="text-xs font-bold uppercase tracking-wider">{hasMatchingPaperPresets ? 'Matching Paper Sizes' : 'Available Exports'}</div>
                  <p className={`mt-1 text-xs normal-case tracking-normal ${exportMenuIntroClass}`}>
                    {hasMatchingPaperPresets
                      ? `Current layout: ${selectedLayoutPreset.label}. Output size changes the final SVG dimensions but keeps the same poster arrangement.`
                      : `Current layout: ${selectedLayoutPreset.label}. This is a generic ratio layout, so only the current poster bounds are available here.`}
                  </p>
                </div>
                {exportPaperPresetGroups.map((group: SvgPaperPresetGroup, groupIndex) => (
                  <div key={group.id} className={groupIndex > 0 ? `border-t ${isBlueprintTheme ? 'border-[#4f8fc5]/60' : backgroundMode === 'dark' ? 'border-neutral-700/70' : 'border-neutral-200'}` : ''}>
                    <div className={`px-4 py-2 border-b ${exportGroupHeaderClass}`}>
                      <div className="text-[11px] font-bold uppercase tracking-wider">{group.label}</div>
                    </div>
                    {group.presets.map((preset, presetIndex) => (
                      <button
                        key={preset.id}
                        onClick={() => handleExportSVG(preset)}
                        className={`w-full text-left px-4 py-3 text-sm transition-colors ${presetIndex < group.presets.length - 1 ? 'border-b' : ''} ${exportButtonClass}`}
                      >
                        <div className="font-semibold">{preset.label}</div>
                        <div className={`mt-0.5 text-xs ${exportMenuIntroClass}`}>{preset.detail}</div>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Legend Overlay */}
      {usePrimitiveColors && (
        <div className={`absolute bottom-6 right-6 backdrop-blur-md border p-4 rounded-2xl shadow-2xl z-[99999] pointer-events-auto ${backgroundMode === 'dark' ? 'bg-neutral-900/90 border-neutral-800' : 'bg-white/90 border-neutral-200'}`}>
          <h3 className={`text-xs font-bold uppercase tracking-wider mb-3 ${backgroundMode === 'dark' ? 'text-neutral-400' : 'text-neutral-500'}`}>Primitive Families</h3>
          <div className="flex flex-col gap-2">
            {Object.keys(familyRules).map(kind => {
              const colorOklch = getComponentColor(legendPalette, kind, 0);
              const hex = formatHex(converter('rgb')(colorOklch)) || '#000';
              return (
                <div key={kind} className="flex items-center gap-3">
                  <div className={`w-4 h-4 rounded-full border ${backgroundMode === 'dark' ? 'border-neutral-700' : 'border-neutral-300'}`} style={{ backgroundColor: hex }}></div>
                  <span className={`text-sm font-medium capitalize ${backgroundMode === 'dark' ? 'text-neutral-300' : 'text-neutral-700'}`}>{kind}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!isSceneReady && (
        <div className="absolute inset-0 z-[99998] flex items-center justify-center pointer-events-none">
          <div className={`mx-6 max-w-sm rounded-2xl border px-6 py-5 shadow-2xl backdrop-blur-md ${backgroundMode === 'dark' ? 'bg-neutral-900/90 border-neutral-800' : 'bg-white/90 border-neutral-200'}`}>
            <div className="flex items-center gap-4">
              <div className={`h-10 w-10 animate-spin rounded-full border-4 ${backgroundMode === 'dark' ? 'border-neutral-700 border-t-orange-400' : 'border-neutral-200 border-t-orange-500'}`} />
              <div>
                <div className={`text-sm font-bold uppercase tracking-wider ${backgroundMode === 'dark' ? 'text-white' : 'text-neutral-900'}`}>Loading solids…</div>
                <div className={`mt-1 text-sm ${backgroundMode === 'dark' ? 'text-neutral-400' : 'text-neutral-600'}`}>
                  Preparing geometry, orientation, and card layout for all 92 Johnson solids.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3D Canvas */}
      <div
        ref={canvasContainerRef}
        className="absolute inset-0 z-0"
        style={{ touchAction: 'none' }}
      >
        {showScene && (
          <Canvas
            camera={{ position: [0, 0, homeCameraDistance], fov: 45 }}
            eventSource={canvasContainerRef}
            eventPrefix="client"
            onPointerMissed={() => setHoveredSolidId(null)}
          >
            <color attach="background" args={[canvasBgColor]} />
            <fog attach="fog" args={[canvasBgColor, 100, 300]} />
            
            <ambientLight intensity={0.4} />
            <directionalLight position={[10, 20, 10]} intensity={1.5} />
            <directionalLight position={[-10, -10, -10]} intensity={0.5} />
            
            <CameraControls 
              ref={cameraControlsRef} 
              maxDistance={350}
              minDistance={10}
              dollySpeed={0.5}
              minPolarAngle={Math.PI / 2}
              maxPolarAngle={Math.PI / 2}
              minAzimuthAngle={0}
              maxAzimuthAngle={0}
              mouseButtons={{ 
                left: draggingSolidId ? 0 : 2,
                right: draggingSolidId ? 0 : 2,
                wheel: 0,
                middle: draggingSolidId ? 0 : 8
              }}
              touches={{ 
                one: draggingSolidId ? 0 : 64, 
                two: draggingSolidId ? 0 : 1024, 
                three: draggingSolidId ? 0 : 128 
              }}
            />

            <group position={[0, 0, 0]}>
              {solids.map((solid, i) => {
                const rowIndex = Math.floor(i / cols);
                const colIndex = i % cols;
                const itemsInThisRow = Math.min(cols, solids.length - rowIndex * cols);
                const rowOffsetX = -((itemsInThisRow - 1) * spacingX) / 2;
                
                const x = rowOffsetX + colIndex * spacingX;
                const y = offsetY - rowIndex * spacingY;
                const position: [number, number, number] = [x, y, 0];

                return (
                  <Solid 
                    key={solid.id} 
                    data={solid} 
                    position={position} 
                    isHovered={draggingSolidId === null && hoveredSolidId === solid.id}
                    isSelected={selectedSolidId === solid.id}
                    isDraggingActive={draggingSolidId === solid.id}
                    onHover={(isHovered) => {
                      if (!isDraggingCanvasRef.current && draggingSolidId === null) {
                        setHoveredSolidId(isHovered ? solid.id : null);
                      }
                    }}
                    onDragChange={(active) => {
                      setDraggingSolidId((current) => {
                        if (active) {
                          return solid.id;
                        }

                        return current === solid.id ? null : current;
                      });

                      if (active) {
                        setHoveredSolidId(null);
                      }
                    }}
                    onRotationCommit={(quaternion) => {
                      setStoredRotations((current) => ({
                        ...current,
                        [solid.id]: quaternion
                      }));
                    }}
                    onClick={() => {
                      setSelectedSolidId(solid.id);
                    }}
                    baseColor={baseColor}
                    paletteMode={paletteMode}
                    backgroundMode={backgroundMode}
                    isBlueprintTheme={isBlueprintTheme}
                    usePrimitiveColors={usePrimitiveColors}
                    instanceVariants={instanceVariants}
                    faceOpacity={faceOpacity}
                    isAnimating={isAnimating}
                    storedQuaternion={storedRotations[solid.id]}
                    rotationsRef={rotationsRef}
                  />
                );
              })}
            </group>

            <SceneReadySignal onReady={() => setIsSceneReady(true)} />
            <CameraTracker cameraQuatRef={cameraQuatRef} />
            <Environment preset="city" />
          </Canvas>
        )}
      </div>
    </div>
  );
}
