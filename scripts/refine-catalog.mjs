import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dataPath = resolve(root, 'backend/src/data/zelda.json');
const cachePath = resolve(root, 'backend/src/data/fanapisCache.json');
const categoryKeys = ['games', 'characters', 'items', 'monsters', 'bosses', 'dungeons', 'places', 'staff'];
const data = JSON.parse(await readFile(dataPath, 'utf8'));
const cache = JSON.parse(await readFile(cachePath, 'utf8'));
const gameTitles = [
  [/La leyenda de Zelda:\s*Ocarina del tiempo/gi, 'Ocarina of Time'],
  [/La leyenda de Zelda:\s*La m[aá]scara de Majora/gi, "Majora's Mask"],
  [/La leyenda de Zelda:\s*Un v[ií]nculo con el pasado/gi, 'A Link to the Past'],
  [/La leyenda de Zelda:\s*El despertar de Link/gi, "Link's Awakening"],
  [/La leyenda de Zelda:\s*El Wind Waker/gi, 'The Wind Waker'],
  [/La leyenda de Zelda:\s*Princesa del Crep[uú]sculo/gi, 'Twilight Princess'],
  [/La leyenda de Zelda:\s*La gorra Minish/gi, 'The Minish Cap'],
  [/La leyenda de Zelda:\s*Or[aá]culo de las estaciones/gi, 'Oracle of Seasons'],
  [/La leyenda de Zelda:\s*Or[aá]culo de las edades/gi, 'Oracle of Ages'],
  [/La leyenda de Zelda:\s*Un v[ií]nculo entre mundos/gi, 'A Link Between Worlds'],
  [/La leyenda de Zelda:\s*Pistas espirituales/gi, 'Spirit Tracks'],
  [/La leyenda de Zelda:\s*Reloj de arena fantasma/gi, 'Phantom Hourglass'],
  [/La leyenda de Zelda:\s*Espada hacia el cielo/gi, 'Skyward Sword'],
  [/La leyenda de Zelda:\s*Aliento de lo salvaje/gi, 'Breath of the Wild'],
  [/La leyenda de Zelda:\s*L[aá]grimas del Reino/gi, 'Tears of the Kingdom'],
  [/La aventura de Link/gi, 'Zelda II: The Adventure of Link'],
  [/la serie The Legend of Zelda/gi, 'la saga The Legend of Zelda'],
];
const editorialFixes = [
  [/\bson una especie que aparece en distintas aventuras de The Legend of Zelda\b/gi, 'habitan en distintas regiones de Hyrule y aparecen en varias aventuras de la saga'],
  [/\bson una especie recurrente en la serie The Legend of Zelda\b/gi, 'pueblan Hyrule y aparecen en varias aventuras de la saga'],
  [/\bson criaturas vegetales de aspecto similar a una planta, conocida por\b/gi, 'son criaturas vegetales que atacan a los viajeros desde el suelo'],
  [/\bes un car[aá]cter en\b/gi, 'es un personaje que aparece en'],
  [/\bson caracteres en\b/gi, 'son personajes que aparecen en'],
  [/\bel Great Fairy\b/gi, 'la Gran Hada'],
  [/\bes un Sword\b/gi, 'es una espada'], [/\bes un Shield\b/gi, 'es un escudo'], [/\bes un Bow\b/gi, 'es un arco'],
  [/\bFire Las flechas\b/gi, 'Las flechas de fuego'], [/\bIce Las flechas\b/gi, 'Las flechas de hielo'], [/\bLight Las flechas\b/gi, 'Las flechas de luz'],
  [/\bFire Los ojos\b/gi, 'Los ojos de fuego'], [/\bGohma Los huevos\b/gi, 'Los huevos de Gohma'], [/\bPeahat Las larvas\b/gi, 'Las larvas de Peahat'],
  [/\bGaro Los maestros\b/gi, 'Los maestros Garo'], [/\bSage Los medallones\b/gi, 'Los medallones de los Sabios'],
  [/\bLos niños acosadores\b/gi, 'Los Stalchild'], [/\bLos guays\b/gi, 'Los Guay'], [/\bEl Evil Eagle\b/gi, 'Evil Eagle'],
  [/\bEl Bullet Bag\b/gi, 'La bolsa de semillas'], [/\bDeku Seed Bullet Bag\b/gi, 'bolsa de semillas Deku'],
  [/\bDeku Sticks\b/gi, 'palos Deku'], [/\bMoblin Clubs\b/gi, 'garrotes Moblin'], [/\bGreat Moblins\b/gi, 'Great Moblins'],
  [/\bThe Skull Mask\b/gi, 'la máscara de calavera'], [/\bThe Spooky Mask\b/gi, 'la máscara espeluznante'],
  [/\bThe Great Tree\b/gi, 'el Gran Árbol'], [/\bGhost Ship\b/gi, 'Barco Fantasma'], [/\bDungeon\b/g, 'mazmorra'],
  [/\bDungeons\b/g, 'mazmorras'], [/\bMini-Jefe\b/gi, 'minijefe'], [/\bminion\b/gi, 'sirviente'],
  [/\bWindfall Isla\b/gi, 'Isla Taura'], [/\bSpirit Tren\b/gi, 'tren espiritual'], [/\bTower of Spirits\b/gi, 'Torre de los Dioses'],
  [/\bZelda I\b/gi, 'The Legend of Zelda'], [/\bHylian Captain\b/gi, 'Capitán hyliano'],
  [/\bde Hyrule de Milk\b/gi, 'de leche en Hyrule'], [/\bLos pescadores son personajes que aparecen en distintas aventuras de The Legend of Zelda\b/gi, 'El pescador ofrece actividades y relatos ligados a las zonas acuáticas de sus respectivas aventuras.'],
];
const namedDescription = {
  'Great Fairy of Courage': 'La Gran Hada del Valor protege a quienes recorren Hyrule y recompensa las pruebas superadas. Su fuente es un refugio mágico donde Link puede recibir ayuda para continuar su viaje.',
  'Great Fairy of Magic': 'La Gran Hada de la Magia custodia una fuente encantada y brinda apoyo a los viajeros que la encuentran. Su presencia está ligada a los dones mágicos que facilitan la exploración de Hyrule.',
  'Great Fairy of Power': 'La Gran Hada del Poder habita una fuente mágica y ayuda a Link durante su aventura. Su intervención representa la protección de las grandes hadas sobre quienes se enfrentan a los peligros de Hyrule.',
  'Great Fairy of Wisdom': 'La Gran Hada de la Sabiduría protege una fuente encantada y ofrece orientación a los viajeros. Su ayuda refuerza el vínculo entre la magia de Hyrule y las pruebas que afronta Link.',
  'Graveyard Boy': 'El Niño del Cementerio vive junto al camposanto de Kakariko y participa en los sucesos de Ocarina of Time. Su rutina y sus reacciones aportan un retrato cotidiano de la aldea antes y después del salto temporal.',
  'Granny': 'La Abuela es una habitante de Outset Island y una figura familiar importante para Aryll y Link en The Wind Waker. Sus cuidados y consejos conectan la aventura con la vida diaria de la isla.',
  'Hover Boots': 'Las Botas Flotantes permiten a Link desplazarse brevemente por encima del suelo y superar abismos o superficies peligrosas. Su ligereza reduce la tracción, por lo que requieren precisión al caminar.',
  'Kokiri Sword': 'La Espada Kokiri es el arma inicial de Link niño en Ocarina of Time. Aunque es pequeña, permite defenderse y abrirse paso antes de obtener armas más poderosas.',
  'Deku Scrub': 'Los Deku Scrub son criaturas vegetales que se ocultan bajo tierra y atacan lanzando semillas. En varias aventuras pueden comerciar o revelar información cuando Link los obliga a salir de su escondite.',
  'Cow': 'Las vacas son animales domésticos de Hyrule. Su leche es un alimento apreciado y, en algunas aventuras, Link puede obtenerla al interactuar con ellas o con sus cuidadores.',
  'Gerudo Guard': 'Las guardias Gerudo son guerreras que patrullan la Fortaleza Gerudo y protegen sus accesos. Su vigilancia obliga a Link a moverse con cautela cuando intenta infiltrarse en el recinto.',
};
const byOriginal = new Map();
for (const category of categoryKeys) for (const record of data[category]) byOriginal.set(`${category}:${record.id}`, record);
function cleanText(text) {
  let result = String(text ?? '').trim();
  for (const [pattern, replacement] of gameTitles) result = result.replace(pattern, replacement);
  for (const [pattern, replacement] of editorialFixes) result = result.replace(pattern, replacement);
  result = result.replace(/\bThe Legend of Zelda es\b/g, 'The Legend of Zelda es').replace(/\s{2,}/g, ' ').replace(/\s+([,.!?;:])/g, '$1');
  result = result.replace(/^(\p{Ll})/u, (_, first) => first.toLocaleUpperCase('es'));
  return result;
}
const explicitAnimals = new Set(['cow','bird','cucco','rabbit','animal companion','foolish monkey','frog choir','fabulous five froggish tenors','giant turtle','seahorse','eagle','flying rooster','flying cucco','cucco chick','storytelling bird','wind fish','owl','monkey','fish','dog','horse','cat','pig','goat','fox','squirrel','deer','sheep','bee','butterfly','chicken','frog','turtle','crab','seal','duck','donkey','parrot','rooster','cheval','cloud','puini','storm','magic bee','mama turtle']);
const namedPeople = new Set(['link','princess zelda','zelda','ganondorf','ganon','impa','darunia','princess ruto','ruto','nabooru','saria','goron','zora','beedle','midna','fi','navi','epona','tingle','tetra','king of hyrule','king rhoam','mipha','revali','urbosa','daruk','sidon','riju','yunobo','tulin','purah','robbie','master kohga','biggoron','gran hada','great fairy','owl']);
const hostileSignals = /\b(enemy|enemies|monster|monsters|boss|miniboss|hostile|attacks?|antagonist|villain|jefe|enemigo|monstruo|minijefe|villano|antagonista|hostil)\b/i;
const otherCategoryNames = new Set([...data.monsters, ...data.bosses].flatMap((r) => [r.original_name, r.name].filter(Boolean).map((s) => s.trim().toLocaleLowerCase('en'))));
const counts = { PERSONAJES: 0, FAUNA: 0, ENEMIGOS: 0 };
for (const character of data.characters) {
  const original = String(character.original_name || '').trim().toLocaleLowerCase('en');
  const ownName = String(character.name || '').trim().toLocaleLowerCase('en');
  const combined = `${character.original_name || ''} ${character.name || ''}`;
  const explicitEnemy = otherCategoryNames.has(original) || otherCategoryNames.has(ownName);
  const enemy = explicitEnemy && !namedPeople.has(original) && !namedPeople.has(ownName) && (hostileSignals.test(`${character.description || ''} ${combined}`) || /^(deku scrub|bokoblin|moblin|octorok|keese|stalfos|lizalfos|gibdo|redead|wizzrobe|poe|chuchu|chu chu|skulltula|gohma|dodongo|lyn(el)?|darknut|iron knuckle|hinox|guardian|talus|molduga|like like|redead|wolfos)$/i.test(original));
  const animal = explicitAnimals.has(original) || explicitAnimals.has(ownName) || /^(cow|cucco|chicken|horse|dog|puppy|pig|cat|owl|frog|fish|goat|fox|squirrel|deer|sheep|bee|butterfly|bird|rabbit|crab|turtle|seal|monkey|eagle|parrot|rooster|duck|donkey|seahorse|rem(l)?it)$/i.test(original);
  const type = enemy ? 'enemy' : animal ? 'fauna' : 'character';
  character.entity_type = type;
  counts[enemy ? 'ENEMIGOS' : animal ? 'FAUNA' : 'PERSONAJES']++;
}
const gameById = new Map(data.games.map((g) => [g.id, g.name.replace(/^The Legend of Zelda:\s*/i, '')]));
function appearanceNames(record) {
  const vals = [...(record.game_names || []), ...(record.appearances || [])];
  return [...new Set(vals.map((value) => {
    if (typeof value !== 'string') return '';
    const id = value.match(/\/games\/([^/?#]+)/i)?.[1];
    return id ? gameById.get(id) || '' : value.startsWith('http') ? '' : value.trim();
  }).filter(Boolean))];
}
const hashedLead = ['En los registros de la saga,', 'Dentro del compendio,', 'Entre las figuras vinculadas a Hyrule,', 'En las aventuras de Zelda,'];
function contextualDescription(record, category) {
  const games = appearanceNames(record);
  const firstGame = games[0] || record.primary_game || '';
  const race = record.race ? String(record.race).replace(/^(Hylian)$/i, 'Hyliano') : '';
  const gender = record.gender ? String(record.gender).toLocaleLowerCase('es') : '';
  const index = [...String(record.id || record.name)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % hashedLead.length;
  const lead = hashedLead[index];
  if (category === 'characters') {
    const identification = [race, gender].filter(Boolean).join(', ');
    return `${record.name} ${identification ? `es un personaje ${identification}` : 'es un personaje'}${firstGame ? ` presente en ${firstGame}` : ' de la saga The Legend of Zelda'}${games.length > 1 ? `; también aparece en ${games.slice(1, 4).join(', ')}${games.length > 4 ? ' y otras entregas' : ''}` : ''}.`;
  }
  if (category === 'staff') return `${record.name} forma parte del equipo creativo relacionado con The Legend of Zelda.${games.length ? ` Su trayectoria en la saga incluye ${games.slice(0, 5).join(', ')}${games.length > 5 ? ' y otras entregas' : ''}.` : ' El registro conserva su relación con la serie.'}`;
  if (category === 'games') return `${record.name} es una entrega de la saga The Legend of Zelda${record.console ? ` desarrollada para ${record.console}` : ''}${record.released_date ? ` y publicada en ${String(record.released_date).trim()}` : ''}. ${record.developer ? `Su desarrollo estuvo a cargo de ${record.developer}.` : 'Su ficha reúne los datos de lanzamiento y producción disponibles.'}`;
  const singular = { items: 'un objeto', monsters: 'una criatura enemiga', bosses: 'un jefe', dungeons: 'una mazmorra', places: 'una localización' }[category] || 'un registro';
  const relation = games.length > 1 ? ` y también figura en ${games.slice(1, 4).join(', ')}${games.length > 4 ? ' y otras entregas' : ''}` : '';
  const context = category === 'places' && Array.isArray(record.inhabitants) && record.inhabitants.length ? ` Allí habitan ${record.inhabitants.slice(0, 4).join(', ')}.` : '';
  return `${lead} ${record.name} es ${singular}${firstGame ? ` de ${firstGame}` : ' de la saga The Legend of Zelda'}${relation}.${context}`;
}
const templatePattern = /ficha conserva los datos|ficha re[uú]ne las apariciones|registro permite ubicar|registro permite situar|entrada lo sit[uú]a|son elementos recurrentes en la serie|es un personaje del universo de The Legend of Zelda que aparece|son personajes que aparecen en distintas aventuras de The Legend of Zelda|son objetos que aparecen en varias aventuras en la serie|son ubicaciones que aparecen en distintas aventuras de The Legend of Zelda|el registro describe su funci[oó]n y mantiene sus referencias|es un lugar del mundo de Zelda documentado|forma parte del equipo creativo de The Legend of Zelda\.?$/i;
const fragmentPattern = /^(?:fire|ice|light|shadow|dark|the|los|las|el)\s+(?:las?|los?)\s+(?:flechas|ojos|huevos|maestros|medallones|cavernas)\b/i;
const editorialCounts = Object.fromEntries(categoryKeys.map((c) => [c, { updated: 0, generated: 0 }]));
for (const category of categoryKeys) {
  for (const record of data[category]) {
    if (category === 'characters' && record.original_name && namedDescription[record.original_name]) record.description = namedDescription[record.original_name];
    else {
      const old = String(record.description || '').trim();
      let revised = cleanText(old);
      const boilerplate = templatePattern.test(revised) || fragmentPattern.test(revised) || !revised;
      if (boilerplate) { revised = contextualDescription(record, category); editorialCounts[category].generated++; }
      else if (revised !== old) editorialCounts[category].updated++;
      record.description = revised;
    }
  }
}
// Persist the editorial fields to the offline source as well as to the frontend's data source.
const localById = new Map(categoryKeys.flatMap((category) => data[category].map((record) => [`${category}:${record.id}`, record])));
for (const category of categoryKeys) {
  for (const record of cache.collections[category] || []) {
    const local = localById.get(`${category}:${record.id}`);
    if (local) {
      record.description = local.description;
      if (category === 'characters') record.entity_type = local.entity_type;
    }
  }
}
await writeFile(dataPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
await writeFile(cachePath, `${JSON.stringify(cache, null, 2)}\n`, 'utf8');
console.log('Clasificación semántica de characters:', JSON.stringify(counts));
console.log('Descripciones revisadas:', JSON.stringify(editorialCounts));
console.log('Total revisado:', categoryKeys.reduce((n, category) => n + data[category].length, 0));
