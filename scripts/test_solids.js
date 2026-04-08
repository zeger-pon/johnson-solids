import { solids } from '../src/lib/polyhedra.ts';
console.log("J1 components:", solids.find(s => s.id === 'J1')?.components);
