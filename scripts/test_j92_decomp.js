import { solids } from '../src/lib/polyhedra.ts';
const j92 = solids.find(s => s.id === 'J92');
console.log('J92 components:', j92?.components);
