import * as THREE from 'three';
import johnsonData from 'polyhedra/data/johnson.json';
import decompositionData from '../data/decomposition.json';
import symmetryData from '../data/symmetry.json';

export interface SolidComponent {
  id: string;
  kind: 'core' | 'pyramid' | 'prism' | 'antiprism' | 'cupola' | 'rotunda' | 'other';
  faces: number[];
}

export interface SolidData {
  id: string;
  name: string;
  geometry: THREE.BufferGeometry;
  lineGeometry: THREE.BufferGeometry;
  vertexCount: number;
  edgeCount: number;
  faceCount: number;
  symmetryGroup: string;
  symmetryOrder: number;
  rawVertices: [number, number, number][];
  rawFaces: number[][];
  components?: SolidComponent[];
}

interface RawSolid {
  name: string;
  category: string[];
  vertex: number[][];
  edge: number[][];
  face: number[][];
}

const data = johnsonData as unknown as Record<string, RawSolid>;
const decompositions = decompositionData as { solidId: string; name: string; components: SolidComponent[] }[];
const decompMap = new Map(decompositions.map(d => [d.solidId, d.components]));
const symmetryMap = symmetryData as Record<string, { group: string; order: number }>;

export const solids: SolidData[] = Object.entries(data)
  .sort(([idA], [idB]) => {
    const numA = parseInt(idA.replace('J', ''), 10);
    const numB = parseInt(idB.replace('J', ''), 10);
    return numA - numB;
  })
  .map(([id, solid]) => {
  const positions: number[] = [];
  const faceIndices: number[] = [];
  for (let faceIdx = 0; faceIdx < solid.face.length; faceIdx++) {
    const face = solid.face[faceIdx];
    const v0 = solid.vertex[face[0]];
    for (let i = 1; i < face.length - 1; i++) {
      const v1 = solid.vertex[face[i]];
      const v2 = solid.vertex[face[i + 1]];
      positions.push(...v0, ...v1, ...v2);
      faceIndices.push(faceIdx, faceIdx, faceIdx);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('faceIndex', new THREE.Float32BufferAttribute(faceIndices, 1));
  geometry.computeVertexNormals();

  const edgePositions: number[] = [];
  for (const edge of solid.edge) {
    const v1 = solid.vertex[edge[0]];
    const v2 = solid.vertex[edge[1]];
    edgePositions.push(...v1, ...v2);
  }
  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));

  return {
    id,
    name: solid.name.replace(/\s*\(J\d+\)\s*$/, ''),
    geometry,
    lineGeometry,
    vertexCount: solid.vertex.length,
    edgeCount: solid.edge.length,
    faceCount: solid.face.length,
    symmetryGroup: symmetryMap[id]?.group ?? 'C1',
    symmetryOrder: symmetryMap[id]?.order ?? 1,
    rawVertices: solid.vertex as [number, number, number][],
    rawFaces: solid.face,
    components: decompMap.get(id)
  };
});
