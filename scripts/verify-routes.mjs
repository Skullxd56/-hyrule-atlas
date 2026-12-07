import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../backend/src/app.js';
import { FanApiStore } from '../backend/src/store.js';
import { resources } from '../backend/src/resources.js';

const temporary = await mkdtemp(join(tmpdir(), 'zelda-ssr-'));
const store = new FanApiStore({ localPath: join(temporary, 'local.json') }); await store.load();
assert.ok(store.syncedAt, 'Ejecuta primero npm --prefix backend run sync.');
const backend = createApp(store).listen(0, '127.0.0.1'); await once(backend, 'listening');
const api = `http://127.0.0.1:${backend.address().port}`;
const reservation = createServer().listen(0, '127.0.0.1'); await once(reservation, 'listening'); const port = reservation.address().port; await new Promise((resolve) => reservation.close(resolve));
const frontend = spawn(process.execPath, ['dist/server/entry.mjs'], { cwd: fileURLToPath(new URL('../frontend/', import.meta.url)), env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), API_URL: api }, stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; frontend.stdout.on('data', (data) => { log += data; }); frontend.stderr.on('data', (data) => { log += data; });
async function page(path) { const response = await fetch(`http://127.0.0.1:${port}${path}`, { signal: AbortSignal.timeout(12000), redirect: 'manual' }); return { status: response.status, html: await response.text() }; }
try {
  let ready;
  for (let i = 0; i < 60; i++) { if (frontend.exitCode !== null) throw new Error(log); try { ready = await page('/'); break; } catch { await new Promise((resolve) => setTimeout(resolve, 200)); } }
  assert.equal(ready?.status, 200, log);
  for (const category of resources) {
    const response = await fetch(`${api}/api/${category}`); const list = await response.json(); assert.equal(response.status, 200); assert.equal(list.count, store.records(category).length); assert.ok(list.count > 0);
    const home = await page(`/?category=${category}`); assert.equal(home.status, 200); assert.ok(home.html.includes(`/${category}/${list.data[0].id}`));
    for (const record of [list.data[0], list.data.at(-1)]) {
      const detail = await page(`/${category}/${record.id}`); assert.equal(detail.status, 200, log);
      assert.ok(!detail.html.includes('Endpoint consultado') && !detail.html.includes('FUENTE LOCAL'));
      assert.ok(!detail.html.includes(`${api}/api/${category}/${record.id}`));
      const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
      assert.ok(detail.html.includes(escape(record.name)), `${category}: nombre visible`);
      if (record.description) assert.ok(detail.html.includes(escape(record.description.trim())), `${category}: descripción completa`);
      for (const [key, value] of Object.entries(record)) {
        if (['id', 'name', 'description', 'image'].includes(key) || (Array.isArray(value) && value.length === 0)) continue;
        assert.ok(detail.html.includes(`data-field="${key}"`), `${category}/${record.id}: ${key}`);
      }
      assert.ok(detail.html.includes('data-record-media') && detail.html.includes('record-media--detail'), `${category}: marco de imagen y respaldo`);
      if (record.image) assert.ok(detail.html.includes(record.image.replaceAll('&', '&amp;')), `${category}: imagen real en detalle`);
      for (const relation of [...(record.games || []), ...(record.appearances || []), ...(record.worked_on || [])]) {
        const relatedId = relation.split('/').at(-1); const related = store.records('games').find(({ id }) => id === relatedId);
        if (related) assert.ok(detail.html.includes(escape(related.name)), `${category}: relación con nombre`);
        assert.ok(!detail.html.includes(relation), `${category}: sin URL cruda`);
      }
      assert.deepEqual((await (await fetch(`${api}/api/${category}/${record.id}`)).json()).data, record);
    }
    const searched = await (await fetch(`${api}/api/${category}?search=${encodeURIComponent(list.data[0].name)}&limit=1`)).json(); assert.equal(searched.count, 1);
    const createdResponse = await fetch(`${api}/api/${category}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Prueba de navegación', custom_field: ['Visible', { nested: 'También visible' }] }) });
    assert.equal(createdResponse.status, 201); const created = (await createdResponse.json()).data;
    const createdPage = await page(`/${category}/${created.id}`); assert.equal(createdPage.status, 200); assert.ok(createdPage.html.includes('También visible'));
    assert.equal((await page(`/${category}/id-inexistente`)).status, 404);
    console.log(`OK ${category}: ${list.count} registros, listado, búsqueda, detalle y POST.`);
  }
  assert.equal((await page('/categoria-desconocida/123')).status, 404); assert.equal((await page('/nuevo')).status, 200);
  await new Promise((resolve) => backend.close(resolve)); assert.equal((await page('/games/cualquier-id')).status, 503);
  console.log('OK: ocho colecciones reales, navegación SSR, campos dinámicos, IDs nuevos y errores 404/503.');
} finally { frontend.kill(); if (backend.listening) await new Promise((resolve) => backend.close(resolve)); await rm(temporary, { recursive: true, force: true }); }
