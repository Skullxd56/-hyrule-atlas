import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const categories = ['games', 'characters', 'items', 'monsters', 'bosses', 'dungeons', 'places', 'staff'];
const dataPath = fileURLToPath(new URL('../backend/src/data/zelda.json', import.meta.url));
const reportPath = fileURLToPath(new URL('../backend/src/data/image-audit-report.json', import.meta.url));
const userAgent = 'Api-Zelda-Image-Audit/1.0 (educational project)';
const concurrency = 8;
const requestTimeoutMs = 5000;
const requestGapMs = 100;

const data = JSON.parse(await readFile(dataPath, 'utf8'));
const uniqueUrls = new Map();
const resultsByCategory = Object.fromEntries(categories.map((category) => [category, []]));

for (const category of categories) {
  for (const record of Array.isArray(data[category]) ? data[category] : []) {
    const image = record?.image;
    if (typeof image !== 'string' || !image.trim()) {
      resultsByCategory[category].push({ record, status: 'missing', detail: 'Campo image vacío, nulo o ausente' });
      continue;
    }
    let parsed;
    try { parsed = new URL(image); } catch {
      resultsByCategory[category].push({ record, status: 'invalid', detail: 'URL mal formada' });
      continue;
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      resultsByCategory[category].push({ record, status: 'invalid', detail: `Protocolo no admitido: ${parsed.protocol}` });
      continue;
    }
    if (/placehold\.co/i.test(parsed.hostname)) {
      resultsByCategory[category].push({ record, status: 'invalid', detail: 'Placeholder, no es una imagen real del registro' });
      continue;
    }
    if (!uniqueUrls.has(image)) uniqueUrls.set(image, []);
    uniqueUrls.get(image).push({ category, record });
  }
}

const urlList = [...uniqueUrls.keys()];
const urlResults = new Map();
let cursor = 0;
let completed = 0;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(url, method) {
  return fetch(url, {
    method,
    redirect: 'follow',
    headers: {
      'User-Agent': userAgent,
      Accept: 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      ...(method === 'GET' ? { Range: 'bytes=0-0' } : {}),
    },
    signal: AbortSignal.timeout(requestTimeoutMs),
  });
}

async function inspect(url) {
  const attempt = async (method) => {
    const response = await request(url, method);
    const contentType = response.headers.get('content-type') || '';
    const status = response.status;
    const finalUrl = response.url;
    try { await response.body?.cancel(); } catch {}
    return { ok: response.ok && /^image\//i.test(contentType), status, contentType, finalUrl, method };
  };

  let head;
  try { head = await attempt('HEAD'); }
  catch (error) { head = { ok: false, status: null, contentType: '', finalUrl: url, method: 'HEAD', error: error.name === 'TimeoutError' ? 'timeout' : error.message }; }
  if (head.ok) return { status: 'valid', httpStatus: head.status, contentType: head.contentType, finalUrl: head.finalUrl, method: head.method };

  await pause(80);
  try {
    const get = await attempt('GET');
    if (get.ok) return { status: 'valid', httpStatus: get.status, contentType: get.contentType, finalUrl: get.finalUrl, method: get.method, headStatus: head.status };
    return { status: 'broken', httpStatus: get.status, contentType: get.contentType, finalUrl: get.finalUrl, method: get.method, headStatus: head.status, headError: head.error };
  } catch (error) {
    return { status: 'broken', httpStatus: null, contentType: '', finalUrl: url, method: 'GET', headStatus: head.status, error: error.name === 'TimeoutError' ? 'timeout' : error.message };
  }
}

console.log(`Auditoría de imágenes: ${categories.reduce((sum, category) => sum + resultsByCategory[category].length, 0) + categories.reduce((sum, category) => sum + (data[category]?.length || 0) - resultsByCategory[category].length, 0)} registros; ${urlList.length} URLs únicas.`);
console.log(`Comprobación HEAD y GET de respaldo; ${concurrency} solicitudes simultáneas, timeout ${requestTimeoutMs} ms.`);

await Promise.all(Array.from({ length: concurrency }, async () => {
  while (true) {
    const index = cursor++;
    if (index >= urlList.length) return;
    const url = urlList[index];
    urlResults.set(url, await inspect(url));
    completed++;
    if (completed % 100 === 0 || completed === urlList.length) {
      console.log(`Verificadas ${completed} / ${urlList.length} URLs únicas...`);
    }
    await pause(requestGapMs);
  }
}));

for (const [url, refs] of uniqueUrls) {
  const result = urlResults.get(url);
  for (const { category, record } of refs) resultsByCategory[category].push({ record, url, ...result });
}

const summary = {};
for (const category of categories) {
  const rows = resultsByCategory[category];
  const counts = Object.fromEntries(['missing', 'invalid', 'broken', 'valid'].map((status) => [status, rows.filter((row) => row.status === status).length]));
  summary[category] = {
    total: Array.isArray(data[category]) ? data[category].length : 0,
    ...counts,
    failures: rows.filter((row) => row.status === 'broken' || row.status === 'invalid').slice(0, 50).map(({ record, url, detail, status, httpStatus, headStatus, error, contentType }) => ({
      id: record?.id ?? null,
      name: record?.name ?? null,
      url: url ?? record?.image ?? null,
      status: httpStatus ?? headStatus ?? null,
      result: status,
      detail: detail ?? error ?? contentType ?? null,
    })),
  };
}

const report = {
  audited_at: new Date().toISOString(),
  source: path.relative(process.cwd(), dataPath),
  unique_urls_checked: urlList.length,
  method: 'HEAD; GET Range fallback; HTTPS image content-type required',
  categories: summary,
};
await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

console.log('\nResumen por categoría (total | sin imagen | URL inválida | error HTTP/red | válida):');
for (const category of categories) {
  const row = summary[category];
  console.log(`${category}: ${row.total} | ${row.missing} | ${row.invalid} | ${row.broken} | ${row.valid}`);
}
console.log(`Reporte detallado: ${path.relative(process.cwd(), reportPath)}`);
