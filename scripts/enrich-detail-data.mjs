import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dataPath=path.join(root,'backend/src/data/zelda.json');
const cachePath=path.join(root,'backend/src/data/fanapisCache.json');
const detailPath=path.join(root,'frontend/src/pages/[category]/[id].astro');
const fieldPath=path.join(root,'frontend/src/components/FieldValue.astro');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const write=async(p,v)=>fs.writeFile(p,JSON.stringify(v,null,2)+'\n','utf8');
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('en');
const cats=['games','characters','items','monsters','bosses','dungeons','places','staff'];
const data=await read(dataPath), cache=await read(cachePath);
const gameNames=new Map();
for(const list of [data.games,cache.collections.games])for(const game of list||[]){const official=game.original_name||game.name;if(!official)continue;for(const k of [game.name,game.original_name])if(k)gameNames.set(norm(k),official);}
function officialTitle(value){if(typeof value==='string')return gameNames.get(norm(value))||value;if(Array.isArray(value))return value.map(officialTitle);if(value&&typeof value==='object'){const out={};for(const [k,v]of Object.entries(value)){out[k]=k==='name'&&typeof v==='string'?(gameNames.get(norm(v))||v):officialTitle(v);}return out;}return value;}
let zeldaUpdated=0, cacheUpdated=0;
function updateRecord(record,category){let touched=false;
 if(category==='characters'){
  const key=norm(record.original_name||record.name);
  if(key==='princess zelda'){if(record.name!=='Princesa Zelda'){record.name='Princesa Zelda';touched=true;}if(record.race!=='Hyliana'){record.race='Hyliana';touched=true;}if(record.gender!=='Femenino'){record.gender='Femenino';touched=true;}}
  if(key==='link'){if(record.race!=='Hyliano'){record.race='Hyliano';touched=true;}if(record.gender!=='Masculino'){record.gender='Masculino';touched=true;}}
 }
 if(/^(ganondorf|ganon|dark ganondorf)$/i.test(String(record.original_name||record.name||''))){if(record.race!=='Gerudo'){record.race='Gerudo';touched=true;}if(record.gender!=='Masculino'){record.gender='Masculino';touched=true;}}
 if(Array.isArray(record.game_names)){const next=officialTitle(record.game_names);if(JSON.stringify(next)!==JSON.stringify(record.game_names)){record.game_names=next;touched=true;}}
 if(record.primary_game){const next=officialTitle(record.primary_game);if(next!==record.primary_game){record.primary_game=next;touched=true;}}
 for(const key of ['games','appearances'])if(record[key]){const next=officialTitle(record[key]);if(JSON.stringify(next)!==JSON.stringify(record[key])){record[key]=next;touched=true;}}
 return touched;
}
for(const c of cats)for(const r of data[c]||[])if(updateRecord(r,c))zeldaUpdated++;
for(const c of cats)for(const r of cache.collections[c]||[])if(updateRecord(r,c))cacheUpdated++;
// Los títulos de la colección de juegos también deben conservar su denominación oficial de API.
for(const g of data.games||[])if(g.original_name&&g.name!==g.original_name){g.name=g.original_name;zeldaUpdated++;}
for(const g of cache.collections.games||[])if(g.original_name&&g.name!==g.original_name){g.name=g.original_name;cacheUpdated++;}
await write(dataPath,data);await write(cachePath,cache);
let detail=await fs.readFile(detailPath,'utf8');
detail=detail.replace("const extraFields = record ? Object.entries(record).filter(([key, value]) => !excluded.has(key) && value !== null && value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0)) : [];", "const extraFields = record ? Object.entries(record).filter(([key]) => !excluded.has(key)) : [];");
detail=detail.replace('grid grid-cols-1 md:grid-cols-3 gap-4 metadata-grid','grid grid-cols-1 md:grid-cols-3 gap-4 items-start metadata-grid');
detail=detail.replace('rounded-lg p-5 flex flex-col justify-between" data-field={key}', 'rounded-lg p-5 items-start" data-field={key}');
detail=detail.replace('rounded-lg p-5 flex flex-col justify-between" data-field="game-appearances"','rounded-lg p-5 items-start" data-field="game-appearances"');
detail=detail.replace('<div class="flex flex-wrap gap-2">{uniqueGameAppearances.map', '<div class="flex flex-wrap gap-2 max-h-44 overflow-y-auto pr-1 detail-list-scroll">{uniqueGameAppearances.map');
detail=detail.replace('.metadata-grid{margin:0}.metadata-card{min-width:0}', '.metadata-grid{margin:0;align-items:start}.metadata-card{min-width:0;align-self:start}.detail-list-scroll{scrollbar-width:thin;scrollbar-color:#d4af3766 transparent}.detail-list-scroll::-webkit-scrollbar{width:6px}.detail-list-scroll::-webkit-scrollbar-thumb{background:#d4af3766;border-radius:999px}.detail-list-scroll::-webkit-scrollbar-track{background:transparent}');
await fs.writeFile(detailPath,detail,'utf8');
let field=await fs.readFile(fieldPath,'utf8');
field=field.replace("if (entry === null || entry === undefined || entry === '') return [{ label, text: 'Sin informaci\\u00f3n disponible', chip: false }];", "if (entry === null || entry === undefined || entry === '') return [{ label, text: 'No especificado', chip: false }];");
field=field.replace("gender: { male: 'Masculino', female: 'Femenino', unknown: 'No especificado', 'not specified': 'No especificado' },", "gender: { male: 'Masculino', masculino: 'Masculino', female: 'Femenino', femenino: 'Femenino', unknown: 'No especificado', 'not specified': 'No especificado' },");
field=field.replace("hylian: 'Hyliano', gerudo:", "hylian: 'Hyliano', hyliano: 'Hyliano', hyliana: 'Hyliana', gerudo:");
field=field.replace("class:list={['field-values', { 'chip-list': Array.isArray(value) }]}", "class:list={['field-values', { 'chip-list': Array.isArray(value), 'detail-list-scroll': Array.isArray(value) }]}");
field=field.replace('Sin informaci\\u00f3n disponible</span>', 'No especificado</span>');
field=field.replace('.chip-list{display:flex;flex-wrap:wrap;gap:9px}', '.chip-list{display:flex;flex-wrap:wrap;gap:9px;max-height:11rem;overflow-y:auto;padding-right:.25rem}.detail-list-scroll{scrollbar-width:thin;scrollbar-color:#d4af3766 transparent}.detail-list-scroll::-webkit-scrollbar{width:6px}.detail-list-scroll::-webkit-scrollbar-thumb{background:#d4af3766;border-radius:999px}.detail-list-scroll::-webkit-scrollbar-track{background:transparent}');
await fs.writeFile(fieldPath,field,'utf8');
console.log('JSON actualizados: zelda='+zeldaUpdated+', caché='+cacheUpdated);
console.log('Princess Zelda name: '+data.characters.find(r=>r.original_name==='Princess Zelda')?.name);
console.log('Build de detalle: placeholders vacíos y listas limitadas a 11rem.');
