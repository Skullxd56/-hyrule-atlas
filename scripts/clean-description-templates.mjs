import fs from 'node:fs/promises';
const root='C:/Users/marti/OneDrive/Documentos/Api-Zelda';
const fanPath=root+'/backend/src/data/fanapisCache.json';
const files=[fanPath,root+'/backend/src/data/zelda.json',root+'/backend/src/data/localRecords.json'];
const categories=['items','monsters','characters','bosses','dungeons','places','games'];
const fan=JSON.parse(await fs.readFile(fanPath,'utf8'));
const games=new Map((fan.collections.games||[]).map(g=>[g.id,g.name]));
const variants={
items:[
(name,where)=>name+' aparece como objeto en '+where+'. La ficha lo incorpora al repertorio de recursos de esa aventura y conserva sus referencias de aparición.',
(name,where)=>'En '+where+' se registra '+name+', un elemento del inventario de la saga. Su entrada permite consultar las entregas en las que forma parte del recorrido.',
(name,where)=>name+' forma parte de los objetos documentados en '+where+'. El compendio reúne aquí su presencia en el juego y los datos disponibles sobre el elemento.'
],
monsters:[
(name,where)=>name+' es una criatura adversaria registrada en '+where+'. Su presencia amplía los desafíos que el jugador encuentra durante esa aventura.',
(name,where)=>'En '+where+' aparece '+name+' como parte de los peligros del recorrido. Esta ficha conserva sus apariciones y los datos de combate disponibles.',
(name,where)=>name+' figura entre los enemigos documentados de '+where+'. El registro permite ubicar este encuentro dentro del mundo y los desafíos del juego.'
],
characters:[
(name,where)=>name+' forma parte del elenco de '+where+'. Sus apariciones ayudan a retratar a quienes acompañan, orientan o se cruzan con Link durante la aventura.',
(name,where)=>'El personaje '+name+' aparece en '+where+'. Su ficha reúne los datos de identidad y las relaciones que lo conectan con esa historia.',
(name,where)=>name+' es una de las figuras registradas en '+where+'. Su presencia aporta contexto a los habitantes y personajes que Link encuentra en su viaje.'
],
bosses:[
(name,where)=>name+' es un jefe registrado en '+where+'. El enfrentamiento marca uno de los desafíos importantes de esa aventura.',
(name,where)=>'En '+where+', '+name+' aparece como adversario principal. La ficha sitúa el combate dentro de la progresión del juego.',
(name,where)=>name+' forma parte de los jefes documentados de '+where+'. Su aparición identifica un encuentro clave para avanzar en la historia.'
],
dungeons:[
(name,where)=>name+' es una mazmorra vinculada a '+where+'. El recorrido reúne salas, obstáculos y desafíos propios de esa entrega.',
(name,where)=>'La aventura de '+where+' incluye '+name+', un espacio explorable dentro de su mundo. El registro sitúa esta zona en el recorrido del juego.',
(name,where)=>name+' figura entre las áreas explorables de '+where+'. Su ficha permite reconocer su papel en la exploración y el avance de la aventura.'
],
places:[
(name,where)=>name+' es un lugar que aparece en '+where+'. La ficha lo ubica dentro del mundo que recorren sus personajes.',
(name,where)=>'El mundo de '+where+' incluye '+name+'. Este registro reúne su ubicación y las relaciones conocidas con esa región.',
(name,where)=>name+' forma parte de los lugares documentados en '+where+'. Su presencia ayuda a situar geográficamente los acontecimientos del juego.'
],
games:[
(name,where)=>name+' es una entrega de la saga The Legend of Zelda. El archivo conserva sus datos de lanzamiento, producción y plataforma.',
(name,where)=>name+' amplía el universo de The Legend of Zelda con una aventura propia. Consulta su ficha para revisar la información técnica y editorial disponible.',
(name,where)=>'La saga The Legend of Zelda incluye '+name+'. Este registro organiza los datos conocidos sobre su publicación y desarrollo.'
]
};
function relatedNames(record){const refs=[...(record.games||[]),...(record.appearances||[])];const found=[];for(const ref of refs){if(typeof ref==='string'){const id=ref.split('/').filter(Boolean).at(-1);if(games.has(id))found.push(games.get(id));else if(!/^https?:/i.test(ref))found.push(ref)}else if(ref?.name)found.push(ref.name)}return [...new Set(found)].slice(0,4)}
function choose(arr,s){let h=0;for(const ch of s)h=(h*31+ch.charCodeAt(0))|0;return arr[Math.abs(h)%arr.length]}
let changed=0;for(const record of fan.collections.items||[]){if(/Su ficha reúne sus apariciones y datos conocidos|Su registro reúne las apariciones|Su registro reúne las apariciones y los datos de uso|Su entrada lo sitúa dentro del elenco/i.test(record.description||'')){const where=relatedNames(record).join(', ')||'las aventuras de Hyrule';record.description=choose(variants.items,record.name)(record.name,where);changed++}}
for(const cat of ['monsters','characters','bosses','dungeons','places','games'])for(const record of fan.collections[cat]||[]){if(/Su ficha reúne sus apariciones y datos conocidos|Su registro reúne las apariciones|Su entrada lo sitúa dentro del elenco/i.test(record.description||'')){const where=relatedNames(record).join(', ')||'las aventuras de Hyrule';record.description=choose(variants[cat],record.name)(record.name,where);changed++}}
for(const file of files){let data;try{data=JSON.parse(await fs.readFile(file,'utf8'))}catch{continue}const cats=data.collections||data.categories||data;if(file===fanPath){await fs.writeFile(file,JSON.stringify(data,null,2)+'\n','utf8');continue}for(const cat of categories){if(!Array.isArray(cats[cat]))continue;const byId=new Map((fan.collections[cat]||[]).map(r=>[r.id,r]));for(const r of cats[cat]){const source=byId.get(r.id);if(source)r.description=source.description||r.description}}await fs.writeFile(file,JSON.stringify(data,null,2)+'\n','utf8')}
console.log('Descripciones plantilla sustituidas: '+changed);
