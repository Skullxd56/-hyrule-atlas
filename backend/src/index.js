import { createApp } from './app.js';
import { FanApiStore } from './store.js';
import { watchFile } from 'node:fs';

const store = new FanApiStore();
await store.load();
watchFile(store.paths.cachePath, { persistent: false, interval: 1000 }, () => {
  store.load().catch((error) => console.warn('No se pudo recargar el caché completo:', error.message));
});
watchFile(store.paths.imagePath, { persistent: false, interval: 1000 }, () => {
  store.loadImages().catch((error) => console.warn('No se pudo actualizar el catálogo de imágenes:', error.message));
});
if (!store.syncedAt) {
  try { console.log('Descargando Fan APIs por primera vez…'); await store.sync(); }
  catch (error) { console.warn('Sin caché inicial:', error.message); }
}
const port = Number(process.env.PORT) || 3001;
const server = createApp(store).listen(port, () => {
  console.log(`API local: http://localhost:${port}/api`);
  console.log(`Caché: ${store.syncedAt || 'pendiente; usa /api/sync'}`);
});
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`El puerto ${port} ya está en uso. Libéralo o inicia la API con PORT=3002 npm run dev.`);
  } else {
    console.error(`No se pudo iniciar la API: ${error.message}`);
  }
  process.exitCode = 1;
});
// El caché permite responder inmediatamente; las siguientes actualizaciones son
// explícitas mediante GET /api/sync, evitando descargas en cada reinicio del watcher.
