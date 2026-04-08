import fs from 'fs';

const johnsonData = JSON.parse(fs.readFileSync('./node_modules/polyhedra/data/johnson.json', 'utf8'));

const decompositions = [];

const explicitSeedPartitions = {
  J62: { kind: 'core', seeds: [10, 11] },
  J63: { kind: 'core', seeds: [5, 6] }
};

function applyExplicitFamilyCorrections(id, components) {
  if (id === 'J11') {
    return [
      {
        id: 'pyramid_5_0',
        kind: 'pyramid',
        faces: [10, 11, 12, 13, 14]
      },
      {
        id: 'antiprism_5_1',
        kind: 'antiprism',
        faces: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 15]
      }
    ];
  }

  if (id === 'J40' || id === 'J41' || id === 'J47') {
    return components.map((component, index) => {
      if (index === 1 && component.kind === 'rotunda' && component.faces.length === 11) {
        return {
          ...component,
          id: component.id.replace('rotunda', 'cupola'),
          kind: 'cupola'
        };
      }

      return component;
    });
  }

  if (id === 'J50') {
    return components.map((component, index) => {
      if (index === 2 && component.faces.length === 3) {
        return {
          ...component,
          id: 'prism_3_2',
          kind: 'prism'
        };
      }

      return component;
    });
  }

  if (id === 'J57') {
    return components.map((component, index) => {
      if (index === 3 && component.faces.length === 5) {
        return {
          ...component,
          id: 'prism_6_3',
          kind: 'prism'
        };
      }

      return component;
    });
  }

  return components;
}

function partitionGroupBySeeds(group, faceAdj, seedFaces) {
  const distanceMaps = seedFaces.map((seed) => {
    const distances = new Map([[seed, 0]]);
    const q = [seed];

    while (q.length > 0) {
      const curr = q.shift();
      const nextDistance = distances.get(curr) + 1;

      faceAdj[curr].forEach((adj) => {
        if (group.includes(adj) && !distances.has(adj)) {
          distances.set(adj, nextDistance);
          q.push(adj);
        }
      });
    }

    return distances;
  });

  const partitions = seedFaces.map(() => []);

  group.forEach((faceIdx) => {
    let bestSeed = 0;
    let bestDistance = Number.POSITIVE_INFINITY;

    distanceMaps.forEach((distances, seedIdx) => {
      const distance = distances.get(faceIdx);
      if (distance === undefined) return;

      if (distance < bestDistance) {
        bestDistance = distance;
        bestSeed = seedIdx;
        return;
      }

      if (distance === bestDistance && partitions[seedIdx].length < partitions[bestSeed].length) {
        bestSeed = seedIdx;
      }
    });

    partitions[bestSeed].push(faceIdx);
  });

  return partitions;
}

function findTopFaces(group, kind, faceAdj, faces) {
  if (kind === 'cupola') {
    return group.filter((faceIdx) => {
      const adjLens = faceAdj[faceIdx]
        .filter((adj) => group.includes(adj))
        .map((adj) => faces[adj].length);

      return adjLens.length > 0 && adjLens.every((length) => length === 4);
    });
  }

  if (kind === 'rotunda') {
    const pentagonCaps = group.filter((faceIdx) => {
      const adjLens = faceAdj[faceIdx]
        .filter((adj) => group.includes(adj))
        .map((adj) => faces[adj].length);

      return adjLens.length > 0 && adjLens.every((length) => length === 5);
    });

    if (pentagonCaps.length === 2) {
      return pentagonCaps;
    }

    const squareCaps = group.filter((faceIdx) => {
      if (faces[faceIdx].length !== 4) return false;

      const adjLens = faceAdj[faceIdx]
        .filter((adj) => group.includes(adj))
        .map((adj) => faces[adj].length);

      return adjLens.length > 0 && adjLens.every((length) => length === 3);
    });

    if (squareCaps.length === 2) {
      return squareCaps;
    }

    return pentagonCaps;
  }

  return [];
}

function selectNonOverlappingComponents(candidates, desiredCount) {
  let best = [];

  function isBetterSelection(selection, coverage) {
    const bestCoverage = best.reduce((sum, candidate) => sum + candidate.faces.length, 0);
    const selectionHitsTarget = selection.length === desiredCount;
    const bestHitsTarget = best.length === desiredCount;

    if (selectionHitsTarget !== bestHitsTarget) {
      return selectionHitsTarget;
    }

    if (selection.length !== best.length) {
      return selection.length > best.length;
    }

    if (coverage !== bestCoverage) {
      return coverage > bestCoverage;
    }

    return false;
  }

  function backtrack(index, selection, usedFaces, coverage) {
    if (selection.length > desiredCount) return;

    if (index === candidates.length) {
      if (isBetterSelection(selection, coverage)) {
        best = selection.map((candidate) => ({ ...candidate, faces: [...candidate.faces] }));
      }
      return;
    }

    const remaining = candidates.length - index;
    if (selection.length + remaining < best.length) {
      return;
    }

    const candidate = candidates[index];
    const overlaps = candidate.faces.some((faceIdx) => usedFaces.has(faceIdx));

    if (!overlaps) {
      candidate.faces.forEach((faceIdx) => usedFaces.add(faceIdx));
      selection.push(candidate);
      backtrack(index + 1, selection, usedFaces, coverage + candidate.faces.length);
      selection.pop();
      candidate.faces.forEach((faceIdx) => usedFaces.delete(faceIdx));
    }

    backtrack(index + 1, selection, usedFaces, coverage);
  }

  backtrack(0, [], new Set(), 0);
  return best;
}

function getCupolaSpec(name) {
  if (!name.includes('cupola') && !name.includes('augmented truncated') && !name.includes('rhombicosidodecahedron')) {
    return null;
  }

  let topSize = 5;
  if (name.includes('triangular') || name.includes('tetrahedron')) {
    topSize = 3;
  } else if (name.includes('square') || name.includes('cube')) {
    topSize = 4;
  }

  if (name.includes('rhombicosidodecahedron')) {
    if (name.includes('tridiminished')) return { topSize: 5, count: 2 };
    if (name.includes('bidiminished')) return { topSize: 5, count: 3 };
    if (name.includes('diminished')) return { topSize: 5, count: 4 };
    return { topSize: 5, count: 5 };
  }

  if (name.includes('triaugmented')) return { topSize, count: 3 };
  if (name.includes('biaugmented')) return { topSize, count: 2 };
  if (name.includes('bicupola')) return { topSize, count: 2 };
  if (name.includes('cupolarotunda') && !name.includes('elongated')) return { topSize: 5, count: 1 };
  if (name.includes('augmented truncated')) return { topSize, count: 1 };

  return null;
}

function buildCupolaCandidate(topFace, faces, faceAdj, assigned) {
  if (assigned[topFace]) return null;

  const topSize = faces[topFace].length;
  const squareRing = faceAdj[topFace].filter((adj) => !assigned[adj] && faces[adj].length === 4);

  if (squareRing.length !== topSize) {
    return null;
  }

  const squareRingSet = new Set(squareRing);
  const sideTriangles = [...new Set(
    squareRing.flatMap((squareFace) =>
      faceAdj[squareFace].filter((adj) => (
        !assigned[adj]
        && adj !== topFace
        && faces[adj].length === 3
        && faceAdj[adj].filter((neighbor) => squareRingSet.has(neighbor)).length >= 2
      )),
    ),
  )];

  if (sideTriangles.length !== topSize) {
    return null;
  }

  const componentFaces = [topFace, ...squareRing, ...sideTriangles];
  if (new Set(componentFaces).size !== componentFaces.length) {
    return null;
  }

  return {
    seed: topFace,
    faces: componentFaces
  };
}

function getRotundaSpec(name) {
  if (name.includes('elongated')) return null;
  if (name.includes('orthobirotunda') || name.includes('gyrobirotunda')) return { count: 2 };
  if (name.includes('cupolarotunda')) return { count: 1 };
  return null;
}

function buildRotundaCandidate(topFace, faces, faceAdj, assigned) {
  if (assigned[topFace] || faces[topFace].length !== 5) return null;

  const topTriangles = faceAdj[topFace].filter((adj) => !assigned[adj] && faces[adj].length === 3);
  if (topTriangles.length !== 5) {
    return null;
  }

  const topTriangleSet = new Set(topTriangles);
  const pentagonRing = [...new Set(
    topTriangles.flatMap((triangleFace) =>
      faceAdj[triangleFace].filter((adj) => (
        !assigned[adj]
        && adj !== topFace
        && faces[adj].length === 5
        && faceAdj[adj].filter((neighbor) => topTriangleSet.has(neighbor)).length >= 2
      )),
    ),
  )];

  if (pentagonRing.length !== 5) {
    return null;
  }

  const pentagonRingSet = new Set(pentagonRing);
  const lowerTriangles = [...new Set(
    pentagonRing.flatMap((pentagonFace) =>
      faceAdj[pentagonFace].filter((adj) => (
        !assigned[adj]
        && adj !== topFace
        && !topTriangleSet.has(adj)
        && faces[adj].length === 3
        && faceAdj[adj].filter((neighbor) => pentagonRingSet.has(neighbor)).length >= 2
      )),
    ),
  )];

  if (lowerTriangles.length !== 5) {
    return null;
  }

  const componentFaces = [topFace, ...topTriangles, ...pentagonRing, ...lowerTriangles];
  if (new Set(componentFaces).size !== componentFaces.length) {
    return null;
  }

  return {
    seed: topFace,
    faces: componentFaces
  };
}

for (let i = 1; i <= 92; i++) {
  const id = `J${i}`;
  const solid = johnsonData[id];
  if (!solid) continue;

  const name = solid.name.toLowerCase();
  const faces = solid.face;
  
  // Build edge to faces map
  const edgeToFaces = {};
  faces.forEach((f, faceIdx) => {
    for (let j = 0; j < f.length; j++) {
      const v1 = f[j];
      const v2 = f[(j + 1) % f.length];
      const edgeKey = v1 < v2 ? `${v1}_${v2}` : `${v2}_${v1}`;
      if (!edgeToFaces[edgeKey]) edgeToFaces[edgeKey] = [];
      edgeToFaces[edgeKey].push(faceIdx);
    }
  });

  // Build face adjacency graph
  const faceAdj = faces.map(() => []);
  Object.values(edgeToFaces).forEach(adjFaces => {
    if (adjFaces.length === 2) {
      faceAdj[adjFaces[0]].push(adjFaces[1]);
      faceAdj[adjFaces[1]].push(adjFaces[0]);
    }
  });

  const components = [];
  const assigned = new Array(faces.length).fill(false);

  // Helper to find connected components of faces of a certain length
  function findConnected(len, condition = () => true) {
    const groups = [];
    const visited = new Array(faces.length).fill(false);
    for (let j = 0; j < faces.length; j++) {
      if (!assigned[j] && !visited[j] && faces[j].length === len && condition(j)) {
        const group = [];
        const q = [j];
        visited[j] = true;
        while (q.length > 0) {
          const curr = q.shift();
          group.push(curr);
          faceAdj[curr].forEach(adj => {
            if (!assigned[adj] && !visited[adj] && faces[adj].length === len && condition(adj)) {
              visited[adj] = true;
              q.push(adj);
            }
          });
        }
        groups.push(group);
      }
    }
    return groups;
  }

  const hasPrism = (name.includes('prism') && !name.includes('antiprism')) || name.includes('fastigium');
  const hasAntiprism = name.includes('antiprism') || name.includes('gyroelongated');
  const hasRotunda = name.includes('rotunda');
  const hasPyramid = name.includes('pyramid') || (name.includes('augmented') && !name.includes('truncated'));
  const hasCupola = name.includes('cupola') || (name.includes('augmented') && name.includes('truncated'));

  const cupolaSpec = getCupolaSpec(name);
  if (cupolaSpec) {
    const cupolaCandidates = faces
      .map((face, faceIdx) => ({ face, faceIdx }))
      .filter(({ face, faceIdx }) => (
        !assigned[faceIdx]
        && face.length === cupolaSpec.topSize
        && faceAdj[faceIdx].length === face.length
        && faceAdj[faceIdx].every((adj) => !assigned[adj] && faces[adj].length === 4)
      ))
      .map(({ faceIdx }) => buildCupolaCandidate(faceIdx, faces, faceAdj, assigned))
      .filter((candidate) => candidate !== null)
      .sort((a, b) => a.seed - b.seed);

    const selectedCupolas = selectNonOverlappingComponents(cupolaCandidates, cupolaSpec.count);
    selectedCupolas.forEach((candidate) => {
      components.push({ id: `cupola_${cupolaSpec.topSize}_${components.length}`, kind: 'cupola', faces: candidate.faces });
      candidate.faces.forEach((faceIdx) => {
        assigned[faceIdx] = true;
      });
    });
  }

  // 1. Find Prism belts (cycles of squares)
  if (hasPrism || name.includes('elongated')) {
    const squareGroups = findConnected(4);
    squareGroups.forEach(group => {
      // Extract a belt (path or cycle) from the group
      let currentSet = [...group];
      
      const getDegrees = (nodes) => {
        return nodes.map(f => ({
          f,
          deg: faceAdj[f].filter(adj => nodes.includes(adj)).length
        }));
      };
      
      let degrees = getDegrees(currentSet);
      let maxDeg = Math.max(...degrees.map(d => d.deg));
      
      if (maxDeg > 2) {
        // It has branches or cycles with chords. We want to extract a pure closed belt.
        let changed = true;
        while (changed && currentSet.length > 0) {
          changed = false;
          degrees = getDegrees(currentSet);
          
          // 1. Remove leaves (degree < 2) to find the 2-core
          const leaves = degrees.filter(d => d.deg < 2);
          if (leaves.length > 0) {
            currentSet = currentSet.filter(f => !leaves.find(l => l.f === f));
            changed = true;
            continue;
          }
          
          // 2. If no leaves, but max degree > 2, remove the node with the highest degree
          maxDeg = Math.max(...degrees.map(d => d.deg));
          if (maxDeg > 2) {
            degrees.sort((a, b) => b.deg - a.deg);
            const toRemove = degrees[0].f;
            currentSet = currentSet.filter(f => f !== toRemove);
            changed = true;
            continue;
          }
        }
      }
      
      if (currentSet.length >= 2) {
        components.push({ id: `prism_4_${components.length}`, kind: 'prism', faces: currentSet });
        currentSet.forEach(f => assigned[f] = true);
      }
    });
  }

  // Build vertex to faces map
  const vertexToFaces = {};
  faces.forEach((f, faceIdx) => {
    f.forEach(v => {
      if (!vertexToFaces[v]) vertexToFaces[v] = [];
      vertexToFaces[v].push(faceIdx);
    });
  });

  // 2. Find Pyramids (apex vertices where all incident faces are triangles)
  if (hasPyramid) {
    const candidateVertices = Object.entries(vertexToFaces)
      .map(([v, incidentFaces]) => ({ v, incidentFaces }))
      .filter(({ incidentFaces }) => incidentFaces.length >= 3 && incidentFaces.every(fIdx => faces[fIdx].length === 3));
      
    // Sort by degree ascending (process tetrahedra, then square pyramids, then pentagonal)
    candidateVertices.sort((a, b) => a.incidentFaces.length - b.incidentFaces.length);
    
    candidateVertices.forEach(({ incidentFaces }) => {
      const allUnassigned = incidentFaces.every(fIdx => !assigned[fIdx]);
      if (allUnassigned) {
        // Found a pyramid!
        components.push({ id: `pyramid_3_${components.length}`, kind: 'pyramid', faces: incidentFaces });
        incidentFaces.forEach(f => assigned[f] = true);
      }
    });
  }

  const rotundaSpec = getRotundaSpec(name);
  if (rotundaSpec) {
    const rotundaCandidates = faces
      .map((face, faceIdx) => ({ face, faceIdx }))
      .filter(({ face, faceIdx }) => (
        !assigned[faceIdx]
        && face.length === 5
        && faceAdj[faceIdx].length === 5
        && faceAdj[faceIdx].every((adj) => !assigned[adj] && faces[adj].length === 3)
      ))
      .map(({ faceIdx }) => buildRotundaCandidate(faceIdx, faces, faceAdj, assigned))
      .filter((candidate) => candidate !== null)
      .sort((a, b) => a.seed - b.seed);

    const selectedRotundas = selectNonOverlappingComponents(rotundaCandidates, rotundaSpec.count);
    selectedRotundas.forEach((candidate) => {
      components.push({ id: `rotunda_5_${components.length}`, kind: 'rotunda', faces: candidate.faces });
      candidate.faces.forEach((faceIdx) => {
        assigned[faceIdx] = true;
      });
    });
  }

  // 3. Find Antiprism belts (cycles of triangles)
  if (hasAntiprism) {
    const triGroups = findConnected(3);
    triGroups.forEach(group => {
      // Extract a belt (path or cycle) from the group
      let currentSet = [...group];
      
      const getDegrees = (nodes) => {
        return nodes.map(f => ({
          f,
          deg: faceAdj[f].filter(adj => nodes.includes(adj)).length
        }));
      };
      
      let degrees = getDegrees(currentSet);
      let maxDeg = Math.max(...degrees.map(d => d.deg));
      
      if (maxDeg > 2) {
        // It has branches or cycles with chords. We want to extract a pure closed belt.
        let changed = true;
        while (changed && currentSet.length > 0) {
          changed = false;
          degrees = getDegrees(currentSet);
          
          // 1. Remove leaves (degree < 2) to find the 2-core
          const leaves = degrees.filter(d => d.deg < 2);
          if (leaves.length > 0) {
            currentSet = currentSet.filter(f => !leaves.find(l => l.f === f));
            changed = true;
            continue;
          }
          
          // 2. If no leaves, but max degree > 2, remove the node with the highest degree
          maxDeg = Math.max(...degrees.map(d => d.deg));
          if (maxDeg > 2) {
            degrees.sort((a, b) => b.deg - a.deg);
            const toRemove = degrees[0].f;
            currentSet = currentSet.filter(f => f !== toRemove);
            changed = true;
            continue;
          }
        }
      }
      
      if (currentSet.length >= 6) {
        components.push({ id: `antiprism_3_${components.length}`, kind: 'antiprism', faces: currentSet });
        currentSet.forEach(f => assigned[f] = true);
      }
    });
  }
  // 4. Assign remaining faces based on simple heuristic and connected components
  const remainingFaces = faces.map((_, idx) => idx).filter(idx => !assigned[idx]);
  
  // Group remaining faces by connected components
  const remainingGroups = [];
  const visited = new Array(faces.length).fill(false);
  
  remainingFaces.forEach(startFace => {
    if (!visited[startFace]) {
      const group = [];
      const q = [startFace];
      visited[startFace] = true;
      
      while (q.length > 0) {
        const curr = q.shift();
        group.push(curr);
        
        faceAdj[curr].forEach(adj => {
          if (!assigned[adj] && !visited[adj]) {
            visited[adj] = true;
            q.push(adj);
          }
        });
      }
      remainingGroups.push(group);
    }
  });

  remainingGroups.forEach(group => {
    // A group is a connected component of faces.
    // If it's a single face, it's a core.
    if (group.length === 1) {
      components.push({ id: `core_${faces[group[0]].length}_${components.length}`, kind: 'core', faces: group });
      group.forEach(f => assigned[f] = true);
      return;
    }

    // Check what kinds of faces are in this group
    const faceLengths = new Set(group.map(f => faces[f].length));
    
    let kind = 'core';
    if (hasRotunda && faceLengths.has(5) && faceLengths.has(3)) {
      kind = 'rotunda';
    } else if (hasCupola && faceLengths.has(4) && faceLengths.has(3)) {
      kind = 'cupola';
    } else if (hasAntiprism && faceLengths.has(3) && faceLengths.has(4)) {
      kind = 'antiprism';
    } else if (hasPyramid && faceLengths.has(3)) {
      kind = 'pyramid';
    }

    if (
      kind === 'core'
      && name.includes('diminished rhombicosidodecahedron')
      && group.some((faceIdx) => faces[faceIdx].length === 10)
    ) {
      const decagonSeeds = group.filter((faceIdx) => faces[faceIdx].length === 10);

      if (decagonSeeds.length >= 2) {
        const seededGroups = partitionGroupBySeeds(group, faceAdj, decagonSeeds)
          .map((seededGroup) => seededGroup.sort((a, b) => a - b))
          .filter((seededGroup) => seededGroup.length > 0);

        if (seededGroups.length >= 2) {
          seededGroups.forEach((seededGroup) => {
            components.push({ id: `core_10_${components.length}`, kind: 'core', faces: seededGroup });
            seededGroup.forEach((faceIdx) => {
              assigned[faceIdx] = true;
            });
          });
          return;
        }
      }
    }

    const explicitPartition = explicitSeedPartitions[id];
    if (explicitPartition && group.length === faces.length) {
      const seededGroups = partitionGroupBySeeds([...group].sort((a, b) => a - b), faceAdj, explicitPartition.seeds)
        .map((seededGroup) => seededGroup.sort((a, b) => a - b))
        .filter((seededGroup) => seededGroup.length > 0);

      if (seededGroups.length >= 2) {
        seededGroups.forEach((seededGroup) => {
          components.push({
            id: `${explicitPartition.kind}_${faces[explicitPartition.seeds[0]].length}_${components.length}`,
            kind: explicitPartition.kind,
            faces: seededGroup
          });
          seededGroup.forEach((faceIdx) => {
            assigned[faceIdx] = true;
          });
        });
        return;
      }
    }

    // If it's a cupola or rotunda, the largest face is usually the base and should be a core
    // Also, if it's a cupola/rotunda, the top face (which is the smallest face that is not a triangle) should be extracted if it's a separate component.
    // Wait, a cupola/rotunda IS the top face + triangles + squares/pentagons. It shouldn't be extracted.
    // But J27 is a Triangular Orthobicupola. It's just two cupolas joined together.
    // If the group is the ENTIRE solid (like J27), we should split it.
    // Let's just use the maxLen logic for the base.
    const maxLen = Math.max(...Array.from(faceLengths));
    if ((kind === 'cupola' || kind === 'rotunda') && maxLen > 5) {
      const baseFaces = group.filter(f => faces[f].length === maxLen);
      if (baseFaces.length === 1) {
        const baseFace = baseFaces[0];
        components.push({ id: `core_${maxLen}_${components.length}`, kind: 'core', faces: [baseFace] });
        assigned[baseFace] = true;
        
        // The rest is the cupola/rotunda
        const rest = group.filter(f => f !== baseFace);
        components.push({ id: `${kind}_${maxLen}_${components.length}`, kind: kind, faces: rest });
        rest.forEach(f => assigned[f] = true);
        return;
      }
    }

    // If it's a bicupola (like J27), it will have two top faces (e.g. two triangles).
    // Let's check if we can split it into two equal halves.
    if ((kind === 'cupola' || kind === 'rotunda') && group.length > 10) {
      // Find the "top" faces.
      // For a cupola, the top face is a polygon of size N, and the base is a polygon of size 2N.
      // For a triangular cupola, N=3, base=6. If it's a bicupola, there is no base (or it's not in the group).
      // The top faces are the ones that are surrounded by squares (for cupola) or pentagons (for rotunda).
      const topFaces = findTopFaces(group, kind, faceAdj, faces);
      
      if (topFaces.length === 2) {
        const [group1, group2] = partitionGroupBySeeds(group, faceAdj, topFaces);

        if (group1.length === 0 || group2.length === 0) {
          components.push({ id: `${kind}_${maxLen}_${components.length}`, kind: kind, faces: group });
          group.forEach(f => assigned[f] = true);
          return;
        }
        
        components.push({ id: `${kind}_${maxLen}_${components.length}`, kind: kind, faces: group1 });
        group1.forEach(f => assigned[f] = true);
        
        components.push({ id: `${kind}_${maxLen}_${components.length}`, kind: kind, faces: group2 });
        group2.forEach(f => assigned[f] = true);
        return;
      }
    }

    // Otherwise, just use the whole group
    components.push({ id: `${kind}_${maxLen}_${components.length}`, kind: kind, faces: group });
    group.forEach(f => assigned[f] = true);
  });

  const correctedComponents = applyExplicitFamilyCorrections(id, components);

  decompositions.push({
    solidId: id,
    name: solid.name,
    components: correctedComponents
  });
}

fs.writeFileSync('./src/data/decomposition.json', JSON.stringify(decompositions, null, 2));
console.log('Generated better decomposition.json');
