# Api-Zelda · Hyrule Compendium

Compendio web de *The Legend of Zelda* con una API REST local y un catálogo responsivo. Explora juegos, personajes, objetos, monstruos, jefes, mazmorras, lugares y equipo creativo; consulta cronologías y estadísticas calculadas desde el dataset del proyecto.

## Características

- Web en Astro con renderizado del lado del servidor y páginas dinámicas por categoría e ID.
- Tailwind CSS v4.3 integrado con Vite y una paleta oscura con detalles dorados.
- API en Node.js y Express con caché local y ocho colecciones.
- Búsqueda, filtros por categoría y juego, fichas enciclopédicas y formulario de registros locales.
- Hero interactivo con los tres fragmentos de la Trifuerza y un emblema Sheikah simétrico.
- Página cronológica de juegos, panel estadístico y documentación técnica del proyecto.
- Imágenes con `object-contain`, emblema alternativo y soporte para registros sin artwork.

## Stack

| Área | Tecnología |
| --- | --- |
| Interfaz | Astro SSR, Tailwind CSS v4.3, Vite |
| API | Node.js, Express, CORS |
| Datos | JSON local sincronizado con Fan APIs y Zelda Wiki |
| Procesos | npm, concurrently |

## Páginas y navegación

- `/` — catálogo con búsqueda y filtros.
- `/:category/:id` — ficha dinámica de juegos, personajes, objetos y otros recursos.
- `/cronologia` — juegos ordenados por fecha de lanzamiento.
- `/estadisticas` — conteos, cobertura de imágenes y juegos con más apariciones.
- `/acerca` — arquitectura y ficha técnica.
- `/nuevo` — formulario para agregar registros locales.

La barra superior enlaza las páginas principales y marca en dorado la ruta activa. El diseño se adapta desde móviles de 360 px hasta pantallas grandes.

## Estructura del proyecto

```text
Api-Zelda/
├── backend/
│   └── src/
│       ├── data/              # Caché, datos e imágenes en JSON
│       ├── app.js             # Rutas REST
│       └── index.js           # Inicio del servidor
├── frontend/
│   └── src/
│       ├── components/        # Navbar, tarjetas y emblemas
│       ├── layouts/           # Layout global
│       ├── lib/               # API, tipos y acceso a datos
│       ├── pages/              # Catálogo, páginas y rutas dinámicas
│       └── styles/             # Tailwind y reglas responsivas
├── scripts/                    # Sincronización, imágenes y mantenimiento
├── package.json                # Comandos para ambos servidores
└── README.md
```

El dataset canónico es `backend/src/data/zelda.json`; la API guarda su caché de recursos en `backend/src/data/fanapisCache.json`. Las páginas de cronología y estadísticas leen el JSON canónico en el servidor sin incluir la colección completa en el bundle del navegador.

## Requisitos e instalación

Se recomienda Node.js 22.23.4 o posterior y npm.

Desde la carpeta raíz `Api-Zelda`:

```powershell
npm install
npm run install:all
```

`npm install` instala el coordinador `concurrently` en la raíz; `npm run install:all` instala las dependencias del backend y del frontend.

## Desarrollo y compilación

```powershell
npm run dev
```

El comando inicia la API en [http://localhost:3001](http://localhost:3001) y Astro en [http://localhost:4321](http://localhost:4321). Usa `Ctrl+C` para detener ambos procesos. Si necesitas otro puerto para la API, define `PORT` y `PUBLIC_API_URL` con los valores correspondientes.

Para compilar la web para producción:

```powershell
npm run build
```

El resultado SSR se escribe en `frontend/dist/`. Para previsualizar una compilación, ejecuta `npm start` desde la raíz.

## API REST

La API local está en `http://localhost:3001/api`. `GET /api` enumera las colecciones y rutas. Cada recurso ofrece listado, detalle por ID y creación local:

```text
GET  /api/games                 GET  /api/games/:game_id
GET  /api/characters            GET  /api/characters/:character_id
GET  /api/items                 GET  /api/items/:item_id
GET  /api/monsters              GET  /api/monsters/:monster_id
GET  /api/bosses                GET  /api/bosses/:boss_id
GET  /api/dungeons              GET  /api/dungeons/:dungeon_id
GET  /api/places                GET  /api/places/:place_id
GET  /api/staff                 GET  /api/staff/:staff_id
POST /api/:category
```

Los listados admiten `?search=` y `?limit=`. Las respuestas de colección usan `{ "success": true, "count": N, "data": [...] }`; detalle y creación usan `{ "success": true, "data": {...} }`. Los registros creados por el formulario se guardan localmente y no se envían a Fan APIs.

## Datos, sincronización e imágenes

Al primer inicio, el backend sincroniza las ocho colecciones de `https://zelda.fanapis.com/api` y guarda una copia local para que las consultas posteriores no dependan de que el servicio externo esté disponible. Puedes solicitar otra sincronización en `GET /api/sync` o ejecutar:

```powershell
npm --prefix backend run sync
```

Para descargar todas las páginas de datos y actualizar el catálogo de imágenes:

```powershell
node scripts/syncAllData.mjs
```

Para recuperar imágenes ausentes desde Zelda Wiki y Fandom:

```powershell
node scripts/fillMissingImages.mjs
```

La búsqueda conserva URLs HTTPS en `zelda.json` y deja sin imagen los registros para los que las wikis no ofrecen un thumbnail. La interfaz oculta imágenes rotas y muestra el emblema del compendio como respaldo.

## Tailwind y tema visual

Tailwind CSS v4.3 se integra mediante `@tailwindcss/vite`. `frontend/src/styles/global.css` importa Tailwind con `@import "tailwindcss";` y define los tokens del tema Hyrule en `@theme`: fondo `#0B131E`, verde bosque `#132226` y dorado `#D4AF37`.

## Verificación

```powershell
npm --prefix backend test
npm --prefix frontend run check
npm run build
node scripts/verify-routes.mjs
```

La API y el dataset son parte del proyecto educativo; *The Legend of Zelda*, sus personajes y sus imágenes pertenecen a sus respectivos titulares. Las imágenes se muestran desde las fuentes enlazadas.
