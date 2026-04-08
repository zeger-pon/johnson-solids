import { solids } from '../src/lib/polyhedra.ts';
for (let i = 1; i <= 10; i++) {
  const s = solids.find(s => s.id === `J${i}`);
  console.log(`J${i} components:`, s?.components);
}
