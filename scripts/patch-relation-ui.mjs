import fs from 'node:fs/promises';
const root='C:/Users/marti/OneDrive/Documentos/Api-Zelda/frontend/src/';
const dp=root+'pages/[category]/[id].astro',fp=root+'components/FieldValue.astro';
let d=await fs.readFile(dp,'utf8');
const start=d.indexOf('function addGameAppearance(value: unknown) {'),end=d.indexOf('\nif (record) { addGameAppearance',start);
if(start<0||end<0)throw Error('No se localizó la función de apariciones');
const fn=[
'function addGameAppearance(value: unknown) {',
'  if (Array.isArray(value)) { value.forEach(addGameAppearance); return; }',
'  if (value && typeof value === \'object\') {',
'    const item = value as Record<string, unknown>;',
'    const id = typeof item.id === \'string\' ? item.id : typeof item._id === \'string\' ? item._id : \'\';',
'    const linkedValue = Object.values(item).find((part): part is string => typeof part === \'string\' && Boolean(localRelation(part)));',
'    const relation = (id && relations.get(id)) || (linkedValue && (relations.get(linkedValue) || relations.get(localRelation(linkedValue) || \'\')));',
'    const label = relation?.name || (typeof item.name === \'string\' ? item.name.trim() : typeof item.original_name === \'string\' ? item.original_name.trim() : \'\');',
'    if (label) gameAppearances.push({ label, href: relation?.href });',
'    return;',
'  }',
'  if (typeof value !== \'string\' || !value.trim()) return;',
'  const path = localRelation(value);',
'  const key = value.normalize(\'NFD\').replace(/[\\u0300-\\u036f]/g, \'\').trim().toLocaleLowerCase(\'en\');',
'  const relation = relations.get(value) || (path ? relations.get(path) : undefined) || relations.get(key);',
'  if (relation) { gameAppearances.push(relation); return; }',
'  if (path || value.toLowerCase().startsWith(\'http\') || /^[a-f\\d]{24}$/i.test(value)) return;',
'  gameAppearances.push({ label: value.trim() });',
'}'
].join('\n');
d=d.slice(0,start)+fn+d.slice(end);await fs.writeFile(dp,d,'utf8');
let f=await fs.readFile(fp,'utf8');
f=f.replace('  const known = relations.get(text) || (local ? relations.get(local) : undefined);','  const normalized = text.normalize(\'NFD\').replace(/[\\u0300-\\u036f]/g, \'\').trim().toLocaleLowerCase(\'en\');\n  const known = relations.get(text) || relations.get(normalized) || (local ? relations.get(local) : undefined);');
f=f.replace('  if (known) return [{ label, text: known.name, href: known.href, chip: true }];','  if (known) return [{ label, text: known.name, href: known.href, chip: true }];\n  if (local || isRecordId(text) || text.toLowerCase().startsWith(\'http\')) return [];');
await fs.writeFile(fp,f,'utf8');
console.log('Referencias de detalles ahora muestran nombres reales o no se renderizan.');
