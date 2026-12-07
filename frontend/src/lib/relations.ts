import { fetchApi } from './api';
import { categories, localRelation, isCategory, type Category, type ZeldaRecord } from './zelda';
export interface Relation { name: string; href: string }
export type Relations = Map<string, Relation>;
export const relationCategories: Record<string, Category> = { games:'games', game_names:'games', appearances:'games', worked_on:'games', inhabitants:'characters', characters:'characters', residents:'characters', items:'items', weapons:'items', monsters:'monsters', bosses:'bosses', dungeons:'dungeons', places:'places', staff:'staff', boss:'bosses' };
export const isRecordId = (value: string) => /^[a-f\d]{24}$/i.test(value) || /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('en');
export async function resolveRelations(record: ZeldaRecord): Promise<Relations> {
  const needed = new Set<Category>();
  const ids = new Map<Category, Set<string>>();
  const addId = (category: Category, id: string) => { needed.add(category); if (!ids.has(category)) ids.set(category, new Set()); ids.get(category)!.add(id); };
  function inspect(value: unknown, field: string) {
    if (typeof value === 'string') {
      const path = localRelation(value);
      if (path) { const [, rawCategory, id] = path.split('/'); if (isCategory(rawCategory)) addId(rawCategory as Category, decodeURIComponent(id || '')); return; }
      if (isRecordId(value)) { const target = relationCategories[field]; if (target) addId(target, value); else for (const category of Object.keys(categories) as Category[]) addId(category, value); return; }
      const target = relationCategories[field]; if (target) needed.add(target);
      return;
    }
    if (Array.isArray(value)) { value.forEach((entry) => inspect(entry, field)); return; }
    if (value && typeof value === 'object') {
      const item = value as Record<string, unknown>;
      const target = relationCategories[field];
      const id = typeof item.id === 'string' ? item.id : typeof item._id === 'string' ? item._id : '';
      if (target) { needed.add(target); if (id) addId(target, id); }
      else if (id && isRecordId(id)) for (const category of Object.keys(categories) as Category[]) addId(category, id);
      for (const [key, entry] of Object.entries(item)) if (!['id','_id','name','original_name','slug'].includes(key)) inspect(entry, key);
    }
  }
  for (const [key, value] of Object.entries(record)) if (key !== 'id') inspect(value, key);
  const relations: Relations = new Map();
  const save = (category: Category, item: ZeldaRecord, requestedId = item.id) => {
    if (typeof item.name !== 'string' || !item.name.trim()) return;
    const href = '/' + category + '/' + encodeURIComponent(item.id);
    const relation = { name: item.name.trim(), href };
    const keys = [item.id, requestedId, item.name, item.original_name, item.slug, href, 'https://zelda.fanapis.com/api/' + category + '/' + item.id];
    for (const key of keys) if (typeof key === 'string' && key) relations.set(key, relation);
    for (const key of [item.name, item.original_name, item.slug]) if (typeof key === 'string' && key) relations.set(normalize(key), relation);
  };
  await Promise.all([...needed].map(async (category) => {
    try {
      const response = await fetchApi('/' + category);
      if (!response.ok) return;
      const result = await response.json();
      if (result.success && Array.isArray(result.data)) for (const item of result.data as ZeldaRecord[]) save(category, item);
    } catch { /* Los IDs exactos se consultan a continuación. */ }
  }));
  const pending: [Category, string][] = [];
  for (const [category, values] of ids) for (const id of values) if (!relations.has(id)) pending.push([category, id]);
  let cursor = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (cursor < pending.length) {
      const [category, id] = pending[cursor++]!;
      try {
        const response = await fetchApi('/' + category + '/' + encodeURIComponent(id));
        if (!response.ok) continue;
        const result = await response.json();
        if (result.success && result.data?.name) save(category, result.data, id);
      } catch { /* Las referencias sin ficha real se omiten en la vista. */ }
    }
  }));
  return relations;
}
