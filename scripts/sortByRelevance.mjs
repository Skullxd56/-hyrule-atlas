import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dataPath = fileURLToPath(new URL('../backend/src/data/zelda.json', import.meta.url));
const priorities = {
  characters: ["link", "princess zelda", "zelda", "ganondorf", "ganon", "midna", "fi", "navi", "impa", "epona", "tingle", "beedle", "mipha", "revali", "daruk", "urbosa", "sidon", "riju", "yunobo", "teba", "tulin", "sheik", "tetra", "ghirahim", "zant", "skull kid", "majora", "vaati", "ruto", "saria", "darunia", "nabooru", "purah", "master kohga"],
  games: ["the legend of zelda", "zelda ii: the adventure of link", "a link to the past", "link's awakening", "ocarina of time", "majora's mask", "oracle of seasons", "oracle of ages", "the wind waker", "four swords adventures", "the minish cap", "twilight princess", "phantom hourglass", "spirit tracks", "skyward sword", "a link between worlds", "tri force heroes", "breath of the wild", "tears of the kingdom", "echoes of wisdom"],
  items: ["master sword", "triforce", "hylian shield", "ocarina of time", "hookshot", "longshot", "clawshot", "bow", "hero's bow", "light arrow", "bomb", "boomerang", "majora's mask", "sheikah slate", "purah pad", "phantom hourglass", "wind waker", "four sword", "goddess sword", "fierce deity's mask", "mirror shield", "heart container", "rupee"],
  bosses: ["ganon", "ganondorf", "calamity ganon", "demon dragon", "majora", "demise", "vaati", "zant", "ghirahim", "twinrova", "bongo bongo", "phantom ganon", "king dodongo", "gohma", "queen gohma", "volvagia", "morpha", "koloktos", "stallord", "thunderblight ganon", "waterblight ganon", "fireblight ganon", "windblight ganon"],
  monsters: ["bokoblin", "moblin", "lizalfos", "lynel", "octorok", "keese", "chuchu", "stalfos", "redead", "gibdo", "like like", "darknut", "iron knuckle", "wizzrobe", "deku baba", "tektite", "dodongo", "guardian", "hinox", "talus", "molduga", "gleeok"],
  places: ["hyrule", "hyrule castle", "kakariko village", "kokiri forest", "lost woods", "death mountain", "zora's domain", "gerudo valley", "gerudo town", "lake hylia", "temple of time", "lon lon ranch", "clock town", "termina", "skyloft", "great plateau", "korok forest", "hateno village", "tarrey town"],
  dungeons: ["temple of time", "hyrule castle", "forest temple", "fire temple", "water temple", "shadow temple", "spirit temple", "inside the deku tree", "dodongo's cavern", "inside jabu-jabu's belly", "woodfall temple", "snowhead temple", "great bay temple", "stone tower temple", "dragon roost cavern", "forbidden woods", "arbiter's grounds", "snowpeak ruins", "city in the sky", "skyview temple", "ancient cistern"],
  staff: ["shigeru miyamoto", "eiji aonuma", "koji kondo", "takashi tezuka", "hidemaro fujibayashi", "yoshiaki koizumi", "kensuke tanabe", "hajime wakai", "manaka kataoka"],
};

const data = JSON.parse(await readFile(dataPath, 'utf8'));
const compareNames = (a, b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), 'en', { sensitivity: 'base' });
for (const [category, records] of Object.entries(data)) {
  const priorityIndex = new Map((priorities[category] ?? []).map((name, index) => [name, index]));
  data[category] = records.map((record, index) => ({ record, index })).sort((left, right) => {
    const a = left.record; const b = right.record;
    const ap = priorityIndex.get(String(a.name ?? '').trim().toLowerCase());
    const bp = priorityIndex.get(String(b.name ?? '').trim().toLowerCase());
    if (ap !== undefined || bp !== undefined) {
      if (ap === undefined) return 1;
      if (bp === undefined) return -1;
      if (ap !== bp) return ap - bp;
    }
    const aHasImage = a.image !== null;
    const bHasImage = b.image !== null;
    if (aHasImage !== bHasImage) return aHasImage ? -1 : 1;
    if (aHasImage) {
      const byDescription = String(b.description ?? '').length - String(a.description ?? '').length;
      if (byDescription) return byDescription;
    }
    return compareNames(a, b) || left.index - right.index;
  }).map(({ record }) => record);
}
await writeFile(dataPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
console.log(`Ordenadas ${Object.entries(data).map(([category, records]) => `${category}: ${records.length}`).join(', ')}`);
