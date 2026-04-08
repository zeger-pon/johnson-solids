import { solids } from '../src/lib/polyhedra.ts';

const j64 = solids.find(s => s.id === 'J64');
console.log('J64 components:', j64?.components);
