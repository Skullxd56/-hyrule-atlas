import fs from 'node:fs/promises';
const p='C:/Users/marti/OneDrive/Documentos/Api-Zelda/frontend/src/components/HeroEmblem.astro';
let s=await fs.readFile(p,'utf8');
function replaceSvg(source,selector,lines){const start=source.indexOf('<svg class="'+selector);const end=source.indexOf('</svg>',start);if(start<0||end<0)throw Error('SVG not found: '+selector);return source.slice(0,start)+lines.join('\n')+source.slice(end+6);}
s=replaceSvg(s,'hero-rune-ring',[
'<svg class="hero-rune-ring absolute inset-0 m-auto w-80 h-80 max-w-full max-h-full sm:w-96 sm:h-96" viewBox="0 0 400 400" fill="none" aria-hidden="true">',
'  <circle cx="200" cy="200" r="176" stroke="#D4AF37" stroke-width="1" />',
'  <circle cx="200" cy="200" r="164" stroke="#D4AF37" stroke-width="0.8" />',
'  <circle cx="200" cy="200" r="136" stroke="#D4AF37" stroke-width="0.8" stroke-dasharray="2 6" />',
'  <g fill="#D4AF37" aria-hidden="true">',
'    <polygon points="200,18 206,24 200,30 194,24" />',
'    <polygon points="376,194 382,200 376,206 370,200" />',
'    <polygon points="200,370 206,376 200,382 194,376" />',
'    <polygon points="18,200 24,194 30,200 24,206" />',
'  </g>',
'</svg>'
]);
s=replaceSvg(s,'hero-triforce',[
'<svg class="hero-triforce absolute inset-0 m-auto w-full h-full" viewBox="0 0 400 400" fill="none" role="group" aria-label="Fragmentos de la Trifuerza">',
'  <polygon data-triforce-piece="power" title="Trifuerza del Poder" points="200,84 149.77,171 250.23,171" fill="#D4AF37" class="idle-pulse cursor-pointer outline-none focus:outline-none transition-transform duration-200 hover:scale-[1.05] hover:brightness-110" style="transform-box: fill-box; transform-origin: center; outline: none;" role="button" tabindex="0" aria-label="Trifuerza del Poder, Diosa Din" />',
'  <polygon data-triforce-piece="wisdom" title="Trifuerza de la Sabiduría" points="149.77,171 99.54,258 200,258" fill="#D4AF37" class="idle-pulse cursor-pointer outline-none focus:outline-none transition-transform duration-200 hover:scale-[1.05] hover:brightness-110" style="transform-box: fill-box; transform-origin: center; outline: none;" role="button" tabindex="0" aria-label="Trifuerza de la Sabiduría, Diosa Nayru" />',
'  <polygon data-triforce-piece="courage" title="Trifuerza del Valor" points="250.23,171 200,258 300.46,258" fill="#D4AF37" class="idle-pulse cursor-pointer outline-none focus:outline-none transition-transform duration-200 hover:scale-[1.05] hover:brightness-110" style="transform-box: fill-box; transform-origin: center; outline: none;" role="button" tabindex="0" aria-label="Trifuerza del Valor, Diosa Farore" />',
'</svg>'
]);
s=s.replace('.hero-triforce{display:block;width:256px;height:224px;max-width:100%;max-height:100%;overflow:visible;}', '.hero-triforce{display:block;width:100%;height:100%;max-width:100%;max-height:100%;overflow:visible;}');
s=s.replace('  @media(min-width:640px){.hero-triforce{width:288px;height:256px}}\n','');
s=s.replace('.hero-triforce{width:min(256px,100%);height:auto;aspect-ratio:200/174}', '');
if(s.includes('translate(0 -8)')||s.includes('hero-triforce{width:256px'))throw Error('Old offset/size remains');
await fs.writeFile(p,s,'utf8');
console.log('Aro y Trifuerza usan viewBox 400x400, centro (200,200), sin traslación.');
