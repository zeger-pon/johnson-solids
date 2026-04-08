import fs from 'fs';

const johnsonData = JSON.parse(fs.readFileSync('./node_modules/polyhedra/data/johnson.json', 'utf8'));

const J20 = johnsonData['J20'];
console.log("J20 Name:", J20.name);
console.log("J20 Faces:", J20.face.map(f => f.length));
