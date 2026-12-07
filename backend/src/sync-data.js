import { mkdir, writeFile, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

export async function saveJson(path, value) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(value, null, 2), 'utf8');
  for (let attempt = 0; ; attempt++) {
    try { await rename(temporary, path); return; }
    catch (error) {
      if (!['EPERM', 'EACCES', 'EBUSY'].includes(error.code) || attempt >= 9) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)));
    }
  }
}
export const normalizeName = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase();
export const isRealImage = (image) => typeof image === 'string' && image.startsWith('https://') && !image.includes('placehold.co');

// Agrupar transitivamente por ID O nombre, incluso si una copia enlaza dos
// grupos. El ganador conserva su ID y la descripción más extensa.
export function deduplicate(records, { useImages = true } = {}) {
  const parent = records.map((_, index) => index);
  function root(index) { while (parent[index] !== index) { parent[index] = parent[parent[index]]; index = parent[index]; } return index; }
  const ids = new Map(); const names = new Map(); const images = new Map();
  records.forEach((record, index) => {
    if (!record || typeof record.id !== 'string' || typeof record.name !== 'string' || !record.name.trim()) throw new Error('Registro sin ID o nombre válido.');
    const keys = [[ids, record.id], ...[record.name, record.original_name].filter((value) => typeof value === 'string' && value.trim()).map((value) => [names, normalizeName(value)]), ...(useImages && isRealImage(record.image) ? [[images, record.image]] : [])];
    for (const [map, key] of keys) {
      if (map.has(key)) parent[root(index)] = root(map.get(key));
      map.set(key, index);
    }
  });
  const groups = new Map();
  records.forEach((record, index) => { const key = root(index); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(record); });
  const aliases = {}; const unique = [];
  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => String(b.description || '').trim().length - String(a.description || '').trim().length || Object.keys(b).length - Object.keys(a).length);
    const merged = { ...sorted[0], name: sorted[0].name.trim() };
    for (const record of sorted) {
      for (const [key, value] of Object.entries(record)) {
        if (Array.isArray(value)) {
          const values = [...(Array.isArray(merged[key]) ? merged[key] : []), ...value];
          merged[key] = [...new Map(values.map((entry) => [JSON.stringify(entry), entry])).values()];
        } else if (merged[key] === undefined || merged[key] === null || merged[key] === '') merged[key] = value;
      }
      if (!isRealImage(merged.image) && isRealImage(record.image)) merged.image = record.image;
      if (record.id !== merged.id) aliases[record.id] = merged.id;
    }
    unique.push(merged);
  }
  return { records: unique, aliases, removed: records.length - unique.length };
}

export function reuseImages(records, previous) {
  const byId = new Map(); const byName = new Map();
  for (const record of previous) if (isRealImage(record.image)) { byId.set(record.id, record.image); byName.set(normalizeName(record.name), record.image); }
  return records.map((record) => ({ ...record, image: byId.get(record.id) || byName.get(normalizeName(record.name)) || (isRealImage(record.image) ? record.image : null) }));
}

export async function downloadAllPages(category, { source = 'https://zelda.fanapis.com/api', request, onPage = () => {}, records = [], page = 0, pause = 150 } = {}) {
  const downloaded = [...records];
  let previousFingerprint = null; let repeatedPages = 0;
  while (true) {
    const data = await request(`${source}/${category}?limit=100&page=${page}`);
    if (!Array.isArray(data)) throw new Error(`${category}, página ${page}: data no es un arreglo.`);
    if (!data.every((record) => record && typeof record.id === 'string' && typeof record.name === 'string')) throw new Error(`${category}, página ${page}: registros inválidos.`);
    const fingerprint = JSON.stringify(data);
    repeatedPages = fingerprint === previousFingerprint ? repeatedPages + 1 : 0;
    previousFingerprint = fingerprint;
    if (data.length && repeatedPages >= 10) throw new Error(`${category}: la API repitió once páginas consecutivas; no se puede afirmar que terminó la descarga.`);
    downloaded.push(...data);
    await onPage({ category, page, received: data.length, total: downloaded.length, complete: data.length === 0, records: downloaded });
    if (data.length === 0) return { records: downloaded, pages: page + 1, emptyPage: page };
    page++;
    if (pause) await new Promise((resolve) => setTimeout(resolve, pause));
  }
}


