import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const files=[path.join(root,'backend/src/data/zelda.json'),path.join(root,'backend/src/data/fanapisCache.json')];
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const write=async(p,v)=>fs.writeFile(p,JSON.stringify(v,null,2)+'\n','utf8');
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const redundant=new Set(['hero of time','heroe del tiempo','hero of legend','heroe de la leyenda']);
const fairyNames=new Map([
 ['great fairy','Gran Hada'],['grand fairy','Gran Hada'],['great fairy of courage','Gran Hada del Valor'],['great fairy of power','Gran Hada del Poder'],
 ['great fairy of wisdom','Gran Hada de la Sabiduría'],['great fairy of magic','Gran Hada de la Magia'],['great fairy of kindness','Gran Hada de la Bondad'],
 ['great fairy of flame','Gran Hada de la Llama'],['great fairy of forest','Gran Hada del Bosque'],['great fairy of ice','Gran Hada del Hielo'],
 ['great butterfly fairy','Gran Hada Mariposa'],['great dragonfly fairy','Gran Hada Libélula'],['great mayfly fairy','Gran Hada Efímera'],['great rupee fairy','Gran Hada de la Rupia']
]);
const fairyPriority=['Gran Hada','Gran Hada del Valor','Gran Hada del Poder','Gran Hada de la Sabiduría','Gran Hada de la Magia','Gran Hada de la Bondad','Gran Hada de la Llama','Gran Hada del Bosque','Gran Hada del Hielo','Gran Hada Mariposa','Gran Hada Libélula','Gran Hada Efímera','Gran Hada de la Rupia'];
let removed=0;
for(const file of files){
 const json=await read(file), records=json.collections?.characters||json.characters||[];
 const link=records.find(r=>norm(r.name)==='link'||norm(r.original_name)==='link'); if(!link)throw Error('No se encontró Link en '+file);
 const drop=records.filter(r=>redundant.has(norm(r.name))||redundant.has(norm(r.original_name)));
 for(const r of drop){for(const key of ['appearances','games','game_names'])if(Array.isArray(r[key]))link[key]=[...new Set([...(Array.isArray(link[key])?link[key]:[]),...r[key]])];if(json.collections&&r.id){json.aliases??={};json.aliases.characters??={};json.aliases.characters[r.id]=link.id;}}
 const kept=records.filter(r=>!drop.includes(r)); removed+=drop.length; const fairies=[];
 for(const r of kept){const translated=fairyNames.get(norm(r.original_name))||fairyNames.get(norm(r.name));if(translated){const old=r.name;r.name=translated;if(typeof r.description==='string'&&old&&old!==translated)r.description=r.description.split(old).join(translated);}if(/gran hada|great fairy|grand fairy/i.test((r.name||'')+' '+(r.original_name||'')))fairies.push(r);}
 const set=new Set(fairies), first=Math.min(...kept.map((r,i)=>set.has(r)?i:Infinity));
 fairies.sort((a,b)=>{const ai=fairyPriority.indexOf(a.name),bi=fairyPriority.indexOf(b.name);return (ai<0?999:ai)-(bi<0?999:bi)||a.name.localeCompare(b.name,'es');});
 const ordered=[...kept.slice(0,first).filter(r=>!set.has(r)),...fairies,...kept.slice(first).filter(r=>!set.has(r))];
 if(json.collections)json.collections.characters=ordered;else json.characters=ordered;
 await write(file,json);console.log(path.basename(file)+': retirados '+drop.length+' títulos alternativos; Grandes Hadas agrupadas: '+fairies.length+'.');
}
const data=await read(files[0]), names=data.characters.map(r=>r.name), indices=names.map((n,i)=>/gran hada/i.test(n)?i:-1).filter(i=>i>=0);
console.log('Hero of Time / Legend en characters: '+(names.some(n=>redundant.has(norm(n)))?'SÍ':'no'));
if(indices.length){console.log('Bloque de hadas: '+Math.min(...indices)+'–'+Math.max(...indices));console.log(names.slice(Math.min(...indices),Math.max(...indices)+1).join(' | '));}
console.log('Alias retirados integrados en Link: '+removed);
