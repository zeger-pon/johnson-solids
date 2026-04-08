import { solids } from '../src/lib/polyhedra.ts';
const j84 = solids.find(s => s.id === 'J84');
console.log('J84 components:', j84?.components);
