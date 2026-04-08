import * as THREE from 'three';

export interface Point2D { x: number; y: number; }

export function generateNet(vertices: [number, number, number][], faces: number[][]): Point2D[][] {
  const v3d = vertices.map(v => new THREE.Vector3(v[0], v[1], v[2]));
  
  // 1. Build adjacency graph
  const edgeToFaces = new Map<string, number[]>();
  faces.forEach((face, fIdx) => {
    for (let i = 0; i < face.length; i++) {
      const u = face[i];
      const v = face[(i + 1) % face.length];
      const key = Math.min(u, v) + '_' + Math.max(u, v);
      if (!edgeToFaces.has(key)) edgeToFaces.set(key, []);
      edgeToFaces.get(key)!.push(fIdx);
    }
  });

  const adj = new Map<number, { neighbor: number, u: number, v: number }[]>();
  faces.forEach((_, i) => adj.set(i, []));

  edgeToFaces.forEach((fList, key) => {
    if (fList.length === 2) {
      const [u, v] = key.split('_').map(Number);
      adj.get(fList[0])!.push({ neighbor: fList[1], u, v });
      adj.get(fList[1])!.push({ neighbor: fList[0], u, v });
    }
  });

  // 2. BFS Spanning Tree
  const visited = new Set<number>([0]);
  const queue = [0];
  const tree = new Map<number, { parent: number, u: number, v: number }>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const edge of adj.get(curr)!) {
      if (!visited.has(edge.neighbor)) {
        visited.add(edge.neighbor);
        tree.set(edge.neighbor, { parent: curr, u: edge.u, v: edge.v });
        queue.push(edge.neighbor);
      }
    }
  }

  // 3. Compute 2D coordinates
  const face2D = new Map<number, { vIndex: number, p: THREE.Vector2 }[]>();

  const getFaceInfo = (fIdx: number) => {
    const face = faces[fIdx];
    const center = new THREE.Vector3();
    face.forEach(vi => center.add(v3d[vi]));
    center.divideScalar(face.length);

    const cb = new THREE.Vector3().subVectors(v3d[face[2]], v3d[face[1]]);
    const ab = new THREE.Vector3().subVectors(v3d[face[0]], v3d[face[1]]);
    const normal = new THREE.Vector3().crossVectors(cb, ab).normalize();
    
    return { center, normal };
  };

  // Place Face 0
  const f0Info = getFaceInfo(0);
  const f0 = faces[0];
  const vA0 = v3d[f0[0]];
  const vB0 = v3d[f0[1]];
  const u3d0 = new THREE.Vector3().subVectors(vB0, vA0).normalize();
  const v3d0 = new THREE.Vector3().crossVectors(f0Info.normal, u3d0).normalize();
  if (new THREE.Vector3().subVectors(f0Info.center, vA0).dot(v3d0) < 0) {
    v3d0.negate();
  }

  const pts0 = f0.map(vi => {
    const vec = new THREE.Vector3().subVectors(v3d[vi], vA0);
    return { vIndex: vi, p: new THREE.Vector2(vec.dot(u3d0), vec.dot(v3d0)) };
  });
  face2D.set(0, pts0);

  // Place children
  for (const [childIdx, { parent, u, v }] of tree.entries()) {
    const parentPts = face2D.get(parent)!;
    const pA = parentPts.find(pt => pt.vIndex === u)!.p;
    const pB = parentPts.find(pt => pt.vIndex === v)!.p;

    const u2d = new THREE.Vector2().subVectors(pB, pA).normalize();
    const v2d = new THREE.Vector2(-u2d.y, u2d.x);

    const parentCenter2D = new THREE.Vector2();
    parentPts.forEach(pt => parentCenter2D.add(pt.p));
    parentCenter2D.divideScalar(parentPts.length);
    if (new THREE.Vector2().subVectors(parentCenter2D, pA).dot(v2d) > 0) {
      v2d.negate();
    }

    const cInfo = getFaceInfo(childIdx);
    const vA3d = v3d[u];
    const vB3d = v3d[v];
    const u3d = new THREE.Vector3().subVectors(vB3d, vA3d).normalize();
    const v3d_c = new THREE.Vector3().crossVectors(cInfo.normal, u3d).normalize();
    if (new THREE.Vector3().subVectors(cInfo.center, vA3d).dot(v3d_c) < 0) {
      v3d_c.negate();
    }

    const childPts = faces[childIdx].map(vi => {
      const vec = new THREE.Vector3().subVectors(v3d[vi], vA3d);
      const x = vec.dot(u3d);
      const y = vec.dot(v3d_c);
      const p = new THREE.Vector2().copy(pA).addScaledVector(u2d, x).addScaledVector(v2d, y);
      return { vIndex: vi, p };
    });
    face2D.set(childIdx, childPts);
  }

  const polygons: Point2D[][] = new Array(faces.length);
  face2D.forEach((pts, faceIdx) => {
    polygons[faceIdx] = pts.map(pt => ({ x: pt.p.x, y: pt.p.y }));
  });

  return polygons;
}
