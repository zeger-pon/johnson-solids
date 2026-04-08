import { solids } from '../src/lib/polyhedra.ts';

const j13 = solids.find(s => s.id === 'J13');
console.log('J13 components:', j13?.components);
