import { readFile, writeFile, readdir, rename, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dataDir=resolve(root,'backend/src/data');
const categories=['games','characters','items','monsters','bosses','dungeons','places','staff'];
const excluded=new Set(['id','_id','name','image','category','slug','url','href','uri','endpoint','games','game_names','primary_game','appearances','released_date','release_date','release_year','first_appearance','year','date']);
const endpoint='https://translate.googleapis.com/translate_a/single';
const cachePath=resolve(root,'scripts/translation-cache.json');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const fanPath=resolve(dataDir,'fanapisCache.json');
const zeldaPaths=[];
async function findZelda(dir){for(const entry of await readdir(dir,{withFileTypes:true})){if(entry.isDirectory()){if(!['node_modules','.git','.astro','dist'].includes(entry.name))await findZelda(resolve(dir,entry.name));}else if(entry.name==='zelda.json')zeldaPaths.push(resolve(dir,entry.name));}}
await findZelda(root);
const localPath=resolve(dataDir,'localRecords.json');
const loaded=new Map();
for(const path of [fanPath,localPath,...zeldaPaths])try{loaded.set(path,JSON.parse(await readFile(path,'utf8')))}catch(e){if(e.code!=='ENOENT')throw e;}
const fan=loaded.get(fanPath);if(!fan?.collections||categories.some(c=>!Array.isArray(fan.collections[c])))throw new Error('No está la caché completa de Fan APIs.');
let cache={};try{cache=JSON.parse(await readFile(cachePath,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;}
const recordsByCategory=Object.fromEntries(categories.map(c=>[c,fan.collections[c]]));
const englishWords=/\b(the|and|with|from|that|this|are|was|were|is|has|have|their|which|where|known|located|recurring|series|appears|appeared|created|developed|published|male|female|hylian|hylians|inhabitants|one|two|its|his|her|who|also|only|most|many|some|first|later|during|before|after|into|over|under|between|can|could|will|would|but|for|of|in|on|at|by|as)\b/gi;
const spanishWords=/\b(el|la|los|las|una|uno|con|desde|que|este|esta|son|fue|eran|es|tiene|han|sus|cual|donde|conocido|ubicado|recurrente|serie|aparece|apareció|creado|desarrollado|publicado|masculino|femenino|habitantes|también|solo|muchos|algunos|primero|después|durante|antes|entre|puede|podría|será|pero|para|por|del|de|en|sobre|bajo|como)\b/gi;
function isEnglish(value){const cleaned=value.replace(exactNames,' ');return (cleaned.match(englishWords)?.length||0)>(cleaned.match(spanishWords)?.length||0);}
const names=new Set(['The Legend of Zelda','Ocarina of Time',"Majora's Mask",'Twilight Princess','Breath of the Wild','Tears of the Kingdom','Hyrule','Link','Princess Zelda','Zelda','Ganondorf','Ganon','Master Sword','Triforce','Sheikah','Zonai']);
for(const category of categories)for(const record of fan.collections[category])for(const key of ['name','developer','publisher'])if(typeof record[key]==='string')names.add(record[key]);
function esc(s){return s.split('').map(c=>'.*+?^$()|[]\\'.includes(c)?'\\'+c:c).join('');}
const alternatives=[...names].sort((a,b)=>b.length-a.length).map(esc);
const exactNames=new RegExp('(?<![\\p{L}\\p{N}])(?:'+alternatives.join('|')+')(?![\\p{L}\\p{N}])','gu');
const oldNames=new RegExp('(?<![\\p{L}\\p{N}])(?:'+alternatives.join('|')+')(?![\\p{L}\\p{N}])','giu');
function collect(value,key,out){if(excluded.has(key))return;if(typeof value==='string'){if(value.trim()&&isEnglish(value))out.add(value);return;}if(Array.isArray(value)){for(const child of value)collect(child,key,out);return;}if(value&&typeof value==='object')for(const [k,v]of Object.entries(value))collect(v,k,out);}
const unique=Object.fromEntries(categories.map(c=>[c,new Set()]));
for(const category of categories)for(const record of fan.collections[category])collect(record,'',unique[category]);
const allTexts=new Set(categories.flatMap(c=>[...unique[c]]));
let invalidated=0;for(const text of allTexts)if(typeof cache[text]==='string'){if([...text.matchAll(oldNames)].length>[...text.matchAll(exactNames)].length){delete cache[text];invalidated++;}}
const pending=[...allTexts].filter(text=>typeof cache[text]!=='string'||!cache[text].trim());
console.log('Fuente API: '+fanPath);console.log('Copias zelda.json: '+zeldaPaths.length);console.log('Traducciones previas invalidadas por colisión de nombres: '+invalidated);console.log('Textos pendientes únicos: '+pending.length);
for(const c of categories)console.log(c+': '+fan.collections[c].length+' registros; '+unique[c].size+' textos candidatos');
function protect(text){const pairs=[];const value=text.replace(exactNames,m=>{const token='⟦N'+String(pairs.length).padStart(5,'0')+'⟧';pairs.push([token,m]);return token;});return {value,pairs};}
async function translate(text){
 let networkAttempt=0;
 while(true){
  try{
   const params=new URLSearchParams({client:'gtx',sl:'en',tl:'es',dt:'t',q:text});
   const response=await fetch(endpoint+'?'+params,{headers:{'User-Agent':'ApiZeldaStudentProject/1.0',Accept:'application/json'},signal:AbortSignal.timeout(25000)});
   if(response.status===429){console.warn('Google Translate HTTP 429; espera 15s y prueba el mirror.');await pause(15000);try{return await translateMirror(text)}catch(mirrorError){console.warn('Mirror no disponible: '+mirrorError.message+'; espera 15s antes de reintentar Google.');await pause(15000);continue;}}
   if(!response.ok)throw new Error('HTTP '+response.status);
   const payload=await response.json();const value=extractTranslation(payload);if(!value)throw new Error('Respuesta vacía');return value;
  }catch(error){if(/429/.test(String(error)))continue;networkAttempt++;const delayMs=Math.min(60000,1000*2**Math.min(networkAttempt,6));console.warn('Error temporal '+error.message+'; reintento secuencial en '+Math.round(delayMs/1000)+'s.');await pause(delayMs);}
 }
}
function extractTranslation(payload){if(Array.isArray(payload)){if(Array.isArray(payload[0]))return payload[0].map(part=>Array.isArray(part)?String(part[0]||''):'').join('');return payload.map(part=>Array.isArray(part)?String(part[0]||''):'').join('');}if(payload&&typeof payload==='object'){if(typeof payload.translation==='string')return payload.translation;if(typeof payload.text==='string')return payload.text;}return '';}
async function translateMirror(text){const params=new URLSearchParams({client:'dict-chrome-ex',sl:'en',tl:'es',q:text});const response=await fetch('https://clients5.google.com/translate_a/t?'+params,{headers:{'User-Agent':'ApiZeldaStudentProject/1.0',Accept:'application/json'},signal:AbortSignal.timeout(25000)});if(!response.ok)throw new Error('HTTP '+response.status);const value=extractTranslation(await response.json());if(!value)throw new Error('Respuesta de mirror vacía');return value;}

function apply(value,key){if(excluded.has(key))return value;if(typeof value==='string'&&typeof cache[value]==='string')return cache[value];if(Array.isArray(value))return value.map(v=>apply(v,key));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,apply(v,k)]));return value;}
async function save(path,data){const temp=path+'.'+process.pid+'.translate.tmp';const contents=JSON.stringify(data,null,2)+'\n';await writeFile(temp,contents,'utf8');for(let attempt=0;;attempt++){try{await rename(temp,path);return;}catch(error){if(!['EPERM','EACCES','EBUSY'].includes(error.code)||attempt>=5){if(['EPERM','EACCES','EBUSY'].includes(error.code)){await writeFile(path,contents,'utf8');try{await fs.unlink(temp)}catch{}return;}throw error;}await pause(250*(attempt+1));}}}
async function persist(){for(const category of categories)fan.collections[category]=fan.collections[category].map(record=>apply(record,''));await save(fanPath,fan);const byId=new Map(categories.flatMap(c=>fan.collections[c].map(r=>[c+'|'+r.id,r])));for(const path of zeldaPaths){const data=loaded.get(path);for(const category of categories)if(Array.isArray(data[category]))data[category]=data[category].map(record=>{const out=apply(record,'');const source=byId.get(category+'|'+record.id);if(!source)return out;const result={...out};for(const [key,value]of Object.entries(source))if(!excluded.has(key)&&typeof value==='string')result[key]=value;return result;});await save(path,data);}const local=loaded.get(localPath);if(local){for(const c of categories)if(Array.isArray(local[c]))local[c]=local[c].map(r=>apply(r,''));await save(localPath,local);}}
async function saveProgress(){await mkdir(dirname(cachePath),{recursive:true});await writeFile(cachePath,JSON.stringify(cache,null,2)+'\n','utf8');await persist();}
await saveProgress();
let translated=0;let cursor=0;let cyclePause=30000;
async function translateWithNamesKept(original){const regex=new RegExp(exactNames.source,exactNames.flags);let result='';let last=0;for(const match of original.matchAll(regex)){const index=match.index??last;const before=original.slice(last,index);if(before.trim())result+=await translate(before);else result+=before;result+=match[0];last=index+match[0].length;}const tail=original.slice(last);if(tail.trim())result+=await translate(tail);else result+=tail;return result;}
while(cursor<pending.length){const original=pending[cursor];try{const p=protect(original);let result=await translate(p.value);let markersOk=p.pairs.every(([token])=>result.includes(token));if(markersOk){for(const [token,name]of p.pairs)result=result.replaceAll(token,name);}else{console.warn('El servicio alteró marcadores; traducción por segmentos conservando nombres.');result=await translateWithNamesKept(original);}cache[original]=result;translated++;cursor++;cyclePause=30000;if(translated%50===0||cursor===pending.length){console.log('Traduciendo '+translated+' / '+pending.length+' textos pendientes...');await saveProgress();}await pause(800);}catch(error){await saveProgress();console.warn('El texto '+(cursor+1)+' sigue pendiente tras los reintentos: '+error.message);console.warn('Nuevo intento automático en '+Math.round(cyclePause/1000)+'s.');await pause(cyclePause);cyclePause=Math.min(300000,cyclePause*2);}}
await saveProgress();
for(const category of categories){const before=fan.collections[category].length;let count=0;for(const record of fan.collections[category]){let all=true;const stack=[[record,'']];while(stack.length){const [value,key]=stack.pop();if(excluded.has(key))continue;if(typeof value==='string'&&isEnglish(value)){all=false;break;}if(Array.isArray(value))for(const child of value)stack.push([child,key]);else if(value&&typeof value==='object')for(const [k,v]of Object.entries(value))stack.push([v,k]);}if(all)count++;}console.log(category+': '+count+'/'+before+' registros con texto español o sin texto pendiente');}
for(const category of categories){const record=fan.collections[category].find(r=>r.description);if(record)console.log('MUESTRA '+category+' | '+record.name+' | '+record.description.slice(0,220).replace(/\s+/g,' '));else console.log('MUESTRA '+category+' | sin descripciones en la respuesta de Fan APIs.');}
