import { solids } from '../src/lib/polyhedra.ts';
const j92 = solids.find(s => s.id === 'J92');
console.log(j92.rawFaces.map(f => f.length));
