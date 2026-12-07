import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dataPath = fileURLToPath(new URL('../backend/src/data/zelda.json', import.meta.url));
const categoryPriority = ['games', 'staff', 'characters', 'bosses', 'monsters', 'items', 'dungeons', 'places'];
const priorityRank = new Map(categoryPriority.map((category, index) => [category, index]));
const categories = categoryPriority;
const protagonists = new Set([
  'link', 'princess zelda', 'zelda', 'impa', 'midna', 'fi', 'navi', 'epona', 'tingle', 'beedle',
  'mipha', 'revali', 'daruk', 'urbosa', 'sidon', 'riju', 'yunobo', 'purah', 'tetra', 'sheik',
]);
const characterVillains = new Set(['ganondorf', 'ghirahim', 'zant', 'master kohga']);
const villains = new Set(['ganondorf', 'ganon', 'majora', 'vaati', 'zant', 'ghirahim', 'demise', 'calamity ganon', 'master kohga']);

const data = JSON.parse(await readFile(dataPath, 'utf8'));
const beforeCounts = Object.fromEntries(categories.map((category) => [category, data[category].length]));
const groups = new Map();
for (const category of categories) {
  for (const [index, record] of data[category].entries()) {
    const key = String(record.name ?? '').trim().toLowerCase();
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ category, record, index });
  }
}

function descriptionTarget(record) {
  const description = String(record.description ?? '').toLowerCase();
  if (/\b(?:is|was)\s+an?\s+item\b/.test(description)) return 'items';
  if (/\b(?:is|was)\s+an?\s+boss\b/.test(description)) return 'bosses';
  if (/\b(?:is|was)\s+an?\s+monster\b|\benemy\b/.test(description)) return 'monsters';
  if (/\b(?:is|was)\s+an?\s+character\b/.test(description)) return 'characters';
  if (/\b(?:is|was)\s+an?\s+dungeon\b/.test(description)) return 'dungeons';
  if (/\b(?:is|was)\s+an?\s+location\b|\b(?:is|was)\s+a\s+place\b/.test(description)) return 'places';
  return null;
}
function bestByDescription(records) {
  return [...records].sort((a, b) => String(b.record.description ?? '').trim().length - String(a.record.description ?? '').trim().length
    || (priorityRank.get(a.category) ?? Number.MAX_SAFE_INTEGER) - (priorityRank.get(b.category) ?? Number.MAX_SAFE_INTEGER)
    || a.index - b.index)[0];
}

const cleaned = Object.fromEntries(categories.map((category) => [category, []]));
let crossCategoryKeys = 0;
let crossCategoryRowsRemoved = 0;
let sameCategoryRowsRemoved = 0;
for (const [key, records] of groups) {
  const sourceCategories = new Set(records.map(({ category }) => category));
  const isCrossCategoryDuplicate = sourceCategories.size > 1;
  if (isCrossCategoryDuplicate) {
    crossCategoryKeys++;
    crossCategoryRowsRemoved += records.length - 1;
  } else if (records.length > 1) {
    sameCategoryRowsRemoved += records.length - 1;
  }

  let targetCategory;
  if (protagonists.has(key)) targetCategory = 'characters';
  else if (isCrossCategoryDuplicate) {
    if (characterVillains.has(key) && sourceCategories.has('characters')) targetCategory = 'characters';
    else {
      const best = bestByDescription(records);
      targetCategory = descriptionTarget(best.record) ?? (villains.has(key) && sourceCategories.has('bosses') && sourceCategories.has('characters')
        ? 'characters'
        : [...sourceCategories].sort((a, b) => priorityRank.get(a) - priorityRank.get(b))[0]);
    }
  } else targetCategory = records[0].category;

  const sameTarget = records.filter(({ category }) => category === targetCategory);
  const winner = bestByDescription(sameTarget.length ? sameTarget : records);
  cleaned[targetCategory].push(winner.record);
}

for (const category of categories) data[category] = cleaned[category];
await writeFile(dataPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');

// Rebuild relevance order first, then group by primary_game so priority is kept
// within each game group.
execFileSync(process.execPath, ['scripts/sortByRelevance.mjs'], { cwd: root, stdio: 'inherit' });
execFileSync(process.execPath, ['scripts/groupByGame.mjs'], { cwd: root, stdio: 'inherit' });

const finalData = JSON.parse(await readFile(dataPath, 'utf8'));
const finalCounts = Object.fromEntries(categories.map((category) => [category, finalData[category].length]));
console.log(`Claves duplicadas entre secciones eliminadas: ${crossCategoryKeys}`);
console.log(`Registros extra eliminados por duplicados entre secciones: ${crossCategoryRowsRemoved}`);
console.log(`Duplicados internos eliminados: ${sameCategoryRowsRemoved}`);
console.log('Conteo final limpio:', JSON.stringify(finalCounts));
