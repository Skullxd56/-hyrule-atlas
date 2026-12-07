import fs from 'node:fs/promises';
const root='C:/Users/marti/OneDrive/Documentos/Api-Zelda/';
const fpath=root+'backend/src/data/fanapisCache.json', lpath=root+'backend/src/data/zelda.json', scriptPath=root+'scripts/translate-names.mjs';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8')), write=async(p,x)=>fs.writeFile(p,JSON.stringify(x,null,2)+'\n');
const fan=await read(fpath), local=await read(lpath); let fixes=0;
const descriptions={
 'Business Scrub':'Los Business Scrub son una variedad comerciante de Deku Scrub. Atienden puestos en distintas regiones y ofrecen objetos a cambio de rupias; Link puede encontrarlos como vendedores durante sus viajes.',
 'Mad Scrub':'Los Mad Scrub son una variedad hostil de Deku Scrub que se oculta bajo tierra y sorprende a quienes se acercan. Atacan a Link escupiéndole nueces Deku y suelen volver a esconderse si no son derrotados con rapidez.'
};
for(const collection of [fan.collections,local]) for(const [category,records] of Object.entries(collection||{})) for(const r of records||[]) {
 const src=r.original_name||''; const canonical=Object.keys(descriptions).find(n=>r.name===n||src===n||(/uniformes médicos comerciales/i.test(r.description||'')&&n==='Business Scrub')||(/Mad Scrubs son enemigos/i.test(r.description||'')&&n==='Mad Scrub'));
 if(canonical){if(r.name!==canonical && category!=='staff')r.name=canonical;r.description=descriptions[canonical];fixes++;}
 if(typeof r.description==='string') r.description=r.description.replace(/uniformes médicos comerciales/giu,'Business Scrub').replace(/uniformes médicos Deku/giu,'Deku Scrub').replace(/matorrales locos/giu,'Mad Scrub');
}
await write(fpath,fan);await write(lpath,local);
let s=await fs.readFile(scriptPath,'utf8');
if(!s.includes('const preserveApiName')){
 const marker='const read=async f=>';
 const protection="const preserveApiName=n=>keep.has(n)||/\\b(?:Deku Scrub|Business Scrub|Mad Scrub|Bokoblin|Moblin|Lizalfos|Stalfos|Keese|Octorok|ReDead|Redead|Gibdo|Like Like|Skulltula|Gohma|Dodongo|Lynel|Hinox|Talus|Molduga|Gleeok|Wizzrobe|Chuchu|Chu Chu|Darknut|Iron Knuckle|Ganondorf|Master Sword|Hylian Shield)\\b/i.test(n);\n";
 s=s.replace(marker,protection+marker);
 s=s.replace('const translated=keep.has(original)?original:(fixed[original]||cache[original]||original);','const translated=preserveApiName(original)?original:(fixed[original]||cache[original]||original);');
 s=s.replace('const tr=n=>restoreLinkName(keep.has(n)?n:(fixed[n]||cache[n]||n));','const tr=n=>preserveApiName(n)?n:restoreLinkName(fixed[n]||cache[n]||n);');
 await fs.writeFile(scriptPath,s,'utf8');
}
console.log('Descripciones curadas corregidas: '+fixes);
for(const n of ['Business Scrub','Mad Scrub']){const r=[...fan.collections.characters,...fan.collections.monsters,...fan.collections.items].find(x=>x.name===n);console.log(n+': '+(r?.description||'no se encontró'));}
console.log('Regla persistente protegida: '+String(s.includes('const preserveApiName')));
