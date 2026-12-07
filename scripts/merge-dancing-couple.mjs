import fs from 'node:fs/promises';
const root='C:/Users/marti/OneDrive/Documentos/Api-Zelda', dir=root+'/backend/src/data';
const fanPath=dir+'/fanapisCache.json', zeldaPath=dir+'/zelda.json', localPath=dir+'/localRecords.json';
const categories=['games','characters','items','monsters','bosses','dungeons','places','staff'];
const duplicateId='5f6d186f246bd9a0809d658b', keeperId='5f6d186f246bd9a0809d6398', oot='https://zelda.fanapis.com/api/games/5f6ce9d805615a85623ec2ba';
const description='Honey y Darling son una pareja de personajes hylianos que administra un centro de minijuegos en Majora’s Mask. En Ocarina of Time aparecen como la Pareja bailando. Link puede participar en sus pruebas de tiro y recibir premios si demuestra su puntería.';
const unique=a=>[...new Map((a||[]).map(x=>[JSON.stringify(x),x])).values()];
const fixText=s=>typeof s==='string'?s.replace(/un\s+par\s+de\s+caracteres/gi,'una pareja de personajes').replace(/par\s+de\s+caracteres/gi,'pareja de personajes').replace(/es\s+un\s+carácter/gi,'es un personaje').replace(/son\s+caracteres/gi,'son personajes'):s;
function cleanDescriptions(data){let changes=0;for(const c of categories)for(const r of data[c]||[]){if(typeof r.description==='string'){const next=fixText(r.description);if(next!==r.description){r.description=next;changes++}}}return changes}
const fan=JSON.parse(await fs.readFile(fanPath,'utf8')), zelda=JSON.parse(await fs.readFile(zeldaPath,'utf8')), local=JSON.parse(await fs.readFile(localPath,'utf8').catch(()=>'{ }'));
const fanRows=fan.collections.characters||[], keeper=fanRows.find(r=>r.id===keeperId), duplicate=fanRows.find(r=>r.id===duplicateId||r.original_name==='Dancing Couple'||r.name==='Pareja bailando');
if(!keeper)throw new Error('No se encontró Honey y Darling en fanapisCache.json');
keeper.appearances=unique([...(keeper.appearances||[]),...(duplicate?.appearances||[]),oot]);
keeper.games=unique([...(keeper.games||[]),...(duplicate?.games||[])]);
keeper.description=description;
if(duplicate&&duplicate.id!==keeper.id)fan.aliases.characters={...(fan.aliases.characters||{}),[duplicate.id]:keeper.id};
fan.collections.characters=fanRows.filter(r=>r.id!==duplicateId&&r.id!==duplicate?.id&&r.original_name!=='Dancing Couple'&&r.name!=='Pareja bailando');
const zRows=zelda.characters||[], zKeeper=zRows.find(r=>r.id===keeperId);
if(zKeeper){zKeeper.appearances=unique([...(zKeeper.appearances||[]),...(duplicate?.appearances||[]),oot]);zKeeper.games=unique([...(zKeeper.games||[]),...(duplicate?.games||[])]);zKeeper.game_names=unique([...(zKeeper.game_names||[]),'Ocarina of Time']);zKeeper.description=description}
zelda.characters=zRows.filter(r=>r.id!==duplicateId&&r.id!==duplicate?.id&&r.original_name!=='Dancing Couple'&&r.name!=='Pareja bailando');
if(Array.isArray(local.characters)){const lKeeper=local.characters.find(r=>r.id===keeperId);if(lKeeper){lKeeper.appearances=unique([...(lKeeper.appearances||[]),oot]);lKeeper.game_names=unique([...(lKeeper.game_names||[]),'Ocarina of Time']);lKeeper.description=description}local.characters=local.characters.filter(r=>r.id!==duplicateId&&r.original_name!=='Dancing Couple'&&r.name!=='Pareja bailando')}
const fixes=cleanDescriptions(fan.collections)+cleanDescriptions(zelda)+cleanDescriptions(local);
await fs.writeFile(fanPath,JSON.stringify(fan,null,2)+'\n','utf8');await fs.writeFile(zeldaPath,JSON.stringify(zelda,null,2)+'\n','utf8');await fs.writeFile(localPath,JSON.stringify(local,null,2)+'\n','utf8');
console.log('Honey y Darling ID:',keeperId,'| Ocarina of Time añadido a appearances:',keeper.appearances.includes(oot));
console.log('Pareja bailando eliminado: fanapis='+(!fan.collections.characters.some(r=>r.id===duplicateId))+'; zelda='+(!zelda.characters.some(r=>r.id===duplicateId)));
console.log('Alias conservado:',fan.aliases.characters[duplicateId]===keeperId,'| descripciones corregidas:',fixes);
console.log('Personajes en caché:',fan.collections.characters.length,'| en zelda.json:',zelda.characters.length);

