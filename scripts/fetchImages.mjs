import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resources } from '../backend/src/resources.js';
import { deduplicate, reuseImages, isRealImage, normalizeName, saveJson as save } from '../backend/src/sync-data.js';

const dataPath = fileURLToPath(new URL('../backend/src/data/zelda.json', import.meta.url));
const reportPath = fileURLToPath(new URL('../backend/src/data/imageFetchReport.json', import.meta.url));
const force = process.argv.includes('--force');
async function read(path, fallback) { try { return JSON.parse(await readFile(path, 'utf8')); } catch (error) { if (error.code === 'ENOENT') return fallback; throw error; } }
const previous = await read(dataPath, {});
const previousReport = await read(reportPath, {});
const cache = await read(new URL('../backend/src/data/fanapisCache.json', import.meta.url), {});
const local = await read(new URL('../backend/src/data/localRecords.json', import.meta.url), {});
const collections = {};
for (const category of resources) {
  const records = cache.collections?.[category] || previous[category];
  if (!Array.isArray(records)) throw new Error(`Colección ausente: ${category}. Sincroniza primero Fan APIs.`);
  collections[category] = reuseImages(deduplicate([...records, ...(local[category] || [])]).records, previous[category] || []);
}
const queue = resources.flatMap((category) => collections[category].map((record) => ({ category, record })));
const pending = queue.filter(({ record }) => force || !isRealImage(record.image));
const report = { generated_at: new Date().toISOString(), endpoint: null, processed: queue.length - pending.length, reused: queue.length - pending.length, categories: {}, errors: [], missing: [], sources: { ...previousReport.sources } };
await save(dataPath, collections);
async function query(endpoint, params) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams({ action: 'query', format: 'json', redirects: '1', prop: 'pageimages', pithumbsize: '600', ...params });
  let last;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'HyruleCompendium/1.0 (educational local catalogue; batched image lookup)' }, signal: AbortSignal.timeout(15000) });
      if (!response.ok || !response.headers.get('content-type')?.includes('json')) throw new Error(`HTTP ${response.status}: ${endpoint}`);
      const result = await response.json(); if (result.error) throw new Error(result.error.info || result.error.code); return result;
    } catch (error) { last = error; await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1))); }
  }
  throw last;
}
function imageFromPage(page) { return isRealImage(page?.thumbnail?.source) ? { source: page.thumbnail.source, title: page.title, pageid: page.pageid } : null; }
function imageForTitle(body, title) {
  const aliases = new Map([...(body.query?.normalized || []), ...(body.query?.redirects || [])].map(({ from, to }) => [normalizeName(from), to]));
  const visited = new Set();
  while (aliases.has(normalizeName(title)) && !visited.has(title)) { visited.add(title); title = aliases.get(normalizeName(title)); }
  return imageFromPage(Object.values(body.query?.pages || {}).find((page) => normalizeName(page.title) === normalizeName(title)));
}
let endpoint;
for (const candidate of process.env.ZELDA_WIKI_API ? [process.env.ZELDA_WIKI_API] : ['https://zeldawiki.wiki/w/api.php', 'https://zeldawiki.wiki/api.php']) {
  try { await query(candidate, { titles: 'Link' }); endpoint = candidate; break; }
  catch (error) { report.errors.push({ stage: 'endpoint', endpoint: candidate, error: error.message }); }
}
function assign(entry, image) {
  entry.record.image = image?.source || null;
  if (image) report.sources[entry.record.id] = { category: entry.category, title: image.title, pageid: image.pageid, image: image.source };
  else report.missing.push({ category: entry.category, id: entry.record.id, name: entry.record.name });
  report.processed++;
}
if (!endpoint) report.errors.push({ stage: 'global', error: 'MediaWiki inaccesible; se conservan las imágenes anteriores.' });
else {
  report.endpoint = endpoint;
  console.log(`Imágenes: ${queue.length} registros, ${report.reused} URLs reutilizadas y ${pending.length} faltantes. API: ${endpoint}`);
  let failedBatches = 0;
  for (let offset = 0; offset < pending.length; offset += 10) {
    const batch = pending.slice(offset, offset + 10);
    try {
      // Una petición con diez títulos: conserva una imagen por página y evita
      // cientos de consultas individuales para los nombres que ya coinciden.
      const direct = await query(endpoint, { titles: batch.map(({ record }) => record.name).join('|') });
      const missing = [];
      for (const entry of batch) { const image = imageForTitle(direct, entry.record.name); if (image) assign(entry, image); else missing.push(entry); }
      for (let i = 0; i < missing.length; i += 2) {
        await Promise.all(missing.slice(i, i + 2).map(async (entry) => {
          try {
            const result = await query(endpoint, { generator: 'search', gsrsearch: entry.record.name, gsrlimit: '1', gsrnamespace: '0' });
            assign(entry, Object.values(result.query?.pages || {}).map(imageFromPage).find(Boolean) || null);
          } catch (error) { report.errors.push({ category: entry.category, id: entry.record.id, name: entry.record.name, error: error.message }); console.warn(`[imagen ${entry.record.name}] ${error.message}`); }
        }));
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      failedBatches = 0;
    } catch (error) {
      failedBatches++; report.errors.push({ stage: 'batch', offset, error: error.message }); console.warn(`[lote ${offset}] ${error.message}`);
    }
    console.log(`[imágenes] ${Math.min(offset + 10, pending.length)}/${pending.length} faltantes consultados; ${queue.filter(({ record }) => isRealImage(record.image)).length} con imagen.`);
    await save(dataPath, collections);
    if (failedBatches >= 3) { report.errors.push({ stage: 'global', error: 'Interrumpido tras tres lotes fallidos; las imágenes guardadas se reutilizan al reanudar.' }); break; }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}
for (const category of resources) report.categories[category] = { total: collections[category].length, with_image: collections[category].filter(({ image }) => isRealImage(image)).length, without_image: collections[category].filter(({ image }) => !isRealImage(image)).length };
await save(dataPath, collections); await save(reportPath, report);
console.table(report.categories);
if (report.errors.some(({ stage }) => stage !== 'endpoint')) process.exitCode = 1;
