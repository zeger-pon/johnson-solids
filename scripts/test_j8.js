import fs from 'fs';
import path from 'path';

const johnsonData = JSON.parse(fs.readFileSync('./node_modules/polyhedra/data/johnson.json', 'utf8'));

const J8 = johnsonData['J8'];
console.log("J8 Name:", J8.name);
console.log("J8 Vertices:", J8.vertex);
console.log("J8 Faces:", J8.face);
