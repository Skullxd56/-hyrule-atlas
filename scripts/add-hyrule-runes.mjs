import fs from 'node:fs/promises';
import path from 'node:path';
const root='C:/Users/marti/OneDrive/Documentos/Api-Zelda/frontend/src/';
const runeLib=String.raw`export type RuneCategory = 'games' | 'characters' | 'items' | 'monsters' | 'bosses' | 'dungeons' | 'places' | 'staff';

const symbols: Record<RuneCategory, string> = {
  games: '<path d="M60 16 38 54h44L60 16Zm0 40L38 94h44L60 56Zm-22-2L16 90h44L38 54Zm44 0L60 90h44L82 54Z"/>',
  characters: '<path d="M14 60Q60 18 106 60 60 102 14 60Z"/><circle cx="60" cy="60" r="17"/><path d="M60 78v25l-8-9m8-16 8 10M37 40l-7-9m20 1-3-12m26 12 3-12m12 20 7-9"/>',
  items: '<path d="M60 13 68 42 91 58 72 62 60 108 48 62 29 58 52 42 60 13Z"/><path d="M45 70 33 84h54L75 70M60 28v63"/>',
  monsters: '<path d="M18 39 33 22l12 18 15-13 15 13 12-18 15 17-8 44-34 20-34-20-8-44Z"/><path d="m37 57 14 12-14 8m46-20L69 69l14 8M47 90l13-8 13 8"/>',
  bosses: '<path d="m60 12 13 23 27-4-10 26 18 20-27 4-11 25-20-18-26 10 4-27-23-15 24-13 2-27 25 14 24-12Z"/><circle cx="60" cy="60" r="15"/>',
  dungeons: '<path d="M18 18h30v10H28v20H18zm84 0v30H92V28H72V18zM18 102V72h10v20h20v10zm84 0H72V92h20V72h10z"/><path d="M40 40h40v10H50v20h30v10H40V60h30V50H40z"/>',
  places: '<path d="m13 90 25-44 15 23 17-34 37 55H13Z"/><path d="M60 37c-12 0-21 9-21 21 0 17 21 37 21 37s21-20 21-37c0-12-9-21-21-21Z"/><circle cx="60" cy="58" r="6"/>',
  staff: '<path d="M31 95 82 28l11 8-51 67-14 5 3-13Z"/><path d="m76 35 11 8M27 88l11 8M85 22l13 10-6 8-13-10z"/><path d="M23 107h74"/>',
};
export function categoryRuneSvg(category: RuneCategory) {
  const path = symbols[category] || symbols.games;
  return '<svg class="rune-watermark-svg" viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
}
`;
await fs.writeFile(root+'lib/runes.ts',runeLib,'utf8');

const layoutPath=root+'layouts/Layout.astro';
let layout=await fs.readFile(layoutPath,'utf8');
const bg=String.raw`<div class="hyrule-rune-backdrop fixed inset-0 z-0 pointer-events-none" aria-hidden="true">
    <svg class="h-full w-full opacity-[0.07]" viewBox="0 0 720 640" preserveAspectRatio="xMidYMid slice" fill="none">
      <defs><pattern id="hyrule-sacred-runes" width="720" height="640" patternUnits="userSpaceOnUse">
        <g stroke="#D4AF37" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">
          <path d="M0 104h74l24 24h62m-50-24 22-22h54m-112 22v60l26 26v50m-26-26h60l18 18h58"/>
          <path d="M720 425h-76l-22-22h-62m44 22-20 20h-50m166-20v-62l-24-24v-45m24 24h-58l-20-20h-57"/>
          <path d="M365 0v60l24 24v32m-24-24h-54l-18 18v44m427 170h-54l-24 24v42"/>
          <path d="M0 510h84l22-22h45m-45 22v56l22 22h52M540 0v70l-20 20v42m20-20h65l22 22v44"/>
          <path d="M90 310h52l20 20h38m300-188h-40l-20 20h-40m150 245h-62l-20-20h-45"/>
        </g>
        <g stroke="#D4AF37" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <g transform="translate(112 91)"><path d="M0 30Q38-3 76 30 38 63 0 30Z"/><circle cx="38" cy="30" r="12"/><path d="M38 42v20m-8-8 8 8 8-8M18 11 13 2m21 5-2-10m23 14 6-8"/></g>
          <g transform="translate(470 86)"><path d="M40 0 18 39h44L40 0Zm0 41-22 39h44L40 41Z"/></g>
          <g transform="translate(500 310)"><circle cx="22" cy="22" r="11"/><circle cx="54" cy="22" r="11"/><circle cx="38" cy="50" r="11"/></g>
          <g transform="translate(104 430)"><path d="M40 2C21 2 9 14 9 29c0 22 31 47 31 47s31-25 31-47C71 14 59 2 40 2Z"/><circle cx="40" cy="28" r="8"/><circle cx="24" cy="20" r="3"/><circle cx="56" cy="20" r="3"/></g>
          <g transform="translate(350 460)"><path d="m28 0 7 7-7 7-7-7 7-7Zm35 42 7 7-7 7-7-7 7-7ZM5 57l7 7-7 7-7-7 7-7Z"/></g>
          <path d="m602 182 11 11-11 11-11-11 11-11ZM257 515l10 10-10 10-10-10 10-10Z"/>
          <path d="m276 118 9 16h-18zM638 473l9 16h-18zM78 276l9 16H69z"/>
        </g>
      </pattern></defs>
      <rect width="100%" height="100%" fill="url(#hyrule-sacred-runes)"/>
    </svg>
  </div>`;
if(!layout.includes('hyrule-rune-backdrop')){
  layout=layout.replace('<body>', '<body>\n  '+bg+'\n  <div class="relative z-10">');
  layout=layout.replace('  </body>', '  </div>\n  </body>');
  await fs.writeFile(layoutPath,layout,'utf8');
}

const mediaPath=root+'components/RecordMedia.astro';
let media=await fs.readFile(mediaPath,'utf8');
media=media.replace("import type { ZeldaRecord } from '../lib/zelda';", "import type { ZeldaRecord, Category } from '../lib/zelda';\nimport { categoryRuneSvg } from '../lib/runes';");
media=media.replace('interface Props { record: ZeldaRecord; detail?: boolean }','interface Props { record: ZeldaRecord; detail?: boolean; category?: Category }');
media=media.replace('const { record, detail = false } = Astro.props;',"const { record, detail = false, category = 'games' } = Astro.props;");
media=media.replace('<div class={mediaFrameClasses(detail)} data-record-media role="img" aria-label={record.name}>','<div class={mediaFrameClasses(detail)} data-record-media data-rune-category={category} role="img" aria-label={record.name}>\n  <div class="record-rune-mark" aria-hidden="true" set:html={categoryRuneSvg(category)}></div>\n  <span class="record-rune-corner record-rune-corner--tl" aria-hidden="true">◆</span><span class="record-rune-corner record-rune-corner--tr" aria-hidden="true">△</span><span class="record-rune-corner record-rune-corner--bl" aria-hidden="true">△</span><span class="record-rune-corner record-rune-corner--br" aria-hidden="true">◆</span>');
await fs.writeFile(mediaPath,media,'utf8');

const cardPath=root+'components/RecordCard.astro';
let card=await fs.readFile(cardPath,'utf8').then(s=>s.replace('<RecordMedia record={record} />','<RecordMedia record={record} category={category} />'));
await fs.writeFile(cardPath,card,'utf8');
const detailPath=root+'pages/[category]/[id].astro';
let detail=await fs.readFile(detailPath,'utf8');
detail=detail.replace("const label = isCategory(category) ? categories[category] : 'Catálogo';", "const label = isCategory(category) ? categories[category] : 'Catálogo';\nconst recordCategory = isCategory(category) ? category : 'games';");
detail=detail.replace('<RecordMedia record={record} detail />','<RecordMedia record={record} category={recordCategory} detail />');
await fs.writeFile(detailPath,detail,'utf8');

const mediaLib=root+'lib/media.ts';
let lib=await fs.readFile(mediaLib,'utf8');
lib=lib.replace("import type { ZeldaRecord } from './zelda';", "import type { ZeldaRecord, Category } from './zelda';\nimport { categoryRuneSvg } from './runes';");
lib=lib.replace('export function createRecordMedia(record: ZeldaRecord) {',"export function createRecordMedia(record: ZeldaRecord, category: Category = 'games') {");
lib=lib.replace("root.dataset.recordMedia = ''; root.setAttribute('role', 'img');", "root.dataset.recordMedia = ''; root.dataset.runeCategory = category; root.setAttribute('role', 'img');");
lib=lib.replace("const fallback = document.createElement('div'); fallback.className = 'media-fallback';", "const rune = document.createElement('div'); rune.className = 'record-rune-mark'; rune.setAttribute('aria-hidden', 'true'); rune.innerHTML = categoryRuneSvg(category); root.append(rune);\n  for (const [position, glyph] of [['tl','◆'],['tr','△'],['bl','△'],['br','◆']]) { const corner = document.createElement('span'); corner.className = 'record-rune-corner record-rune-corner--' + position; corner.setAttribute('aria-hidden','true'); corner.textContent = glyph; root.append(corner); }\n  const fallback = document.createElement('div'); fallback.className = 'media-fallback';");
await fs.writeFile(mediaLib,lib,'utf8');

const indexPath=root+'pages/index.astro';
let index=await fs.readFile(indexPath,'utf8');
index=index.replace('createRecordMedia(record), element(', 'createRecordMedia(record, recordCategory), element(');
await fs.writeFile(indexPath,index,'utf8');

const cssPath=root+'styles/global.css';
let css=await fs.readFile(cssPath,'utf8');
css+='\n/* Runas de Hyrule: capa ambiental y sellos de categoría en los medios del compendio. */\n.hyrule-rune-backdrop{overflow:hidden}.hyrule-rune-backdrop svg{display:block}\n.record-media{isolation:isolate}\n.record-rune-mark{position:absolute;inset:0;z-index:0;display:grid;place-items:center;pointer-events:none;color:#D4AF37;opacity:.08;transition:opacity .35s ease,filter .35s ease}\n.record-rune-mark svg{display:block;width:72%;height:72%;max-width:250px;max-height:250px}\n.record-card:hover .record-rune-mark,.record-media:hover .record-rune-mark{opacity:.18;filter:drop-shadow(0 0 14px #D4AF3770)}\n.record-media .media-fallback{position:relative;z-index:1}\n.record-rune-corner{position:absolute;z-index:2;pointer-events:none;color:#D4AF37;opacity:.46;font-size:10px;line-height:1;text-shadow:0 0 8px #D4AF3740}\n.record-rune-corner--tl{top:10px;left:10px}.record-rune-corner--tr{top:10px;right:10px}.record-rune-corner--bl{bottom:10px;left:10px}.record-rune-corner--br{bottom:10px;right:10px}\n@media(prefers-reduced-motion:reduce){.record-rune-mark{transition:none}}\n';
await fs.writeFile(cssPath,css,'utf8');
console.log('Runas globales y marcas de las ocho categorías aplicadas; HeroEmblem no fue modificado.');
