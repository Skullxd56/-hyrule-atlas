import fs from 'node:fs/promises';
const p='C:/Users/marti/OneDrive/Documentos/Api-Zelda/frontend/src/components/FieldValue.astro';
let s=await fs.readFile(p,'utf8');
s=s.replace(/text: 'Sin informaci[^']*'/g,"text: 'No especificado'");
s=s.replace(/>Sin informaci[^<]*<\/span>/g,'>No especificado</span>');
await fs.writeFile(p,s,'utf8');
console.log('Los valores null, vacíos y listas sin elementos muestran No especificado.');
