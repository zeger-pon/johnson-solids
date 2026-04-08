import { solids } from '../src/lib/polyhedra.ts';
const j86 = solids.find(s => s.id === 'J86');
console.log('J86 components:', j86?.components);
