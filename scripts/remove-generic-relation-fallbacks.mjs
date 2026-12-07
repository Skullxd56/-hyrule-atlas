import fs from 'node:fs/promises';
const p='C:/Users/marti/OneDrive/Documentos/Api-Zelda/frontend/src/components/FieldValue.astro';
let s=await fs.readFile(p,'utf8');
s=s.replace("import { isRecordId, relationCategories, type Relations } from '../lib/relations';","import { isRecordId, type Relations } from '../lib/relations';");
const start=s.indexOf('  if (local) return');
const end=s.indexOf('  return [{ label, text: typeof entry ===',start);
if(start>=0&&end>start)s=s.slice(0,start)+s.slice(end);
await fs.writeFile(p,s,'utf8');
console.log('Quitados todos los fallbacks genéricos de enlaces de relación.');
