import fs from 'node:fs/promises';
const root='C:/Users/marti/OneDrive/Documentos/Api-Zelda';
const dataDir=root+'/backend/src/data', scriptDir=root+'/scripts';
const paths={fan:dataDir+'/fanapisCache.json',images:dataDir+'/zelda.json',local:dataDir+'/localRecords.json',nameCache:scriptDir+'/name-translation-cache.json',descCache:scriptDir+'/translation-cache.json',raw:dataDir+'/sync-progress'};
const categories=['games','characters','items','monsters','bosses','dungeons','places','staff'];
const fan=JSON.parse(await fs.readFile(paths.fan,'utf8'));
const images=JSON.parse(await fs.readFile(paths.images,'utf8'));
const local=JSON.parse(await fs.readFile(paths.local,'utf8').catch(()=>'{ }'));
const nameCache=JSON.parse(await fs.readFile(paths.nameCache,'utf8').catch(()=>'{ }'));
const descCache=JSON.parse(await fs.readFile(paths.descCache,'utf8').catch(()=>'{ }'));
const imageCachePath=scriptDir+'/fandom-image-cache.json';
const imageCache=JSON.parse(await fs.readFile(imageCachePath,'utf8').catch(()=>'{ }'));
const normName=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').replace(/[^a-z0-9]+/g,' ').trim();
function imageKey(value){try{const u=new URL(value);let p=decodeURIComponent(u.pathname).replace('/thumb/','/').replace(/\/revision\/latest.*$/i,'').replace(/\/scale-to-width-down\/\d+$/i,'');const parts=p.split('/');if(parts.length>2&&/^\d+px-/i.test(parts.at(-1)))parts.pop();const host=u.hostname.toLowerCase().replace(/^www\./,'').replace(/^m\./,'');return host+p.replaceAll(' ','_').toLowerCase()}catch{return''}}
const capitalize=value=>{const s=String(value||'').trim();return s?Array.from(s)[0].toLocaleUpperCase('es')+Array.from(s).slice(1).join(''):s};
const specialNames=new Map([['Cremia','Cremia'],['crema','Cremia'],['Miel y cariño','Honey y Darling'],['Honey and Darling','Honey y Darling']]);
const properProtected=new Set(['Link','Zelda','Ganondorf','Ganon','Sheik','Impa','Saria','Darunia','Ruto','Nabooru','Navi','Epona','Tingle','Midna','Fi','Ghirahim','Zant','Vaati','Skull Kid','Malon','Talon','Ingo','Kaepora Gaebora','Honey','Darling']);
const getTranslatedName=(name,category)=>{if(category==='staff')return name; if(specialNames.has(name))return specialNames.get(name);if(properProtected.has(name))return name;return capitalize(nameCache[name]||name)};
const template=/Su ficha reúne sus apariciones|Su entrada lo sitúa dentro del elenco|Su registro reúne las apariciones/i;
const typeEs={games:'juego',characters:'personaje',items:'objeto',monsters:'criatura',bosses:'jefe',dungeons:'mazmorra',places:'lugar',staff:'profesional'};
const gameNames=new Map((fan.collections.games||[]).map(r=>[r.id,r.name]));
function relatedGames(record){const refs=[...(record.games||[]),...(record.appearances||[])],out=[];for(const ref of refs){if(typeof ref==='string'){const id=ref.split('/').filter(Boolean).at(-1);if(gameNames.has(id))out.push(gameNames.get(id));else if(!/^https?:/i.test(ref))out.push(ref)}else if(ref?.name)out.push(ref.name)}return[...new Set(out)].slice(0,3)}
function generatedDescription(record,category){const name=record.name, games=relatedGames(record), where=games.length?games.join(', '):'la saga';const map={games:name+' es una entrega de The Legend of Zelda. La ficha reúne sus datos de publicación, desarrollo y plataforma.',characters:name+' es un personaje del universo de The Legend of Zelda'+(games.length?' que aparece en '+where:'')+'. Su ficha conserva los datos de identidad y las relaciones conocidas en la historia.',items:name+' es un objeto de The Legend of Zelda'+(games.length?' presente en '+where:'')+'. El registro describe su función y mantiene sus referencias de aparición.',monsters:name+' es una criatura adversaria de The Legend of Zelda'+(games.length?' documentada en '+where:'')+'. Su ficha recoge las apariciones y características disponibles.',bosses:name+' es un jefe de The Legend of Zelda'+(games.length?' vinculado a '+where:'')+'. Su registro lo sitúa entre los enfrentamientos de la aventura.',dungeons:name+' es una mazmorra o zona explorable de The Legend of Zelda'+(games.length?' vinculada a '+where:'')+'. La ficha conserva la información de su recorrido y sus referencias.',places:name+' es un lugar del mundo de The Legend of Zelda'+(games.length?' que aparece en '+where:'')+'. Su ubicación y sus relaciones se describen con los datos disponibles.',staff:name+' forma parte del equipo creativo de The Legend of Zelda.'};return map[category]||name+' forma parte del compendio.'}
const oldByCategory=Object.fromEntries(categories.map(c=>[c,new Map((fan.collections[c]||[]).map(r=>[r.id,r]))]));
const imageByCategory=Object.fromEntries(categories.map(c=>[c,new Map((images[c]||[]).map(r=>[r.id,r]))]));
let restored=0,skippedWrongCategory=0;
for(const c of categories){
 const rawDoc=JSON.parse(await fs.readFile(paths.raw+'/'+c+'.json','utf8'));
 const rawRows=rawDoc.records||rawDoc.data||rawDoc;
 const current=oldByCategory[c], combined=[];
 for(const raw of rawRows){
  const prior=current.get(raw.id), imageRow=imageByCategory[c].get(raw.id);
  const sourceName=raw.name||prior?.original_name||prior?.name||'';
  if(c==='places'&&sourceName==='Honey'){skippedWrongCategory++;continue}
  if(c==='characters'&&['Honey','Darling'].includes(sourceName))continue;
  const name=specialNames.get(sourceName)||((c==='characters'&&sourceName==='Honey and Darling')?'Honey y Darling':getTranslatedName(sourceName,c));
  const rawDescription=raw.description||'';
  let description=prior?.description||descCache[rawDescription]||rawDescription;
  if(template.test(description)||!description)description=generatedDescription({...raw,name},c);
  if(description)description=capitalize(description);
  combined.push({...raw,...prior,id:raw.id,name,original_name:sourceName,description,image:imageRow?.image||prior?.image||null});
  if(!prior)restored++;
 }
 if(c==='characters'){
  const couple=combined.find(r=>r.original_name==='Honey and Darling');
  if(couple){couple.name='Honey y Darling';couple.description='Honey y Darling son una pareja que administra un centro de minijuegos en Majora’s Mask. Link puede participar en sus pruebas de tiro y recibir premios si demuestra su puntería. Su retrato compartido representa a ambos personajes.';for(const id of ['5f6d186f246bd9a0809d656c','5f6d186f246bd9a0809d637e'])fan.aliases.characters[id]=couple.id}
 }
 const parent=combined.map((_,i)=>i),find=i=>parent[i]===i?i:(parent[i]=find(parent[i])),join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a};
 const keys=new Map(),ids=new Map();
 combined.forEach((r,i)=>{if(ids.has(r.id))join(i,ids.get(r.id));else ids.set(r.id,i);for(const value of [r.name,r.original_name]){const key=normName(value);if(key){if(keys.has(key))join(i,keys.get(key));else keys.set(key,i)}}});
 const groups=new Map();combined.forEach((r,i)=>{const k=find(i);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)});
 const result=[],nextAliases={...(fan.aliases[c]||{})};let duplicateNames=0;
 for(const group of groups.values()){
  const groupBest=group.some(r=>r.original_name==='Honey and Darling')?group.find(r=>r.original_name==='Honey and Darling'):[...group].sort((a,b)=>String(b.description||'').length-String(a.description||'').length||Object.keys(b).length-Object.keys(a).length)[0];
  const merged={...groupBest};
  for(const r of group){for(const [key,value]of Object.entries(r)){if(Array.isArray(value))merged[key]=[...new Map([...(merged[key]||[]),...value].map(x=>[JSON.stringify(x),x])).values()];else if(key==='description'&&String(value||'').length>String(merged.description||'').length)merged.description=value;else if((merged[key]===undefined||merged[key]===null||merged[key]==='')&&value!==undefined)merged[key]=value}if(r.id!==merged.id)nextAliases[r.id]=merged.id}
  result.push(merged);duplicateNames+=group.length-1;
 }
 const retained=new Set(result.map(r=>r.id));
 for(const old of Object.keys(nextAliases))if(retained.has(old))delete nextAliases[old];
 fan.aliases[c]=nextAliases;fan.collections[c]=result;
 console.log(c+': fuente rehidratada '+result.length+'; fusionados por nombre/id '+duplicateNames);
}
console.log('Registros restaurados desde sync-progress: '+restored+'; Honey mal clasificado omitido en places: '+skippedWrongCategory);
async function lookupBatch(records){
 const titles=records.map(r=>r.original_name||r.name);const url=new URL('https://zelda.fandom.com/api.php');
 url.searchParams.set('action','query');url.searchParams.set('titles',titles.join('|'));url.searchParams.set('prop','pageimages');url.searchParams.set('pithumbsize','600');url.searchParams.set('redirects','1');url.searchParams.set('format','json');
 for(let attempt=0;attempt<6;attempt++){try{const response=await fetch(url,{headers:{'User-Agent':'ApiZeldaIntegrityAudit/1.0 (local project)'}});if(response.status===429){console.warn('Fandom 429: pausa de 15 s');await new Promise(r=>setTimeout(r,15000));continue}if(!response.ok)throw Error('HTTP '+response.status);const json=await response.json(),map=new Map();for(const page of Object.values(json.query?.pages||{})){const image=page.thumbnail?.source||page.original?.source;if(image)map.set(normName(page.title),image)}for(const n of json.query?.normalized||[])if(map.has(normName(n.to)))map.set(normName(n.from),map.get(normName(n.to)));for(const redir of json.query?.redirects||[])if(map.has(normName(redir.to)))map.set(normName(redir.from),map.get(normName(redir.to)));for(const r of records)imageCache[r.original_name||r.name]=map.get(normName(r.original_name||r.name))||null;return}catch(error){console.warn('Error consultando Fandom: '+error.message);if(attempt===5)return;await new Promise(r=>setTimeout(r,2000*(attempt+1)))}}
}
const entries=[];for(const c of categories)for(const r of fan.collections[c])if(r.image&&/^https:\/\//i.test(r.image))entries.push({category:c,record:r});
const groups=new Map();for(const entry of entries){const k=imageKey(entry.record.image);if(!k)continue;const a=groups.get(k)||[];a.push(entry);groups.set(k,a)}
const duplicated=[...groups.values()].filter(a=>a.length>1);const toLookup=new Map();
for(const group of duplicated)for(const entry of group.slice(1)){const n=entry.record.original_name||entry.record.name;if(n&&!Object.hasOwn(imageCache,n))toLookup.set(n,entry.record)}
for(const c of categories)for(const r of fan.collections[c])if(!r.image){const n=r.original_name||r.name;if(n&&!Object.hasOwn(imageCache,n))toLookup.set(n,r)}
console.log('Grupos visuales repetidos detectados: '+duplicated.length+'; posibles consultas Wiki: '+toLookup.size);
const lookupRows=[...toLookup.values()];for(let i=0;i<lookupRows.length;i+=20){await lookupBatch(lookupRows.slice(i,i+20));await fs.writeFile(imageCachePath,JSON.stringify(imageCache,null,2)+'\n','utf8');await new Promise(r=>setTimeout(r,1200));console.log('Consultados '+Math.min(i+20,lookupRows.length)+' / '+lookupRows.length)}
const imageById=Object.fromEntries(categories.map(c=>[c,new Map()]));
for(const group of groups.values()){
 const ordered=[...group].sort((a,b)=>categories.indexOf(a.category)-categories.indexOf(b.category));
 for(let i=1;i<ordered.length;i++){const e=ordered[i],n=e.record.original_name||e.record.name;const candidate=imageCache[n];if(candidate&&imageKey(candidate)!==imageKey(ordered[0].record.image))e.record.image=candidate;else e.record.image=null}
}
const used=new Set();let duplicateImageResolved=0,duplicateImageHidden=0;
for(const c of categories)for(const r of fan.collections[c]){if(!r.image)continue;const k=imageKey(r.image);if(!used.has(k)){used.add(k);imageById[c].set(r.id,r.image);continue}const candidate=imageCache[r.original_name||r.name],ck=candidate&&imageKey(candidate);if(candidate&&ck&&!used.has(ck)){r.image=candidate;used.add(ck);imageById[c].set(r.id,candidate);duplicateImageResolved++}else{r.image=null;duplicateImageHidden++}}
for(const c of categories){
 const byId=new Map(fan.collections[c].map(r=>[r.id,r]));
 images[c]=(images[c]||[]).filter(r=>byId.has(r.id)).map(r=>{const f=byId.get(r.id);return{...r,...f,image:f.image||null,name:f.name,original_name:f.original_name,description:f.description}});
 const known=new Set(images[c].map(r=>r.id));for(const r of fan.collections[c])if(!known.has(r.id))images[c].push({...r,image:r.image||null});
 if(Array.isArray(local[c])){const byLocalId=new Map(images[c].map(r=>[r.id,r]));local[c]=local[c].map(r=>byLocalId.get(r.id)||r)}
}
for(const c of categories){
 const rows=fan.collections[c],nameSet=new Set(),imageSet=new Set();let dupNames=0,dupImages=0,templates=0;
 for(const r of rows){for(const v of [r.name,r.original_name]){const k=normName(v);if(k&&nameSet.has(k))dupNames++;if(k)nameSet.add(k)}if(r.image){const k=imageKey(r.image);if(k&&imageSet.has(k))dupImages++;if(k)imageSet.add(k)}if(template.test(r.description||''))templates++}
 console.log('AUDIT '+c+': '+rows.length+' registros; nombres duplicados '+dupNames+'; imágenes repetidas '+dupImages+'; plantillas '+templates);
}
const allImages=new Set();let globalDuplicates=0,nameDuplicates=0,templateCount=0;for(const c of categories){const n=new Set();for(const r of fan.collections[c]){const key=normName(r.name);if(key&&n.has(key))nameDuplicates++;n.add(key);if(r.image){const k=imageKey(r.image);if(allImages.has(k))globalDuplicates++;allImages.add(k)}if(template.test(r.description||''))templateCount++}}
console.log('AUDIT GLOBAL: duplicados de nombre '+nameDuplicates+'; imágenes repetidas entre categorías '+globalDuplicates+'; plantillas antiguas '+templateCount+'; imágenes resueltas '+duplicateImageResolved+'; tarjetas ocultas por colisión '+duplicateImageHidden);
await fs.writeFile(paths.fan,JSON.stringify(fan,null,2)+'\n','utf8');
await fs.writeFile(paths.images,JSON.stringify(images,null,2)+'\n','utf8');
await fs.writeFile(paths.local,JSON.stringify(local,null,2)+'\n','utf8');

