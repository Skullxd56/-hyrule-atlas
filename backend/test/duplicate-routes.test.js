import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { FanApiStore } from '../src/store.js';

test('una sola tarjeta por nombre; los IDs fusionados mantienen su detalle', async (t) => {
  const store = new FanApiStore();
  store.syncedAt = new Date().toISOString();
  store.remote.items = [
    { id: 'original', name: ' Master Sword ', description: 'Corta', games: ['g1'] },
    { id: 'completo', name: 'master sword', description: 'Una descripción mucho más detallada sobre esta espada legendaria.', games: ['g2'] },
  ];
  store.aliases = { items: { anterior: 'original' } };
  const server = createApp(store).listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api/items`;
  const list = await (await fetch(base)).json();
  assert.equal(list.count, 1); assert.equal(list.data[0].id, 'completo');
  assert.deepEqual(new Set(list.data[0].games), new Set(['g1', 'g2']));
  for (const id of ['original', 'completo', 'anterior']) {
    const response = await fetch(`${base}/${id}`);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.id, 'completo');
  }
});
