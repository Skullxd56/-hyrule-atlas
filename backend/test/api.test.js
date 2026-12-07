import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { FanApiStore } from '../src/store.js';
import { resources } from '../src/resources.js';

test('REST por recurso, caché transaccional, datos abiertos y persistencia', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'zelda-api-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const fixture = Object.fromEntries(resources.map((category) => [category, [{ id: `${category}-id`, name: `Prueba ${category}`, description: 'Ficha de prueba', games: ['https://zelda.fanapis.com/api/games/games-id'], nested: { list: [1, true] } }]]));
  let fail = false;
  const fetcher = async (url) => {
    if (fail) throw new Error('Upstream desconectado');
    const parts = new URL(url).pathname.split('/').filter(Boolean); const category = parts[1];
    return new Response(JSON.stringify({ success: true, data: parts[2] ? { ...fixture[category][0], detail_only: 'Preservado' } : Number(new URL(url).searchParams.get('page')) > 0 ? [] : fixture[category] }));
  };
  const options = { cachePath: join(dir, 'fanapisCache.json'), localPath: join(dir, 'localRecords.json'), imagePath: join(dir, 'zelda.json'), fetcher };
  const store = new FanApiStore(options); await store.load();
  await store.sync();
  assert.equal(store.remote.items[0].detail_only, 'Preservado');
  const artwork = 'https://cdn.wikimg.net/en/zeldawiki/images/e/ee/OoTNS2_Child_Link_Render.png';
  await writeFile(options.imagePath, JSON.stringify(Object.fromEntries(resources.map((category) => [category, fixture[category].map((record) => ({ ...record, image: artwork }))]))));
  await store.loadImages();
  assert.equal(store.records('items')[0].image, artwork);
  const server = createApp(store).listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const index = await (await fetch(base)).json(); assert.equal(index.data.resources.length, 8);
  for (const category of resources) {
    const response = await fetch(`${base}/${category}?search=PRUEBA&limit=1`); assert.equal(response.headers.get('access-control-allow-origin'), '*');
    const list = await response.json(); assert.equal(list.success, true); assert.equal(list.count, 1);
    assert.deepEqual((await (await fetch(`${base}/${category}/${category}-id`)).json()).data, list.data[0]);
    assert.equal((await fetch(`${base}/${category}/no-existe`)).status, 404);
    assert.equal((await fetch(`${base}/${category}?limit=-1`)).status, 400);
    assert.equal((await fetch(`${base}/${category}?search=a&search=b`)).status, 400);
    assert.equal((await (await fetch(`${base}/${category}?search=sin-coincidencia`)).json()).count, 0);
    const result = await fetch(`${base}/${category}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Nuevo', games: ['game-id'], stats: { salud: 25 }, id: 'ignorado' }) });
    assert.equal(result.status, 201); const created = (await result.json()).data; assert.notEqual(created.id, 'ignorado'); assert.deepEqual(created.games, ['game-id']);
  }
  fail = true;
  assert.equal((await fetch(`${base}/sync`)).status, 502);
  assert.equal(store.records('items').length, 2);
  const restored = new FanApiStore(options); await restored.load(); assert.equal(restored.records('items').length, 2);
  assert.equal(restored.remote.items[0].detail_only, 'Preservado');
  assert.equal(restored.records('items')[0].image, artwork);
  assert.equal((JSON.parse(await readFile(options.cachePath))).collections.items.length, 1);
  assert.equal((await fetch(`${base}/zelda`)).status, 404);
  assert.equal((await fetch(`${base}/items`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 400);
});
