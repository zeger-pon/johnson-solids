import { solids } from '../src/lib/polyhedra.ts';

const j49 = solids.find(s => s.id === 'J49');

const faces = j49.rawFaces;
const vertexToFaces = {};
faces.forEach((f, faceIdx) => {
  f.forEach(v => {
    if (!vertexToFaces[v]) vertexToFaces[v] = [];
    vertexToFaces[v].push(faceIdx);
  });
});

Object.entries(vertexToFaces).forEach(([v, incidentFaces]) => {
  const allTriangles = incidentFaces.every(fIdx => faces[fIdx].length === 3);
  if (allTriangles) {
    console.log(`Vertex ${v} has all triangles:`, incidentFaces);
  }
});
