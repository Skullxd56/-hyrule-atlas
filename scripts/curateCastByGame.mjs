import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../backend/src/data/', import.meta.url);
const catalogPath = fileURLToPath(new URL('zelda.json', root));
const cachePath = fileURLToPath(new URL('fanapisCache.json', root));
const localPath = fileURLToPath(new URL('localRecords.json', root));
const categories = ['games', 'characters', 'items', 'monsters', 'bosses', 'dungeons', 'places', 'staff'];
const cleanGame = (value) => String(value ?? '').trim().replace(/^the legend of zelda:\s*/i, '');
const normalize = (value) => String(value ?? '').trim().toLocaleLowerCase('en');
const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
const saveJson = (path, value) => writeFile(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');

const featuredGames = [
  'Ocarina of Time', "Majora's Mask", 'The Wind Waker', 'Twilight Princess',
  'Skyward Sword', 'Breath of the Wild', 'Tears of the Kingdom',
];
const castOrder = {
  'ocarina of time': ['Link', 'Princess Zelda', 'Ganondorf', 'Sheik', 'Navi', 'Impa', 'Saria', 'Darunia', 'Ruto', 'Nabooru'],
  "majora's mask": ['Skull Kid', 'Majora', 'Tatl', 'Happy Mask Salesman'],
  'the wind waker': ['Tetra', 'King of Red Lions', 'Medli', 'Makar'],
  'twilight princess': ['Midna', 'Zant', 'Ilia'],
  'skyward sword': ['Fi', 'Ghirahim', 'Demise', 'Groose'],
  'breath of the wild': ['Mipha', 'Revali', 'Daruk', 'Urbosa', 'King Rhoam', 'Master Kohga'],
  'tears of the kingdom': ['Rauru', 'Sonia', 'Sidon', 'Riju', 'Yunobo', 'Tulin', 'Purah'],
};
const castAliases = new Map([['princess ruto', 'ruto']]);

const data = await readJson(catalogPath);
for (const category of categories) {
  if (!Array.isArray(data[category])) throw new Error(`Falta la colección ${category} en zelda.json`);
}

const gameIds = new Map(data.games.map((game) => [normalize(cleanGame(game.name)), game.id]));
const featuredRank = new Map(featuredGames.map((game, index) => [normalize(game), index]));
const remainingGames = data.games.map((game, index) => ({
  name: cleanGame(game.name),
  date: Date.parse(String(game.released_date ?? '').trim()),
  index,
})).filter(({ name }) => !featuredRank.has(normalize(name)))
  .sort((a, b) => (Number.isNaN(a.date) ? Number.MAX_SAFE_INTEGER : a.date) - (Number.isNaN(b.date) ? Number.MAX_SAFE_INTEGER : b.date) || a.index - b.index)
  .map(({ name }) => name);
const gameOrder = [...featuredGames, ...remainingGames];
const gameRank = new Map(gameOrder.map((game, index) => [normalize(game), index]));

const locate = (category, name) => data[category].find((record) => normalize(record.name) === normalize(name));
const setPrimaryGame = (record, gameName) => {
  record.primary_game = gameName;
  const names = Array.isArray(record.game_names) ? record.game_names.map(cleanGame) : [];
  if (!names.some((name) => normalize(name) === normalize(gameName))) names.push(gameName);
  record.game_names = names;
};

const ocarinaName = 'Ocarina of Time';
const link = locate('characters', 'Link');
const zelda = locate('characters', 'Princess Zelda');
if (!link || !zelda) throw new Error('No se encontraron Link y Princess Zelda en characters');
setPrimaryGame(link, ocarinaName);
setPrimaryGame(zelda, ocarinaName);
// Renders de Ocarina of Time (Nintendo Switch 2), coherentes entre sí y de cuerpo completo.
link.image = 'https://cdn.wikimg.net/en/zeldawiki/images/thumb/8/83/OoTNS2_Adult_Link_Render.png/600px-OoTNS2_Adult_Link_Render.png';
zelda.image = 'https://cdn.wikimg.net/en/zeldawiki/images/thumb/a/a4/OoTNS2_Princess_Zelda_Render.png/600px-OoTNS2_Princess_Zelda_Render.png';

let ganondorf = locate('characters', 'Ganondorf');
if (!ganondorf) {
  const ootId = gameIds.get(normalize(ocarinaName));
  if (!ootId) throw new Error('No se encontró el ID de Ocarina of Time');
  ganondorf = {
    id: 'curated-ganondorf-ocarina-of-time',
    name: 'Ganondorf',
    description: 'Ganondorf, rey de las Gerudo, es el antagonista humano de Ocarina of Time. Su ambición por hacerse con la Trifuerza del Poder lo lleva a conquistar Hyrule y enfrentarse a Link y a la princesa Zelda. En su forma humana combate con magia oscura y, al final, revela su transformación en Ganon.',
    appearances: [`https://zelda.fanapis.com/api/games/${ootId}`],
    game_names: [ocarinaName],
    primary_game: ocarinaName,
    image: 'https://cdn.wikimg.net/en/zeldawiki/images/thumb/5/5e/OoTNS2_Ganondorf_Render.png/600px-OoTNS2_Ganondorf_Render.png',
  };
  data.characters.push(ganondorf);
} else {
  setPrimaryGame(ganondorf, ocarinaName);
  ganondorf.image = 'https://cdn.wikimg.net/en/zeldawiki/images/thumb/5/5e/OoTNS2_Ganondorf_Render.png/600px-OoTNS2_Ganondorf_Render.png';
}

// La API agrupa Ganon como personaje enciclopédico; en este catálogo su entrada representa
// explícitamente la forma bestial y se expone junto a los jefes de The Legend of Zelda.
let ganon = locate('characters', 'Ganon') ?? locate('bosses', 'Ganon');
if (ganon) {
  data.characters = data.characters.filter((record) => normalize(record.name) !== 'ganon');
  data.bosses = data.bosses.filter((record) => normalize(record.name) !== 'ganon');
  setPrimaryGame(ganon, 'The Legend of Zelda');
  ganon.description = `${ganon.description ?? ''}`.trim();
  if (!/forma de jabalí|forma bestial/i.test(ganon.description)) {
    ganon.description += ' En esta ficha, Ganon representa la forma bestial de jabalí de Ganondorf.';
  }
  data.bosses.push(ganon);
}

// Prioriza las apariciones solicitadas cuando la ficha incluye esos juegos.
for (const name of ['Impa']) {
  const record = locate('characters', name);
  if (record && record.game_names?.some((game) => normalize(game) === normalize(ocarinaName))) setPrimaryGame(record, ocarinaName);
}
for (const name of ['Skull Kid', 'Happy Mask Salesman']) {
  const record = locate('characters', name);
  if (record && record.game_names?.some((game) => normalize(game) === normalize("Majora's Mask"))) setPrimaryGame(record, "Majora's Mask");
}

// Conserva también la curación en el caché que sirve las listas REST; así las fichas
// y los filtros del catálogo reciben el mismo orden y la categoría corregida.
let cache = null;
try { cache = await readJson(cachePath); } catch (error) { if (error.code !== 'ENOENT') throw error; }
let local = null;
try { local = await readJson(localPath); } catch (error) {
  if (error.code !== 'ENOENT') throw error;
  local = Object.fromEntries(categories.map((category) => [category, []]));
}
if (!categories.every((category) => Array.isArray(local[category]))) throw new Error('localRecords.json tiene una estructura inesperada');

if (cache?.collections) {
  const cachedGanon = cache.collections.characters?.find((record) => normalize(record.name) === 'ganon');
  if (cachedGanon) {
    cache.collections.characters = cache.collections.characters.filter((record) => normalize(record.name) !== 'ganon');
    cache.collections.bosses ??= [];
    if (!cache.collections.bosses.some((record) => record.id === cachedGanon.id)) cache.collections.bosses.push(cachedGanon);
  }
  if (!cache.collections.characters.some((record) => record.id === ganondorf.id)) {
    local.characters = local.characters.filter((record) => record.id !== ganondorf.id);
    local.characters.push({
      id: ganondorf.id,
      name: ganondorf.name,
      description: ganondorf.description,
      appearances: ganondorf.appearances,
    });
  }
}

const internalRank = (category, record) => {
  if (category !== 'characters') return Number.MAX_SAFE_INTEGER;
  const game = normalize(record.primary_game);
  const list = castOrder[game];
  if (!list) return Number.MAX_SAFE_INTEGER;
  const name = normalize(record.name);
  const resolved = castAliases.get(name) ?? name;
  const index = list.findIndex((candidate) => normalize(candidate) === resolved);
  return index < 0 ? Number.MAX_SAFE_INTEGER : index;
};
const alphabetical = (a, b) => normalize(a.name).localeCompare(normalize(b.name), 'en', { sensitivity: 'base', numeric: true }) || String(a.id).localeCompare(String(b.id));
const sortRecords = (category, records) => [...records].sort((a, b) => {
  const aGame = normalize(cleanGame(a.primary_game));
  const bGame = normalize(cleanGame(b.primary_game));
  const aRank = aGame === 'saga general' ? Number.MAX_SAFE_INTEGER : gameRank.get(aGame) ?? gameOrder.length;
  const bRank = bGame === 'saga general' ? Number.MAX_SAFE_INTEGER : gameRank.get(bGame) ?? gameOrder.length;
  return aRank - bRank || internalRank(category, a) - internalRank(category, b) || alphabetical(a, b);
});

for (const category of categories) {
  data[category] = sortRecords(category, data[category]);
  if (cache?.collections?.[category]) cache.collections[category] = sortRecords(category, cache.collections[category]);
  local[category] = sortRecords(category, local[category]);
}

if (cache?.collections) await saveJson(cachePath, cache);
await saveJson(localPath, local);
await saveJson(catalogPath, data);

console.log(`Elenco curado: characters=${data.characters.length}, bosses=${data.bosses.length}`);
console.log('Primeros personajes:', data.characters.slice(0, 10).map(({ name, primary_game }) => `${name} — ${primary_game}`).join(' | '));
