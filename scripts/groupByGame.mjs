import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dataPath = fileURLToPath(new URL('../backend/src/data/zelda.json', import.meta.url));
const data = JSON.parse(await readFile(dataPath, 'utf8'));
const gameIdToName = new Map();
const gameIdToIndex = new Map();
const gameNameToName = new Map();
const gameNameToIndex = new Map();

function cleanGameName(name) {
  return String(name ?? '').trim().replace(/^the legend of zelda:\s*/i, '');
}
function getGameId(reference) {
  if (typeof reference !== 'string') return null;
  const value = reference.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    const match = url.pathname.match(/\/api\/games\/([^/]+)\/?$/i);
    if (match && url.hostname.toLowerCase() === 'zelda.fanapis.com') return match[1];
  } catch { /* Puede ser un ID directo, no una URL. */ }
  const pathMatch = value.match(/(?:^|\/)games\/([^/?#]+)/i);
  return pathMatch?.[1] ?? value;
}

for (const [index, game] of data.games.entries()) {
  if (typeof game.id !== 'string' || typeof game.name !== 'string') continue;
  gameIdToName.set(game.id, cleanGameName(game.name));
  gameIdToIndex.set(game.id, index);
  gameNameToName.set(game.name.trim().toLowerCase(), cleanGameName(game.name));
  gameNameToName.set(cleanGameName(game.name).toLowerCase(), cleanGameName(game.name));
  gameNameToIndex.set(cleanGameName(game.name).toLowerCase(), index);
  game.game_names = [cleanGameName(game.name)];
  game.primary_game = cleanGameName(game.name);
}

const categories = ['characters', 'items', 'monsters', 'bosses', 'dungeons', 'places', 'staff'];
for (const category of categories) {
  data[category] = data[category].map((record, index) => {
    const references = [record.appearances, record.games, record.worked_on]
      .flatMap((value) => Array.isArray(value) ? value : typeof value === 'string' ? [value] : []);
    const gameNames = [];
    let primaryGame = null;
    for (const reference of references) {
      const gameId = getGameId(reference);
      const resolved = gameIdToName.get(gameId) ?? gameNameToName.get(String(reference).trim().toLowerCase());
      if (!resolved || gameNames.includes(resolved)) continue;
      gameNames.push(resolved);
      if (!primaryGame) primaryGame = resolved;
    }
    return { ...record, game_names: gameNames, primary_game: primaryGame ?? 'Saga General', __sourceIndex: index };
  }).sort((a, b) => {
    const aOrder = gameNameToIndex.get(a.primary_game.toLowerCase()) ?? Number.MAX_SAFE_INTEGER;
    const bOrder = gameNameToIndex.get(b.primary_game.toLowerCase()) ?? Number.MAX_SAFE_INTEGER;
    return aOrder - bOrder || a.__sourceIndex - b.__sourceIndex;
  }).map(({ __sourceIndex, ...record }) => record);
}

await writeFile(dataPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
console.log(`Agrupadas por juego: ${categories.map((category) => `${category}: ${data[category].length}`).join(', ')}`);
