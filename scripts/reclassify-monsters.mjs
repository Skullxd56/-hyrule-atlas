import fs from 'node:fs/promises';
import path from 'node:path';
const categories=['games','characters','items','monsters','bosses','dungeons','places','staff'];
const files=['backend/src/data/zelda.json','backend/src/data/fanapisCache.json'];
const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const imageKey=s=>{if(!s||typeof s!=='string')return '';try{const u=new URL(s);u.search='';u.hash='';return u.toString().replace('/thumb/','/').replace(/\/\d+px-/,'/').toLowerCase()}catch{return s.trim().toLowerCase()}};
const moveOriginals=new Set(['cow','gerudo guard','soldier','lorule soldier','guard','gerudo pirate']);
const isMovable=x=>moveOriginals.has(normalize(x.original_name)) || (moveOriginals.has(normalize(x.name)) && !/guardian/i.test(String(x.original_name??x.name)));
const listFields=new Set(['appearances','games','game_names','inhabitants','dungeons','places','items','bosses','characters']);
function merge(a,b){const out={...a};for(const [k,v] of Object.entries(b)){if(v==null||v===''||(Array.isArray(v)&&!v.length))continue;if(k==='description'){if(String(v).length>String(out[k]??'').length)out[k]=v;continue}if(k==='image'){if(!out[k]&&v)out[k]=v;continue}if(listFields.has(k)&&Array.isArray(v)){const old=Array.isArray(out[k])?out[k]:[];const seen=new Set(old.map(q=>normalize(typeof q==='object'?JSON.stringify(q):q)));out[k]=[...old,...v.filter(q=>{const n=normalize(typeof q==='object'?JSON.stringify(q):q);if(!n||seen.has(n))return false;seen.add(n);return true})];continue}if((out[k]==null||out[k]===''||Array.isArray(out[k])&&!out[k].length)&&v!=null)out[k]=v;}return out}
function equivalent(a,b){const na=normalize(a.name),nb=normalize(b.name);const oa=normalize(a.original_name),ob=normalize(b.original_name);const ia=imageKey(a.image),ib=imageKey(b.image);return (na&&na===nb)||(oa&&oa===ob)||(na&&na===ob)||(nb&&nb===oa)}
async function clean(root,file){const d=root.collections??root;for(const c of categories)if(!Array.isArray(d[c]))d[c]=[];
 const moved=d.monsters.filter(isMovable);d.monsters=d.monsters.filter(x=>!isMovable(x));for(const source of moved){let ix=d.characters.findIndex(target=>equivalent(source,target));if(ix<0){d.characters.push(source);continue}d.characters[ix]=merge(d.characters[ix],source)}
 // Merge exact-name duplicates within each category, retaining the strongest description and relationships.
 for(const c of categories){const out=[];for(const item of d[c]){const ix=out.findIndex(x=>equivalent(item,x));if(ix<0)out.push(item);else out[ix]=merge(out[ix],item)}d[c]=out}
 // Repair the two known machine-translated description fragments.
 for(const c of categories)for(const item of d[c]){if(normalize(item.original_name)==='cow'||normalize(item.name)==='vaca'){if(typeof item.description==='string')item.description=item.description.replace(/de Hyrule de Milk/gi,'de leche en Hyrule').replace(/de Hyrule de leche/gi,'de leche en Hyrule')}
 if(normalize(item.original_name)==='gerudo guard'||normalize(item.name)==='guardia gerudo')item.description='Las Guardias Gerudo son guerreras que patrullan la Fortaleza Gerudo y protegen a su pueblo. En Ocarina of Time vigilan el recinto y detienen a los intrusos; Link debe evitar que lo descubran para infiltrarse.';}
 // Remove repeated image URLs across distinct entries: keep the first unique illustration and leave subsequent entries without one.
 const seenImages=new Map();for(const c of categories)for(const item of d[c]){const key=imageKey(item.image);if(!key)continue;const prior=seenImages.get(key);if(!prior){seenImages.set(key,{category:c,item});continue}if(prior.item.id!==item.id){item.image=null;item.image_duplicate_of=prior.item.id}}
 // Report validation by category.
 const report={moved:moved.length,counts:{},duplicateNames:[],duplicateImages:[]};for(const c of categories){const names=new Set(),imgs=new Set();for(const x of d[c]){const n=normalize(x.name);if(n&&names.has(n))report.duplicateNames.push(`${c}:${x.name}`);if(n)names.add(n);const i=imageKey(x.image);if(i&&imgs.has(i))report.duplicateImages.push(`${c}:${x.name}`);if(i)imgs.add(i)}report.counts[c]=d[c].length}
 await fs.writeFile(file,JSON.stringify(root,null,2)+'\n','utf8');return report}
for(const file of files){const root=JSON.parse(await fs.readFile(file,'utf8'));const r=await clean(root,file);console.log(path.basename(file),JSON.stringify(r));}

