import fs from 'fs';

const johnsonData = JSON.parse(fs.readFileSync('./node_modules/polyhedra/data/johnson.json', 'utf8'));

const decompositions = [];

for (let i = 1; i <= 92; i++) {
  const id = `J${i}`;
  const solid = johnsonData[id];
  if (!solid) continue;

  const name = solid.name.toLowerCase();
  
  const components = [];
  const faces = solid.face;
  
  // Group faces by number of vertices
  const faceGroups = {};
  faces.forEach((f, idx) => {
    const len = f.length;
    if (!faceGroups[len]) faceGroups[len] = [];
    faceGroups[len].push(idx);
  });

  let hasPrism = name.includes('prism') && !name.includes('antiprism');
  let hasAntiprism = name.includes('antiprism') || name.includes('gyroelongated');
  let hasCupola = name.includes('cupola');
  let hasRotunda = name.includes('rotunda');
  let hasPyramid = name.includes('pyramid');

  // Simple heuristic assignment
  Object.keys(faceGroups).forEach(lenStr => {
    const len = parseInt(lenStr);
    const faceIndices = faceGroups[len];
    
    let kind = 'other';
    
    if (len === 3) {
      if (hasAntiprism) kind = 'antiprism';
      else if (hasPyramid) kind = 'pyramid';
      else if (hasCupola) kind = 'cupola';
      else if (hasRotunda) kind = 'rotunda';
      else kind = 'core';
    } else if (len === 4) {
      if (hasPrism || name.includes('elongated')) kind = 'prism';
      else if (hasCupola) kind = 'cupola';
      else kind = 'core';
    } else if (len === 5) {
      if (hasRotunda) kind = 'rotunda';
      else if (hasCupola) kind = 'cupola';
      else kind = 'core';
    } else {
      kind = 'core';
    }

    components.push({
      id: `${kind}_${len}`,
      kind: kind,
      faces: faceIndices
    });
  });

  decompositions.push({
    solidId: id,
    name: solid.name,
    components: components
  });
}

fs.writeFileSync('./src/data/decomposition.json', JSON.stringify(decompositions, null, 2));
console.log('Generated decomposition.json');
