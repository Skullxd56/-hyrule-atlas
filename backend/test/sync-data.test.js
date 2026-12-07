import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deduplicate, downloadAllPages, reuseImages, normalizeName } from '../src/sync-data.js';

test('deduplicación transitiva por ID y nombre; descripción más larga y listas fusionadas', () => {
  const input = [
    { id: 'a', name: ' Alpha ', description: 'Corta', games: ['g1'], appearances: ['g1'] },
    { id: 'b', name: 'alpha', description: 'Una descripción bastante más completa.', games: ['g2'] },
    { id: 'b', name: 'Beta', description: 'Otra copia.', appearances: ['g3'] },
    { id: 'c', name: ' BETA ', description: 'La historia definitiva es mucho más larga y detallada que todas las demás.', games: ['g1', 'g4'] },
    { id: 'd', name: 'Gamma', description: 'Distinto' },
  ];
  const result = deduplicate(input);
  assert.equal(result.records.length, 2); assert.equal(result.removed, 3);
  const winner = result.records.find(({ id }) => id === 'c');
  assert.equal(winner.description, input[3].description);
  assert.deepEqual(new Set(winner.games), new Set(['g1', 'g2', 'g4']));
  assert.deepEqual(new Set(winner.appearances), new Set(['g1', 'g3']));
  assert.equal(result.aliases.a, 'c'); assert.equal(result.aliases.b, 'c');
  assert.equal(new Set(result.records.map(({ name }) => normalizeName(name))).size, 2);
  assert.equal(input[0].name, ' Alpha ');
});

test('la paginación continúa después de páginas cortas o duplicadas y termina solo al recibir []', async () => {
  const a = { id: '1', name: 'Uno' }; const b = { id: '2', name: 'Dos' };
  const batches = [[a], [a], [b], []]; const urls = []; const progress = [];
  const result = await downloadAllPages('items', { pause: 0, request: async (url) => { urls.push(url); return batches[Number(new URL(url).searchParams.get('page'))]; }, onPage: (page) => progress.push(page) });
  assert.equal(result.emptyPage, 3); assert.equal(result.records.length, 3);
  assert.equal(result.pages, 4); assert.equal(progress.at(-1).complete, true);
  assert.deepEqual(urls.map((url) => new URL(url).searchParams.get('page')), ['0', '1', '2', '3']);
  assert.ok(urls.every((url) => new URL(url).searchParams.get('limit') === '100'));
  assert.equal(deduplicate(result.records).records.length, 2);
});

test('la imagen se reutiliza por nombre aunque cambie el ID ganador', () => {
  const image = 'https://cdn.wikimg.net/art.png';
  const records = reuseImages([{ id: 'new', name: ' Link ' }], [{ id: 'old', name: 'link', image }]);
  assert.equal(records[0].image, image);
});
