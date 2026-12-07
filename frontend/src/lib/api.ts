import { apiUrl } from './zelda';
import { getSecret } from 'astro:env/server';
export const serverApiUrl = () => (getSecret('API_URL') || apiUrl).replace(/\/+$/, '');
export async function fetchApi(path = '') {
  return fetch(`${serverApiUrl()}/api${path}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000), cache: 'no-store' });
}
