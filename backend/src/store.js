import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { resources, upstream } from './resources.js';
import { deduplicate, downloadAllPages, saveJson as save } from './sync-data.js';

const empty = () => Object.fromEntries(resources.map((key) => [key, []]));
const validRecord = (record) => record && typeof record.id === 'string' && typeof record.name === 'string';
const localizedFieldExclusions = new Set(['id', '_id', 'name', 'image', 'game_names', 'primary_game', 'games', 'appearances', 'category', 'slug', 'url', 'href', 'uri', 'endpoint']);
export class FanApiStore {
  constructor({ cachePath = new URL('./data/fanapisCache.json', import.meta.url), localPath = new URL('./data/localRecords.json', import.meta.url), imagePath = new URL('./data/zelda.json', import.meta.url), fetcher = fetch, source = upstream } = {}) {
    this.paths = { cachePath: cachePath instanceof URL ? fileURLToPath(cachePath) : cachePath, localPath: localPath instanceof URL ? fileURLToPath(localPath) : localPath, imagePath: imagePath instanceof URL ? fileURLToPath(imagePath) : imagePath };
    this.images = Object.fromEntries(resources.map((key) => [key, new Map()]));
    this.localizedText = Object.fromEntries(resources.map((key) => [key, new Map()]));
    this.localizedTextByName = Object.fromEntries(resources.map((key) => [key, new Map()]));
    this.order = Object.fromEntries(resources.map((key) => [key, new Map()]));
    this.gameMetadata = Object.fromEntries(resources.map((key) => [key, new Map()]));
    this.gameMetadataByName = Object.fromEntries(resources.map((key) => [key, new Map()]));
    this.aliases = {};
    this.fetcher = fetcher; this.source = source; this.remote = empty(); this.local = empty(); this.syncedAt = null; this.inFlight = null; this.queue = Promise.resolve();
  }
  async load() {
    try {
      const cache = JSON.parse(await readFile(this.paths.cachePath, 'utf8'));
      if (!resources.every((key) => Array.isArray(cache.collections?.[key]) && cache.collections[key].every(validRecord))) throw new Error('Caché inválido');
      this.remote = cache.collections; this.syncedAt = cache.synced_at;
      this.aliases = cache.aliases || {};
    } catch (error) { if (error.code !== 'ENOENT') console.warn('No se pudo cargar el caché:', error.message); }
    try {
      const local = JSON.parse(await readFile(this.paths.localPath, 'utf8'));
      if (!resources.every((key) => Array.isArray(local[key]) && local[key].every(validRecord))) throw new Error('Registros locales inválidos');
      this.local = local;
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    await this.loadImages();
  }
  async loadImages() {
    try {
      const data = JSON.parse(await readFile(this.paths.imagePath, 'utf8'));
      if (!resources.every((category) => Array.isArray(data[category]))) throw new Error('Catálogo de imágenes inválido');
      this.images = Object.fromEntries(resources.map((category) => [category, new Map(data[category].map((record) => [record.id, typeof record.image === 'string' && record.image.startsWith('https://') ? record.image : null]))]));
      this.localizedText = Object.fromEntries(resources.map((category) => [category, new Map(data[category].map((record) => [record.id, Object.fromEntries(Object.entries(record).filter(([key]) => !localizedFieldExclusions.has(key)))]))]));
      this.localizedTextByName = Object.fromEntries(resources.map((category) => [category, new Map(data[category].map((record) => [record.name.trim().toLowerCase(), Object.fromEntries(Object.entries(record).filter(([key]) => !localizedFieldExclusions.has(key)))]))]));
      this.order = Object.fromEntries(resources.map((category) => [category, new Map(data[category].map((record, index) => [record.id, index]))]));
      this.gameMetadata = Object.fromEntries(resources.map((category) => [category, new Map(data[category].filter((record) => Array.isArray(record.game_names) && typeof record.primary_game === 'string').map((record) => [record.id, { game_names: record.game_names, primary_game: record.primary_game }]))]));
      this.gameMetadataByName = Object.fromEntries(resources.map((category) => [category, new Map(data[category].filter((record) => Array.isArray(record.game_names) && typeof record.primary_game === 'string').map((record) => [record.name.trim().toLowerCase(), { game_names: record.game_names, primary_game: record.primary_game }]))]));
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  records(category) {
    return deduplicate([...this.remote[category], ...this.local[category]], { useImages: category !== 'staff' }).records
      .map((record, index) => {
        const metadata = this.gameMetadata[category].get(record.id) ?? this.gameMetadataByName[category].get(record.name.trim().toLowerCase());
        const localized = this.localizedText[category].get(record.id) ?? this.localizedTextByName[category].get(record.name.trim().toLowerCase());
        return { record: { ...record, ...(localized || {}), ...(metadata || {}), image: this.images[category].has(record.id) ? this.images[category].get(record.id) : record.image ?? null }, index };
      })
      .sort((a, b) => (this.order[category].get(a.record.id) ?? Number.MAX_SAFE_INTEGER) - (this.order[category].get(b.record.id) ?? Number.MAX_SAFE_INTEGER) || a.index - b.index)
      .map(({ record }) => record);
  }
  catalogRecords(category) {
    const withArtwork = this.records(category).filter((record) => typeof record.image === 'string' && /^https:\/\//i.test(record.image));
    const names = (key) => new Set(this.records(key).map((record) => record.name.trim().toLocaleLowerCase('es')));
    if (category === 'monsters') {
      const itemNames = names('items');
      const characterNames = names('characters');
      const hostile = /\b(enemy|enemies|monster|monsters|creature|creatures|beast|boss|attacks?|combat|hostile|enemigo|enemigos|monstruo|monstruos|criatura|criaturas|jefe|jefes|ataca|combate|hostil)\b/i;
      const nonMonster = /\b(item|object|element|trap|character|personaje|npc|villager|merchant|seller|shop|friendly|peaceful|pac[ií]fico|pac[ií]fica|comerciante|vendedor|aldeano|habitante|trampa)\b/i;
      return withArtwork.filter((record) => {
        const name = record.name.trim().toLocaleLowerCase('es');
        if (name === 'bombchu') return false;
        const text = String(record.description || '');
        if ((itemNames.has(name) || characterNames.has(name) || nonMonster.test(text)) && !hostile.test(text)) return false;
        return true;
      });
    }
    if (category === 'dungeons') {
      const placeNames = names('places');
      return withArtwork.filter((record) => !(placeNames.has(record.name.trim().toLocaleLowerCase('es')) && /\b(village|town|city|region|place|location|aldea|pueblo|ciudad|regi[oó]n|lugar|ubicaci[oó]n)\b/i.test(String(record.description || ''))));
    }
    if (category === 'places') {
      const dungeonNames = names('dungeons');
      const characterNames = names('characters');
      return withArtwork.filter((record) => {
        const name = record.name.trim().toLocaleLowerCase('es');
        const text = String(record.description || '');
        if (dungeonNames.has(name) && /\b(temple|shrine|dungeon|cavern|mazmorra|templo|santuario|caverna)\b/i.test(text)) return false;
        if (characterNames.has(name) && /\b(character|personaje|npc|shopkeeper|merchant|seller|person|mujer|niño|niña|habitante|comerciante|vendedor)\b/i.test(text)) return false;
        return true;
      });
    }
    return withArtwork;
  }

  findRecord(category, id) {
    const localAliases = deduplicate([...this.remote[category], ...this.local[category]], { useImages: category !== 'staff' }).aliases;
    const aliases = { ...this.aliases[category], ...localAliases };
    const visited = new Set();
    while (aliases[id] && !visited.has(id)) { visited.add(id); id = aliases[id]; }
    return this.records(category).find((record) => record.id === id);
  }
  async request(url) {
    let last;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await this.fetcher(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
        if (!response.ok) throw new Error(`Fan APIs HTTP ${response.status}: ${url}`);
        const body = await response.json();
        if (body.success !== true) throw new Error(`Respuesta inválida: ${url}`);
        return body.data;
      } catch (error) { last = error; }
    }
    throw last;
  }
  async download(category) {
    const result = await downloadAllPages(category, { source: this.source, request: (url) => this.request(url),
      onPage: ({ page, received, total }) => console.log(`[${category}] página ${page}: ${received}; total descargado ${total}`),
    });
    return result.records;
  }
  sync() {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.performSync().finally(() => { this.inFlight = null; });
    return this.inFlight;
  }
  async performSync() {
    const collections = empty();
    const aliases = {};
    // Dos colecciones a la vez; no saturar el servicio público.
    for (let i = 0; i < resources.length; i += 2) {
      await Promise.all(resources.slice(i, i + 2).map(async (category) => { const clean = deduplicate(await this.download(category), { useImages: category !== 'staff' }); collections[category] = clean.records; aliases[category] = { ...this.aliases[category], ...clean.aliases }; }));
    }
    // Consultar los detalles de items garantiza conservar cualquier propiedad
    // adicional, incluidas las relaciones games. Reutilizar los ya descargados
    // cuando el listado no cambió evita repetir solicitudes innecesarias.
    const oldItems = new Map(this.remote.items.map((record) => [record.id, record]));
    let cursor = 0;
    await Promise.all(Array.from({ length: 2 }, async () => {
      while (cursor < collections.items.length) {
        const index = cursor++; const item = collections.items[index]; const previous = oldItems.get(item.id);
        const unchanged = previous && Object.entries(item).every(([key, value]) => JSON.stringify(previous[key]) === JSON.stringify(value));
        if (unchanged) collections.items[index] = { ...previous, ...item };
        else {
          const detail = await this.request(`${this.source}/items/${encodeURIComponent(item.id)}`);
          if (!validRecord(detail) || detail.id !== item.id) throw new Error(`Detalle de objeto inválido: ${item.id}`);
          collections.items[index] = deduplicate([item, { ...item, ...detail }]).records[0];
        }
      }
    }));
    const snapshot = { source: this.source, synced_at: new Date().toISOString(), collections, aliases };
    await save(this.paths.cachePath, snapshot);
    this.remote = collections; this.aliases = aliases; this.syncedAt = snapshot.synced_at;
    return { synced_at: this.syncedAt, counts: Object.fromEntries(resources.map((key) => [key, this.records(key).length])) };
  }
  create(category, body) {
    const operation = this.queue.then(async () => {
      const record = { ...body, name: body.name.trim(), id: randomUUID() };
      const local = { ...this.local, [category]: [...this.local[category], record] };
      await save(this.paths.localPath, local);
      this.local = local;
      return record;
    });
    this.queue = operation.catch(() => {});
    return operation;
  }
}

