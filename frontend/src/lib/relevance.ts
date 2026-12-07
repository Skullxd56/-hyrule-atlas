import type { Category, ZeldaRecord } from './zelda';

export const featuredNames: Record<Category, string[]> = {
  characters: ["link", "princess zelda", "zelda", "ganondorf", "ganon", "midna", "fi", "navi", "impa", "epona", "tingle", "beedle", "mipha", "revali", "daruk", "urbosa", "sidon", "riju", "yunobo", "teba", "tulin", "sheik", "tetra", "ghirahim", "zant", "skull kid", "majora", "vaati", "ruto", "saria", "darunia", "nabooru", "purah", "master kohga"],
  games: ["the legend of zelda", "zelda ii: the adventure of link", "a link to the past", "link's awakening", "ocarina of time", "majora's mask", "oracle of seasons", "oracle of ages", "the wind waker", "four swords adventures", "the minish cap", "twilight princess", "phantom hourglass", "spirit tracks", "skyward sword", "a link between worlds", "tri force heroes", "breath of the wild", "tears of the kingdom", "echoes of wisdom"],
  items: ["master sword", "triforce", "hylian shield", "ocarina of time", "hookshot", "longshot", "clawshot", "bow", "hero's bow", "light arrow", "bomb", "boomerang", "majora's mask", "sheikah slate", "purah pad", "phantom hourglass", "wind waker", "four sword", "goddess sword", "fierce deity's mask", "mirror shield", "heart container", "rupee"],
  bosses: ["ganon", "ganondorf", "calamity ganon", "demon dragon", "majora", "demise", "vaati", "zant", "ghirahim", "twinrova", "bongo bongo", "phantom ganon", "king dodongo", "gohma", "queen gohma", "volvagia", "morpha", "koloktos", "stallord", "thunderblight ganon", "waterblight ganon", "fireblight ganon", "windblight ganon"],
  monsters: ["bokoblin", "moblin", "lizalfos", "lynel", "octorok", "keese", "chuchu", "stalfos", "redead", "gibdo", "like like", "darknut", "iron knuckle", "wizzrobe", "deku baba", "tektite", "dodongo", "guardian", "hinox", "talus", "molduga", "gleeok"],
  places: ["hyrule", "hyrule castle", "kakariko village", "kokiri forest", "lost woods", "death mountain", "zora's domain", "gerudo valley", "gerudo town", "lake hylia", "temple of time", "lon lon ranch", "clock town", "termina", "skyloft", "great plateau", "korok forest", "hateno village", "tarrey town"],
  dungeons: ["temple of time", "hyrule castle", "forest temple", "fire temple", "water temple", "shadow temple", "spirit temple", "inside the deku tree", "dodongo's cavern", "inside jabu-jabu's belly", "woodfall temple", "snowhead temple", "great bay temple", "stone tower temple", "dragon roost cavern", "forbidden woods", "arbiter's grounds", "snowpeak ruins", "city in the sky", "skyview temple", "ancient cistern"],
  staff: ["shigeru miyamoto", "eiji aonuma", "koji kondo", "takashi tezuka", "hidemaro fujibayashi", "yoshiaki koizumi", "kensuke tanabe", "hajime wakai", "manaka kataoka"],
};

export interface CatalogRecord { record: ZeldaRecord; category: Category }
export function promoteCategoryHighlights(records: CatalogRecord[]): CatalogRecord[] {
  const categoryRank = new Map(Object.keys(featuredNames).map((category, index) => [category, index]));
  const ranks = Object.fromEntries(Object.entries(featuredNames).map(([category, names]) => [category, new Map(names.map((name, index) => [name, index]))])) as Record<Category, Map<string, number>>;
  return records.map((entry, index) => ({ entry, index, rank: ranks[entry.category].get(entry.record.name.trim().toLowerCase()) }))
    .sort((a, b) => {
      if (a.rank !== undefined || b.rank !== undefined) {
        if (a.rank === undefined) return 1;
        if (b.rank === undefined) return -1;
        return categoryRank.get(a.entry.category)! - categoryRank.get(b.entry.category)! || a.rank - b.rank || a.index - b.index;
      }
      return a.index - b.index;
    }).map(({ entry }) => entry);
}
