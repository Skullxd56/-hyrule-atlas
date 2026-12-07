import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { saveJson } from '../backend/src/sync-data.js';

const dataPath = fileURLToPath(new URL('../backend/src/data/zelda.json', import.meta.url));
const categories = ['games', 'characters', 'items', 'monsters', 'bosses', 'dungeons', 'places', 'staff'];
const headers = { Accept: 'application/json', 'User-Agent': 'ApiZeldaStudentProject/1.0' };
const pauseMs = 150;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const data = JSON.parse(await readFile(dataPath, 'utf8'));
let nextRequestAt = 0;
let wikiPath = null;
const alternateWikiPath = 'https://zeldawiki.wiki/w/api.php';

function missingImage(record) {
  return !record.image || typeof record.image !== 'string' || !record.image.startsWith('https://');
}

async function fetchJson(url) {
  const requestAt = Math.max(Date.now(), nextRequestAt);
  nextRequestAt = requestAt + pauseMs;
  if (requestAt > Date.now()) await delay(requestAt - Date.now());
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('json')) throw new Error(`Respuesta inesperada (${contentType || 'sin Content-Type'})`);
  const body = await response.json();
  if (body.error) throw new Error(body.error.info || body.error.code || 'Error de MediaWiki');
  return body;
}

async function wikiQuery(parameters) {
  if (!wikiPath) throw new Error('La API de Zelda Wiki no está disponible');
  const query = new URLSearchParams({ action: 'query', format: 'json', redirects: '1', prop: 'pageimages', pithumbsize: '600', ...parameters });
  try {
    return await fetchJson(`${wikiPath}?${query}`);
  } catch (error) {
    const fallback = wikiPath === alternateWikiPath ? 'https://zeldawiki.wiki/api.php' : alternateWikiPath;
    const body = await fetchJson(`${fallback}?${query}`);
    wikiPath = fallback;
    console.log(`Zelda Wiki API disponible en ${wikiPath} (ruta alternativa tras ${error.message}).`);
    return body;
  }
}

function firstThumbnail(body) {
  return Object.values(body.query?.pages || {}).find((page) => typeof page.thumbnail?.source === 'string' && page.thumbnail.source.startsWith('https://'))?.thumbnail.source ?? null;
}

async function lookup(record) {
  try {
    const direct = await wikiQuery({ titles: record.name });
    const exactImage = firstThumbnail(direct);
    if (exactImage) return exactImage;
  } catch (error) {
    console.warn(`[título exacto: ${record.name}] ${error.message}`);
  }

  try {
    const search = await wikiQuery({ generator: 'search', gsrsearch: record.name, gsrlimit: '3' });
    const searchImage = firstThumbnail(search);
    if (searchImage) return searchImage;
  } catch (error) {
    console.warn(`[búsqueda Zelda Wiki: ${record.name}] ${error.message}`);
  }

  try {
    const parameters = new URLSearchParams({ action: 'query', generator: 'search', gsrsearch: record.name, gsrlimit: '2', prop: 'pageimages', format: 'json', pithumbsize: '600' });
    const fandom = await fetchJson(`https://zelda.fandom.com/api.php?${parameters}`);
    return firstThumbnail(fandom);
  } catch (error) {
    console.warn(`[búsqueda Fandom: ${record.name}] ${error.message}`);
    return null;
  }
}

const pendingByCategory = Object.fromEntries(categories.map((category) => {
  if (!Array.isArray(data[category])) throw new Error(`Falta la categoría ${category} en zelda.json`);
  return [category, data[category].filter(missingImage)];
}));
const initialCounts = Object.fromEntries(categories.map((category) => [category, pendingByCategory[category].length]));
const totalPending = Object.values(initialCounts).reduce((sum, count) => sum + count, 0);
const recoveredByCategory = Object.fromEntries(categories.map((category) => [category, 0]));
console.log('Imágenes faltantes antes de empezar:');
for (const category of categories) console.log(`  ${category}: ${initialCounts[category]}`);
console.log(`Total pendiente: ${totalPending}`);

// Detecta una vez cuál ruta de MediaWiki está activa y evita que cada worker
// repita la prueba entre /api.php y /w/api.php.
try {
  const probe = new URLSearchParams({ action: 'query', titles: 'Link', prop: 'pageimages', format: 'json', pithumbsize: '600', redirects: '1' });
  try {
    await fetchJson(`https://zeldawiki.wiki/api.php?${probe}`);
    wikiPath = 'https://zeldawiki.wiki/api.php';
  } catch {
    await fetchJson(`${alternateWikiPath}?${probe}`);
    wikiPath = alternateWikiPath;
  }
  console.log(`Zelda Wiki API activa: ${wikiPath}`);
} catch (error) {
  console.warn(`Zelda Wiki no responde (${error.message}); se intentará Fandom como respaldo.`);
}

let processed = 0;
let recovered = 0;
const pending = categories.flatMap((category) => pendingByCategory[category].map((record) => ({ category, record })));
let cursor = 0;
let checkpoint = Promise.resolve();
async function processEntry({ category, record }) {
    const image = await lookup(record);
    if (image) {
      record.image = image;
      recovered++;
      recoveredByCategory[category]++;
    }
    processed++;
    if (processed % 25 === 0 || processed === totalPending) {
      checkpoint = checkpoint.then(() => saveJson(dataPath, data));
      await checkpoint;
      console.log(`[progreso] ${processed}/${totalPending}; recuperadas=${recovered}; siguen sin foto=${processed - recovered}`);
    }
}
async function worker() {
  while (cursor < pending.length) {
    const entry = pending[cursor++];
    await processEntry(entry);
  }
}
await Promise.all(Array.from({ length: 6 }, () => worker()));
await saveJson(dataPath, data);

console.log('\nResumen de recuperación:');
for (const category of categories) {
  const remaining = data[category].filter(missingImage).length;
  console.log(`  ${category}: ${recoveredByCategory[category]} nuevas; ${remaining} siguen sin foto`);
}
console.log(`TOTAL: ${recovered} imágenes recuperadas; ${categories.reduce((sum, category) => sum + data[category].filter(missingImage).length, 0)} registros siguen sin foto.`);
