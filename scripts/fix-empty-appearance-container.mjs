import fs from 'node:fs/promises';
const p='C:/Users/marti/OneDrive/Documentos/Api-Zelda/frontend/src/pages/[category]/[id].astro';
let s=await fs.readFile(p,'utf8');
s=s.split('uniqueGameAppearances.length > 0').join('visibleGameAppearances.length > 0');
await fs.writeFile(p,s,'utf8');
console.log('Contenedor y píldoras usan el mismo arreglo ya filtrado.');
