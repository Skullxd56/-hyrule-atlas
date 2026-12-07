import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { resources, upstream } from '../backend/src/resources.js';
import { deduplicate, reuseImages, downloadAllPages, normalizeName, saveJson as save } from '../backend/src/sync-data.js';

const project = new URL('../', import.meta.url);
const dataDir = new URL('../backend/src/data/', import.meta.url);
const pathFor = (name) => fileURLToPath(new URL(name, dataDir));
async function read(path, fallback) { try { return JSON.parse(await readFile(path, 'utf8')); } catch (error) { if (error.code === 'ENOENT') return fallback; throw error; } }
const oldCatalog = await read(pathFor('zelda.json'), {});
const local = await read(pathFor('localRecords.json'), {});
const collections = {}; const aliases = {}; const summary = {};
const report = { started_at: new Date().toISOString(), source: upstream, status: 'downloading', categories: summary };
const resume = process.argv.includes('--resume');
await save(pathFor('syncAllDataReport.json'), report);
async function request(url) {
  let last;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
      const body = await response.json();
      if (body.success !== true) throw new Error(`Respuesta inválida: ${url}`);
      return body.data;
    } catch (error) { last = error; console.warn(`Reintento ${attempt + 1}/4: ${url}: ${error.message}`); await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1))); }
  }
  throw last;
}
try {
  for (const category of resources) {
    const checkpointPath = pathFor(`sync-progress/${category}.json`);
    const checkpoint = resume ? await read(checkpointPath, null) : null;
    let result;
    if (checkpoint?.complete) { result = { records: checkpoint.records, pages: checkpoint.page + 1, emptyPage: checkpoint.page }; console.log(`[${category}] Recuperadas todas las páginas de la ejecución interrumpida.`); }
    else result = await downloadAllPages(category, {
      request, records: checkpoint?.records || [], page: checkpoint ? checkpoint.page + 1 : 0,
      onPage: async (progress) => {
        console.log(`[${category}] página ${progress.page}: ${progress.received} registros; acumulado ${progress.total}${progress.complete ? ' · FIN (data vacío)' : ''}`);
        await save(checkpointPath, progress);
      },
    });
    const clean = deduplicate(result.records);
    collections[category] = clean.records; aliases[category] = clean.aliases;
    summary[category] = { downloaded: result.records.length, pages: result.pages, empty_page: result.emptyPage, unique: clean.records.length, duplicates_removed: clean.removed };
    console.log(`[${category}] TOTAL: ${result.records.length} descargados → ${clean.records.length} únicos (${clean.removed} duplicados fusionados).`);
    await save(pathFor('syncAllDataReport.json'), report);
  }
  const catalog = {};
  for (const category of resources) catalog[category] = reuseImages(deduplicate([...collections[category], ...(local[category] || [])]).records, oldCatalog[category] || []);
  // No se sustituye el caché anterior hasta haber confirmado el arreglo vacío
  // de LAS OCHO colecciones. Las consultas posteriores de imágenes son reanudables.
  const synced_at = new Date().toISOString();
  await save(pathFor('fanapisCache.json'), { source: upstream, synced_at, collections, aliases, pagination: summary });
  await save(pathFor('zelda.json'), catalog);
  report.status = 'fetching-images'; await save(pathFor('syncAllDataReport.json'), report);
  console.log('Datos completos guardados. Buscando solo las imágenes faltantes…');
  const imageScript = spawn(process.execPath, [fileURLToPath(new URL('scripts/fetchImages.mjs', project))], { cwd: fileURLToPath(project), stdio: 'inherit' });
  const exitCode = await new Promise((resolve, reject) => { imageScript.once('error', reject); imageScript.once('exit', resolve); });
  const final = await read(pathFor('zelda.json'), null);
  for (const category of resources) {
    const records = final[category];
    if (new Set(records.map(({ id }) => id)).size !== records.length || new Set(records.map(({ name }) => normalizeName(name))).size !== records.length) throw new Error(`Persisten duplicados en ${category}.`);
    summary[category].saved = records.length;
    summary[category].with_image = records.filter(({ image }) => image).length;
    summary[category].without_image = records.filter(({ image }) => !image).length;
  }
  report.status = exitCode === 0 ? 'complete' : 'images-incomplete'; report.finished_at = new Date().toISOString();
  await save(pathFor('syncAllDataReport.json'), report);
  console.table(Object.fromEntries(resources.map((category) => [category, summary[category]])));
  if (exitCode !== 0) throw new Error('Los datos están completos; quedan errores de red al obtener imágenes. Consulta imageFetchReport.json y vuelve a ejecutar fetchImages.mjs.');
} catch (error) {
  report.status = report.status === 'images-incomplete' ? report.status : 'failed'; report.error = error.message;
  await save(pathFor('syncAllDataReport.json'), report);
  console.error(error.message); process.exitCode = 1;
}
