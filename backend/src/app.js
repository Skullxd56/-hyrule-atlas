import express from 'express';
import cors from 'cors';
import { resources, idParams } from './resources.js';

const normalize = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const fail = (res, status, error) => res.status(status).json({ success: false, error });
export function createApp(store) {
  const app = express();
  app.use(cors()); app.use(express.json({ limit: '100kb' }));
  app.get('/api', (req, res) => {
    const base = `${req.protocol}://${req.get('host')}/api`;
    res.json({ success: true, data: { synced_at: store.syncedAt, sync: `${base}/sync`, resources: resources.map((category) => ({ category, count: store.catalogRecords(category).length, list: `${base}/${category}`, detail: `${base}/${category}/:${idParams[category]}`, create: { method: 'POST', url: `${base}/${category}` } })) } });
  });
  app.get('/api/sync', async (req, res) => {
    try { res.json({ success: true, data: await store.sync() }); }
    catch (error) { console.error('Sincronización:', error.message); fail(res, 502, 'No se pudo sincronizar Fan APIs. Se conserva el último caché local.'); }
  });
  for (const category of resources) {
    app.get(`/api/${category}`, (req, res) => {
      const { search, name, limit, page } = req.query;
      if ([search, name, limit, page].some((value) => value !== undefined && typeof value !== 'string')) return fail(res, 400, 'Los parámetros deben ser valores únicos de texto.');
      if (limit !== undefined && !/^[1-9]\d*$/.test(limit)) return fail(res, 400, 'limit debe ser un entero positivo.');
      if (page !== undefined && !/^\d+$/.test(page)) return fail(res, 400, 'page debe ser un entero no negativo.');
      const size = limit === undefined ? Number.MAX_SAFE_INTEGER : Number(limit);
      const offset = Number(page || 0) * size;
      if (!Number.isSafeInteger(size) || !Number.isSafeInteger(offset)) return fail(res, 400, 'Paginación fuera de rango.');
      if (!store.syncedAt && !store.records(category).length) return fail(res, 503, 'No hay un caché disponible. Ejecuta GET /api/sync cuando Fan APIs esté accesible.');
      const term = normalize((search ?? name ?? '').trim());
      const data = store.catalogRecords(category).filter((record) => normalize(record.name).includes(term)).slice(offset, offset + size);
      res.json({ success: true, count: data.length, data });
    });
    app.get(`/api/${category}/:${idParams[category]}`, (req, res) => {
      if (!store.syncedAt && !store.records(category).length) return fail(res, 503, 'No hay un caché disponible.');
      const record = store.findRecord(category, req.params[idParams[category]]);
      return record ? res.json({ success: true, data: record }) : fail(res, 404, 'Registro no encontrado.');
    });
    app.post(`/api/${category}`, async (req, res) => {
      const body = req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.name !== 'string' || !body.name.trim() || body.name.length > 500) return fail(res, 400, 'name es obligatorio y admite hasta 500 caracteres.');
      if (body.description !== undefined && typeof body.description !== 'string') return fail(res, 400, 'description debe ser texto.');
      if (body.image !== undefined && (typeof body.image !== 'string' || !URL.canParse(body.image) || new URL(body.image).protocol !== 'https:')) return fail(res, 400, 'image debe ser una URL HTTPS.');
      // Conservar el esquema abierto de Fan APIs, también objetos y listas.
      const record = await store.create(category, body);
      res.status(201).location(`/api/${category}/${record.id}`).json({ success: true, data: record });
    });
  }
  app.use((req, res) => fail(res, 404, 'Ruta no encontrada. Consulta GET /api.'));
  app.use((error, req, res, next) => {
    console.error(error.message);
    fail(res, error.type === 'entity.parse.failed' ? 400 : error.type === 'entity.too.large' ? 413 : 500, error.type === 'entity.parse.failed' ? 'El cuerpo debe ser JSON válido.' : 'No se pudo procesar la solicitud.');
  });
  return app;
}
