import { readFile, writeFile, readdir, rename, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = resolve(root, 'backend/src/data');
const cachePath = resolve(root, 'scripts/translation-cache.json');
const endpoint = 'https://translate.googleapis.com/translate_a/single';
const categories = ['games', 'characters', 'items', 'monsters', 'bosses', 'dungeons', 'places', 'staff'];
const fields = new Set(['description', 'inhabitants', 'race', 'gender', 'developer', 'publisher']);
const excluded = new Set(['id', '_id', 'name', 'image', 'url', 'slug', 'primary_game', 'game_names', 'games', 'appearances']);
const words = /\b(the|and|with|from|that|this|are|was|were|is|has|have|their|which|where|known|located|recurring|series|appears|appeared|created|developed|published|male|female|hylian|hylians|inhabitants|one|two|its|his|her|who|also|only|most|many|some|first|later|during|before|after|into|over|under|between|known|serve|serves|can|could|will|would|not|but|for|of|in|on|at|by|as)\b/i;
const spanish = /\b(el|la|los|las|una|uno|unos|unas|con|desde|que|este|esta|son|fue|eran|es|tiene|han|sus|cual|donde|conocido|ubicado|recurrente|serie|aparece|apareció|creado|desarrollado|publicado|masculino|femenino|habitantes|también|solo|mayoría|muchos|algunos|primero|después|durante|antes|entre|puede|podría|será|serían|no|pero|para|por|del|de|en|sobre|bajo|como)\b/gi;
const pause = ms => new Promise(resolvePause => setTimeout(resolvePause, ms));
const fanPath = resolve(dataDir, 'fanapisCache.json');
const zeldaPaths = [];
async function findZelda(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (!['node_modules', '.git', '.astro', 'dist'].includes(entry.name)) await findZelda(resolve(dir, entry.name)); }
    else if (entry.name === 'zelda.json') zeldaPaths.push(resolve(dir, entry.name));
  }
}
await findZelda(root);
const allPaths = [...new Set([fanPath, resolve(dataDir, 'localRecords.json'), ...zeldaPaths])];
const loaded = new Map();
for (const path of allPaths) { try { loaded.set(path, JSON.parse(await readFile(path, 'utf8'))); } catch (error) { if (error.code !== 'ENOENT') throw error; } }
const fan = loaded.get(fanPath);
if (!fan?.collections || categories.some(category => !Array.isArray(fan.collections[category]))) throw new Error('fanapisCache.json no contiene las ocho colecciones esperadas.');
let translations = {};
try { translations = JSON.parse(await readFile(cachePath, 'utf8')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const remoteRecords = categories.flatMap(category => fan.collections[category].map(record => ({ category, record })));
const allRecords = [...remoteRecords];
for (const [path, data] of loaded) {
  if (path === fanPath) continue;
  const rootData = data.collections || data;
  for (const category of categories) if (Array.isArray(rootData[category])) for (const record of rootData[category]) allRecords.push({ category, record });
}
const names = new Set(['The Legend of Zelda', 'Ocarina of Time', "Majora's Mask", 'Twilight Princess', 'Breath of the Wild', 'Tears of the Kingdom', 'Hyrule', 'Link', 'Princess Zelda', 'Zelda', 'Ganondorf', 'Ganon', 'Master Sword', 'Triforce', 'Sheikah', 'Zonai']);
for (const { record } of allRecords) for (const key of ['name', 'developer', 'publisher']) if (typeof record?.[key] === 'string' && record[key].trim().length > 1) names.add(record[key].trim());
function escapeRegex(value) { return value.split('').map(char => '.*+?^$()|[]\\'.includes(char) ? '\\' + char : char).join(''); }
const alternatives = [...names].sort((a, b) => b.length - a.length).map(escapeRegex);
const exactNames = new RegExp('(?<![\\p{L}\\p{N}])(?:' + alternatives.join('|') + ')(?![\\p{L}\\p{N}])', 'gu');
const oldCaseInsensitiveNames = new RegExp('(?<![\\p{L}\\p{N}])(?:' + alternatives.join('|') + ')(?![\\p{L}\\p{N}])', 'giu');
function isEnglish(value) { return words.test(value) && (value.match(words)?.length || 0) >= (value.match(spanish)?.length || 0); }
const unique = new Set();
for (const { record } of remoteRecords) for (const [key, value] of Object.entries(record)) if (fields.has(key) && typeof value === 'string' && value.trim() && isEnglish(value)) unique.add(value);
const englishTexts = [...unique];
// Earlier translations protected every record name case-insensitively. Requeue strings where that would have left ordinary lowercase words untranslated.
let invalidated = 0;
for (const text of englishTexts) {
  if (typeof translations[text] !== 'string') continue;
  const oldMatches = [...text.matchAll(oldCaseInsensitiveNames)].map(match => match[0]);
  const exactMatches = [...text.matchAll(exactNames)].map(match => match[0]);
  if (oldMatches.length > exactMatches.length) { delete translations[text]; invalidated++; }
}
const pending = englishTexts.filter(text => typeof translations[text] !== 'string' || !translations[text].trim());
console.log('Origen de la API: ' + fanPath);
console.log('Copias zelda.json localizadas: ' + zeldaPaths.length);
console.log('Registros Fan APIs: ' + remoteRecords.length + ' en 8 colecciones.');
console.log('Textos descriptivos únicos en inglés: ' + englishTexts.length + '; caché reencolada por términos genéricos: ' + invalidated + '; pendientes: ' + pending.length);
function protect(text) { const pairs=[]; const result=text.replace(exactNames, match=>{const token='⟦N'+String(pairs.length).padStart(5,'0')+'⟧';pairs.push([token,match]);return token;}); return {result,pairs}; }
async function translate(text, attempt=0) {
  const params=new URLSearchParams({client:'gtx',sl:'en',tl:'es',dt:'t',q:text});
  try { const response=await fetch(endpoint+'?'+params,{headers:{'User-Agent':'ApiZeldaStudentProject/1.0',Accept:'application/json'},signal:AbortSignal.timeout(25000)}); if(!response.ok)throw new Error('HTTP '+response.status); const payload=await response.json(); const translated=Array.isArray(payload?.[0])?payload[0].map(part=>part?.[0]||'').join(''):''; if(!translated)throw new Error('Traducción vacía'); return translated; }
  catch(error){if(attempt>=8)throw error;const backoff=/429/.test(String(error))?Math.min(240000,15000*2**Math.min(attempt,4)):Math.min(30000,1000*2**attempt);console.warn('Reintento '+(attempt+1)+'/8 ('+error.message+'); espera '+Math.round(backoff/1000)+'s.');await pause(backoff);return translate(text,attempt+1);}
}
function translateFields(value,key){if(excluded.has(key))return value;if(typeof value==='string'&&fields.has(key)&&typeof translations[value]==='string')return translations[value];if(Array.isArray(value))return value.map(child=>translateFields(child,key));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([childKey,child])=>[childKey,translateFields(child,childKey)]));return value;}
async function saveJson(path,data){const temp=path+'.translate.tmp';await writeFile(temp,JSON.stringify(data,null,2)+'\n','utf8');await rename(temp,path);}
async function persistAll(){
  fan.collections=Object.fromEntries(categories.map(category=>[category,fan.collections[category].map(record=>translateFields(record,''))]));
  await saveJson(fanPath,fan);
  const translatedById=new Map();
  for(const category of categories)for(const record of fan.collections[category])translatedById.set(category+'|'+record.id,record);
  for(const path of zeldaPaths){const data=loaded.get(path);for(const category of categories)if(Array.isArray(data[category]))data[category]=data[category].map(record=>{const direct=translateFields(record,'');const remote=translatedById.get(category+'|'+record.id);if(!remote)return direct;const out={...direct};for(const key of fields)if(typeof remote[key]==='string')out[key]=remote[key];return out;});await saveJson(path,data);}
  const localPath=resolve(dataDir,'localRecords.json');const local=loaded.get(localPath);if(local)for(const category of categories)if(Array.isArray(local[category]))local[category]=local[category].map(record=>translateFields(record,''));if(local)await saveJson(localPath,local);
}
await mkdir(dirname(cachePath),{recursive:true});
const batchSize=1;
let translatedCount=0;
await persistAll();
for(let index=0;index<pending.length;index+=batchSize){const original=pending[index];const prepared=protect(original);let result=await translate(prepared.result);for(const [token,name]of prepared.pairs){if(!result.includes(token))throw new Error('Google cambió el marcador del nombre propio '+token);result=result.replaceAll(token,name);}translations[original]=result;translatedCount++;
  await writeFile(cachePath,JSON.stringify(translations,null,2)+'\n','utf8');
  if(translatedCount%100===0){console.log('Traduciendo '+translatedCount+' / '+pending.length+'...');await persistAll();}
  await pause(150);
}
await persistAll();
console.log('Traducción finalizada: '+englishTexts.length+' textos descriptivos únicos aplicados a fanapisCache y JSON locales.');
for(const category of ['characters','items','dungeons']){const record=fan.collections[category].find(item=>item.description);console.log('MUESTRA '+category+' | '+record.name+' | '+record.description.slice(0,300).replace(/\s+/g,' '));}
