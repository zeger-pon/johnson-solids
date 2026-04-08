import { solids } from '../src/lib/polyhedra.ts';

const j63 = solids.find(s => s.id === 'J63');
console.log('J63 components:', j63?.components);
