import { readFile, rename, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const candidatePaths = [
  resolve(projectRoot, 'backend/src/data/zelda.json'),
  resolve(projectRoot, 'frontend/src/data/zelda.json'),
  resolve(projectRoot, 'src/data/zelda.json'),
];
let dataPath;
for (const path of candidatePaths) {
  try { await readFile(path, 'utf8'); dataPath = path; break; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
if (!dataPath) throw new Error('No encontré zelda.json en las rutas del proyecto.');

const cachePath = resolve(projectRoot, 'scripts/translation-cache.es.json');
const endpoint = process.env.TRANSLATE_URL || 'https://translate.googleapis.com/translate_a/single';
const sourceLang = process.env.TRANSLATE_SOURCE || 'auto';
const targetLang = 'es';
const concurrency = Math.max(1, Math.min(2, Number(process.env.TRANSLATE_CONCURRENCY) || 1));
const saveEvery = 25;
const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
const protectedFields = new Set([
  'id', '_id', 'name', 'image', 'category', 'game_names', 'primary_game', 'appearances', 'games',
  'slug', 'url', 'href', 'uri', 'endpoint', 'released_date', 'release_date', 'image_url', 'thumbnail',
]);
const validText = (value) => typeof value === 'string' && value.trim() && !value.startsWith('http://') && !value.startsWith('https://') && !/^[a-f\d]{24}$/i.test(value.trim());

async function readJson(path, fallback) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return fallback; throw error; }
}

async function writeJsonAtomic(path, value) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  for (let attempt = 0; ; attempt++) {
    try { await rename(temporary, path); return; }
    catch (error) {
      if (!['EPERM', 'EACCES', 'EBUSY'].includes(error.code) || attempt >= 12) throw error;
      await delay(250 * (attempt + 1));
    }
  }
}

function collectNames(data) {
  const values = new Set([
    'The Legend of Zelda', 'Ocarina of Time', "Majora's Mask", 'Twilight Princess',
    'Breath of the Wild', 'Tears of the Kingdom', 'Hyrule', 'Link', 'Princess Zelda',
    'Zelda', 'Ganondorf', 'Ganon', 'Master Sword', 'Triforce', 'Sheikah', 'Zonai',
  ]);
  for (const records of Object.values(data)) {
    if (!Array.isArray(records)) continue;
    for (const record of records) {
      for (const key of ['name', 'developer', 'publisher']) {
        if (typeof record?.[key] === 'string' && record[key].trim().length >= 2) values.add(record[key].trim());
      }
    }
  }
  return [...values].sort((a, b) => b.length - a.length);
}

function protectNames(text, namePattern) {
  const replacements = [];
  const protectedText = text.replace(namePattern, (match) => {
    const token = `⟦${String(replacements.length).padStart(6, '0')}⟧`;
    replacements.push([token, match]);
    return token;
  });
  return { protectedText, replacements };
}

function splitLongText(text, maxLength = 1500) {
  if (text.length <= maxLength) return [text];
  const sentences = text.match(/[^.!?]+(?:[.!?]+|$)/gu) || [text];
  const chunks = [];
  let current = '';
  for (const sentence of sentences) {
    if (sentence.length > maxLength) {
      if (current) { chunks.push(current); current = ''; }
      let remaining = sentence;
      while (remaining.length > maxLength) {
        let cut = remaining.lastIndexOf(' ', maxLength);
        if (cut < maxLength * 0.55) cut = maxLength;
        chunks.push(remaining.slice(0, cut));
        remaining = remaining.slice(cut);
      }
      current = remaining;
    } else if ((current + sentence).length > maxLength) {
      if (current) chunks.push(current);
      current = sentence;
    } else current += sentence;
  }
  if (current) chunks.push(current);
  return chunks;
}

async function requestTranslation(text, attempt = 0) {
  const params = new URLSearchParams({ client: 'gtx', sl: sourceLang, tl: targetLang, dt: 't', q: text });
  try {
    const response = await fetch(`${endpoint}?${params}`, {
      headers: { 'User-Agent': 'ApiZeldaStudentProject/1.0', Accept: 'application/json' },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`Servicio de traducción respondió HTTP ${response.status}`);
    const payload = await response.json();
    const translated = Array.isArray(payload?.[0]) ? payload[0].map((part) => Array.isArray(part) && typeof part[0] === 'string' ? part[0] : '').join('') : '';
    if (!translated) throw new Error('El servicio devolvió una traducción vacía.');
    return translated;
  } catch (error) {
    if (attempt >= 9) throw error;
    const rateLimited = /HTTP 429/.test(String(error));
    const backoff = rateLimited ? Math.min(300000, 15000 * (2 ** Math.min(attempt, 4))) : Math.min(30000, 1500 * (2 ** attempt));
    console.warn('Reintento ' + (attempt + 1) + '/9 tras error: ' + error.message + '. Espera ' + Math.round(backoff / 1000) + 's.');
    await delay(backoff + Math.floor(Math.random() * 1500));
    return requestTranslation(text, attempt + 1);
  }
}

const data = await readJson(dataPath, null);
const categories = ['games', 'characters', 'items', 'monsters', 'bosses', 'dungeons', 'places', 'staff'];
if (!data || categories.some((category) => !Array.isArray(data[category]))) throw new Error('zelda.json no contiene las ocho colecciones esperadas.');
const recordCount = categories.reduce((total, category) => total + data[category].length, 0);
const nameAlternatives = collectNames(data).map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const namePattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${nameAlternatives.join('|')})(?![\\p{L}\\p{N}])`, 'giu');
const translations = await readJson(cachePath, {});
const uniqueTexts = new Set();
let translatableFields = 0;

function visit(record, value, key) {
  if (protectedFields.has(key)) return;
  if (typeof value === 'string') {
    if (!validText(value)) return;
    translatableFields++;
    uniqueTexts.add(value);
    return;
  }
  if (Array.isArray(value)) { value.forEach((item) => visit(record, item, key)); return; }
  if (value && typeof value === 'object') for (const [childKey, child] of Object.entries(value)) visit(record, child, childKey);
}
for (const category of categories) for (const record of data[category]) for (const [key, value] of Object.entries(record)) visit(record, value, key);
const pending = [...uniqueTexts].filter((text) => typeof translations[text] !== 'string' || !translations[text].trim());
console.log(`Dataset: ${dataPath}`);
console.log(`Registros: ${recordCount}; campos textuales traducibles: ${translatableFields}; textos únicos: ${uniqueTexts.size}; pendientes: ${pending.length}`);
for (const category of categories) console.log(`${category}: ${data[category].length} registros`);

let cursor = 0;
let completed = 0;
let cacheWriteQueue = Promise.resolve();
const saveCache = () => { cacheWriteQueue = cacheWriteQueue.then(() => writeJsonAtomic(cachePath, translations)); return cacheWriteQueue; };
const batches=[]; let batch=[]; let batchSize=0; let serial=0;
for (const original of pending) {
  const protectedResult=protectNames(original,namePattern);
  for (const part of splitLongText(protectedResult.protectedText,900)) {
    const marker='⟦2'+String(serial++).padStart(7,'0')+'⟧';
    const row={original,part,marker,replacements:protectedResult.replacements};
    const cost=part.length+marker.length+1;
    if(batch.length && batchSize+cost>1300){batches.push(batch);batch=[];batchSize=0;}
    batch.push(row);batchSize+=cost;
  }
}
if(batch.length)batches.push(batch);
console.log('Solicitudes por lotes: '+batches.length+' para '+pending.length+' textos pendientes.');
const workers=Array.from({length:concurrency},async()=>{
  while(cursor<batches.length){
    const rows=batches[cursor++];
    let response=await requestTranslation(rows.map(row=>row.part+row.marker).join(' '));
    const translatedParts=new Map();
    for(const row of rows){
      const at=response.indexOf(row.marker);
      if(at<0)throw new Error('La respuesta alteró un separador de lote ('+row.marker+'); no se guardará un resultado incompleto.');
      translatedParts.set(row.marker,response.slice(0,at).trim());
      response=response.slice(at+row.marker.length).trimStart();
    }
    const grouped=new Map();
    for(const row of rows){const arr=grouped.get(row.original)||[];arr.push(translatedParts.get(row.marker)||'');grouped.set(row.original,arr);}
    for(const [original,parts] of grouped){
      let value=parts.join('');
      const replacements=rows.find(row=>row.original===original).replacements;
      for(const [token,name] of replacements){if(!value.includes(token))throw new Error('La respuesta alteró un nombre protegido ('+token+').');value=value.replaceAll(token,name);}
      translations[original]=value;completed++;
    }
    await saveCache();
    console.log('Textos traducidos: '+completed+'/'+pending.length);
    await delay(1200);
  }
});
await Promise.all(workers);
await cacheWriteQueue;

function apply(record, value, key) {
  if (protectedFields.has(key)) return value;
  if (typeof value === 'string') return validText(value) ? translations[value] ?? value : value;
  if (Array.isArray(value)) return value.map((item) => apply(record, item, key));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([childKey, child]) => [childKey, apply(record, child, childKey)]));
  return value;
}
for (const category of categories) data[category] = data[category].map((record) => apply(record, record, ''));
await writeJsonAtomic(dataPath, data);

const copyPaths = candidatePaths.filter((path) => path !== dataPath);
for (const path of copyPaths) {
  try { await readFile(path, 'utf8'); await writeJsonAtomic(path, data); console.log(`Copia actualizada: ${path}`); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
console.log(`Completo: ${recordCount} registros procesados en ${categories.length} categorías; ${translatableFields} campos traducibles, ${uniqueTexts.size} textos únicos. Dataset guardado en ${dataPath}`);
