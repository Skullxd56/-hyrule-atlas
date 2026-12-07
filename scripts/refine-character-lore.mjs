import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dataPath = resolve(root, 'backend/src/data/zelda.json');
const cachePath = resolve(root, 'backend/src/data/fanapisCache.json');
const data = JSON.parse(await readFile(dataPath, 'utf8'));
const cache = JSON.parse(await readFile(cachePath, 'utf8'));
const isMinimalDescription = (value) => {
  const description = String(value || '').trim();
  return /^.+ aparece en [^.]+[.!]?$/.test(description) || /, de (?:raza|g[eé]nero) [^,]+,? aparece en/i.test(description);
};
const minimalBefore = Object.entries(data).flatMap(([category, list]) => Array.isArray(list) ? list.filter((record) => isMinimalDescription(record.description)).map((record) => `${category}:${record.id}`) : []);
const recordCountBefore = Object.values(data).reduce((sum, list) => sum + (Array.isArray(list) ? list.length : 0), 0);
const visibleCountBefore = Object.values(data).reduce((sum, list) => sum + (Array.isArray(list) ? list.filter((record) => /^https?:\/\//i.test(String(record.image || ''))).length : 0), 0);
const normalize = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('en');
const records = data.characters;
const englishName = (record) => normalize(record.original_name || record.name);
const displayName = (record) => normalize(record.name);
const protagonistPattern = /^(?:(?:young|toon|wolf|bunny|deku|goron|zora|fierce deity|adult|child|frog|dark)\s+)?link$/i;
const sets = {
  royalty: new Set(['princess zelda','zelda','sheik','king daphnes','king of red lions','red lion','princess hilda','hilda','princess midna','goddess hylia','hylia','din','nayru','farore','deku tree','great deku tree','venerable deku tree','lord jabu-jabu','jabu-jabu','valoo','levias']),
  dekuRoyalty: new Set(['deku princess','princess deku','deku king','king deku','deku royal family']),
  dekuAdvisors: new Set(['deku butler','mayordomo deku']),
  clockTownResidents: new Set(['bombers secret society of justice','banker']),
  beaverFauna: new Set(['beaver bros.','beaver bros','big brother beaver','little brother beaver']),
  spiritComposers: new Set(['sharp','sustenido','sustenido (sharp)']),
  poeCollectors: new Set(['poe collector','coleccionista de poes','coleccionista de poemas']),
  shiroSoldiers: new Set(['shiro']),
  galleryAttendants: new Set(['shooting gallery owner','propietario de la galería de tiro']),
  companions: new Set(['navi','tatl','tael','midna','fi','ezlo','ciela','linebeck','fairy companion']),
  sages: new Set(['darunia','saria','impa','rauru','nabooru','princess ruto','ruto','medli','makar','urbosa','mipha','revali','daruk']),
  sageRoles: new Map([
    ['impa', 'sage_guardian'], ['saria', 'sage_kokiri'], ['darunia', 'sage_patriarch'],
    ['princess ruto', 'sage_princess'], ['ruto', 'sage_princess'], ['nabooru', 'sage_warrior'],
    ['rauru', 'sage_ancestor'], ['medli', 'sage_rito'], ['makar', 'sage_korok'],
  ]),
  leaders: new Set(['sidon','riju','teba','yunobo','mutoh','buzu','king zora','king daphnes','king of red lions','red lion','deku king','king rhoam']),
  antagonists: new Set(['ganondorf','ganon','skull kid','majora','vaati','zant','ghirahim','demise','herald of demise','yuga','twinrova','koume','kotake','bellum','malladus','agahnim','cia','king bulblin','zant','yuga ganon','dark link','shadow link','phantom ganon','calamity ganon','demon king ganondorf']),
  fauna: new Set(['cow','dog','cucco','chicken','horse','pig','cat','owl','frog','fish','goat','fox','squirrel','deer','sheep','bee','butterfly','bird','rabbit','crab','turtle','seal','monkey','eagle','parrot','rooster','duck','donkey','seahorse','animal companion','foolish monkey','frog choir','fabulous five froggish tenors','giant turtle','flying rooster','flying cucco','cucco chick','storytelling bird','wind fish','cheval','cloud','puini','storm','mama turtle','magic bee']),
  artisans: new Set(['carpenter','carpenters','mutoh','gabora','zubora','blacksmith','craftsman','biggoron','big goron']),
  allies: new Set(['bonooru','pierre','kaepora gaebora','tingle','guru-guru','dampe','dampe the gravedigger','deku butler','deku tree sprout','deku sprout']),
  merchants: new Set(['carpet merchant','beedle','terry','bean seller','mask salesman','happy mask salesman','bazaar owner','bombchu shop owner']),
};
const enemyNames = new Set([...(data.monsters || []), ...(data.bosses || [])].flatMap((record) => [record.original_name, record.name].filter(Boolean).map(normalize)));
const hostility = /\b(enemy|enemies|monster|monsters|hostile|boss|miniboss|attacks?|villain|antagonist|enemigo|monstruo|hostil|jefe|villano|ataca)\b/i;
const roleLabels = {
  protagonist: 'PROTAGONISTA', royalty: 'REALEZA / DEIDAD', companion: 'COMPAÑERO / HADA',
  deku_royalty: 'REALEZA / DEKU', deku_advisor: 'CONSEJERO / DEKU',
  clock_town_resident: 'HABITANTE / CIUDAD RELOJ', fauna_castor: 'FAUNA / CASTOR',
  spirit_composer: 'ESPÍRITU / COMPOSITOR', merchant_special: 'MERCADER / ESPECIAL',
  soldier_hylian: 'SOLDADO / HYLIANO', merchant_attendant: 'MERCADER / ENCARGADO',
  sage: 'SABIO', sage_guardian: 'SABIO / GUARDIANA', sage_kokiri: 'SABIO / KOKIRI',
  sage_patriarch: 'SABIO / PATRIARCA', sage_princess: 'SABIO / PRINCESA',
  sage_warrior: 'SABIO / GUERRERA', sage_ancestor: 'SABIO / ANCESTRO',
  sage_rito: 'SABIO / ORNI', sage_korok: 'SABIO / KOLOG',
  leader: 'LÍDER / MONARCA', antagonist: 'ANTAGONISTA', enemy: 'ENEMIGO',
  fauna: 'FAUNA', merchant: 'MERCADER', artisan: 'ARTESANO / OBRERO',
  ally: 'ALIADO / ESPECIAL', inhabitant: 'HABITANTE',
};
const inhabitantRaces = new Map([
  ['hylian', 'HYLIANO'], ['hyliano', 'HYLIANO'], ['hyliana', 'HYLIANO'],
  ['goron', 'GORON'], ['zora', 'ZORA'], ['gerudo', 'GERUDO'], ['kokiri', 'KOKIRI'],
  ['korok', 'KOLOG'], ['kolog', 'KOLOG'], ['sheikah', 'SHEIKAH'], ['rito', 'ORNI'],
  ['orni', 'ORNI'], ['deku', 'DEKU'], ['deku scrub', 'DEKU'], ['twili', 'TWILI'],
  ['minish', 'MINISH'], ['picori', 'MINISH'], ['mogma', 'MOGMA'],
  ['subrosian', 'SUBROSIO'], ['subrosio', 'SUBROSIO'], ['anouki', 'ANOUKI'],
  ['lokomo', 'LOKOMO'], ['zonai', 'ZONAI'],
]);
const inhabitantContext = [
  [/\b(?:deku scrub|deku)/i, 'DEKU'], [/\b(?:hylian|hyliana|hyliano)/i, 'HYLIANO'],
  [/\bgoron\b/i, 'GORON'], [/\bzora\b/i, 'ZORA'], [/\bgerudo\b/i, 'GERUDO'],
  [/\bkokiri\b/i, 'KOKIRI'], [/\b(?:korok|kolog)\b/i, 'KOLOG'],
  [/\bsheikah\b/i, 'SHEIKAH'], [/\b(?:rito|orni)\b/i, 'ORNI'], [/\btwili\b/i, 'TWILI'],
  [/\b(?:minish|picori)\b/i, 'MINISH'], [/\bmogma\b/i, 'MOGMA'],
  [/\bsubrosian\b/i, 'SUBROSIO'], [/\banouki\b/i, 'ANOUKI'],
  [/\blokomo\b/i, 'LOKOMO'], [/\bzonai\b/i, 'ZONAI'],
];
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
  'nabooru': 'Guerrera Gerudo segunda al mando de su tribu que se opone al dominio de Ganondorf y despierta como Sabia del Espíritu tras superar el Templo del Espíritu en Ocarina of Time.',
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
  'deku princess': "Hija del Rey Deku y heredera del Palacio Deku en Majora's Mask. Tras ser capturada en el Templo del Bosque Catarata, Link la rescata y la transporta en una botella de regreso ante su padre.",
  'princess deku': "Hija del Rey Deku y heredera del Palacio Deku en Majora's Mask. Tras ser capturada en el Templo del Bosque Catarata, Link la rescata y la transporta en una botella de regreso ante su padre.",
  'deku royal family': "La familia real Deku gobierna el Palacio Deku y su reino en el Pantano del Sur durante Majora's Mask.",
  'ooccoo': 'Ooccoo es una viajera alada que ayuda a Link a regresar a las mazmorras que ya ha visitado en Twilight Princess.',
  'bonooru': 'Espantapájaros del Lago Hylia que memoriza la melodía compuesta con la ocarina de Link para acudir en su ayuda en Ocarina of Time.',
  'carpenter': 'Cuadrilla de obreros liderada por Mutoh, encargada de las construcciones en Kakariko y de reparar el puente del Valle Gerudo en Ocarina of Time.',
  'carpenters': 'Cuadrilla de obreros liderada por Mutoh, encargada de las construcciones en Kakariko y de reparar el puente del Valle Gerudo en Ocarina of Time.',
  'carpet merchant': 'Mercader ambulante que viaja sobre una alfombra voladora en el Desierto Encantado, donde vende Bombchus a los viajeros en Ocarina of Time.',
  'cursed rich man': 'Patriarca de una familia de Kakariko que sufrió una maldición por su codicia y quedó transformado en Skulltula hasta que Link reúne los símbolos de Skulltula Dorada en Ocarina of Time.',
  'rich man': 'Patriarca de una familia de Kakariko que sufrió una maldición por su codicia y quedó transformado en Skulltula hasta que Link reúne los símbolos de Skulltula Dorada en Ocarina of Time.',
  'beedle': 'Comerciante ambulante que recorre los mares y regiones de Hyrule vendiendo provisiones desde su barco o mochila. Sus tiendas ofrecen suministros útiles a quienes viajan junto a Link.',
  'terry': 'Comerciante ambulante que recorre las regiones de Hyrule y vende provisiones y artículos para la aventura. Sus puestos acercan suministros a los viajeros lejos de las aldeas.',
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
const templatePattern = /pertenece al pueblo|su ficha conserva los vínculos conocidos|cumple el papel de|\b(?:dentro del mundo|vinculado a|en la historia de|durante los sucesos de)\s+[^,.]+,\s+[^,.]+\s+cumple|es un personaje[^.]*presente en|es un personaje[^.]*que aparece en distintas aventuras|es un personaje del universo de The Legend of Zelda|su ficha reúne las apariciones y los datos de identidad disponibles|Artesano de Ocarina of Time/i;
const names = new Set([...records.flatMap((r) => [englishName(r), displayName(r)])]);
function classify(record) {
  const n = englishName(record), shown = displayName(record), both = `${record.original_name || ''} ${record.name || ''}`;
  if (protagonistPattern.test(n) || protagonistPattern.test(shown)) return 'protagonist';
  if (sets.antagonists.has(n) || sets.antagonists.has(shown) || /\b(ganondorf|ganon|majora|vaati|zant|ghirahim|demise|twinrova|malladus|bellum|agahnim|yuga)\b/i.test(both)) return 'antagonist';
  if (sets.clockTownResidents.has(n) || sets.clockTownResidents.has(shown)) return 'clock_town_resident';
  if (sets.beaverFauna.has(n) || sets.beaverFauna.has(shown)) return 'fauna_castor';
  if (sets.spiritComposers.has(n) || sets.spiritComposers.has(shown)) return 'spirit_composer';
  if (sets.poeCollectors.has(n) || sets.poeCollectors.has(shown)) return 'merchant_special';
  if (sets.shiroSoldiers.has(n) || sets.shiroSoldiers.has(shown)) return 'soldier_hylian';
  if (sets.galleryAttendants.has(n) || sets.galleryAttendants.has(shown)) return 'merchant_attendant';
  if (sets.dekuRoyalty.has(n) || sets.dekuRoyalty.has(shown)) return 'deku_royalty';
  if (sets.dekuAdvisors.has(n) || sets.dekuAdvisors.has(shown)) return 'deku_advisor';
  const specificSage = sets.sageRoles.get(n) || sets.sageRoles.get(shown);
  if (specificSage) return specificSage;
  if (sets.sages.has(n) || sets.sages.has(shown) || /\bsage\b/i.test(both)) return 'sage';
  if (sets.leaders.has(n) || sets.leaders.has(shown) || /\b(king|queen|monarch|patriarch|chief|tribal leader|tribe leader)\b/i.test(both)) return 'leader';
  if (sets.royalty.has(n) || sets.royalty.has(shown) || /^(?:princess|king|queen|goddess)\s+(?:zelda|hilda|midna|daphnes|hylia)$/i.test(record.original_name || '')) return 'royalty';
  if (sets.companions.has(n) || sets.companions.has(shown) || /\b(?:great fairy|fairy|sprite)\b/i.test(both)) return 'companion';
  if (sets.fauna.has(n) || sets.fauna.has(shown) || record.entity_type === 'fauna') return 'fauna';
  if (record.entity_type === 'enemy' || (enemyNames.has(n) && hostility.test(both + ' ' + (record.description || '')))) return 'enemy';
  if (sets.artisans.has(n) || sets.artisans.has(shown) || /carpenter|blacksmith|construction crew|cuadrilla de obreros|herrero|carpinter/i.test(`${both} ${record.description || ''}`)) return 'artisan';
  const salesDescription = /\b(sell|sells|selling|trade|trades|trading|shop|store|sells?|venta|vende|vender|comercia|intercambia|intercambio|tienda|negocio|trueque|canjea)\b/i.test(String(record.description || ''));
  if (salesDescription) return 'merchant';
  if (sets.allies.has(n) || sets.allies.has(shown) || /\b(helper|ally|guide|compa[ñn]ero|ayudante|gu[ií]a)\b/i.test(String(record.description || ''))) return 'ally';
  return 'inhabitant';
}
const editorialOverrides = new Map([
  ['sharp', 'Espíritu compositor de la Familia Real de Hyrule y hermano mayor de Bemol (Flat), cuya melodía maldita en el Cañón Ikana solo puede purificarse con la Canción de las Tormentas.'],
  ['poe collector', 'Misterioso encapuchado que compra las almas de Poes y Grandes Poes capturadas en botellas por Link en la antigua caseta de guardia de la Ciudadela de Hyrule.'],
  ['shiro', "Soldado hyliano invisible para los demás en el Cañón Ikana de Majora's Mask, quien recompensa a Link con la Careta de Piedra tras recibir una poción."],
  ['shooting gallery owner', 'Encargado de las galerías de tiro con arco y tirachinas en Ocarina of Time, donde premia la puntería de Link con mejoras de carcaj y bolsa de semillas.'],
  ['sharp', 'Espíritu compositor de la Familia Real de Hyrule y hermano mayor de Bemol (Flat), cuya melodía maldita en el Cañón Ikana solo puede purificarse con la Canción de las Tormentas.'],
  ['poe collector', 'Misterioso encapuchado que compra las almas de Poes y Grandes Poes capturadas en botellas por Link en la antigua caseta de guardia de la Ciudadela de Hyrule.'],
  ['shiro', "Soldado hyliano invisible para los demás en el Cañón Ikana de Majora's Mask, quien recompensa a Link con la Careta de Piedra tras recibir una poción."],
  ['shooting gallery owner', 'Encargado de las galerías de tiro con arco y tirachinas en Ocarina of Time, donde premia la puntería de Link con mejoras de carcaj y bolsa de semillas.'],
  ['bombers secret society of justice', "Pandilla infantil de Ciudad Reloj liderada por Jim en Majora's Mask, dedicada a realizar buenas acciones y a ayudar a los vecinos con su cuaderno de notas."],
  ['banker', "Encargado del banco de Ciudad Reloj en Majora's Mask, donde custodia las rupias depositadas por Link y conserva el saldo incluso tras retroceder en el tiempo."],
  ['beaver bros.', "Pareja de castores que habita en los Rápidos de la Cascada de Termina en Majora's Mask y reta a Link a superar sus circuitos de nado a contrarreloj."],
  ['beaver bros', "Pareja de castores que habita en los Rápidos de la Cascada de Termina en Majora's Mask y reta a Link a superar sus circuitos de nado a contrarreloj."],
  ['big brother beaver', "El mayor de los Hermanos Castor en los Rápidos de la Cascada de Termina en Majora's Mask, quien pone a prueba la destreza acuática de Link tras vencer a su hermano menor."],
  ['little brother beaver', "El menor de los Hermanos Castor en los Rápidos de la Cascada de Termina en Majora's Mask, quien reta a Link a competir en sus circuitos de nado."],
  ['barnes', 'Barnes es el dueño de la tienda de bombas de Kakariko en Twilight Princess y abastece a Link durante su viaje.'],
  ['rutela', 'Rutela fue reina de los Zora y gobernó el Dominio de Zora en Twilight Princess. Su espíritu guía a Link y confía a su hijo la defensa de su pueblo.'],
  ['amira', 'Amira vive en Hateno junto a su familia durante los acontecimientos de Breath of the Wild.'],
  ['joute', 'Joute es un entusiasta de los caballos que vive en Hateno Village en Breath of the Wild.'],
  ['gaspra', "Astrónomo de la corte de Tolemac que convoca a la princesa Zelda para combatir a Ganon y rescatar a Link en Zelda's Adventure."],
  ['shurmak', "Guía de la princesa Zelda en Tolemac; le ofrece consejos para recorrer la región y sus santuarios en Zelda's Adventure."],
  ['subrosian smelter', 'La fundición Subrosiana despeja el acceso a la Torre de Otoño. Si Link reúne mineral rojo y azul, sus trabajadores pueden forjar mineral duro para fabricar un escudo de hierro o un escudo espejo en Oracle of Seasons.'],
  ['tick tock', 'Relojero que vive en el pueblo de Horon en Oracle of Seasons.'],
  ['bella', "Propietaria de una cafetería en Port Town en Freshly-Picked Tingle's Rosy Rupeeland. Compra ingredientes a Tingle y también le vende recetas de zumos que pueden ayudar a curar al periodista."],
  ['uncle rupee', "Uncle Rupee promete a Tingle la entrada al paraíso de Rupeeland si reúne suficientes rupias. Al comienzo de Freshly-Picked Tingle's Rosy Rupeeland, lo transforma en Tingle y lo impulsa a buscar más riquezas."],
  ['odolwa', "Odolwa es el jefe del Templo del Bosque Catarata en Majora's Mask. Este guerrero de aspecto tribal blande una enorme espada y mantiene cautivo a uno de los Cuatro Gigantes; su presencia también envenena las aguas del Pantano del Sur."],
  ['the great deku tree', 'El Gran Árbol Deku es el guardián ancestral de los bosques de Hyrule. En Ocarina of Time protege a los Kokiri y confía a Link la primera misión de su aventura; en The Wind Waker vela por los Koroks del Bosque Prohibido.'],
]);
const englishSentencePattern = /^(.+?) es un personaje en (.+?)(?=\.|$)/i;
let enrichedMinimums = 0;
for (const [category, list] of Object.entries(data)) {
  if (!Array.isArray(list)) continue;
  for (const record of list) {
    const original = englishName(record);
    if (original.includes('poe')) {
      record.name = String(record.name || '').replace(/\bGran Poema\b/gi, 'Gran Poe').replace(/\bAlma de poemas?\b/gi, 'Alma de Poe').replace(/\bpoemas?\b/gi, 'Poe');
      record.description = String(record.description || '').replace(/\bGran Poema\b/gi, 'Gran Poe').replace(/\bAlma de poemas?\b/gi, 'Alma de Poe').replace(/\bpoemas?\b/gi, 'Poe');
    }
    if (category === 'characters') {
      record.name = String(record.name || '').trim().replace(/\.+$/, '');
      if (original === 'beaver bros.' || original === 'beaver bros') record.name = 'Hermanos Castor';
      if (original === 'big brother beaver') record.name = 'Gran Hermano Castor';
      if (original === 'little brother beaver') record.name = 'Hermano Pequeño Castor';
      if (original === 'bombers secret society of justice') record.name = 'Pandilla de los Bombers';
      if (original === 'banker') record.name = 'Banquero';
      if (original === 'sharp') record.name = 'Sustenido (Sharp)';
      if (original === 'poe collector') record.name = 'Coleccionista de Poes';
      if (original === 'shooting gallery owner') record.name = 'Propietario de la galería de tiro';
      if (original === 'sharp') record.name = 'Sustenido (Sharp)';
      if (original === 'poe collector') record.name = 'Coleccionista de Poes';
      if (original === 'shooting gallery owner') record.name = 'Propietario de la galería de tiro';
      if (original === 'deku princess') record.name = 'Princesa Deku';
      if (original === 'deku king') record.name = 'Rey Deku';
      if (original === 'deku royal family') record.name = 'Familia Real Deku';
      if (original === 'deku butler') record.name = 'Mayordomo Deku';
    }
    const override = lore.get(original) || editorialOverrides.get(original);
    if (override) record.description = override;
    else {
      const description = String(record.description || '').replace(/\bEl Deku Princess\b/gi, 'La Princesa Deku').replace(/\bDeku Princess\b/gi, 'Princesa Deku');
      const converted = description.replace(englishSentencePattern, '$1 aparece en $2');
      if (/\bis a character and item\b/i.test(converted)) {
        const game = converted.match(/\bin\s+([^.!?]+)[.!?]?$/i)?.[1]?.trim() || 'la saga';
        record.description = `${record.name} aparece en ${game} y está vinculado a los sucesos de esa aventura.`;
      } else record.description = converted;
    }
  }
}
function gameTitles(record) {
  return [...new Set([...(record.game_names || []), ...(record.appearances || [])].map((v) => typeof v === 'string' ? v.match(/\/games\/([^/?#]+)/i)?.[1] || v : '').map((v) => {
    if (/^[a-f\d]{24}$/i.test(v)) return (data.games || []).find((g) => g.id === v)?.name.replace(/^The Legend of Zelda:\s*/i, '') || '';
    return /^https?:/i.test(v) ? '' : v.trim();
  }).filter(Boolean))];
}
function inferredLore(record) {
  const text = `${record.original_name || ''} ${record.name || ''}`;
  const appearances = gameTitles(record).slice(0, 4);
  const games = appearances.length ? appearances.join(', ') : String(record.primary_game || '').trim();
  const race = String(record.race || '').trim().replace(/^hylian$/i, 'hyliano');
  const gender = String(record.gender || '').trim().toLocaleLowerCase('es');
  if (/merchant|seller|salesman|shop|vendor|trader|bazaar|bazar|beedle|terry|owner/i.test(text)) return `${record.name} vende provisiones y objetos a los viajeros${games ? ` en ${games}` : ' de Hyrule'}.`;
  if (/carpenter|craftsman|builder|blacksmith|worker|mutoh|gabora|zubora/i.test(text)) return `${record.name} participa en los trabajos de construcción y reparación de su comunidad${games ? `, como muestran sus apariciones en ${games}` : ''}.`;
  if (/guard|soldier|knight|warrior|patrol/i.test(text)) return `${record.name} vigila los accesos y participa en la defensa de su región${games ? ` en ${games}` : ''}.`;
  if (/fisher|fishing|angler/i.test(text)) return `${record.name} atiende la pesca y recibe a los visitantes de las aguas de la región${games ? ` en ${games}` : ''}.`;
  if (/musician|singer|tenor|choir|band|dancer|performer|guru-guru/i.test(text)) return `${record.name} es músico y aporta sus melodías a los encuentros de Link${games ? ` en ${games}` : ''}.`;
  if (/ranch|farmer|stable|herder/i.test(text)) return `${record.name} trabaja en el cuidado de los animales y las tareas del rancho${games ? ` en ${games}` : ''}.`;
  if (games) return `${record.name} aparece en ${games}.`;
  return `${record.name} figura entre los registros del compendio de Hyrule.`;
}
const counts = Object.fromEntries(Object.values(roleLabels).map((label) => [label, 0]));
let rewritten = 0;
for (const record of records) {
  const original = englishName(record);
  if (original === 'princess ruto' && record.name === 'Princesa ruto') record.name = 'Princesa Ruto';
  if (original === 'deku princess') record.name = 'Princesa Deku';
  if (original === 'deku butler' && record.name === 'Mayordomo deku') record.name = 'Mayordomo Deku';
  const curated = lore.get(original) || lore.get(displayName(record));
  if (curated) record.description = curated;
  else if (templatePattern.test(String(record.description || ''))) { record.description = inferredLore(record); rewritten++; }
  const merchantName = sets.merchants.has(original) || sets.merchants.has(displayName(record));
  if (merchantName && !/\b(sell|sells|selling|trade|trades|trading|store|shop|venta|vende|vender|comercia|intercambia|intercambio|tienda|negocio|trueque|canjea)\b/i.test(String(record.description || ''))) record.description = `${record.description} En esta entrega vende productos y provisiones a los viajeros.`;
  const role = classify(record);
  record.entity_type = role;
  if (role === 'inhabitant') {
    const race = normalize(record.race);
    const context = `${record.name || ''} ${record.description || ''}`;
    const tribe = inhabitantRaces.get(race) || inhabitantContext.find(([pattern]) => pattern.test(context))?.[1];
    if (tribe) record.entity_label = `HABITANTE / ${tribe}`;
    else delete record.entity_label;
  } else if (['spirit_composer', 'merchant_special', 'soldier_hylian', 'merchant_attendant'].includes(role)) {
    record.entity_label = roleLabels[role];
  } else delete record.entity_label;
  const label = role === 'inhabitant' ? record.entity_label || roleLabels.inhabitant : roleLabels[role];
  counts[label] = (counts[label] || 0) + 1;
}
for (const [category, list] of Object.entries(data)) {
  if (!Array.isArray(list)) continue;
  for (const record of list) {
    let description = String(record.description || '');
    const appearance = description.match(/,?\s+aparece en (.+?)(?:\.|;|$)/i)?.[1]?.trim();
    const games = gameTitles(record).join(', ') || String(record.primary_game || '').trim();
    if (category === 'characters' && /, de raza |y de g[eé]nero (?:masculino|femenino|male|female)/i.test(description)) {
      const context = appearance || (games && games !== 'Saga General' ? games : '');
      description = context ? `${record.name} aparece en ${context}.` : `${record.name} forma parte de los registros de Hyrule.`;
    }
    if (category === 'characters' && /como parte de la vida de Hyrule\. Sus encuentros y v[ií]nculos/i.test(description)) {
      const context = games && games !== 'Saga General' ? games : appearance?.replace(/ como parte.*$/i, '');
      description = context ? `${record.name} aparece en ${context}.` : `${record.name} forma parte de los registros de Hyrule.`;
    }
    if (category === 'characters' && /no tiene nombre en/i.test(description)) {
      const firstGame = description.match(/aparece en ([^.;]+)[.;]/i)?.[1]?.trim() || (games !== 'Saga General' ? games : '');
      const edition = description.match(/no tiene nombre en ([^.]+)\.?/i)?.[1]?.trim();
      description = `${record.name}${firstGame ? ` aparece en ${firstGame}` : ' aparece en la saga'}${edition ? `; en la edición ${edition} no recibe un nombre propio` : ''}.`;
    }
    record.description = description;
  }
}
const characterAliases = new Map();
for (const character of data.characters || []) {
  for (const alias of [character.name, character.original_name].filter(Boolean)) characterAliases.set(normalize(alias), character);
}
const raceNames = new Map([
  ['hylian', 'hyliana'], ['hyliano', 'hyliana'], ['hyliana', 'hyliana'], ['goron', 'Goron'],
  ['zora', 'Zora'], ['gerudo', 'Gerudo'], ['kokiri', 'Kokiri'], ['korok', 'Kolog'],
  ['kolog', 'Kolog'], ['sheikah', 'Sheikah'], ['rito', 'Orni'], ['orni', 'Orni'],
  ['deku scrub', 'Deku'], ['deku', 'Deku'], ['twili', 'Twili'], ['minish', 'Minish'],
  ['picori', 'Minish'], ['mogma', 'Mogma'], ['subrosian', 'Subrosio'], ['anouki', 'Anouki'],
  ['lokomo', 'Lokomo'], ['zonai', 'Zonai'], ['fairy', 'hada'], ['great fairy', 'Gran Hada'],
  ['castor', 'castor'], ['humano', 'humana'], ['human', 'humana'],
]);
function narrativeFor(record, category) {
  const sourceName = `${record.original_name || ''} ${record.name || ''}`;
  const name = String(record.name || 'Este registro').trim();
  const gameList = gameTitles(record).slice(0, 5);
  const games = gameList.length ? gameList.join(', ') : (String(record.primary_game || '').trim() !== 'Saga General' ? String(record.primary_game).trim() : 'la saga');
  const raceKey = normalize(record.race);
  const race = raceNames.get(raceKey) || String(record.race || '').trim();
  const community = race ? `la comunidad ${race}` : 'las comunidades de Hyrule';
  const place = String(record.location || record.region || record.location_or_console || '').trim();
  const setting = place ? `en ${place}` : `durante ${games}`;
  const key = englishName(record);
  const related = category !== 'characters' && (characterAliases.get(key) || characterAliases.get(displayName(record)));
  if (related && related !== record && related.description && !isMinimalDescription(related.description)) return related.description;

  if (category === 'characters') {
    if (key === 'epona') return `Yegua fiel de Link, reconocible por su velocidad y el vínculo que ambos forjan en sus viajes. En ${games}, permite al héroe recorrer Hyrule y acudir con rapidez a sus aliados.`;
    const jobs = [
      [/juggler|malabarista/i, `Artista callejero que anima las plazas de Hyrule con sus malabares. Sus actuaciones forman parte del ambiente de ${games}.`],
      [/cucco|cuco/i, `Cuidador de los cucos, aves emblemáticas de las aldeas de Hyrule. Su oficio está ligado a la vida cotidiana de ${games}.`],
      [/banker|banquero/i, `Encargado de las finanzas y los depósitos de los viajeros. Su servicio resulta útil para Link durante ${games}.`],
      [/buyer|comprador/i, `Comprador que participa en los intercambios y actividades comerciales de Hyrule. Sus tratos forman parte de la vida cotidiana de ${games}.`],
      [/gallery|galería de tiro/i, `Encargado de una galería de tiro donde los visitantes ponen a prueba su puntería. En ${games}, sus desafíos premian la destreza de Link.`],
      [/professor|cient[ií]fico|scientist/i, `Investigador dedicado al estudio de Hyrule y sus fenómenos. Su trabajo aporta conocimiento a los acontecimientos de ${games}.`],
      [/musician|m[uú]sico|singer|cantor/i, `Músico que comparte sus melodías con los habitantes de Hyrule. Su arte acompaña los encuentros de Link durante ${games}.`],
      [/ranch|granjero|farmer|stable|herder/i, `Trabajador de los ranchos y establos de Hyrule, vinculado al cuidado de sus animales. Su labor da vida a las comunidades de ${games}.`],
      [/carpenter|carpintero|builder|constructor|blacksmith|herrero/i, `Artesano que contribuye a las construcciones y reparaciones de Hyrule. Su oficio sostiene la vida de la región durante ${games}.`],
      [/guard|soldier|soldado|knight|caballero/i, `Guardián encargado de proteger a los habitantes y vigilar su región. Su servicio se desarrolla en el contexto de ${games}.`],
      [/merchant|seller|salesman|vendor|comerciante|vendedor|tienda|shop|owner|propietario/i, `Comerciante o encargado que ofrece bienes y servicios a quienes recorren Hyrule. Su actividad acompaña las aventuras de Link en ${games}.`],
    ];
    const job = jobs.find(([pattern]) => pattern.test(sourceName));
    if (job) return job[1];
    const role = String(record.entity_type || 'inhabitant');
    if (role.startsWith('sage')) return `Sabio vinculado a ${community}, cuya labor protege el equilibrio de Hyrule. Su historia se entrelaza con los acontecimientos de ${games}.`;
    if (role === 'protagonist') return `Héroe que emprende una travesía para proteger Hyrule y a sus habitantes. En ${games}, su valor lo enfrenta a las fuerzas que amenazan el reino.`;
    if (role === 'royalty' || role === 'deku_royalty' || role === 'leader') return `Figura de autoridad dentro de ${community}, responsable de guiar y proteger a su pueblo. Su liderazgo influye en los sucesos de ${games}.`;
    if (role === 'antagonist') return `Fuerza antagonista que pone en peligro a Hyrule y desafía a Link. Su influencia impulsa el conflicto central de ${games}.`;
    if (role === 'enemy' || role === 'fauna_castor') return `Criatura de Hyrule que plantea un desafío a quienes recorren la región. En ${games}, sus encuentros ponen a prueba la atención y destreza de Link.`;
    if (role === 'fauna') return `Criatura del entorno natural de Hyrule, ligada a ${community}. Su presencia da vida a los paisajes y actividades de ${games}.`;
    if (role === 'companion' || role === 'ally' || role === 'deku_advisor') return `Aliado que orienta o auxilia a Link en su recorrido. Su vínculo con ${community} aporta una perspectiva propia a los acontecimientos de ${games}.`;
    if (role === 'merchant') return `Comerciante que atiende a los viajeros de Hyrule y ofrece recursos para sus aventuras. Su actividad se desarrolla durante ${games}.`;
    if (role === 'artisan') return `Artesano de ${community} cuyo oficio contribuye a la vida del reino. Su trabajo se vincula con los sucesos de ${games}.`;
    const style = [...name].reduce((sum, char) => sum + char.codePointAt(0), 0) % 3;
    if (style === 0) return `Habitante de ${community} cuya vida transcurre ${setting}. Sus encuentros retratan las comunidades que Link conoce en su viaje.`;
    if (style === 1) return `Integrante de ${community}, con vínculos en ${games}. Su presencia aporta contexto a las costumbres y relaciones de Hyrule.`;
    return `Vecino de Hyrule ligado a ${games}${race ? ` y a ${community}` : ''}. Su historia acompaña la vida cotidiana que rodea la misión de Link.`;
  }
  if (category === 'items') {
    if (/sword|espada|scimitar|cimitarra|blade|hoja/i.test(sourceName)) return `Arma de filo que amplía las opciones de combate de Link. En ${games}, su uso resulta clave para enfrentar a los enemigos y proteger a sus aliados.`;
    if (/shield|escudo/i.test(sourceName)) return `Equipo defensivo que ayuda a Link a resistir ataques durante sus viajes. Su utilidad se pone a prueba en los desafíos de ${games}.`;
    if (/bottle|vasija|jar|container/i.test(sourceName)) return `Recipiente de aventura que permite guardar objetos o sustancias útiles para el camino. Link puede aprovecharlo para resolver situaciones y prepararse en ${games}.`;
    if (/bow|arco|arrow|flecha|slingshot|tirachinas/i.test(sourceName)) return `Arma de proyectiles que recompensa la puntería y permite alcanzar objetivos a distancia. Forma parte de las herramientas de Link en ${games}.`;
    if (/compass|br[uú]jula|map/i.test(sourceName)) return `Instrumento de exploración que ayuda a orientarse y descubrir secretos. Facilita los recorridos de Link por las zonas de ${games}.`;
    if (/juice|jugo|potion|poci[oó]n|food|soup|sopa/i.test(sourceName)) return `Provisión consumible que ofrece apoyo durante la aventura. Link puede recurrir a ella para continuar su recorrido por ${games}.`;
    if (/mask|m[aá]scara/i.test(sourceName)) return `Objeto mágico que altera la forma de interactuar con el mundo y sus habitantes. Su poder abre nuevas posibilidades para Link en ${games}.`;
    if (/emblem|emblema|trophy|trofeo|medal|medalla/i.test(sourceName)) return `Símbolo que representa un vínculo, logro o pertenencia dentro de Hyrule. En ${games}, su valor conecta a Link con los desafíos de la aventura.`;
    return `Objeto de aventura que amplía las posibilidades de exploración o combate de Link. Su utilidad se descubre a través de los desafíos de ${games}.`;
  }
  if (category === 'monsters' || category === 'bosses') {
    const kind = category === 'bosses' ? 'jefe' : 'criatura hostil';
    const weakness = String(record.weakness || '').trim();
    return `${name} es ${kind} que amenaza a quienes recorren ${place || 'Hyrule'} durante ${games}. ${weakness ? `Su punto débil es ${weakness}.` : 'Para vencerlo, Link debe observar sus movimientos y elegir el momento adecuado para atacar.'}`;
  }
  if (category === 'dungeons') {
    const kind = /temple|templo|palace|palacio/i.test(sourceName) ? 'templo' : 'mazmorra';
    return `${name} es un ${kind} de ${place || 'Hyrule'} que pone a prueba la orientación y el ingenio de Link. Sus salas y obstáculos conducen a los secretos de ${games}.`;
  }
  if (category === 'places') {
    const kind = /village|pueblo|town|ciudad|city/i.test(sourceName) ? 'asentamiento' : /forest|bosque|wood/i.test(sourceName) ? 'bosque' : /mountain|montaña|mount/i.test(sourceName) ? 'región montañosa' : /temple|templo|palace|palacio|castle|castillo/i.test(sourceName) ? 'recinto histórico' : 'lugar';
    return `${name} es ${kind} de ${place || 'Hyrule'}, ligado a ${games}. Sus rasgos y habitantes dan forma a los recorridos y acontecimientos de la aventura.`;
  }
  return `${name} forma parte de los registros de ${games}. Su ficha reúne su vínculo con el mundo y los acontecimientos de Hyrule.`;
}
for (const [category, list] of Object.entries(data)) {
  if (!Array.isArray(list)) continue;
  for (const record of list) {
    if (!isMinimalDescription(record.description)) continue;
    record.description = narrativeFor(record, category);
    enrichedMinimums++;
  }
}
for (const [category, localRecords] of Object.entries(data)) {
  if (!Array.isArray(localRecords) || !Array.isArray(cache.collections[category])) continue;
  const byId = new Map(localRecords.map((record) => [record.id, record]));
  for (const record of cache.collections[category]) {
    const local = byId.get(record.id);
    if (!local) continue;
    record.name = local.name;
    record.description = local.description;
    if (local.entity_type) record.entity_type = local.entity_type;
    else delete record.entity_type;
    if (local.entity_label) record.entity_label = local.entity_label;
    else delete record.entity_label;
  }
}
const remainingMinimums = Object.entries(data).flatMap(([category, list]) => Array.isArray(list) ? list.filter((record) => isMinimalDescription(record.description)).map((record) => `${category}:${record.id}`) : []);
const recordCountAfter = Object.values(data).reduce((sum, list) => sum + (Array.isArray(list) ? list.length : 0), 0);
const visibleCountAfter = Object.values(data).reduce((sum, list) => sum + (Array.isArray(list) ? list.filter((record) => /^https?:\/\//i.test(String(record.image || ''))).length : 0), 0);
if (recordCountAfter !== recordCountBefore || visibleCountAfter !== visibleCountBefore) throw new Error('La edición alteró el conteo de registros o imágenes visibles; se canceló el guardado.');
if (remainingMinimums.length) throw new Error(`Quedan ${remainingMinimums.length} fichas mínimas; se canceló el guardado.`);
await writeFile(dataPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
await writeFile(cachePath, `${JSON.stringify(cache, null, 2)}\n`, 'utf8');
console.log('Etiquetas:', JSON.stringify(counts));
console.log('Fichas mínimas encontradas al inicio:', minimalBefore.length);
console.log('Fichas mínimas enriquecidas:', enrichedMinimums);
console.log('Fichas mínimas restantes en las 8 categorías:', remainingMinimums.length);
console.log(`Total de registros: ${recordCountAfter} (antes: ${recordCountBefore}); visibles con imagen: ${visibleCountAfter} (antes: ${visibleCountBefore})`);
console.log('Descripciones editoriales corregidas:', rewritten);
console.log('Plantillas editoriales restantes:', Object.values(data).flat().filter((r) => r && typeof r.description === 'string' && templatePattern.test(r.description)).length);
console.log('Patrones de raza/género/plantilla/nombre sin nombre restantes:', records.filter((r) => /, de raza |y de g[eé]nero (?:masculino|femenino|male|female)|como parte de la vida de Hyrule\. Sus encuentros y v[ií]nculos|no tiene nombre en/i.test(String(r.description || ''))).length);
console.log('Nombres con punto final restantes:', records.filter((r) => /\.$/.test(String(r.name || ''))).length);
