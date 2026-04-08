import * as THREE from 'three';
import { solids } from '../src/lib/polyhedra.ts';
import { buildPrimitivePalette, getComponentColor, shadeFace } from '../src/utils/colorUtils.ts';

const j1 = solids.find(s => s.id === 'J1');
const geom = j1.geometry.clone();
const positions = geom.attributes.position.array;
const normals = geom.attributes.normal.array;
const faceIndices = geom.attributes.faceIndex.array;

console.log("Positions length:", positions.length);
console.log("FaceIndices length:", faceIndices.length);

const faceToKind = new Map();
for (const comp of j1.components) {
  for (const faceIdx of comp.faces) {
    faceToKind.set(faceIdx, { kind: comp.kind, instanceIdx: 0 });
  }
}

console.log("FaceToKind size:", faceToKind.size);
console.log("FaceToKind:", Array.from(faceToKind.entries()));

const palette = buildPrimitivePalette('#ff9900', 'balanced');
const coreColorOklch = getComponentColor(palette, 'core', 0);

for (let i = 0; i < 9; i += 9) {
  const faceIdx = faceIndices[i / 3];
  const compInfo = faceToKind.get(faceIdx);
  let baseOklch = coreColorOklch;
  if (compInfo) {
    baseOklch = getComponentColor(palette, compInfo.kind, 0);
  }
  const unshadedHex = formatHex(toRgb(baseOklch));
  const hexColor = shadeFace(baseOklch, [0, 1, 0], [0.4, 0.3, 0.85]);
  const color = new THREE.Color(hexColor);
  console.log("i:", i, "faceIdx:", faceIdx, "kind:", compInfo?.kind, "unshaded:", unshadedHex, "shaded:", hexColor);
}
