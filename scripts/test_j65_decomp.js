import { solids } from '../src/lib/polyhedra.ts';

const j65 = solids.find(s => s.id === 'J65');
console.log('J65 components:', j65?.components);
