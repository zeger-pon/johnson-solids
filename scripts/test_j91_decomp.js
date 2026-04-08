import { solids } from '../src/lib/polyhedra.ts';
const j91 = solids.find(s => s.id === 'J91');
console.log('J91 components:', j91?.components);
