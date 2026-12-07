import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dataPath = resolve(root, 'backend/src/data/zelda.json');
const cachePath = resolve(root, 'backend/src/data/fanapisCache.json');
const data = JSON.parse(await readFile(dataPath, 'utf8'));
const cache = JSON.parse(await readFile(cachePath, 'utf8'));
const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('en');
const records = data.characters;
const englishName = (record) => normalize(record.original_name || record.name);
const displayName = (record) => normalize(record.name);
const protagonistPattern = /^(?:(?:young|toon|wolf|bunny|deku|goron|zora|fierce deity|adult|child|frog|dark)\s+)?link$/i;
const sets = {
  royalty: new Set(['princess zelda','zelda','sheik','king daphnes','king of red lions','red lion','princess ruto','ruto','princess hilda','hilda','princess midna','goddess hylia','hylia','din','nayru','farore','deku tree','great deku tree','venerable deku tree','lord jabu-jabu','jabu-jabu','valoo','levias']),
  companions: new Set(['navi','tatl','tael','midna','fi','ezlo','ciela','linebeck','fairy companion']),
  sages: new Set(['darunia','saria','impa','rauru','nabooru','medli','makar','urbosa','mipha','revali','daruk','sidon','riju','teba','yunobo','kaepora gaebora','deku tree sprout','deku sprout','deku king','deku butler']),
  antagonists: new Set(['ganondorf','ganon','skull kid','majora','vaati','zant','ghirahim','demise','herald of demise','yuga','twinrova','koume','kotake','bellum','malladus','agahnim','cia','king bulblin','zant','yuga ganon','dark link','shadow link','phantom ganon','calamity ganon','demon king ganondorf']),
  fauna: new Set(['cow','dog','cucco','chicken','horse','pig','cat','owl','frog','fish','goat','fox','squirrel','deer','sheep','bee','butterfly','bird','rabbit','crab','turtle','seal','monkey','eagle','parrot','rooster','duck','donkey','seahorse','animal companion','foolish monkey','frog choir','fabulous five froggish tenors','giant turtle','flying rooster','flying cucco','cucco chick','storytelling bird','wind fish','cheval','cloud','puini','storm','mama turtle','magic bee']),
};
const enemyNames = new Set([...(data.monsters || []), ...(data.bosses || [])].flatMap((record) => [record.original_name, record.name].filter(Boolean).map(normalize)));
const hostility = /\b(enemy|enemies|monster|monsters|hostile|boss|miniboss|attacks?|villain|antagonist|enemigo|monstruo|hostil|jefe|villano|ataca)\b/i;
function classifyPrevious(record) {
  const n = englishName(record), shown = displayName(record);
  if (protagonistPattern.test(n) || protagonistPattern.test(shown)) return 'protagonist';
  if (sets.antagonists.has(n) || sets.antagonists.has(shown) || /\b(ganondorf|phantom ganon|calamity ganon|twinrova|majora|malladus|demise)\b/i.test(`${record.original_name} ${record.name}`)) return 'antagonist';
  if (sets.royalty.has(n) || sets.royalty.has(shown) || /^(?:princess|king|queen|goddess)\s+(?:hilda|midna|zelda|daphnes|hylia)$/i.test(record.original_name || '')) return 'royalty';
  if (sets.companions.has(n) || sets.companions.has(shown) || /\bfairy\b/i.test(`${record.original_name} ${record.name}`)) return 'companion';
  if (sets.sages.has(n) || sets.sages.has(shown) || /\b(sage|elder|chief|leader)\b/i.test(`${record.original_name} ${record.name}`)) return 'sage';
  if (sets.fauna.has(n) || sets.fauna.has(shown) || record.entity_type === 'fauna') return 'fauna';
  if (record.entity_type === 'enemy' || (enemyNames.has(n) && hostility.test(`${record.original_name} ${record.name} ${record.description || ''}`))) return 'enemy';
  return 'npc';
}
const roleLabels = {
  protagonist: 'PROTAGONISTA', royalty: 'REALEZA / DEIDAD', companion: 'COMPAÑERO / HADA',
  sage: 'SABIO / LÍDER', antagonist: 'ANTAGONISTA', enemy: 'ENEMIGO',
  fauna: 'FAUNA', npc: 'HABITANTE / MERCADER',
};
const lore = new Map(Object.entries({
  'princess zelda': 'Princesa heredera del Reino de Hyrule y portadora de la Trifuerza de la Sabiduría, guía de Link en la defensa del reino frente a Ganondorf.',
  'sheik': 'Identidad secreta de supervivencia adoptada por la Princesa Zelda bajo apariencia Sheikah durante los siete años de dominio de Ganondorf en Ocarina of Time.',
  'navi': 'Hada guardiana asignada por el Venerable Árbol Deku para acompañar, orientar y asistir en combate a Link a lo largo de Ocarina of Time.',
  'saria': 'Amiga de la infancia de Link en el Bosque Kokiri y Sabia del Bosque encargada de custodiar el Templo del Bosque en Ocarina of Time.',
  'darunia': 'Patriarca de la tribu Goron en la Montaña de la Muerte, hermano jurado de Link y Sabio del Fuego en Ocarina of Time.',
  'princess ruto': 'Princesa heredera de la tribu Zora, custodia del Zafiro Zora y Sabia del Agua en Ocarina of Time.',
  'ruto': 'Princesa heredera de la tribu Zora, custodia del Zafiro Zora y Sabia del Agua en Ocarina of Time.',
  'link': 'Héroe elegido por las Diosas Doradas y encarnación recurrente del valor. En cada era, Link emprende un viaje para proteger Hyrule y a sus habitantes de las fuerzas que amenazan el reino.',
  'ganondorf': 'Rey Gerudo cuya ambición por la Trifuerza del Poder lo convierte en una amenaza para Hyrule. Su enfrentamiento con Link y Zelda atraviesa varias eras de la saga.',
  'ganon': 'Forma monstruosa asociada a Ganondorf y a la Trifuerza del Poder. Ganon encarna la amenaza que Link debe contener cuando la ambición del rey Gerudo consume Hyrule.',
  'midna': 'Compañera de Link durante su viaje por el Reino del Crepúsculo en Twilight Princess. Su alianza nace de la necesidad, pero su vínculo con Hyrule y su pueblo guía la lucha contra Zant.',
  'princess midna': 'Princesa del Reino del Crepúsculo y aliada de Link en Twilight Princess. Su lucha por recuperar el trono la enfrenta a Zant y la lleva a proteger a ambos mundos.',
  'fi': 'Espíritu que habita la Espada Divina y acompaña a Link en Skyward Sword. Fi analiza amenazas, orienta al héroe y lo conduce en la misión encomendada por la diosa Hylia.',
  'tatl': "Hada que acompaña a Link en Majora's Mask después de separarse de su hermano Tael. Su conocimiento de Termina y sus habitantes resulta clave para detener la caída de la Luna.",
  'tael': "Hada hermana de Tatl, vinculada a Skull Kid en Majora's Mask. Sus mensajes advierten a Link sobre la amenaza de la Máscara de Majora y el destino de Termina.",
  'ezlo': 'Sabio artesano transformado en gorro parlante, Ezlo acompaña a Link en The Minish Cap. Su magia permite al héroe reducirse al tamaño de los Minish y explorar su mundo.',
  'ciela': 'Hada compañera de Link en Phantom Hourglass. Su vínculo con el Templo del Rey del Mar y sus poderes de luz ayudan a guiar la búsqueda de Tetra.',
  'linebeck': 'Capitán del barco que acompaña a Link en Phantom Hourglass. Aunque al principio lo mueve la búsqueda de tesoros, termina demostrando lealtad y valor en el viaje por el Gran Mar.',
  'impa': 'Leal protectora de la familia real y miembro del pueblo Sheikah. A lo largo de la saga, Impa guía a Zelda y a Link, y en Ocarina of Time despierta como Sabia de las Sombras.',
  'rauru': 'Sabio de la Luz y guardián de la Cámara de los Sabios en Ocarina of Time. Rauru revela a Link la historia del reino y lo orienta en su misión para despertar a los demás sabios.',
  'nabooru': 'Guerrera Gerudo que desafía el dominio de Ganondorf en Ocarina of Time. Tras ser liberada de su control, despierta como Sabia del Espíritu y se une a la defensa de Hyrule.',
  'kaepora gaebora': 'Búho sabio que aparece ante Link para ofrecerle orientación durante Ocarina of Time. Sus consejos explican los caminos y desafíos que esperan al héroe.',
  'king of red lions': 'Embarcación parlante que guía a Link por el Gran Mar en The Wind Waker. Bajo su figura se oculta el rey Daphnes Nohansen Hyrule, quien busca restaurar el futuro de su reino.',
  'king daphnes': 'Daphnes Nohansen Hyrule, último rey del antiguo reino, guía a Link como el Mascarón Rojo en The Wind Waker. Su decisión final permite que Hyrule deje atrás su pasado y abra paso a una nueva era.',
  'princess hilda': 'Princesa de Lorule que busca salvar su reino del deterioro de su Trifuerza. En A Link Between Worlds, sus decisiones la enfrentan a Zelda y a Link antes de que comprenda el costo de su plan.',
  'goddess hylia': 'Diosa protectora vinculada al origen de la Espada Maestra y al destino del héroe. Su plan para preservar la esperanza de la humanidad da forma a los acontecimientos de Skyward Sword.',
  'hylia': 'Diosa protectora vinculada al origen de la Espada Maestra y al destino del héroe. Su plan para preservar la esperanza de la humanidad da forma a los acontecimientos de Skyward Sword.',
  'din': 'Diosa Dorada asociada al poder y a la creación de la tierra. Junto con Nayru y Farore, participa en el origen del mundo de Hyrule y de la Trifuerza.',
  'nayru': 'Diosa Dorada asociada a la sabiduría y al orden que rige el mundo. Su legado está ligado a la creación de Hyrule y a la Trifuerza.',
  'farore': 'Diosa Dorada asociada al valor y a la vida que habita el mundo. Su legado está ligado a la creación de Hyrule y a la Trifuerza.',
  'deku tree sprout': 'Renuevo del Venerable Árbol Deku que nace en el Bosque Kokiri tras la liberación del Templo del Bosque. Su aparición en Ocarina of Time revela a Link una verdad sobre su origen y anuncia la continuidad del guardián del bosque.',
  'deku sprout': 'Renuevo del Venerable Árbol Deku que nace en el Bosque Kokiri tras la liberación del Templo del Bosque. Su aparición en Ocarina of Time revela a Link una verdad sobre su origen y anuncia la continuidad del guardián del bosque.',
  'deku butler': "Leal consejero de la realeza de los matorrales Deku en el Palacio Deku de Majora's Mask. Tras perder a su hijo, guía a Link por el sendero que conduce al santuario del bosque.",
  'deku king': "Monarca de los matorrales Deku en el Palacio Deku, en el Pantano del Sur durante Majora's Mask. Su preocupación por la princesa Deku impulsa los sucesos que conducen al Templo del Bosque Catarata.",
  'beedle': 'Comerciante ambulante que recorre los mares y regiones de Hyrule vendiendo provisiones desde su barco o mochila. Sus tiendas ofrecen suministros útiles a quienes viajan junto a Link.',
  'terry': 'Comerciante ambulante que recorre las regiones de Hyrule ofreciendo provisiones y artículos para la aventura. Sus puestos acercan suministros a los viajeros lejos de las aldeas.',
  'talon': 'Granjero y padre de Malon, encargado del Rancho Lon Lon en Ocarina of Time. Su afición por dormir contrasta con su cariño por su hija y por los animales del rancho.',
  'malon': 'Hija de Talon y cuidadora de los caballos del Rancho Lon Lon. Malon enseña a Link la canción de Epona y mantiene vivo el rancho durante los cambios que atraviesa Hyrule.',
  'ingo': 'Trabajador del Rancho Lon Lon que aprovecha la ausencia de Talon para apoderarse del negocio. Su ambición lo lleva a maltratar a Epona y a desafiar a Link.',
  'anju': "Habitante de Ciudad Reloj que administra la posada en Majora's Mask. Su historia con Kafei transcurre durante los tres días de Termina y puede reunirse mediante la misión de las máscaras de pareja.",
  'kafei': "Joven de Ciudad Reloj y prometido de Anju, convertido en niño por la Máscara de Majora. Su búsqueda de la Máscara del Sol ocupa una de las historias más extensas de Majora's Mask.",
  'guru-guru': "Músico itinerante cuya melodía y molino aparecen en Ocarina of Time y Majora's Mask. Sus recuerdos conectan la música con los sucesos de Kakariko y Ciudad Reloj.",
  'dampe': 'Sepulturero encargado del cementerio de Kakariko. Sus recorridos y excavaciones ofrecen a Link acceso a secretos y tesoros ocultos bajo las tumbas.',
  'great fairy of courage': 'Gran Hada que protege una fuente encantada y recompensa a Link cuando logra encontrarla. Su don fortalece al héroe para continuar su recorrido por Hyrule.',
  'great fairy of magic': 'Gran Hada que custodia una fuente mágica y concede a Link recursos para ampliar sus posibilidades durante la aventura.',
  'great fairy of power': 'Gran Hada que habita una fuente encantada y brinda a Link una mejora para afrontar los peligros de Hyrule.',
  'great fairy of wisdom': 'Gran Hada que protege una fuente mágica y ayuda a Link con un don ligado a la exploración y la supervivencia.',
}));
const templatePattern = /cumple el papel de|\b(?:dentro del mundo|vinculado a|en la historia de|durante los sucesos de)\s+[^,.]+,\s+[^,.]+\s+cumple|es un personaje[^.]*presente en|es un personaje[^.]*que aparece en distintas aventuras|es un personaje del universo de The Legend of Zelda|su ficha reúne las apariciones y los datos de identidad disponibles/i;
const names = new Set([...records.flatMap((r) => [englishName(r), displayName(r)])]);
function classify(record) {
  const n = englishName(record), shown = displayName(record), both = `${record.original_name || ''} ${record.name || ''}`;
  if (protagonistPattern.test(n) || protagonistPattern.test(shown)) return 'protagonist';
  if (sets.antagonists.has(n) || sets.antagonists.has(shown) || /\b(ganondorf|ganon|majora|vaati|zant|ghirahim|demise|twinrova|malladus|bellum|agahnim|yuga)\b/i.test(both)) return 'antagonist';
  if (sets.royalty.has(n) || sets.royalty.has(shown) || /^(?:princess|king|queen|goddess)\s+(?:zelda|hilda|midna|daphnes|hylia)$/i.test(record.original_name || '')) return 'royalty';
  if (sets.companions.has(n) || sets.companions.has(shown) || /\b(?:great fairy|fairy|sprite)\b/i.test(both)) return 'companion';
  if (sets.sages.has(n) || sets.sages.has(shown) || /\b(sage|elder|chief|leader)\b/i.test(both)) return 'sage';
  if (sets.fauna.has(n) || sets.fauna.has(shown) || record.entity_type === 'fauna') return 'fauna';
  if (record.entity_type === 'enemy' || (enemyNames.has(n) && hostility.test(both + ' ' + (record.description || '')))) return 'enemy';
  return 'npc';
}
function gameTitles(record) {
  return [...new Set([...(record.game_names || []), ...(record.appearances || [])].map((v) => typeof v === 'string' ? v.match(/\/games\/([^/?#]+)/i)?.[1] || v : '').map((v) => {
    if (/^[a-f\d]{24}$/i.test(v)) return (data.games || []).find((g) => g.id === v)?.name.replace(/^The Legend of Zelda:\s*/i, '') || '';
    return /^https?:/i.test(v) ? '' : v.trim();
  }).filter(Boolean))];
}
function inferredLore(record) {
  const original = record.original_name || record.name;
  const text = `${original} ${record.name}`;
  const game = gameTitles(record)[0] || record.primary_game || 'la saga The Legend of Zelda';
  const race = String(record.race || '').replace(/^hylian$/i, 'hyliano').replace(/^goron$/i, 'Goron').replace(/^zora$/i, 'Zora');
  if (/great fairy|fairy|sprite|gran hada|hada/i.test(text)) return `${record.name} protege una fuente mágica de Hyrule y concede ayuda a quienes logran encontrarla. Su don acompaña a Link en ${game}.`;
  if (/merchant|seller|shop|vendor|trader|bazaar|bazar/i.test(text)) return `Comerciante de ${game}, ${record.name} ofrece productos y provisiones a quienes recorren la región. Su puesto forma parte de la actividad cotidiana de Hyrule y permite a Link prepararse para el viaje.`;
  if (/guard|soldier|knight|warrior|patrol/i.test(text)) return `Guardia de ${game}, ${record.name} vigila los accesos de su comunidad y protege a sus habitantes. Su presencia refleja las medidas de defensa de la región.`;
  if (/carpenter|craftsman|builder|blacksmith|worker/i.test(text)) return `Artesano de ${game}, ${record.name} trabaja en los oficios que sostienen la vida de su comunidad. Su actividad está ligada a las construcciones y tareas cotidianas de la región.`;
  if (/fisher|fishing|angler/i.test(text)) return `Encargado de la pesca en ${game}, ${record.name} recibe a quienes visitan las aguas de la región. El lugar que atiende ofrece una pausa y una actividad opcional durante la aventura.`;
  if (/musician|singer|tenor|choir|band|dancer|performer|guru-guru/i.test(text)) return `Músico de ${game}, ${record.name} aporta una melodía propia a la vida de la región. La música que interpreta acompaña los encuentros de Link con sus habitantes.`;
  if (/ranch|farmer|stable|herder|horse/i.test(text)) return `Vinculado a la cría y cuidado de animales en ${game}, ${record.name} mantiene una parte esencial de la vida rural de Hyrule. Su labor conecta la aventura con las comunidades del campo.`;
  if (race && /deku/i.test(race)) return `Integrante de la comunidad Deku de ${game}, ${record.name} está ligado a la vida del Palacio Deku y del Pantano del Sur. Sus acciones reflejan las costumbres y tensiones de este pueblo.`;
  if (race && /goron/i.test(race)) return `Habitante Goron de ${game}, ${record.name} pertenece al pueblo que vive en las montañas de Hyrule. Su presencia da cuenta de la comunidad y las costumbres de los Goron.`;
  if (race && /zora/i.test(race)) return `Habitante Zora de ${game}, ${record.name} pertenece a la comunidad acuática de Hyrule. Su historia se relaciona con la vida y las responsabilidades del Dominio Zora.`;
  if (race && /gerudo/i.test(race)) return `Integrante del pueblo Gerudo en ${game}, ${record.name} forma parte de la comunidad del desierto. Su presencia muestra una faceta de la vida y las tradiciones de las Gerudo.`;
  if (race && /lokomo/i.test(race)) return `Miembro del pueblo Lokomo en ${game}, ${record.name} está ligado a la protección de las vías sagradas y al destino de la Torre de los Dioses.`;
  if (race) return `${record.name} pertenece al pueblo ${race} y aparece en ${game}. Su ficha conserva los vínculos conocidos con esa comunidad y con las aventuras de Link.`;
  return `${record.name} aparece en ${game} como parte de la vida de Hyrule. Sus encuentros y vínculos con los habitantes acompañan el recorrido de Link en esa aventura.`;
}
const counts = Object.fromEntries(Object.values(roleLabels).map((label) => [label, 0]));
let rewritten = 0;
for (const record of records) {
  const role = classify(record);
  record.entity_type = role;
  counts[roleLabels[role]]++;
  const original = englishName(record);
  if (original === 'princess ruto' && record.name === 'Princesa ruto') record.name = 'Princesa Ruto';
  if (original === 'deku butler' && record.name === 'Mayordomo deku') record.name = 'Mayordomo Deku';
  const curated = lore.get(original) || lore.get(displayName(record));
  if (curated) { record.description = curated; continue; }
  if (templatePattern.test(String(record.description || ''))) { record.description = inferredLore(record); rewritten++; }
}
const byId = new Map(records.map((record) => [record.id, record]));
for (const record of cache.collections.characters || []) {
  const local = byId.get(record.id);
  if (local) { record.name = local.name; record.description = local.description; record.entity_type = local.entity_type; }
}
await writeFile(dataPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
await writeFile(cachePath, `${JSON.stringify(cache, null, 2)}\n`, 'utf8');
console.log('Etiquetas:', JSON.stringify(counts));
console.log('Plantillas reescritas:', rewritten);
console.log('Plantillas restantes:', records.filter((r) => templatePattern.test(String(r.description || ''))).length);
