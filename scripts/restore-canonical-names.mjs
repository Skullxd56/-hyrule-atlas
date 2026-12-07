import fs from 'node:fs/promises';
const dataDir = new URL('../backend/src/data/', import.meta.url);
const fanPath = new URL('fanapisCache.json', dataDir), localPath = new URL('zelda.json', dataDir), cachePath = new URL('../scripts/name-translation-cache.json', import.meta.url);
const read = async u => JSON.parse(await fs.readFile(u, 'utf8'));
const write = async (u, v) => fs.writeFile(u, JSON.stringify(v, null, 2) + '\n', 'utf8');
const categories = ['games','characters','items','monsters','bosses','dungeons','places','staff'];
const protectedNames = new Set('Link|Zelda|Princess Zelda|Ganondorf|Ganon|Sheik|Impa|Saria|Darunia|Ruto|Nabooru|Navi|Epona|Tingle|Midna|Fi|Ghirahim|Zant|Vaati|Skull Kid|Malon|Talon|Ingo|Kaepora Gaebora|Deku Scrub|Business Scrub|Mad Scrub|Bokoblin|Moblin|Lizalfos|Stalfos|Keese|Octorok|ReDead|Redead|Gibdo|Like Like|Skulltula|Gohma|Dodongo|Lynel|Hinox|Talus|Molduga|Gleeok|Wizzrobe|Chuchu|Chu Chu|Darknut|Iron Knuckle|Master Sword|Hylian Shield'.split('|'));
const generic = new Map([['Fishing Hole Man','Encargado del estanque de pesca'],['Temple of Time','Templo del Tiempo']]);
const isCanonical = s => protectedNames.has(s) || /(?:^|\b)(?:Deku Scrub|Business Scrub|Mad Scrub|Bokoblin|Moblin|Lizalfos|Stalfos|Keese|Octorok|ReDead|Redead|Gibdo|Like Like|Skulltula|Gohma|Dodongo|Lynel|Hinox|Talus|Molduga|Gleeok|Wizzrobe|Chuchu|Chu Chu|Darknut|Iron Knuckle)(?:\b|$)/i.test(s);
const fan = await read(fanPath), local = await read(localPath), translations = await read(cachePath).catch(()=>({}));
let restored = 0, repaired = 0; const replacements = new Map();
for (const c of categories) for (const r of fan.collections?.[c] || []) {
 if(c==='staff') continue; const source=String(r.original_name||r.name||'').trim(); const next=generic.get(source)||(isCanonical(source)?source:r.name);
 if(next && next!==r.name){replacements.set(r.name,next);r.name=next;restored++;}
}
for (const c of categories) {
 const byId=new Map((fan.collections?.[c]||[]).map(r=>[r.id,r]));
 for(const r of local[c]||[]){const src=byId.get(r.id);if(src&&c!=='staff'&&src.name!==r.name){replacements.set(r.name,src.name);r.name=src.name;restored++;}}
}
const esc=s=>s.split('').map(ch=>'\\.^$*+?()[]{}|'.includes(ch)?'\\'+ch:ch).join('');
const phraseFixes=[[/Exfoliantes? Deku/giu,'Deku Scrub'],[/Exfoliantes? empresarial(?:es)?/giu,'Business Scrub'],[/matorrales? locos/giu,'Mad Scrub'],[/Bokoblins?/giu,'Bokoblin'],[/Octoroks?/giu,'Octorok'],[/Redeads?/giu,'ReDead'],[/Reanimados?/giu,'ReDead'],[/Gibdos?/giu,'Gibdo'],[/Me gusta(?:s)?(?: me gusta(?:s)?)?/giu,'Like Like'],[/Cráneotulas?/giu,'Skulltula'],[/Gohmas?/giu,'Gohma'],[/Dodongos?/giu,'Dodongo'],[/Enlace(?=\s|$)/giu,'Link'],[/Espada Maestra/giu,'Master Sword'],[/Escudo Hyliano/giu,'Hylian Shield']];
for(const c of categories) for(const r of [...(fan.collections?.[c]||[]),...(local[c]||[])]) {
 if(typeof r.description!=='string') continue; const before=r.description; let text=before;
 for(const [rx,to] of phraseFixes) text=text.replace(rx,to);
 for(const [from,to] of replacements) if(from&&from.length>3&&from!==to) text=text.replace(new RegExp(esc(from),'giu'),to);
 if(c==='characters'&&r.name==='Deku Scrub') text='Los Deku Scrub son criaturas vegetales de aspecto similar a una planta, conocidas por habitar bosques y otras regiones de Hyrule. En distintas aventuras atacan a Link escupiéndole nueces Deku, aunque algunos también comercian o comparten información.';
 if(c==='characters'&&r.name==='Business Scrub') text='Los Business Scrub son una variedad comerciante de Deku Scrub. Atienden puestos en distintas regiones y ofrecen objetos a cambio de rupias, por lo que Link puede encontrarlos como vendedores durante sus viajes.';
 if(c==='characters'&&r.name==='Mad Scrub') text='Los Mad Scrub son una variedad hostil de Deku Scrub que se oculta bajo tierra y sorprende a quienes se acercan. Atacan a Link escupiéndole nueces Deku y suelen volver a esconderse si no son derrotados con rapidez.';
 if(r.name==='Like Like') text='Los Like Like son criaturas cilíndricas que intentan engullir a Link cuando se acerca. En varias entregas pueden retenerlo y dañarle o arrebatarle equipo, así que conviene mantener la distancia y derrotarlos con rapidez.';
 if(text!==before){r.description=text;repaired++;}
}
for(const [source] of Object.entries(translations)){if(protectedNames.has(source)||isCanonical(source))translations[source]=source;else if(generic.has(source))translations[source]=generic.get(source);}
await write(fanPath,fan); await write(localPath,local); await write(cachePath,translations);
console.log('Nombres canónicos actualizados: '+restored); console.log('Descripciones alineadas/reparadas: '+repaired);
for(const n of ['Deku Scrub','Business Scrub','Mad Scrub','Like Like']){const r=[...(fan.collections.characters||[]),...(fan.collections.monsters||[])].find(x=>x.name===n);if(r)console.log(n+': '+r.description);}
