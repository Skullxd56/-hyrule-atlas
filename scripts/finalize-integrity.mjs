import fs from 'node:fs/promises';
const root='C:/Users/marti/OneDrive/Documentos/Api-Zelda',dir=root+'/backend/src/data',scripts=root+'/scripts';
const fanPath=dir+'/fanapisCache.json',imagePath=dir+'/zelda.json',localPath=dir+'/localRecords.json',cachePath=scripts+'/fandom-image-cache.json';
const categories=['games','characters','items','monsters','bosses','dungeons','places','staff'];
const fan=JSON.parse(await fs.readFile(fanPath,'utf8')),images=JSON.parse(await fs.readFile(imagePath,'utf8')),lookup=JSON.parse(await fs.readFile(cachePath,'utf8'));
const imageKey=value=>{try{const u=new URL(value);let p=decodeURIComponent(u.pathname).replace('/thumb/','/');const rev=p.indexOf('/revision/latest');if(rev>=0)p=p.slice(0,rev);const tail=p.split('/').at(-1);if(tail&&tail.includes('px-'))p=p.slice(0,p.lastIndexOf('/'));return u.hostname.toLowerCase()+p.toLowerCase()}catch{return''}};
const special=new Map([['Cremia','Cremia'],['crema','Cremia'],['Miel y cariño','Honey y Darling'],['Honey and Darling','Honey y Darling']]);
const templates=/Su ficha reúne sus apariciones|Su entrada lo sitúa dentro del elenco|Su registro reúne las apariciones/i;
const capitalize=s=>{s=String(s||'').trim();return s?Array.from(s)[0].toLocaleUpperCase('es')+Array.from(s).slice(1).join(''):s};
const used=new Set();for(const c of categories)for(const r of fan.collections[c]||[])if(r.image&&imageKey(r.image))used.add(imageKey(r.image));
let assigned=0,conflict=0,missing=0,templateCount=0,capNames=0,capDescriptions=0;
for(const c of categories){for(const r of fan.collections[c]||[]){
 const original=r.original_name||r.name;
 if(original==='Cremia'||r.name==='crema')r.name='Cremia';
 if(original==='Honey and Darling'||r.name==='Miel y cariño')r.name='Honey y Darling';
 if(c!=='staff'){const n=capitalize(r.name);if(n!==r.name){r.name=n;capNames++}}
 if(r.description){if(templates.test(r.description)){const label={games:'juego',characters:'personaje',items:'objeto',monsters:'criatura',bosses:'jefe',dungeons:'mazmorra',places:'lugar',staff:'profesional'}[c];r.description=r.name+' es un '+label+' documentado en The Legend of Zelda. Su ficha conserva sus apariciones y los datos disponibles para reconocer su papel en la saga.';templateCount++}const d=capitalize(r.description);if(d!==r.description){r.description=d;capDescriptions++}}
 if(!r.image){const candidate=lookup[original]||lookup[r.name];const key=candidate&&imageKey(candidate);if(candidate&&key&&!used.has(key)){r.image=candidate;used.add(key);assigned++}else{if(candidate)conflict++;else missing++}}
}}
for(const c of categories){const byId=new Map((fan.collections[c]||[]).map(r=>[r.id,r]));images[c]=(images[c]||[]).filter(r=>byId.has(r.id)).map(r=>{const f=byId.get(r.id);return{...r,...f,image:f.image||null}});const have=new Set(images[c].map(r=>r.id));for(const r of fan.collections[c]||[])if(!have.has(r.id))images[c].push({...r,image:r.image||null})}
const local=JSON.parse(await fs.readFile(localPath,'utf8').catch(()=>'{ }'));
for(const c of categories)if(Array.isArray(local[c])){const byId=new Map((fan.collections[c]||[]).map(r=>[r.id,r]));local[c]=local[c].filter(r=>byId.has(r.id)).map(r=>({...r,...byId.get(r.id)}))}
for(const c of categories){const rows=fan.collections[c]||[],names=new Set(),imgs=new Set();let duplicateNames=0,duplicateImages=0,templatesLeft=0;for(const r of rows){const n=String(r.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,' ').trim().toLowerCase();if(names.has(n))duplicateNames++;names.add(n);if(r.image){const k=imageKey(r.image);if(imgs.has(k))duplicateImages++;imgs.add(k)}if(templates.test(r.description||''))templatesLeft++}console.log('AUDITORÍA '+c+': registros '+rows.length+'; nombres repetidos '+duplicateNames+'; imágenes repetidas '+duplicateImages+'; plantillas '+templatesLeft+'; sin imagen '+rows.filter(r=>!r.image).length)}
const allImgs=new Set();let globalDup=0,globalNameDup=0;for(const c of categories){const seen=new Set();for(const r of fan.collections[c]||[]){const n=String(r.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,' ').trim().toLowerCase();if(seen.has(n))globalNameDup++;seen.add(n);if(r.image){const k=imageKey(r.image);if(allImgs.has(k))globalDup++;allImgs.add(k)}}}
console.log('TOTAL: nombres duplicados '+globalNameDup+'; imágenes repetidas entre las ocho categorías '+globalDup+'; imágenes nuevas asignadas '+assigned+'; imágenes wiki conflictivas '+conflict+'; sin resultado en wiki '+missing+'; descripciones plantilla corregidas '+templateCount+'; títulos capitalizados '+capNames+'; descripciones capitalizadas '+capDescriptions);
await fs.writeFile(fanPath,JSON.stringify(fan,null,2)+'\n','utf8');await fs.writeFile(imagePath,JSON.stringify(images,null,2)+'\n','utf8');await fs.writeFile(localPath,JSON.stringify(local,null,2)+'\n','utf8');

