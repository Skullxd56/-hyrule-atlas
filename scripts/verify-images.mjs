import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const cats=['games','characters','items','monsters','bosses','dungeons','places','staff'];
const fanPath=path.join(root,'backend/src/data/fanapisCache.json');
const dataPath=path.join(root,'backend/src/data/zelda.json');
const reportPath=path.join(root,'backend/src/data/image-verification-report.json');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const write=async(p,x)=>fs.writeFile(p,JSON.stringify(x,null,2)+'\n','utf8');
const fan=await read(fanPath), data=await read(dataPath);
const urls=new Set();
for(const cat of cats) for(const r of data[cat]||[]) if(typeof r.image==='string'&&r.image) urls.add(r.image);
for(const cat of cats) for(const r of fan.collections[cat]||[]) if(typeof r.image==='string'&&r.image) urls.add(r.image);
const list=[...urls], results=new Map(); let cursor=0, checked=0, broken=0;
async function check(url){
 if(!/^https?:\/\//i.test(url)||/placehold\.co/i.test(url)) return {ok:false,status:'invalid-or-placeholder'};
 try {
  let response=await fetch(url,{method:'HEAD',redirect:'follow',headers:{'User-Agent':'ApiZeldaStudentProject/1.0','Accept':'image/avif,image/webp,image/*,*/*;q=0.8'},signal:AbortSignal.timeout(4000)});
  if(response.status===405||response.status===501){response=await fetch(url,{method:'GET',redirect:'follow',headers:{'User-Agent':'ApiZeldaStudentProject/1.0','Range':'bytes=0-0','Accept':'image/*'},signal:AbortSignal.timeout(4000)});}
  return {ok:response.status>=200&&response.status<400&&/^image\//i.test(response.headers.get('content-type')||''),status:response.status,contentType:response.headers.get('content-type')||''};
 }catch(e){return {ok:false,status:e.name==='TimeoutError'?'timeout':e.cause?.code||e.message};}
}
const workers=Array.from({length:16},async()=>{while(cursor<list.length){const url=list[cursor++];const result=await check(url);results.set(url,result);checked++;if(!result.ok)broken++;if(checked%100===0||checked===list.length)console.log('Verificadas '+checked+' / '+list.length+' URLs; fallidas: '+broken);}});
await Promise.all(workers);
const invalid=new Set([...results].filter(([,r])=>!r.ok).map(([u])=>u));
const counts={};
for(const cat of cats){let bad=0;for(const r of data[cat]||[])if(r.image&&invalid.has(r.image)){r.image=null;bad++;}counts[cat]={total:data[cat].length,marcadas_sin_imagen:bad,imagenes_validas:(data[cat]||[]).filter(r=>typeof r.image==='string'&&/^https:\/\//i.test(r.image)).length};}
for(const cat of cats)for(const r of fan.collections[cat]||[])if(r.image&&invalid.has(r.image))r.image=null;
await write(dataPath,data);await write(fanPath,fan);
const report={verified_at:new Date().toISOString(),unique_urls:list.length,failed_urls:invalid.size,categories:counts,failures:[...results].filter(([,r])=>!r.ok).map(([url,result])=>({url,...result}))};
await write(reportPath,report);
console.log('Resumen de imágenes válidas por categoría:');for(const [cat,v]of Object.entries(counts))console.log(cat+': '+v.imagenes_validas+'/'+v.total+'; sin imagen: '+v.marcadas_sin_imagen);

