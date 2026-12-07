import fs from 'node:fs/promises';
const root='C:/Users/marti/OneDrive/Documentos/Api-Zelda',dir=root+'/backend/src/data',scripts=root+'/scripts';
const cats=['games','characters','items','monsters','bosses','dungeons','places','staff'];
const extra=[['Link Goronn','Link Goron'],['Enlace Goronn','Link Goron']];
const files=[dir+'/fanapisCache.json',dir+'/zelda.json',dir+'/localRecords.json'];
let names=0,descs=0;
function fix(s){let v=String(s||'');for(const [a,b]of extra)v=v.replace(new RegExp(a,'gi'),b);return v}
for(const p of files){let d;try{d=JSON.parse(await fs.readFile(p,'utf8'))}catch{continue}const cs=d.collections||d;for(const c of cats)for(const r of cs[c]||[]){if(r.original_name==='Linkle'&&r.name==='Enlace') {r.name='Linkle';names++}else if(typeof r.name==='string'){const n=fix(r.name);if(n!==r.name){r.name=n;names++}}if(typeof r.description==='string'){const x=fix(r.description);if(x!==r.description){r.description=x;descs++}}}await fs.writeFile(p,JSON.stringify(d,null,2)+'\n','utf8')}
const cachePath=scripts+'/name-translation-cache.json',cache=JSON.parse(await fs.readFile(cachePath,'utf8'));for(const k of Object.keys(cache)){if(k==='Linkle')cache[k]='Linkle';else if(typeof cache[k]==='string')cache[k]=fix(cache[k])}await fs.writeFile(cachePath,JSON.stringify(cache,null,2)+'\n','utf8');
const tp=scripts+'/translate-names.mjs';let t=await fs.readFile(tp,'utf8');
const keep=t.split('\n').find(x=>x.startsWith('const keep='));if(keep&&!keep.includes('|Linkle'))t=t.replace(keep,keep.replace('|Honey|Darling','|Honey|Darling|Linkle'));
const st=t.indexOf('const fixed={'),en=t.indexOf('};',st);if(st<0||en<0)throw Error('fixed map missing');
for(const [k,v]of [['Linkle','Linkle'],['Link Goronn','Link Goron'],['Enlace Goronn','Link Goron']])if(!t.includes(JSON.stringify(k)+':'+JSON.stringify(v))){const at=t.indexOf('};',st);t=t.slice(0,at)+','+JSON.stringify(k)+':'+JSON.stringify(v)+t.slice(at)}
const a=t.indexOf('const restoreLinkName='),b=t.indexOf('; const tr=',a);if(a>=0&&b>a){let fn=t.slice(a,b);fn=fn.replaceAll('\\\\s','\\s');t=t.slice(0,a)+fn+t.slice(b)}
await fs.writeFile(tp,t,'utf8');
const fan=JSON.parse(await fs.readFile(files[0],'utf8'));let remain=0;for(const c of ['characters','monsters','bosses'])for(const r of fan.collections[c]||[])for(const v of [r.name,r.description])if(typeof v==='string'&&v.includes('Enlace '))remain++;
console.log('Linkle/Goron corregidos: '+names+' nombres y '+descs+' descripciones; ocurrencias «Enlace » en personajes/monstruos/jefes: '+remain);

