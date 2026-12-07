export const apiUrl = (import.meta.env.PUBLIC_API_URL || 'http://localhost:3001').replace(/\/+$/, '');
export const categories = { games: 'Juegos', characters: 'Personajes', items: 'Objetos', monsters: 'Monstruos', bosses: 'Jefes', dungeons: 'Mazmorras', places: 'Lugares', staff: 'Equipo creativo' } as const;
export type Category = keyof typeof categories;
export interface ZeldaRecord { id: string; name: string; description?: string; image?: string | null; game_names?: string[]; primary_game?: string; [key: string]: unknown }
export interface ListResponse { success: boolean; count: number; data: ZeldaRecord[]; error?: string }
export interface ResourceSummary { category: Category; count: number; list: string; detail: string }
export const isCategory = (value: string): value is Category => Object.hasOwn(categories, value);
export const labels: Record<string, string> = { name: 'Nombre', description: 'Descripción', id: 'ID original', game: 'Juego', games: 'Juegos donde aparece', developer: 'Desarrollador', publisher: 'Distribuidor', released_date: 'Fecha de lanzamiento', gender: 'Género', race: 'Raza', appearances: 'Apariciones', inhabitants: 'Habitantes', worked_on: 'Trabajó en', characters: 'Personajes', dungeons: 'Mazmorras', places: 'Lugares', staff: 'Equipo creativo', image: 'Imagen', location: 'Ubicación', role: 'Rol', species: 'Especie', type: 'Tipo', weapon: 'Arma', weapons: 'Armas', items: 'Objetos', monsters: 'Monstruos', boss: 'Jefe', bosses: 'Jefes', health: 'Salud', weakness: 'Debilidad', reward: 'Recompensa', first_appearance: 'Primera aparición', affiliation: 'Afiliación', occupation: 'Ocupación', region: 'Región', age: 'Edad', title: 'Título', custom_field: 'Información adicional', nested: 'Detalle' };
export const fieldLabel = (key: string) => labels[key] || key.replace(/_/g, ' ').replace(/^./, (letter) => letter.toUpperCase());
export function localRelation(value: string): string | null {
  try {
    const url = new URL(value);
    const match = url.pathname.match(/^\/api\/([^/]+)\/([^/]+)\/?$/);
    return url.origin === 'https://zelda.fanapis.com' && match && isCategory(match[1]) ? `/${match[1]}/${encodeURIComponent(decodeURIComponent(match[2]))}` : null;
  } catch { return null; }
}
