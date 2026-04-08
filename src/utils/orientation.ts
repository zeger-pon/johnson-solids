import * as THREE from 'three';

export interface OrientationOptions {
  eps?: number;
  numDirections?: number;
  topK?: number;
  refineAnglesDeg?: number[];
}

export function computePosterOrientation(
  rawVertices: number[][],
  rawFaces: number[][],
  options: OrientationOptions = {},
  solidName?: string
) {
  if (solidName) {
    console.log(`Computing orientation for ${solidName}...`);
    console.time(`Orientation: ${solidName}`);
  }
  const eps = options.eps || 1e-6;
  const numDirections = options.numDirections || 256;
  const topK = options.topK || 4;
  const refineAngles = options.refineAnglesDeg || [2, 0.5];

  // 1. Center vertices
  const vertices = rawVertices.map(v => new THREE.Vector3(v[0], v[1], v[2]));
  const center = new THREE.Vector3();
  vertices.forEach(v => center.add(v));
  center.divideScalar(vertices.length);
  const V = vertices.map(v => v.clone().sub(center));

  // 2. Process faces
  const faceData = rawFaces.map(faceIndices => {
    const pts = faceIndices.map(idx => V[idx]);
    const n = new THREE.Vector3();
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % pts.length];
      n.x += (p1.y - p2.y) * (p1.z + p2.z);
      n.y += (p1.z - p2.z) * (p1.x + p2.x);
      n.z += (p1.x - p2.x) * (p1.y + p2.y);
    }
    n.normalize();
    
    let area = 0;
    const v0 = pts[0];
    for (let i = 1; i < pts.length - 1; i++) {
      const v1 = pts[i];
      const v2 = pts[i + 1];
      const triangleArea = new THREE.Vector3().crossVectors(
        v1.clone().sub(v0),
        v2.clone().sub(v0)
      ).length() / 2;
      area += triangleArea;
    }

    const fc = new THREE.Vector3();
    pts.forEach(p => fc.add(p));
    fc.divideScalar(pts.length);
    if (n.dot(fc) < 0) {
      n.negate();
    }

    return { normal: n, area };
  });

  const faceNormalsX = new Float32Array(faceData.length);
  const faceNormalsY = new Float32Array(faceData.length);
  const faceNormalsZ = new Float32Array(faceData.length);
  const faceAreas = new Float32Array(faceData.length);
  for (let i = 0; i < faceData.length; i++) {
    faceNormalsX[i] = faceData[i].normal.x;
    faceNormalsY[i] = faceData[i].normal.y;
    faceNormalsZ[i] = faceData[i].normal.z;
    faceAreas[i] = faceData[i].area;
  }
  
  const vx = new Float32Array(V.length);
  const vy = new Float32Array(V.length);
  const vz = new Float32Array(V.length);
  for (let i = 0; i < V.length; i++) {
    vx[i] = V[i].x;
    vy[i] = V[i].y;
    vz[i] = V[i].z;
  }

  const edgeSet = new Set<string>();
  const edgesA: number[] = [];
  const edgesB: number[] = [];
  for (const face of rawFaces) {
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      const min = Math.min(a, b);
      const max = Math.max(a, b);
      const key = `${min}-${max}`;
      if (!edgeSet.has(key)) {
        edgeSet.add(key);
        edgesA.push(min);
        edgesB.push(max);
      }
    }
  }
  const numEdges = edgesA.length;
  const px = new Float32Array(V.length);
  const py = new Float32Array(V.length);

  function evaluateDirection(dx: number, dy: number, dz: number) {
    let m = 0;
    let minVis = Infinity;
    let sumW = 0;
    const weights = new Float32Array(faceData.length);
    
    for (let i = 0; i < faceData.length; i++) {
      const c = faceNormalsX[i] * dx + faceNormalsY[i] * dy + faceNormalsZ[i] * dz;
      if (c > eps) {
        m++;
        const w = faceAreas[i] * c;
        weights[i] = w;
        sumW += w;
        if (c < minVis) minVis = c;
      } else {
        weights[i] = 0;
      }
    }
    
    if (m === 0) return null;
    
    let H = 0;
    if (m > 1 && sumW > 0) {
      let entropySum = 0;
      for (let i = 0; i < faceData.length; i++) {
        const w = weights[i];
        if (w > 0) {
          const p = w / sumW;
          entropySum += p * Math.log(p);
        }
      }
      H = -entropySum / Math.log(m);
    }
    
    let minDepth = Infinity;
    let maxDepth = -Infinity;
    for (let i = 0; i < V.length; i++) {
      const depth = vx[i] * dx + vy[i] * dy + vz[i] * dz;
      if (depth < minDepth) minDepth = depth;
      if (depth > maxDepth) maxDepth = depth;
    }
    const Delta = maxDepth - minDepth;

    let ux = 0, uy = 1, uz = 0;
    if (Math.abs(dy) > 0.9) {
      ux = 1; uy = 0; uz = 0;
    }
    let cx = uy * dz - uz * dy;
    let cy = uz * dx - ux * dz;
    let cz = ux * dy - uy * dx;
    const clen = Math.sqrt(cx*cx + cy*cy + cz*cz);
    cx /= clen; cy /= clen; cz /= clen;
    
    const vx2 = dy * cz - dz * cy;
    const vy2 = dz * cx - dx * cz;
    const vz2 = dx * cy - dy * cx;

    for (let i = 0; i < V.length; i++) {
      px[i] = vx[i] * cx + vy[i] * cy + vz[i] * cz;
      py[i] = vx[i] * vx2 + vy[i] * vy2 + vz[i] * vz2;
    }

    let minSepSq = Infinity;
    
    for (let i = 0; i < V.length; i++) {
      for (let j = i + 1; j < V.length; j++) {
        const dpx = px[i] - px[j];
        const dpy = py[i] - py[j];
        const distSq = dpx*dpx + dpy*dpy;
        if (distSq < minSepSq) minSepSq = distSq;
      }
    }

    for (let i = 0; i < V.length; i++) {
      const pxi = px[i];
      const pyi = py[i];
      for (let e = 0; e < numEdges; e++) {
        const a = edgesA[e];
        const b = edgesB[e];
        if (i === a || i === b) continue;
        
        const ax = px[a], ay = py[a];
        const bx = px[b], by = py[b];
        
        const abx = bx - ax;
        const aby = by - ay;
        const avx = pxi - ax;
        const avy = pyi - ay;
        
        const abLenSq = abx*abx + aby*aby;
        if (abLenSq === 0) continue;
        
        const t = (avx * abx + avy * aby) / abLenSq;
        if (t > 0 && t < 1) {
          const projX = ax + t * abx;
          const projY = ay + t * aby;
          const dpx = pxi - projX;
          const dpy = pyi - projY;
          const distSq = dpx*dpx + dpy*dpy;
          if (distSq < minSepSq) minSepSq = distSq;
        }
      }
    }

    const minSep = Math.sqrt(minSepSq);
    const cappedMinSep = Math.min(minSep, 0.05);

    const visibleFaceIds: number[] = [];
    for (let i = 0; i < faceData.length; i++) {
      if (weights[i] > 0) visibleFaceIds.push(i);
    }

    return {
      direction: new THREE.Vector3(dx, dy, dz),
      visibleFaceIds,
      score: [m, cappedMinSep, H, minVis, Delta] as const
    };
  }

  function betterLexicographically(a: readonly [number, number, number, number, number], b: readonly [number, number, number, number, number]) {
    const tolerances = [0, 1e-4, 0.01, 0.01, 1e-5];
    for (let i = 0; i < 5; i++) {
      if (Math.abs(a[i] - b[i]) > tolerances[i]) {
        return a[i] > b[i];
      }
    }
    return false;
  }

  const candidates: THREE.Vector3[] = [];
  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < numDirections; i++) {
    const y = 1 - (i / (numDirections - 1)) * 2;
    const radius = Math.sqrt(1 - y * y);
    const theta = phi * i;
    const x = Math.cos(theta) * radius;
    const z = Math.sin(theta) * radius;
    candidates.push(new THREE.Vector3(x, y, z).normalize());
  }

  const scored = candidates
    .map(d => evaluateDirection(d.x, d.y, d.z))
    .filter((s): s is NonNullable<typeof s> => s !== null);

  scored.sort((a, b) => betterLexicographically(a.score, b.score) ? -1 : 1);
  const seeds = scored.slice(0, topK);

  let best = seeds[0];
  for (const seed of seeds) {
    let current = seed;
    for (const angleDeg of refineAngles) {
      const angleRad = angleDeg * Math.PI / 180;
      let improved = true;
      let iterations = 0;
      while (improved && iterations < 50) {
        improved = false;
        iterations++;
        
        const w = current.direction;
        const up = Math.abs(w.y) > 0.9 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,1,0);
        const t1 = new THREE.Vector3().crossVectors(up, w).normalize();
        const t2 = new THREE.Vector3().crossVectors(w, t1).normalize();

        for (let i = 0; i < 16; i++) {
          const theta = (i / 16) * Math.PI * 2;
          const candDir = new THREE.Vector3()
            .addScaledVector(w, Math.cos(angleRad))
            .addScaledVector(t1, Math.sin(angleRad) * Math.cos(theta))
            .addScaledVector(t2, Math.sin(angleRad) * Math.sin(theta))
            .normalize();
          
          const cand = evaluateDirection(candDir.x, candDir.y, candDir.z);
          if (cand && betterLexicographically(cand.score, current.score)) {
            current = cand;
            improved = true;
          }
        }
      }
    }
    if (betterLexicographically(current.score, best.score)) {
      best = current;
    }
  }

  const d = best.direction;
  const upRef = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,1,0);
  const u = new THREE.Vector3().crossVectors(upRef, d).normalize();
  const v = new THREE.Vector3().crossVectors(d, u).normalize();

  const proj2D = V.map(pt => ({
    x: pt.dot(u),
    y: pt.dot(v)
  }));

  let meanX = 0, meanY = 0;
  proj2D.forEach(p => { meanX += p.x; meanY += p.y; });
  meanX /= proj2D.length;
  meanY /= proj2D.length;

  let cxx = 0, cyy = 0, cxy = 0;
  proj2D.forEach(p => {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    cxx += dx * dx;
    cyy += dy * dy;
    cxy += dx * dy;
  });

  const trace = cxx + cyy;
  const det = cxx * cyy - cxy * cxy;
  const lambda1 = trace / 2 + Math.sqrt(trace * trace / 4 - det);
  const lambda2 = trace / 2 - Math.sqrt(trace * trace / 4 - det);

  const up2D = new THREE.Vector2();
  const refWorld = new THREE.Vector3(0, 0, 1);
  if (Math.abs(refWorld.dot(d)) > 0.99) refWorld.set(1, 0, 0);
  const ref2D = new THREE.Vector2(refWorld.dot(u), refWorld.dot(v)).normalize();

  if (lambda1 > lambda2 * 1.1) {
    if (Math.abs(cxy) > 1e-6) {
      up2D.set(cxy, lambda1 - cxx).normalize();
    } else {
      up2D.set(cxx > cyy ? 1 : 0, cxx > cyy ? 0 : 1);
    }
  } else {
    up2D.copy(ref2D);
  }

  if (up2D.dot(ref2D) < 0) {
    up2D.negate();
  }

  const newY = new THREE.Vector3().addScaledVector(u, up2D.x).addScaledVector(v, up2D.y).normalize();
  const newX = new THREE.Vector3().crossVectors(newY, d).normalize();
  const newZ = d;

  const rotMat = new THREE.Matrix4().makeBasis(newX, newY, newZ).transpose();
  const quat = new THREE.Quaternion().setFromRotationMatrix(rotMat);

  if (solidName) {
    console.timeEnd(`Orientation: ${solidName}`);
  }

  return {
    viewDirection: [d.x, d.y, d.z],
    rotationMatrix: rotMat.elements,
    quaternion: [quat.x, quat.y, quat.z, quat.w],
    score: {
      visibleFaceCount: best.score[0],
      minSeparation: best.score[1],
      entropy: best.score[2],
      minVisibility: best.score[3],
      depthRange: best.score[4]
    },
    visibleFaceIds: best.visibleFaceIds
  };
}
