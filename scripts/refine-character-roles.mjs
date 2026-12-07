import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dataPath = resolve(root, 'backend/src/data/zelda.json');
const cachePath = resolve(root, 'backend/src/data/fanapisCache.json');
const data = JSON.parse(await readFile(dataPath, 'utf8'));
const cache = JSON.parse(await readFile(cachePath, 'utf8'));
const normal = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('en');
const normalizeGame = (value) => typeof value === 'string' ? value.match(/\/games\/([^/?#]+)/i)?.[1] || value : '';
const gamesById = new Map((data.games || []).map((game) => [game.id, game.name.replace(/^The Legend of Zelda:\s*/i, '')]));
const enemyNames = new Set([...(data.monsters || []), ...(data.bosses || [])].flatMap((record) => [record.original_name, record.name].filter(Boolean).map(normal)));
const protagonistNames = /^(?:(?:young|toon|wolf|bunny|deku|goron|zora|fierce deity|adult|child|frog|dark)\s+)?link$/i;
const faunaNames = new Set([
  'cow','dog','cucco','chicken','horse','pig','cat','owl','frog','fish','goat','fox','squirrel','deer','sheep','bee','butterfly','bird','rabbit','crab','turtle','seal','monkey','eagle','parrot','rooster','duck','donkey','seahorse','animal companion','foolish monkey','frog choir','fabulous five froggish tenors','giant turtle','flying rooster','flying cucco','cucco chick','storytelling bird','wind fish','cheval','cloud','puini','storm','mama turtle','magic bee'
]);
const customDescriptions = new Map([
  ['deku tree sprout', 'Renuevo del Gran Árbol Deku, surge en el Bosque Kokiri tras la liberación del Templo del Bosque en Ocarina of Time. Su nacimiento marca la continuidad del guardián del bosque y revela a Link una verdad sobre su origen.'],
  ['deku sprout', 'Renuevo del Gran Árbol Deku, surge en el Bosque Kokiri tras la liberación del Templo del Bosque en Ocarina of Time. Su nacimiento marca la continuidad del guardián del bosque y revela a Link una verdad sobre su origen.'],
  ['deku butler', "Leal consejero de la realeza Deku en el Palacio Deku de Majora's Mask. Tras la pérdida de su hijo, guía a Link por el sendero que conduce al santuario del bosque y lo ayuda a comprender el destino del joven mono."],
  ['deku king', "Monarca de los matorrales Deku en el Palacio Deku, en el Pantano del Sur durante los sucesos de Majora's Mask. Su autoridad y su preocupación por la princesa Deku impulsan una parte importante de la historia de Woodfall."],
  ['princess ruto', 'Heredera del Dominio Zora en Ocarina of Time, Ruto pasa de ser una niña decidida a convertirse en la Sabia del Agua. Su vínculo con Link y su deber con los Zora la llevan a enfrentarse a la amenaza que afecta a Jabu-Jabu y al reino.'],
  ['ruto', 'Heredera del Dominio Zora en Ocarina of Time, Ruto pasa de ser una niña decidida a convertirse en la Sabia del Agua. Su vínculo con Link y su deber con los Zora la llevan a enfrentarse a la amenaza que afecta a Jabu-Jabu y al reino.'],
]);
const roleRules = [
  [/\b(king|queen|monarch|ruler|chief|mayor|prince|princess)\b/i, 'figura de liderazgo'],
  [/\b(butler|maid|attendant|advisor|adviser|steward|counselor|counsellor)\b/i, 'consejero de la comunidad'],
  [/\b(guard|knight|soldier|captain|warrior|patrol)\b/i, 'defensor de la región'],
  [/\b(merchant|seller|shop|owner|trader|vendor|dealer)\b/i, 'comerciante de la zona'],
  [/\b(sage|elder|wise|priest|monk)\b/i, 'guía espiritual'],
  [/\b(teacher|professor|instructor|coach|trainer)\b/i, 'instructor de la comunidad'],
  [/\b(musician|singer|tenor|choir|band|dancer|performer)\b/i, 'artista local'],
  [/\b(farmer|ranch|fisher|fisherman|fishing|carpenter|blacksmith|worker|builder)\b/i, 'trabajador de la región'],
  [/\b(child|boy|girl|son|daughter|mother|father|grandmother|granny|sister|brother|family)\b/i, 'habitante de la región'],
];
const leadPhrases = ['En la historia de', 'Durante los sucesos de', 'Vinculado a', 'Dentro del mundo de'];
const described = /(?:es un personaje[^.]*presente en|es un personaje[^.]*que aparece en distintas aventuras|es un personaje del universo de The Legend of Zelda|Su ficha reúne las apariciones y los datos de identidad disponibles)/iu;
const categoryCounts = { PROTAGONISTA: 0, ENEMIGO: 0, FAUNA: 0, 'HABITANTE / NPC': 0 };
let rewritten = 0;
for (const record of data.characters) {
  const original = normal(record.original_name || record.name);
  const display = normal(record.name);
  const text = `${record.original_name || ''} ${record.name || ''} ${record.description || ''}`;
  const protagonist = protagonistNames.test(original) || protagonistNames.test(display);
  const fauna = !protagonist && (record.entity_type === 'fauna' || faunaNames.has(original) || faunaNames.has(display));
  const enemy = !protagonist && !fauna && (record.entity_type === 'enemy' || (enemyNames.has(original) && /enemy|monster|hostile|boss|attack|jefe|enemigo|monstruo|hostil|ataca/i.test(text)));
  record.entity_type = protagonist ? 'protagonist' : enemy ? 'enemy' : fauna ? 'fauna' : 'npc';
  categoryCounts[protagonist ? 'PROTAGONISTA' : enemy ? 'ENEMIGO' : fauna ? 'FAUNA' : 'HABITANTE / NPC']++;

  if (original === 'princess ruto' && record.name === 'Princesa ruto') record.name = 'Princesa Ruto';
  if (original === 'deku butler' && record.name === 'Mayordomo deku') record.name = 'Mayordomo Deku';
  if (original === 'princess zelda' && record.name === 'Princesa zelda') record.name = 'Princesa Zelda';
  const curated = customDescriptions.get(original);
  if (curated) { record.description = curated; rewritten++; continue; }

  const old = String(record.description || '').trim();
  if (!described.test(old)) continue;
  const title = record.original_name || record.name;
  const titles = [...new Set([...(record.game_names || []), ...(record.appearances || [])].map(normalizeGame).map((value) => {
    const id = value.match(/^[a-f\d]{24}$/i)?.[0];
    return id ? gamesById.get(id) || '' : value && !value.startsWith('http') ? value : '';
  }).filter(Boolean))];
  const game = titles[0] || record.primary_game || '';
  const role = roleRules.find(([pattern]) => pattern.test(title))?.[1] || (record.race && /deku/i.test(record.race) ? 'miembro de la comunidad Deku' : record.race && /hylian/i.test(record.race) ? 'habitante hyliano' : record.race ? `miembro del pueblo ${record.race}` : 'habitante de Hyrule');
  const index = [...String(record.id || title)].reduce((n, ch) => n + ch.charCodeAt(0), 0) % leadPhrases.length;
  const location = game ? ` ${leadPhrases[index]} ${game}, ${title} cumple el papel de ${role}.` : `${title} cumple el papel de ${role} en el mundo de Hyrule.`;
  const more = titles.length > 1 ? ` También está vinculado a ${titles.slice(1, 4).join(', ')}${titles.length > 4 ? ' y otras entregas' : ''}.` : '';
  record.description = `${location}${more}`;
  rewritten++;
}
const localById = new Map(data.characters.map((record) => [record.id, record]));
for (const record of cache.collections.characters || []) {
  const local = localById.get(record.id);
  if (local) { record.name = local.name; record.description = local.description; record.entity_type = local.entity_type; }
}
await writeFile(dataPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
await writeFile(cachePath, `${JSON.stringify(cache, null, 2)}\n`, 'utf8');
console.log('Etiquetas aplicadas:', JSON.stringify(categoryCounts));
console.log('Descripciones de characters reescritas:', rewritten);
console.log('Nombres revisados:', data.characters.filter((r) => ['Princesa Ruto', 'Mayordomo Deku'].includes(r.name)).map((r) => r.name).join(', '));
