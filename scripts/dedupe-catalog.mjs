import fs from 'node:fs/promises';
const root='C:/Users/marti/OneDrive/Documentos/Api-Zelda';
const paths={fan:root+'/backend/src/data/fanapisCache.json',images:root+'/backend/src/data/zelda.json',local:root+'/backend/src/data/localRecords.json'};
const categories=['games','characters','items','monsters','bosses','dungeons','places','staff'];
const fan=JSON.parse(await fs.readFile(paths.fan,'utf8'));
const images=JSON.parse(await fs.readFile(paths.images,'utf8'));
const aliases=fan.aliases||{};
const imageByCategory=Object.fromEntries(categories.map(c=>[c,new Map((images[c]||[]).map(r=>[r.id,r.image]).filter(([,v])=>typeof v==='string'&&/^https:\/\//i.test(v)))]));
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es').replace(/[^a-z0-9]+/g,' ').trim();
function dedupe(records,category,{useImages=true,preferredIdMap=new Map()}={}){
 const parent=records.map((_,i)=>i), idIndex=new Map(), keys=new Map();
 const find=i=>parent[i]===i?i:(parent[i]=find(parent[i]));
 const join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a};
 records.forEach((r,i)=>{if(preferredIdMap.has(r.id))r.id=preferredIdMap.get(r.id);const id=String(r.id||'');if(id){if(idIndex.has(id))join(i,idIndex.get(id));else idIndex.set(id,i)}
  for(const value of [r.name,r.original_name]){const k=norm(value);if(k){if(keys.has(k))join(i,keys.get(k));else keys.set(k,i)}}
  const image=typeof r.image==='string'&&/^https:\/\//i.test(r.image)?r.image:'';if(useImages&&image){if(keys.has('image:'+image))join(i,keys.get('image:'+image));else keys.set('image:'+image,i)}
 });
 const oldIds=Object.keys(aliases[category]||{});for(const old of oldIds){const to=aliases[category][old];if(idIndex.has(old)&&idIndex.has(to))join(idIndex.get(old),idIndex.get(to))}
 const grouped=new Map();records.forEach((r,i)=>{const k=find(i);if(!grouped.has(k))grouped.set(k,[]);grouped.get(k).push(r)});
 const output=[],idToCanon=new Map(),newAliases={...(aliases[category]||{})};let removed=0;
 for(const group of grouped.values()){
  let best;
  if(category==='characters'&&group.some(r=>r.original_name==='Honey and Darling'))best=group.find(r=>r.original_name==='Honey and Darling');
  else best=[...group].sort((a,b)=>(String(b.description||'').trim().length-String(a.description||'').trim().length)||Object.keys(b).length-Object.keys(a).length)[0];
  const merged={...best};const appearances=new Map();
  for(const r of group){for(const [k,v] of Object.entries(r)){if(Array.isArray(v)){const values=[...(Array.isArray(merged[k])?merged[k]:[]),...v];merged[k]=[...new Map(values.map(x=>[JSON.stringify(x),x])).values()]}else if(k==='description'&&String(v||'').trim().length>String(merged.description||'').trim().length)merged.description=v;else if((merged[k]===undefined||merged[k]===null||merged[k]==='')&&v!==undefined)merged[k]=v}
   if(r.id&&merged.id){idToCanon.set(r.id,merged.id);if(r.id!==merged.id)newAliases[r.id]=merged.id}
  }
  if(category==='characters'&&group.some(r=>r.original_name==='Honey and Darling')){merged.name='Honey y Darling';merged.original_name='Honey and Darling';merged.description='Honey y Darling son una pareja que administra un centro de minijuegos en Majora’s Mask. Link puede participar en sus pruebas de tiro y, si demuestra su puntería, recibir premios. Su retrato compartido corresponde a ambos personajes.'}
  output.push(merged);removed+=group.length-1;
 }
 for(const [old,target] of Object.entries(newAliases)){let cursor=target,seen=new Set();while(newAliases[cursor]&&!seen.has(cursor)){seen.add(cursor);cursor=newAliases[cursor]}newAliases[old]=idToCanon.get(cursor)||cursor}
 aliases[category]=newAliases;
 return {records:output,idToCanon,removed};
}
for(const c of categories){
 let source=fan.collections[c]||[];
 if(c==='characters')for(const r of source)if(r.original_name==='Honey')r.name='Honey';else if(r.original_name==='Darling')r.name='Darling';else if(r.original_name==='Honey and Darling')r.name='Honey y Darling';
 source=source.map(r=>({...r,image:r.image||imageByCategory[c].get(r.id)||null}));
 const result=dedupe(source,c,{useImages:c!=='staff'});fan.collections[c]=result.records;
 const rows=images[c]||[], merged=dedupe(rows,c,{useImages:c!=='staff',preferredIdMap:result.idToCanon});
 const fanById=new Map(fan.collections[c].map(r=>[r.id,r]));
 const aligned=merged.records.map(r=>{const f=fanById.get(r.id);return f?{...r,name:f.name,original_name:f.original_name??r.original_name,description:(String(f.description||'').length>String(r.description||'').length?f.description:r.description),image:r.image||f.image||null}:r});
 images[c]=aligned;
 let localData;try{localData=JSON.parse(await fs.readFile(paths.local,'utf8'))}catch{localData={}}
 if(Array.isArray(localData[c])){const localResult=dedupe(localData[c],c,{useImages:c!=='staff',preferredIdMap:result.idToCanon});localData[c]=localResult.records;await fs.writeFile(paths.local,JSON.stringify(localData,null,2)+'\n','utf8')}
 console.log(c+': fan cache removidos '+result.removed+'; catálogo local removidos '+merged.removed+'; finales '+fan.collections[c].length+'/'+images[c].length);
}
const placeHoney=(fan.collections.places||[]).filter(r=>r.original_name==='Honey'&&/character|personaje/i.test(r.description||''));if(placeHoney.length){const ids=new Set(placeHoney.map(r=>r.id));fan.collections.places=fan.collections.places.filter(r=>!ids.has(r.id));for(const r of images.places||[])if(ids.has(r.id))r.__misassigned=true;images.places=(images.places||[]).filter(r=>!ids.has(r.id));console.log('Honey mal clasificado eliminado de places: '+placeHoney.length)}
fan.aliases=aliases;
await fs.writeFile(paths.fan,JSON.stringify(fan,null,2)+'\n','utf8');
await fs.writeFile(paths.images,JSON.stringify(images,null,2)+'\n','utf8');
console.log('Deduplicación estricta guardada; IDs eliminados preservados como alias.');


